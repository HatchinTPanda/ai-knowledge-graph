from __future__ import annotations

import importlib
from types import SimpleNamespace

import pytest
import backend.ai_analyzer as ai_analyzer
from backend.ai_analyzer import SYSTEM_PROMPT, analyze_document, build_user_prompt, get_deepseek_client
from backend.ai_models import AIAnalysisPerformance, AIAnalysisRun, RawAIAnalysis, TokenUsage
from backend.app import app
from backend.terminology_validator import get_terminology_catalog, validate_and_score_analysis


ANALYSIS_TEXT = """项目名称
施工现场物料搬运机器人研发

二、拟达到的考核指标及技术经济效益
研制施工现场物料搬运机器人样机1套。采用机器学习、深度学习、图像识别和模式识别实现物料识别。项目形成基于多模态大模型的人机协作智能制造能力，并建设大数据生态系统与开放共享机制。

三、技术路线
采用多智能体构建及协同技术完成机器人协同控制。

一、研究目的及国内外水平
研究施工机器人智能控制方法。"""


def _core_product() -> dict[str, object]:
    return {
        "full_name": "施工现场物料搬运机器人样机",
        "display_name": "物料搬运机器人",
        "evidence": [
            {
                "text": "研制施工现场物料搬运机器人样机1套。",
                "section": "assessment_targets",
            }
        ],
    }


def _technology(
    technology_name: str,
    sector: str,
    source_evidence: str,
    evidence_section: str = "assessment_targets",
    second_evidence: tuple[str, str] | None = None,
    relevance_level: str = "direct",
    evidence_level: str = "strong",
    implementation_level: str = "concrete",
    term_fit: str = "exact",
    category: str = "key_field",
) -> dict[str, object]:
    evidence = [{"text": source_evidence, "section": evidence_section}]
    if second_evidence:
        evidence.append({"text": second_evidence[0], "section": second_evidence[1]})
    catalog = get_terminology_catalog()
    controlled_terms = catalog.frontier_terms if category == "frontier" else catalog.key_field_terms
    return {
        "term_id": controlled_terms[f"{sector}::{technology_name}"].term_id,
        "evidence": evidence,
        "relevance_level": relevance_level,
        "evidence_level": evidence_level,
        "implementation_level": implementation_level,
        "term_fit": term_fit,
    }


def test_invalid_product_becomes_review_and_candidate_limit_is_local() -> None:
    invalid_product = RawAIAnalysis.model_validate(
        {
            "core_product": {**_core_product(), "full_name": "产" * 31},
            "key_field_candidates": [],
            "frontier_candidates": [],
        }
    )
    invalid_result = validate_and_score_analysis(invalid_product, ANALYSIS_TEXT, get_terminology_catalog())
    assert invalid_result.core_product is None
    assert invalid_result.core_product_issue == "核心产品字段超过长度上限"

    repeated = _technology(
        "机器学习",
        "人工智能",
        "采用机器学习、深度学习、图像识别和模式识别实现物料识别。",
    )
    raw = RawAIAnalysis.model_validate(
        {
            "core_product": _core_product(),
            "key_field_candidates": [repeated] * 7,
            "frontier_candidates": [],
        }
    )
    validated = validate_and_score_analysis(raw, ANALYSIS_TEXT, get_terminology_catalog())
    assert len(validated.key_field_technologies) == 1
    assert len(validated.rejected_candidates) == 6
    assert validated.rejected_candidates[-1].reason == "超出6项AI候选上限"


def test_null_product_discards_technology_candidates_without_failure() -> None:
    raw = RawAIAnalysis.model_validate(
        {
            "core_product": None,
            "key_field_candidates": [
                _technology("机器学习", "人工智能", "采用机器学习实现物料识别。")
            ],
            "frontier_candidates": [],
        }
    )
    validated = validate_and_score_analysis(raw, ANALYSIS_TEXT, get_terminology_catalog())
    assert validated.core_product is None
    assert validated.key_field_technologies == []
    assert validated.rejected_candidates == []


