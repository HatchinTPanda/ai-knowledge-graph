from __future__ import annotations

import importlib
import json
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace

import pytest
from docx import Document
from openai import APIConnectionError
from pydantic import ValidationError
import httpx

import backend.ai_analyzer as ai_analyzer
from backend.ai_analyzer import (
    ACADEMIC_ENGINEERING_SYSTEM_PROMPT,
    AIAnalysisError,
    DEFAULT_ENGINEERING_SYSTEM_PROMPT,
    INDUSTRY_ENGINEERING_SYSTEM_PROMPT,
    PRODUCT_SYSTEM_PROMPT,
    build_engineering_user_prompt,
    build_product_user_prompt,
    extract_core_product,
    get_deepseek_client,
    match_profile_engineering_candidates,
    save_deepseek_api_key,
)
from backend.ai_models import (
    AIAnalysisPerformance,
    CoreProduct,
    EngineeringAnalysisRun,
    ProductAnalysisRun,
    RawEngineeringAnalysis,
    RawEngineeringCandidate,
    RawProductAnalysis,
    TokenUsage,
)
from backend.app import app
from backend.docx_parser import parse_docx_stream
from backend.terminology_repository import get_profile_repository
from backend.terminology_validator import (
    get_terminology_catalog,
    validate_core_product_analysis,
    validate_engineering_analysis,
)


ANALYSIS_TEXT = """项目名称
建筑智能辅助设计系统研发

二、拟达到的考核指标及技术经济效益
开发建筑智能辅助设计系统1套。系统利用人工智能模型生成并优化建筑设计方案。

三、技术路线
集成人工智能模型和参数化设计模块，开展方案生成、校核与测试。

一、研究目的及国内外水平
研究面向建筑设计的智能辅助设计方法。

主要研究内容
研究建筑设计方案生成、性能校核和参数化优化方法。"""

EVIDENCE_BY_SECTION = {
    "assessment_targets": "系统利用人工智能模型生成并优化建筑设计方案。",
    "technical_route": "集成人工智能模型和参数化设计模块，开展方案生成、校核与测试。",
    "research_purpose": "研究面向建筑设计的智能辅助设计方法。",
    "research_content": "研究建筑设计方案生成、性能校核和参数化优化方法。",
}


def _core_product() -> dict[str, object]:
    return {
        "full_name": "建筑智能辅助设计系统",
        "display_name": "智能辅助设计系统",
        "evidence": [
            {
                "text": "开发建筑智能辅助设计系统1套。",
                "section": "assessment_targets",
            }
        ],
    }


def _engineering(
    engineering_id: str = "P004",
    evidence_section: str = "assessment_targets",
    second_evidence_section: str | None = None,
    relation_type: str | None = None,
) -> dict[str, object]:
    evidence = [
        {
            "text": EVIDENCE_BY_SECTION[evidence_section],
            "section": evidence_section,
        }
    ]
    if second_evidence_section:
        evidence.append(
            {
                "text": EVIDENCE_BY_SECTION[second_evidence_section],
                "section": second_evidence_section,
            }
        )
    return {
        "engineering_id": engineering_id,
        "relation_type": relation_type or (
            "apply" if engineering_id.startswith("I")
            else "discipline_context" if engineering_id.startswith("E")
            else "capability"
        ),
        "relation_reason": "任务书明确描述了该项目技术活动与受控Q的联系",
        "evidence": evidence,
    }


def _product_model() -> CoreProduct:
    return CoreProduct.model_validate(_core_product())


def _validate_engineering(candidates: list[object], profile_id: str = "default"):
    raw = RawEngineeringAnalysis.model_validate({"engineering_candidates": candidates})
    return validate_engineering_analysis(
        raw,
        ANALYSIS_TEXT,
        get_terminology_catalog(profile_id),
    )


def _performance() -> AIAnalysisPerformance:
    return AIAnalysisPerformance(
        total_elapsed_ms=1,
        api_elapsed_ms=0.5,
        validation_elapsed_ms=0.2,
        attempt_count=1,
        retried=False,
        token_usage=TokenUsage(),
    )


def _fake_client(payload: dict[str, object]) -> tuple[SimpleNamespace, list[dict[str, object]]]:
    calls: list[dict[str, object]] = []

    def create(**kwargs: object) -> SimpleNamespace:
        calls.append(kwargs)
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload, ensure_ascii=False)))],
            usage=SimpleNamespace(
                prompt_tokens=800,
                completion_tokens=120,
                prompt_cache_hit_tokens=600,
                prompt_cache_miss_tokens=200,
            ),
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    return client, calls


