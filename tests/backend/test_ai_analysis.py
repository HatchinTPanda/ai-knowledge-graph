from __future__ import annotations

import importlib
import json
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

import backend.ai_analyzer as ai_analyzer
from backend.ai_analyzer import (
    SYSTEM_PROMPT,
    analyze_document,
    build_user_prompt,
    get_deepseek_client,
)
from backend.ai_models import (
    AIAnalysisPerformance,
    AIAnalysisRun,
    RawAIAnalysis,
    RawEngineeringCandidate,
    TokenUsage,
)
from backend.app import app
from backend.terminology_validator import (
    get_terminology_catalog,
    validate_and_score_analysis,
)


ANALYSIS_TEXT = """项目名称
建筑智能辅助设计系统研发

二、拟达到的考核指标及技术经济效益
开发建筑智能辅助设计系统1套。系统利用人工智能模型生成并优化建筑设计方案。

三、技术路线
集成人工智能模型和参数化设计模块，开展方案生成、校核与测试。

一、研究目的及国内外水平
研究面向建筑设计的智能辅助设计方法。"""

EVIDENCE_BY_SECTION = {
    "assessment_targets": "系统利用人工智能模型生成并优化建筑设计方案。",
    "technical_route": "集成人工智能模型和参数化设计模块，开展方案生成、校核与测试。",
    "research_purpose": "研究面向建筑设计的智能辅助设计方法。",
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
    relevance_level: str = "direct",
    implementation_level: str = "concrete",
    term_fit: str = "exact",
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
        "evidence": evidence,
        "relevance_level": relevance_level,
        "implementation_level": implementation_level,
        "term_fit": term_fit,
    }


def _validate(engineering_candidates: list[object]):
    raw = RawAIAnalysis.model_validate(
        {
            "core_product": _core_product(),
            "engineering_candidates": engineering_candidates,
        }
    )
    return validate_and_score_analysis(raw, ANALYSIS_TEXT, get_terminology_catalog())


def test_prompt_uses_p001_to_p030_and_does_not_request_frontier_analysis() -> None:
    prompt = build_user_prompt(ANALYSIS_TEXT, get_terminology_catalog())

    for index in range(1, 31):
        assert f"P{index:03d}｜" in prompt
    assert "P004｜数智化｜智能辅助设计｜" in prompt
    assert "共性前沿技术受控词表" not in prompt
    assert "frontier_candidates" not in SYSTEM_PROMPT
    assert "evidence_level" not in SYSTEM_PROMPT
    assert "engineering_candidates" in SYSTEM_PROMPT
    assert "【assessment_targets｜二、拟达到的考核指标及技术经济效益】" in prompt


def test_valid_p_is_filled_from_v11_and_scored_to_100() -> None:
    validated = _validate([_engineering()])

    assert validated.core_product is not None
    assert validated.core_product.display_name == "智能辅助设计系统"
    assert validated.engineering_technology_issue is None
    assert len(validated.engineering_technologies) == 1
    technology = validated.engineering_technologies[0]
    assert technology.engineering_id == "P004"
    assert technology.technology_name == "智能辅助设计"
    assert technology.category == "数智化"
    assert technology.relevance_level.value == "direct"
    assert technology.implementation_level.value == "concrete"
    assert technology.term_fit.value == "exact"
    assert technology.match_score == 100
    assert "项目内部匹配评分" in technology.decision_reason


def test_unknown_id_and_unlocatable_evidence_are_rejected() -> None:
    unknown = _validate([_engineering("P999")])
    assert unknown.engineering_technologies == []
    assert unknown.rejected_candidates[0].reason == "受控工程专业技术ID不存在"
    assert unknown.engineering_technology_issue == "未找到具有充分原文证据的工程专业技术"

    invalid_evidence = _engineering()
    invalid_evidence["evidence"] = [
        {"text": "任务书中不存在的证据", "section": "technical_route"}
    ]
    missing = _validate([invalid_evidence])
    assert missing.engineering_technologies == []
    assert "精确定位" in missing.rejected_candidates[0].reason


def test_engineering_evidence_over_160_characters_is_rejected() -> None:
    candidate = _engineering()
    candidate["evidence"] = [
        {"text": "证" * 161, "section": "assessment_targets"}
    ]

    with pytest.raises(ValidationError):
        RawEngineeringCandidate.model_validate(candidate)