def test_catalog_keeps_cross_sector_same_name_records() -> None:
    catalog = get_terminology_catalog()
    assert len(catalog.key_field_terms) == 192
    assert len(catalog.frontier_terms) == 37
    assert "人工智能::机器学习" in catalog.key_field_terms
    assert "元宇宙::机器学习" in catalog.key_field_terms
    assert catalog.key_field_terms["人工智能::机器学习"].term_id.startswith("K")
    assert catalog.frontier_terms_by_id["F001"].term_id == "F001"


def test_key_field_scoring_selects_three_and_keeps_overflow() -> None:
    evidence = "采用机器学习、深度学习、图像识别和模式识别实现物料识别。"
    raw = RawAIAnalysis.model_validate(
        {
            "core_product": _core_product(),
            "key_field_candidates": [
                _technology("机器学习", "人工智能", evidence),
                _technology("深度学习", "人工智能", evidence),
                _technology("图像识别", "人工智能", evidence, implementation_level="generic"),
                _technology(
                    "模式识别",
                    "人工智能",
                    evidence,
                    relevance_level="supporting",
                    implementation_level="generic",
                ),
            ],
            "frontier_candidates": [],
        }
    )
    validated = validate_and_score_analysis(raw, ANALYSIS_TEXT, get_terminology_catalog())
    assert len(validated.key_field_technologies) == 3
    assert len(validated.review_candidates.key_field_technologies) == 1
    assert all(item.match_score >= 7 for item in validated.key_field_technologies)
    assert "超出3项入图上限" in validated.review_candidates.key_field_technologies[0].decision_reason


def test_frontier_uses_stricter_threshold_and_two_item_limit() -> None:
    evidence_one = "项目形成基于多模态大模型的人机协作智能制造能力，并建设大数据生态系统与开放共享机制。"
    evidence_two = "采用多智能体构建及协同技术完成机器人协同控制。"
    raw = RawAIAnalysis.model_validate(
        {
            "core_product": _core_product(),
            "key_field_candidates": [],
            "frontier_candidates": [
                _technology("基于多模态大模型的人机协作智能制造", "数智化", evidence_one, category="frontier"),
                _technology(
                    "大数据生态系统与开放共享机制",
                    "数智化",
                    evidence_one,
                    evidence_level="moderate",
                    implementation_level="generic",
                    category="frontier",
                ),
                _technology(
                    "多智能体构建及协同技术",
                    "数智化",
                    evidence_two,
                    evidence_section="technical_route",
                    relevance_level="supporting",
                    evidence_level="moderate",
                    implementation_level="generic",
                    category="frontier",
                ),
            ],
        }
    )
    validated = validate_and_score_analysis(raw, ANALYSIS_TEXT, get_terminology_catalog())
    assert len(validated.frontier_technologies) == 2
    assert len(validated.review_candidates.frontier_technologies) == 1
    assert validated.review_candidates.frontier_technologies[0].match_score == 7


def test_missing_or_wrong_section_evidence_is_rejected() -> None:
    raw = RawAIAnalysis.model_validate(
        {
            "core_product": _core_product(),
            "key_field_candidates": [
                _technology("机器学习", "人工智能", "任务书中不存在的证据")
            ],
            "frontier_candidates": [],
        }
    )
    validated = validate_and_score_analysis(raw, ANALYSIS_TEXT, get_terminology_catalog())
    assert validated.key_field_technologies == []
    assert len(validated.rejected_candidates) == 1
    assert "精确定位" in validated.rejected_candidates[0].reason