def test_product_and_engineering_prompts_are_strictly_separated() -> None:
    product_prompt = build_product_user_prompt(ANALYSIS_TEXT)
    engineering_prompt = build_engineering_user_prompt(
        ANALYSIS_TEXT,
        get_terminology_catalog("default"),
    )

    assert "当前知识视角Q受控词表" not in product_prompt
    assert "engineering_candidates" not in PRODUCT_SYSTEM_PROMPT
    assert "core_product" in PRODUCT_SYSTEM_PROMPT
    assert "frontier_candidates" not in PRODUCT_SYSTEM_PROMPT
    assert "已确定并完成本地校验的核心产品" not in engineering_prompt
    assert "shared_core_product" not in engineering_prompt
    assert '"core_product"' not in engineering_prompt
    assert '"full_name"' not in engineering_prompt
    assert '"display_name"' not in engineering_prompt
    assert "P004｜数智化｜智能辅助设计｜" in engineering_prompt
    assert "【research_content｜主要研究内容】" not in product_prompt
    assert EVIDENCE_BY_SECTION["research_content"] not in product_prompt
    prompts = (
        DEFAULT_ENGINEERING_SYSTEM_PROMPT,
        INDUSTRY_ENGINEERING_SYSTEM_PROMPT,
        ACADEMIC_ENGINEERING_SYSTEM_PROMPT,
    )
    assert "工程专业技术判断" in DEFAULT_ENGINEERING_SYSTEM_PROMPT
    assert "具体行业技术判断" in INDUSTRY_ENGINEERING_SYSTEM_PROMPT
    assert "学术研究领域判断" in ACADEMIC_ENGINEERING_SYSTEM_PROMPT
    assert "不得补充外部知识或虚构成果" in PRODUCT_SYSTEM_PROMPT
    assert "工程研究对象和核心工程问题决定学科归属" in ACADEMIC_ENGINEERING_SYSTEM_PROMPT
    assert "多模态融合、数字孪生" in ACADEMIC_ENGINEERING_SYSTEM_PROMPT
    for prompt in prompts:
        for forbidden in ("核心产品", "shared_core_product", '"core_product"', "full_name", "display_name"):
            assert forbidden not in prompt
        assert "充分使用自身已有的工程、行业和学科专业知识" in prompt
        assert "不得利用自身知识补充、推测或虚构" in prompt
        assert "必须由给定的结构化任务书内容支持" in prompt
        assert "frontier_candidates" not in prompt
        assert "engineering_candidates" in prompt
        for removed in ("relevance_level", "implementation_level", "term_fit", "match_score"):
            assert removed not in prompt
        assert '"relation_reason"' in prompt

    assert "体现、研究、应用或涉及" in DEFAULT_ENGINEERING_SYSTEM_PROMPT
    assert "应用、涉及、服务、改进或提升" in INDUSTRY_ENGINEERING_SYSTEM_PROMPT
    assert "钢结构智能测量技术" in INDUSTRY_ENGINEERING_SYSTEM_PROMPT
    assert "知识、理论、研究对象或问题体系" in ACADEMIC_ENGINEERING_SYSTEM_PROMPT
    assert "建筑物理" in ACADEMIC_ENGINEERING_SYSTEM_PROMPT
    assert "【research_content｜主要研究内容】" in engineering_prompt
    assert EVIDENCE_BY_SECTION["research_content"] in engineering_prompt


def test_product_validation_preserves_existing_rules_and_allows_null() -> None:
    valid = validate_core_product_analysis(
        RawProductAnalysis.model_validate({"core_product": _core_product()}),
        ANALYSIS_TEXT,
    )
    assert valid.core_product == _product_model()
    assert valid.core_product_issue is None

    invalid = validate_core_product_analysis(
        RawProductAnalysis.model_validate(
            {"core_product": {**_core_product(), "full_name": "产" * 31}}
        ),
        ANALYSIS_TEXT,
    )
    assert invalid.core_product is None
    assert invalid.core_product_issue == "核心产品字段超过长度上限"

    empty = validate_core_product_analysis(
        RawProductAnalysis.model_validate({"core_product": None}),
        ANALYSIS_TEXT,
    )
    assert empty.core_product is None
    assert empty.core_product_issue is None