@pytest.mark.parametrize(
    ("section", "expected_score"),
    [
        ("assessment_targets", 100),
        ("technical_route", 97),
        ("research_purpose", 90),
    ],
)
def test_evidence_score_comes_from_verified_section(
    section: str, expected_score: int
) -> None:
    result = _validate([_engineering(evidence_section=section)])

    assert result.engineering_technologies[0].match_score == expected_score


def test_second_distinct_evidence_adds_three_points_with_30_point_cap() -> None:
    result = _validate(
        [
            _engineering(
                evidence_section="research_purpose",
                second_evidence_section="technical_route",
            )
        ]
    )

    assert result.engineering_technologies[0].match_score == 100


def test_total_score_uses_relevance_implementation_and_term_fit_labels() -> None:
    result = _validate(
        [
            _engineering(
                evidence_section="research_purpose",
                relevance_level="supporting",
                implementation_level="generic",
                term_fit="broad",
            )
        ]
    )

    assert result.engineering_technologies[0].match_score == 66


def test_results_are_score_sorted_and_limited_to_three_candidates() -> None:
    result = _validate(
        [
            _engineering(
                "P001",
                evidence_section="research_purpose",
                relevance_level="supporting",
                implementation_level="generic",
                term_fit="broad",
            ),
            _engineering("P004", evidence_section="technical_route"),
            _engineering("P002", evidence_section="assessment_targets"),
            _engineering("P003", evidence_section="research_purpose"),
        ]
    )

    assert [item.engineering_id for item in result.engineering_technologies] == [
        "P002",
        "P004",
        "P001",
    ]
    assert len(result.engineering_technologies) == 3
    assert result.rejected_candidates[-1].reason == "超出3项AI工程专业技术候选上限"


def test_duplicate_p_is_rejected_and_empty_p_is_allowed() -> None:
    duplicate = _validate([_engineering(), _engineering()])
    assert len(duplicate.engineering_technologies) == 1
    assert duplicate.rejected_candidates[0].reason == "AI返回重复工程专业技术候选"

    empty = _validate([])
    assert empty.core_product is not None
    assert empty.engineering_technologies == []
    assert empty.engineering_technology_issue == "未找到具有充分原文证据的工程专业技术"


def test_core_product_original_validation_still_applies() -> None:
    invalid_product = RawAIAnalysis.model_validate(
        {
            "core_product": {**_core_product(), "full_name": "产" * 31},
            "engineering_candidates": [],
        }
    )
    invalid_result = validate_and_score_analysis(
        invalid_product, ANALYSIS_TEXT, get_terminology_catalog()
    )
    assert invalid_result.core_product is None
    assert invalid_result.core_product_issue == "核心产品字段超过长度上限"

    no_product = RawAIAnalysis.model_validate(
        {"core_product": None, "engineering_candidates": [_engineering()]}
    )
    no_product_result = validate_and_score_analysis(
        no_product, ANALYSIS_TEXT, get_terminology_catalog()
    )
    assert no_product_result.core_product is None
    assert no_product_result.engineering_technologies == []
    assert no_product_result.frontier_technologies == []
    assert no_product_result.engineering_frontier_mappings == []


def test_analyzer_accepts_v07_payload_without_real_api_call() -> None:
    payload = {
        "core_product": _core_product(),
        "engineering_candidates": [_engineering()],
    }
    captured: dict[str, object] = {}

    def create(**kwargs: object) -> SimpleNamespace:
        captured.update(kwargs)
        return SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(
                        content=json.dumps(payload, ensure_ascii=False)
                    )
                )
            ],
            usage=SimpleNamespace(
                prompt_tokens=800,
                completion_tokens=120,
                prompt_cache_hit_tokens=600,
                prompt_cache_miss_tokens=200,
            ),
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    result = analyze_document(
        ANALYSIS_TEXT,
        catalog=get_terminology_catalog(),
        client=client,
    )
    assert result.analysis.core_product is not None
    assert result.analysis.engineering_technologies[0].engineering_id == "P004"
    assert result.performance.attempt_count == 1
    assert result.performance.token_usage.prompt_tokens == 800
    assert captured["response_format"] == {"type": "json_object"}
    assert captured["extra_body"] == {"thinking": {"type": "disabled"}}