def test_frontier_without_exact_term_requires_two_distinct_evidence_items() -> None:
    analysis_text = """项目名称
低空物流系统研发

二、拟达到的考核指标及技术经济效益
形成低空飞行器与地面运输装备联合调度能力。

三、技术路线
构建飞行器和地面车辆协同运行的物流控制方法。

一、研究目的及国内外水平
提升复杂场景物流运输效率。"""
    one_evidence = RawAIAnalysis.model_validate(
        {
            "core_product": {
                "full_name": "低空物流协同调度系统",
                "display_name": "低空物流调度系统",
                "evidence": [
                    {
                        "text": "形成低空飞行器与地面运输装备联合调度能力。",
                        "section": "assessment_targets",
                    }
                ],
            },
            "key_field_candidates": [],
            "frontier_candidates": [
                _technology(
                    "智能地空协同的低空交通与物流",
                    "数智化",
                    "构建飞行器和地面车辆协同运行的物流控制方法。",
                    evidence_section="technical_route",
                    category="frontier",
                )
            ],
        }
    )
    one_result = validate_and_score_analysis(one_evidence, analysis_text, get_terminology_catalog())
    assert one_result.frontier_technologies == []
    assert len(one_result.rejected_candidates) == 1
    assert "两条不同证据" in one_result.rejected_candidates[0].reason

    two_evidence_payload = one_evidence.model_dump(mode="json")
    two_evidence_payload["frontier_candidates"][0]["evidence"].append(
        {
            "text": "形成低空飞行器与地面运输装备联合调度能力。",
            "section": "assessment_targets",
        }
    )
    two_evidence = RawAIAnalysis.model_validate(two_evidence_payload)
    validated = validate_and_score_analysis(two_evidence, analysis_text, get_terminology_catalog())
    assert len(validated.frontier_technologies) == 1


def test_prompt_is_compact_and_contains_both_controlled_libraries() -> None:
    catalog = get_terminology_catalog()
    prompt = build_user_prompt(ANALYSIS_TEXT, catalog)
    assert len(SYSTEM_PROMPT) < 3_000
    assert "｜人工智能｜机器学习" in prompt
    assert "｜元宇宙｜机器学习" in prompt
    assert "｜数智化｜多智能体构建及协同技术" in prompt
    assert "【assessment_targets｜二、拟达到的考核指标及技术经济效益】" in prompt
    assert "每项技术只返回term_id" in SYSTEM_PROMPT


def test_analyzer_accepts_injected_fake_client_without_real_api_call() -> None:
    payload = {
        "core_product": _core_product(),
        "key_field_candidates": [],
        "frontier_candidates": [],
    }
    captured: dict[str, object] = {}

    def create(**kwargs: object) -> SimpleNamespace:
        captured.update(kwargs)
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=__import__("json").dumps(payload, ensure_ascii=False)))],
            usage=SimpleNamespace(
                prompt_tokens=800,
                completion_tokens=120,
                prompt_cache_hit_tokens=600,
                prompt_cache_miss_tokens=200,
            ),
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    result = analyze_document(ANALYSIS_TEXT, catalog=get_terminology_catalog(), client=client)
    assert result.analysis.core_product is not None
    assert result.analysis.core_product.display_name == "物料搬运机器人"
    assert result.performance.attempt_count == 1
    assert result.performance.retried is False
    assert result.performance.token_usage.prompt_tokens == 800
    assert result.performance.token_usage.completion_tokens == 120
    assert result.performance.token_usage.cache_hit_tokens == 600
    assert result.performance.token_usage.cache_miss_tokens == 200
    assert result.performance.total_elapsed_ms >= result.performance.api_elapsed_ms
    assert captured["model"] == "deepseek-v4-flash"
    assert captured["response_format"] == {"type": "json_object"}
    assert captured["max_tokens"] == 4096
    assert captured["temperature"] == 0.1
    assert captured["extra_body"] == {"thinking": {"type": "disabled"}}