def test_product_evidence_is_limited_to_50_characters() -> None:
    boundary_product = {
        **_core_product(),
        "evidence": [{"text": "证" * 50, "section": "assessment_targets"}],
    }
    boundary = CoreProduct.model_validate(boundary_product)
    assert boundary.evidence[0].text == "证" * 50

    invalid = validate_core_product_analysis(
        RawProductAnalysis.model_validate(
            {
                "core_product": {
                    **_core_product(),
                    "evidence": [{"text": "证" * 51, "section": "assessment_targets"}],
                }
            }
        ),
        ANALYSIS_TEXT,
    )
    assert invalid.core_product is None
    assert invalid.core_product_issue == "核心产品证据超过50字符上限"


def test_product_name_and_evidence_length_boundaries_are_explicit() -> None:
    boundary_evidence = "证" * 50
    boundary_analysis_text = f"二、拟达到的考核指标及技术经济效益\n{boundary_evidence}"
    boundary_product = {
        **_core_product(),
        "full_name": "产" * 30,
        "display_name": "品" * 16,
        "evidence": [{"text": boundary_evidence, "section": "assessment_targets"}],
    }
    boundary = validate_core_product_analysis(
        RawProductAnalysis.model_validate({"core_product": boundary_product}),
        boundary_analysis_text,
    )
    assert boundary.core_product is not None
    assert len(boundary.core_product.full_name) == 30
    assert len(boundary.core_product.display_name) == 16
    assert len(boundary.core_product.evidence[0].text) == 50

    for field_name, value, expected_reason in (
        ("full_name", "产" * 31, "核心产品字段超过长度上限"),
        ("display_name", "品" * 17, "核心产品字段超过长度上限"),
        (
            "evidence",
            [{"text": "证" * 51, "section": "assessment_targets"}],
            "核心产品证据超过50字符上限",
        ),
    ):
        invalid_product = {**_core_product(), field_name: value}
        invalid = validate_core_product_analysis(
            RawProductAnalysis.model_validate({"core_product": invalid_product}),
            ANALYSIS_TEXT,
        )
        assert invalid.core_product is None
        assert invalid.core_product_issue == expected_reason


def test_unknown_id_and_unlocatable_evidence_are_rejected() -> None:
    unknown = _validate_engineering([_engineering("P999")])
    assert unknown.engineering_technologies == []
    assert unknown.rejected_candidates[0].reason == "受控工程专业技术ID不存在"

    invalid_evidence = _engineering()
    invalid_evidence["evidence"] = [
        {"text": "任务书中不存在的证据", "section": "technical_route"}
    ]
    missing = _validate_engineering([invalid_evidence])
    assert missing.engineering_technologies == []
    assert "精确定位" in missing.rejected_candidates[0].reason


def test_engineering_evidence_over_160_characters_is_rejected() -> None:
    candidate = _engineering()
    candidate["evidence"] = [
        {"text": "证" * 161, "section": "assessment_targets"}
    ]
    with pytest.raises(ValidationError):
        RawEngineeringCandidate.model_validate(candidate)


def test_engineering_evidence_at_160_characters_is_allowed() -> None:
    candidate = _engineering()
    candidate["evidence"] = [
        {"text": "证" * 160, "section": "assessment_targets"}
    ]
    validated = RawEngineeringCandidate.model_validate(candidate)
    assert validated.evidence[0].text == "证" * 160


def test_engineering_candidates_field_is_required_and_empty_is_explicit() -> None:
    with pytest.raises(ValidationError):
        RawEngineeringAnalysis.model_validate({})
    assert RawEngineeringAnalysis.model_validate(
        {"engineering_candidates": []}
    ).engineering_candidates == []


def test_engineering_results_preserve_ai_order_and_are_limited_to_three() -> None:
    result = _validate_engineering(
        [
            _engineering("P002", evidence_section="assessment_targets"),
            _engineering("P004", evidence_section="technical_route"),
            _engineering("P001", evidence_section="research_purpose"),
            _engineering("P003", evidence_section="research_content"),
        ]
    )
    assert [item.engineering_id for item in result.engineering_technologies] == ["P002", "P004", "P001"]
    assert all(not hasattr(item, "match_score") for item in result.engineering_technologies)
    assert result.rejected_candidates[-1].reason == "超出3项AI工程专业技术候选上限"

    duplicate = _validate_engineering([_engineering(), _engineering()])
    assert len(duplicate.engineering_technologies) == 1
    assert duplicate.rejected_candidates[0].reason == "AI返回重复工程专业技术候选"

    invalid_first = _engineering()
    invalid_first["evidence"] = [{"text": "不存在", "section": "technical_route"}]
    recovered = _validate_engineering([invalid_first, _engineering()])
    assert [item.engineering_id for item in recovered.engineering_technologies] == ["P004"]
    assert "精确定位" in recovered.rejected_candidates[0].reason