def test_local_candidate_error_is_rejected_without_api_retry() -> None:
    payload = {
        "core_product": _core_product(),
        "engineering_candidates": [_engineering("P999")],
    }
    call_count = 0

    def create(**_kwargs: object) -> SimpleNamespace:
        nonlocal call_count
        call_count += 1
        return SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(content=json.dumps(payload, ensure_ascii=False))
                )
            ],
            usage=None,
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    result = analyze_document(
        ANALYSIS_TEXT,
        catalog=get_terminology_catalog(),
        client=client,
    )
    assert call_count == 1
    assert result.performance.retried is False
    assert result.analysis.engineering_technologies == []
    assert result.analysis.rejected_candidates[0].reason == "受控工程专业技术ID不存在"


def test_analyzer_records_retry_and_accumulates_usage() -> None:
    valid_payload = {"core_product": _core_product(), "engineering_candidates": []}
    call_count = 0

    def create(**_kwargs: object) -> SimpleNamespace:
        nonlocal call_count
        call_count += 1
        content = "not-json" if call_count == 1 else json.dumps(valid_payload, ensure_ascii=False)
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
    result = analyze_document(
        ANALYSIS_TEXT,
        catalog=get_terminology_catalog(),
        client=client,
    )
    assert call_count == 2
    assert result.performance.retried is True
    assert result.performance.token_usage.prompt_tokens == 1000
    assert result.performance.token_usage.completion_tokens == 100


def test_deepseek_client_is_reused(monkeypatch: pytest.MonkeyPatch) -> None:
    created_clients: list[SimpleNamespace] = []

    def create_client(**_kwargs: object) -> SimpleNamespace:
        instance = SimpleNamespace()
        created_clients.append(instance)
        return instance

    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    monkeypatch.setattr(ai_analyzer, "_shared_client", None)
    monkeypatch.setattr(ai_analyzer, "OpenAI", create_client)
    first = get_deepseek_client()
    second = get_deepseek_client()
    assert first is second
    assert len(created_clients) == 1


@pytest.mark.parametrize("profile_fields", [{}, {"profile_id": "default"}])
def test_analyze_endpoint_adds_deterministic_frontiers_for_p004(
    monkeypatch: pytest.MonkeyPatch,
    profile_fields: dict[str, str],
) -> None:
    app_module = importlib.import_module("backend.app")
    analysis_run = AIAnalysisRun(
        analysis=_validate([_engineering("P004")]),
        performance=AIAnalysisPerformance(
            total_elapsed_ms=1,
            api_elapsed_ms=0.5,
            validation_elapsed_ms=0.2,
            attempt_count=1,
            retried=False,
            token_usage=TokenUsage(),
        ),
    )
    monkeypatch.setattr(
        app_module,
        "analyze_document",
        lambda *_args, **_kwargs: analysis_run,
    )

    response = app_module.app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
            **profile_fields,
        },
    )

    assert response.status_code == 200
    assert response.json["profile_id"] == "default"
    assert response.json["profile_name"] == "工程实践视角"
    assert response.json["profile_version"] == "V1.2"
    analysis = response.json["analysis"]
    assert [item["frontier_id"] for item in analysis["frontier_technologies"]] == [
        "Q007",
        "Q013",
        "Q018",
    ]
    assert set(analysis["frontier_technologies"][0]) == {
        "frontier_id",
        "name",
        "category",
        "reference_scenario",
        "authority_score",
        "source",
    }
    assert analysis["engineering_frontier_mappings"] == [
        {"mapping_id": "M0016", "engineering_id": "P004", "frontier_id": "Q007"},
        {"mapping_id": "M0017", "engineering_id": "P004", "frontier_id": "Q013"},
        {"mapping_id": "M0019", "engineering_id": "P004", "frontier_id": "Q018"},
    ]