def test_local_candidate_error_is_rejected_without_api_retry() -> None:
    payload = {
        "core_product": _core_product(),
        "key_field_candidates": [
            {
                "term_id": "K999",
                "evidence": [{"text": "研究施工机器人智能控制方法。", "section": "research_purpose"}],
                "relevance_level": "direct",
                "evidence_level": "moderate",
                "implementation_level": "generic",
                "term_fit": "broad",
            }
        ],
        "frontier_candidates": [],
    }
    call_count = 0

    def create(**_kwargs: object) -> SimpleNamespace:
        nonlocal call_count
        call_count += 1
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=__import__("json").dumps(payload, ensure_ascii=False)))],
            usage=None,
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    result = analyze_document(ANALYSIS_TEXT, catalog=get_terminology_catalog(), client=client)
    assert call_count == 1
    assert result.performance.retried is False
    assert result.analysis.core_product is not None
    assert result.analysis.key_field_technologies == []
    assert len(result.analysis.rejected_candidates) == 1
    assert result.analysis.rejected_candidates[0].reason == "受控技术ID不存在"


def test_invalid_core_product_becomes_review_without_api_retry() -> None:
    payload = {
        "core_product": {
            **_core_product(),
            "evidence": [{"text": "形成" + "很长的证据" * 50, "section": "assessment_targets"}],
        },
        "key_field_candidates": [],
        "frontier_candidates": [],
    }
    call_count = 0

    def create(**_kwargs: object) -> SimpleNamespace:
        nonlocal call_count
        call_count += 1
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=__import__("json").dumps(payload, ensure_ascii=False)))],
            usage=None,
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    result = analyze_document(ANALYSIS_TEXT, catalog=get_terminology_catalog(), client=client)
    assert call_count == 1
    assert result.performance.retried is False
    assert result.analysis.core_product is None
    assert result.analysis.core_product_issue == "核心产品证据超过200字符上限"


def test_analyzer_records_retry_and_accumulates_usage() -> None:
    valid_payload = {
        "core_product": _core_product(),
        "key_field_candidates": [],
        "frontier_candidates": [],
    }
    call_count = 0

    def create(**_kwargs: object) -> SimpleNamespace:
        nonlocal call_count
        call_count += 1
        content = "not-json" if call_count == 1 else __import__("json").dumps(valid_payload, ensure_ascii=False)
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
    result = analyze_document(ANALYSIS_TEXT, catalog=get_terminology_catalog(), client=client)
    assert call_count == 2
    assert result.performance.attempt_count == 2
    assert result.performance.retried is True
    assert result.performance.token_usage.prompt_tokens == 1000
    assert result.performance.token_usage.completion_tokens == 100
    assert result.performance.token_usage.cache_hit_tokens == 600
    assert result.performance.token_usage.cache_miss_tokens == 400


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


def test_analyze_endpoint_reports_partial_success(monkeypatch: pytest.MonkeyPatch) -> None:
    app_module = importlib.import_module("backend.app")
    raw = RawAIAnalysis.model_validate(
        {
            "core_product": _core_product(),
            "key_field_candidates": [{"term_id": "K999"}],
            "frontier_candidates": [],
        }
    )
    analysis = validate_and_score_analysis(raw, ANALYSIS_TEXT, get_terminology_catalog())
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
    monkeypatch.setattr(app_module, "analyze_document", lambda *_args, **_kwargs: analysis_run)
    response = app_module.app.test_client().post(
        "/api/documents/analyze",
        json={"document_id": "doc-001", "file_name": "任务书.docx", "analysis_text": ANALYSIS_TEXT},
    )
    assert response.status_code == 200
    assert response.json["status"] == "partial_success"
    assert response.json["analysis"]["rejected_candidates"][0]["reason"]
    assert "term_id" not in response.get_data(as_text=True)


def test_ai_health_does_not_call_external_api(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = app.test_client()
    response = client.get("/api/ai/health")
    assert response.status_code == 200
    assert response.json == {
        "status": "not_ready",
        "api_key_configured": False,
        "model": "deepseek-v4-flash",
        "terminology_loaded": True,
        "terminology_version": "V0.3",
    }


def test_analyze_endpoint_requires_key_before_calling_deepseek(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = app.test_client()
    response = client.post(
        "/api/documents/analyze",
        json={"document_id": "doc-001", "file_name": "任务书.docx", "analysis_text": ANALYSIS_TEXT},
    )
    assert response.status_code == 503
    assert response.json["status"] == "error"