@pytest.mark.parametrize(
    ("profile_id", "engineering_id", "valid_type", "invalid_type"),
    [
        ("default", "P004", "capability", "discipline_context"),
        ("industry", "I001", "apply", "research"),
        ("academic", "E0801", "discipline_context", "apply"),
    ],
)
def test_relation_type_is_validated_per_profile(
    profile_id: str,
    engineering_id: str,
    valid_type: str,
    invalid_type: str,
) -> None:
    valid = _validate_engineering(
        [_engineering(engineering_id, relation_type=valid_type)], profile_id
    )
    assert valid.engineering_technologies[0].relation_type == valid_type

    invalid = _validate_engineering(
        [_engineering(engineering_id, relation_type=invalid_type)], profile_id
    )
    assert invalid.engineering_technologies == []
    assert "relation_type不符合当前Profile" in invalid.rejected_candidates[0].reason


def test_industry_legacy_relation_types_are_rejected() -> None:
    for relation_type in ("serve", "enhance"):
        result = _validate_engineering(
            [_engineering("I001", relation_type=relation_type)], "industry"
        )
        assert result.engineering_technologies == []
        assert "relation_type不符合当前Profile" in result.rejected_candidates[0].reason


def test_relation_reason_is_preserved_without_participating_in_validation() -> None:
    candidate = _engineering(relation_type="capability")
    candidate["relation_reason"] = "项目通过参数化设计模块支撑建筑方案生成"
    result = _validate_engineering([candidate])
    assert result.engineering_technologies[0].relation_reason == candidate["relation_reason"]
    candidate["relation_reason"] = "理" * 51
    invalid = _validate_engineering([candidate])
    assert invalid.engineering_technologies == []


def test_docx_parser_extracts_research_content_as_effective_project_fact() -> None:
    document = Document()
    for paragraph in (
        "项目名称：建筑智能辅助设计系统研发",
        "一、研究目的及国内外水平",
        "本项目研究建筑智能设计方法。",
        "二、主要研究内容",
        "研究建筑方案生成与性能校核。",
        "三、技术路线",
        "构建参数化设计和校核流程。",
    ):
        document.add_paragraph(paragraph)
    stream = BytesIO()
    document.save(stream)

    parsed = parse_docx_stream(stream)
    assert parsed["content"]["research_content"] == "研究建筑方案生成与性能校核。"
    assert parsed["parsed_fields"]["research_content"] is True
    assert "主要研究内容\n研究建筑方案生成与性能校核。" in parsed["analysis_text"]


def test_each_profile_rejects_ids_from_other_profiles() -> None:
    industry = _validate_engineering([_engineering("P004")], "industry")
    academic = _validate_engineering([_engineering("I001")], "academic")
    assert industry.engineering_technologies == []
    assert academic.engineering_technologies == []
    assert industry.rejected_candidates[0].reason == "受控工程专业技术ID不存在"
    assert academic.rejected_candidates[0].reason == "受控工程专业技术ID不存在"


def test_product_analyzer_only_returns_product() -> None:
    client, calls = _fake_client({"core_product": _core_product()})
    result = extract_core_product(ANALYSIS_TEXT, client=client)
    assert result.analysis.core_product == _product_model()
    assert len(calls) == 1
    assert calls[0]["messages"][0]["content"] == PRODUCT_SYSTEM_PROMPT