def test_deterministic_mapping_handles_p001_shared_q_and_empty_p() -> None:
    app_module = importlib.import_module("backend.app")

    p001 = app_module._resolve_analysis_frontiers(_validate([_engineering("P001")]))
    assert [item.frontier_id for item in p001.frontier_technologies] == [
        "Q011",
        "Q012",
    ]

    shared = app_module._resolve_analysis_frontiers(
        _validate([_engineering("P004"), _engineering("P005")])
    )
    assert [item.frontier_id for item in shared.frontier_technologies].count("Q018") == 1
    assert [
        (mapping.engineering_id, mapping.frontier_id)
        for mapping in shared.engineering_frontier_mappings
        if mapping.frontier_id == "Q018"
    ] == [("P004", "Q018"), ("P005", "Q018")]

    empty = app_module._resolve_analysis_frontiers(_validate([]))
    assert empty.frontier_technologies == []
    assert empty.engineering_frontier_mappings == []


def test_analyze_endpoint_reports_partial_success(monkeypatch: pytest.MonkeyPatch) -> None:
    app_module = importlib.import_module("backend.app")
    analysis = _validate([_engineering("P999")])
    analysis_run = AIAnalysisRun(
        analysis=analysis,
        performance=AIAnalysisPerformance(
            total_elapsed_ms=1,
            api_elapsed_ms=0.5,
            validation_elapsed_ms=0.2,
            attempt_count=1,
            retried=False,
            token_usage=TokenUsage(),
        ),
    )
    monkeypatch.setattr(
        app_module,
        "analyze_document",
        lambda *_args, **_kwargs: analysis_run,
    )
    response = app_module.app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
        },
    )
    assert response.status_code == 200
    assert response.json["status"] == "partial_success"
    assert response.json["analysis"]["engineering_technologies"] == []
    assert response.json["analysis"]["frontier_technologies"] == []
    assert response.json["analysis"]["engineering_frontier_mappings"] == []
    assert response.json["analysis"]["rejected_candidates"][0]["reason"]


def test_ai_health_uses_v12_without_external_api(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    response = app.test_client().get("/api/ai/health")
    assert response.status_code == 200
    assert response.json == {
        "status": "not_ready",
        "api_key_configured": False,
        "model": "deepseek-v4-flash",
        "terminology_loaded": True,
        "terminology_version": "V1.2",
        "profile_id": "default",
        "profile_name": "工程实践视角",
        "analysis_enabled": True,
    }


@pytest.mark.parametrize(
    ("profile_id", "profile_name", "terminology_version"),
    [
        ("industry", "行业技术视角", "V0.8-IQR1.3"),
        ("academic", "学术研究视角", "2026-NSFC-V1"),
    ],
)
def test_ai_health_reports_nondefault_profiles_ready_for_controlled_analysis(
    monkeypatch: pytest.MonkeyPatch,
    profile_id: str,
    profile_name: str,
    terminology_version: str,
) -> None:
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    response = app.test_client().get(f"/api/ai/health?profile_id={profile_id}")
    assert response.status_code == 200
    assert response.json["terminology_loaded"] is True
    assert response.json["terminology_version"] == terminology_version
    assert response.json["profile_id"] == profile_id
    assert response.json["profile_name"] == profile_name
    assert response.json["analysis_enabled"] is True


@pytest.mark.parametrize(
    ("profile_id", "expected_status", "expected_error"),
    [
        ("missing", 400, "未知知识视角"),
    ],
)
def test_analyze_endpoint_rejects_unknown_profiles_without_ai(
    monkeypatch: pytest.MonkeyPatch,
    profile_id: str,
    expected_status: int,
    expected_error: str,
) -> None:
    app_module = importlib.import_module("backend.app")

    def fail_if_called(*_args, **_kwargs):
        raise AssertionError("未知Profile不得调用AI")

    monkeypatch.setattr(app_module, "analyze_document", fail_if_called)
    response = app_module.app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
            "profile_id": profile_id,
        },
    )

    assert response.status_code == expected_status
    assert expected_error in response.json["error"]
    assert response.json["profile_id"] == profile_id


def test_analyze_endpoint_requires_key_before_calling_deepseek(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    response = app.test_client().post(
        "/api/documents/analyze",
        json={
            "document_id": "doc-001",
            "file_name": "任务书.docx",
            "analysis_text": ANALYSIS_TEXT,
        },
    )
    assert response.status_code == 503
    assert response.json["status"] == "error"