@pytest.mark.parametrize(
    ("profile_id", "engineering_id", "expected_prompt"),
    [
        ("default", "P004", DEFAULT_ENGINEERING_SYSTEM_PROMPT),
        ("industry", "I001", INDUSTRY_ENGINEERING_SYSTEM_PROMPT),
        ("academic", "E0801", ACADEMIC_ENGINEERING_SYSTEM_PROMPT),
    ],
)
def test_engineering_analyzer_routes_profile_prompt_and_only_returns_q(
    profile_id: str,
    engineering_id: str,
    expected_prompt: str,
) -> None:
    client, calls = _fake_client(
        {"engineering_candidates": [_engineering(engineering_id)]}
    )
    result = match_profile_engineering_candidates(
        ANALYSIS_TEXT,
        catalog=get_terminology_catalog(profile_id),
        client=client,
    )
    assert result.analysis.engineering_technologies[0].engineering_id == engineering_id
    assert len(calls) == 1
    messages = calls[0]["messages"]
    assert messages[0]["content"] == expected_prompt
    assert "已确定并完成本地校验的核心产品" not in messages[1]["content"]
    assert "shared_core_product" not in messages[1]["content"]
    assert "本次任务书结构化分析文本" in messages[1]["content"]


def test_stage_analyzer_retries_invalid_json_and_accumulates_usage() -> None:
    calls = 0

    def create(**_kwargs: object) -> SimpleNamespace:
        nonlocal calls
        calls += 1
        content = "not-json" if calls == 1 else json.dumps({"core_product": _core_product()}, ensure_ascii=False)
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=content))],
            usage=SimpleNamespace(
                prompt_tokens=500,
                completion_tokens=50,
                prompt_cache_hit_tokens=300,
                prompt_cache_miss_tokens=200,
            ),
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    result = extract_core_product(ANALYSIS_TEXT, client=client)
    assert calls == 2
    assert result.performance.retried is True
    assert result.performance.token_usage.prompt_tokens == 1000


def test_connection_failure_is_not_reported_as_validation_failure() -> None:
    connection_error = APIConnectionError(
        request=httpx.Request("POST", "https://api.deepseek.com/chat/completions")
    )

    def create(**_kwargs: object) -> SimpleNamespace:
        raise connection_error

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    with pytest.raises(AIAnalysisError, match="DeepSeek API连接失败") as captured:
        extract_core_product(ANALYSIS_TEXT, client=client)
    assert captured.value.performance is not None
    assert captured.value.performance.attempt_count == 2
    assert captured.value.performance.validation_elapsed_ms == 0


def test_deepseek_client_is_reused(monkeypatch: pytest.MonkeyPatch) -> None:
    created_clients: list[SimpleNamespace] = []

    def create_client(**_kwargs: object) -> SimpleNamespace:
        instance = SimpleNamespace()
        created_clients.append(instance)
        return instance

    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    monkeypatch.setattr(ai_analyzer, "_shared_client", None)
    monkeypatch.setattr(ai_analyzer, "OpenAI", create_client)
    assert get_deepseek_client() is get_deepseek_client()
    assert len(created_clients) == 1


def test_saving_api_key_invalidates_cached_client_without_restart(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    created_keys: list[str] = []
    config_path = Path("outputs") / ".ai-key-refresh-test.json"
    config_path.unlink(missing_ok=True)

    def create_client(**kwargs: object) -> SimpleNamespace:
        created_keys.append(str(kwargs["api_key"]))
        return SimpleNamespace()

    monkeypatch.setattr(ai_analyzer, "get_api_config_path", lambda: config_path)
    monkeypatch.setenv("DEEPSEEK_API_KEY", "old-key")
    monkeypatch.setattr(ai_analyzer, "_shared_client", None)
    monkeypatch.setattr(ai_analyzer, "OpenAI", create_client)

    first_client = get_deepseek_client()
    save_deepseek_api_key("new-key")
    second_client = get_deepseek_client()

    assert first_client is not second_client
    assert created_keys == ["old-key", "new-key"]
    config_path.unlink(missing_ok=True)


def test_product_endpoint_is_profile_independent_and_returns_only_product(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    app_module = importlib.import_module("backend.app")
    product_analysis = validate_core_product_analysis(
        RawProductAnalysis.model_validate({"core_product": _core_product()}),
        ANALYSIS_TEXT,
    )
    monkeypatch.setattr(
        app_module,
        "extract_core_product",
        lambda _text: ProductAnalysisRun(analysis=product_analysis, performance=_performance()),
    )

    def fail_catalog(*_args, **_kwargs):
        raise AssertionError("product endpoint must not load a Profile catalog")

    monkeypatch.setattr(app_module, "get_terminology_catalog", fail_catalog)
    response = app.test_client().post(
        "/api/documents/product",
        json={"document_id": "doc-001", "file_name": "任务书.docx", "analysis_text": ANALYSIS_TEXT},
    )
    assert response.status_code == 200
    assert response.json["status"] == "success"
    assert response.json["product_analysis"] == {
        "core_product": _core_product(),
        "core_product_issue": None,
    }
    assert "profile_id" not in response.json
    assert "engineering_technologies" not in response.json["product_analysis"]


@pytest.mark.parametrize(
    ("profile_id", "engineering_id"),
    [("default", "P004"), ("industry", "I001"), ("academic", "E0801")],
)
def test_analyze_endpoint_uses_shared_product_and_profile_q_then_fixed_r(
    monkeypatch: pytest.MonkeyPatch,
    profile_id: str,
    engineering_id: str,
) -> None:
    app_module = importlib.import_module("backend.app")
    captured: dict[str, object] = {}

    def match(text, catalog):
        captured["analysis_text"] = text
        captured["profile_id"] = catalog.profile_id
        analysis = _validate_engineering([_engineering(engineering_id)], profile_id)
        return EngineeringAnalysisRun(analysis=analysis, performance=_performance())

    monkeypatch.setattr(app_module, "match_profile_engineering_candidates", match)

    def fail_product_ai(*_args, **_kwargs):
        raise AssertionError("analyze endpoint must not call product AI")

    monkeypatch.setattr(app_module, "extract_core_product", fail_product_ai)
    response = app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
            "profile_id": profile_id,
            "shared_core_product": _core_product(),
        },
    )
    assert response.status_code == 200
    assert response.json["analysis"]["core_product"] == _core_product()
    assert captured == {"analysis_text": ANALYSIS_TEXT, "profile_id": profile_id}
    assert response.json["analysis"]["engineering_technologies"][0]["engineering_id"] == engineering_id

    repository = get_profile_repository(profile_id)
    expected_r_ids = repository.get_frontiers_for_engineering(engineering_id)
    assert [item["frontier_id"] for item in response.json["analysis"]["frontier_technologies"]] == expected_r_ids


def test_analyze_endpoint_requires_and_revalidates_shared_product(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    app_module = importlib.import_module("backend.app")
    missing = app.test_client().post(
        "/api/documents/analyze",
        json={"document_id": "doc-001", "file_name": "任务书.docx", "analysis_text": ANALYSIS_TEXT},
    )
    assert missing.status_code == 400

    invalid_product = _core_product()
    invalid_product["evidence"] = [{"text": "不存在的产品证据", "section": "assessment_targets"}]

    def fail_if_called(*_args, **_kwargs):
        raise AssertionError("invalid shared product must be rejected before Q AI")

    monkeypatch.setattr(app_module, "match_profile_engineering_candidates", fail_if_called)
    invalid = app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
            "profile_id": "default",
            "shared_core_product": invalid_product,
        },
    )
    assert invalid.status_code == 400
    assert "共享核心产品校验失败" in invalid.json["error"]


def test_q_failure_does_not_invalidate_previously_returned_product(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    app_module = importlib.import_module("backend.app")
    shared_product = _core_product()

    def fail_q(*_args, **_kwargs):
        raise AIAnalysisError("Q阶段失败", _performance())

    monkeypatch.setattr(app_module, "match_profile_engineering_candidates", fail_q)
    response = app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
            "profile_id": "industry",
            "shared_core_product": shared_product,
        },
    )
    assert response.status_code == 502
    assert shared_product == _core_product()
    assert response.json["performance"]["attempt_count"] == 1


def test_unknown_profile_is_rejected_before_q_ai(monkeypatch: pytest.MonkeyPatch) -> None:
    app_module = importlib.import_module("backend.app")

    def fail_if_called(*_args, **_kwargs):
        raise AssertionError("unknown Profile must not call Q AI")

    monkeypatch.setattr(app_module, "match_profile_engineering_candidates", fail_if_called)
    response = app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
            "profile_id": "missing",
            "shared_core_product": _core_product(),
        },
    )
    assert response.status_code == 400
    assert "未知知识视角" in response.json["error"]


def test_ai_health_still_reports_all_profiles_without_external_api(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    for profile_id, version in (
        ("default", "V1.2"),
        ("industry", "V0.8-IQR1.3"),
        ("academic", "2026-NSFC-V1"),
    ):
        response = app.test_client().get(f"/api/ai/health?profile_id={profile_id}")
        assert response.status_code == 200
        assert response.json["profile_id"] == profile_id
        assert response.json["terminology_version"] == version
        assert response.json["analysis_enabled"] is True
