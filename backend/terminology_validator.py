"""V0.7 engineering terminology, evidence validation, and match scoring."""

from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

from pydantic import ValidationError

try:
    from .ai_models import (
        CoreProduct,
        EngineeringTechnology,
        EvidenceItem,
        EvidenceSection,
        ImplementationLevel,
        RawAIAnalysis,
        RawEngineeringCandidate,
        RejectedCandidate,
        RelevanceLevel,
        TermFit,
        ValidatedAnalysis,
    )
    from .terminology_repository import (
        TerminologyRepository,
        get_profile_repository,
    )
except ImportError:  # Direct execution support
    from ai_models import (
        CoreProduct,
        EngineeringTechnology,
        EvidenceItem,
        EvidenceSection,
        ImplementationLevel,
        RawAIAnalysis,
        RawEngineeringCandidate,
        RejectedCandidate,
        RelevanceLevel,
        TermFit,
        ValidatedAnalysis,
    )
    from terminology_repository import (
        TerminologyRepository,
        get_profile_repository,
    )


ANALYSIS_HEADINGS = {
    EvidenceSection.ASSESSMENT_TARGETS: "二、拟达到的考核指标及技术经济效益",
    EvidenceSection.TECHNICAL_ROUTE: "三、技术路线",
    EvidenceSection.RESEARCH_PURPOSE: "一、研究目的及国内外水平",
}
INVALID_PRODUCT_NAMES = {
    "本项目成果",
    "相关系统",
    "相关产品",
    "技术成果",
    "研究成果",
    "智能平台",
}
RELEVANCE_POINTS = {
    RelevanceLevel.DIRECT: 40,
    RelevanceLevel.SUPPORTING: 28,
}
EVIDENCE_SECTION_POINTS = {
    EvidenceSection.ASSESSMENT_TARGETS: 30,
    EvidenceSection.TECHNICAL_ROUTE: 27,
    EvidenceSection.RESEARCH_PURPOSE: 20,
}
IMPLEMENTATION_POINTS = {
    ImplementationLevel.CONCRETE: 20,
    ImplementationLevel.GENERIC: 12,
}
TERM_FIT_POINTS = {
    TermFit.EXACT: 10,
    TermFit.BROAD: 6,
}
MAX_ENGINEERING_CANDIDATES = 3
NO_ENGINEERING_REASON = "未找到具有充分原文证据的工程专业技术"


class TerminologyValidationError(ValueError):
    """Raised when model output is not supported by controlled data or evidence."""


class TerminologyCatalog:
    """Profile-specific Q whitelist view used by the controlled AI prompt."""

    def __init__(self, repository: TerminologyRepository | None = None) -> None:
        self.repository = repository or get_profile_repository("default")
        self.version = str(self.repository.metadata.get("terminology_version") or "V1.2")
        self.profile_id = self.repository.profile_id
        self.profile_name = self.repository.profile_name
        self.q_schema = str(self.repository.metadata.get("q_schema") or "engineering_v1")
        self.engineering_terms_by_id = self.repository.engineering_by_id

    @property
    def compact_term_header(self) -> str:
        if self.q_schema == "academic_discipline_v1":
            return "engineering_id｜一级学科｜二级学科"
        return "engineering_id｜category｜name｜basis"

    def compact_engineering_terms(self) -> str:
        lines: list[str] = []
        for term in self.repository.engineering_technologies:
            basis = " ".join(str(term.get("basis") or "").split())
            if self.q_schema == "academic_discipline_v1":
                lines.append(f"{term['engineering_id']}｜{basis}｜{term['name']}")
            else:
                lines.append(
                    f"{term['engineering_id']}｜{term['category']}｜{term['name']}｜{basis}"
                )
        return "\n".join(lines)


@lru_cache(maxsize=8)
def get_terminology_catalog(profile_id: str = "default") -> TerminologyCatalog:
    return TerminologyCatalog(get_profile_repository(profile_id))


def validate_and_score_analysis(
    raw: RawAIAnalysis,
    analysis_text: str,
    catalog: TerminologyCatalog,
) -> ValidatedAnalysis:
    sections = _split_analysis_sections(analysis_text)
    if raw.core_product is None:
        return ValidatedAnalysis(
            terminology_version=catalog.version,
            core_product=None,
            engineering_technologies=[],
            rejected_candidates=[],
            core_product_issue=None,
            engineering_technology_issue=None,
        )

    try:
        product = CoreProduct.model_validate(raw.core_product)
        _validate_core_product(product, sections)
    except (ValidationError, TerminologyValidationError) as error:
        return ValidatedAnalysis(
            terminology_version=catalog.version,
            core_product=None,
            engineering_technologies=[],
            rejected_candidates=[],
            core_product_issue=_friendly_validation_reason(error, "核心产品"),
            engineering_technology_issue=None,
        )

    scored, rejected = _validate_and_score_engineering_candidates(
        raw.engineering_candidates,
        catalog.engineering_terms_by_id,
        sections,
    )
    selected = sorted(scored, key=lambda item: -item.match_score)[:MAX_ENGINEERING_CANDIDATES]
    return ValidatedAnalysis(
        terminology_version=catalog.version,
        core_product=product,
        engineering_technologies=selected,
        rejected_candidates=rejected,
        core_product_issue=None,
        engineering_technology_issue=NO_ENGINEERING_REASON if not selected else None,
    )


def _validate_core_product(product: CoreProduct, sections: dict[EvidenceSection, str]) -> None:
    if product.full_name in INVALID_PRODUCT_NAMES or product.display_name in INVALID_PRODUCT_NAMES:
        raise TerminologyValidationError("核心产品名称过于模糊")
    _validate_evidence_items(product.evidence, sections)


def _validate_and_score_engineering_candidates(
    candidates: list[Any],
    controlled_terms: dict[str, dict[str, Any]],
    sections: dict[EvidenceSection, str],
) -> tuple[list[EngineeringTechnology], list[RejectedCandidate]]:
    seen: set[str] = set()
    scored: list[EngineeringTechnology] = []
    rejected: list[RejectedCandidate] = []
    for index, payload in enumerate(candidates, start=1):
        if index > MAX_ENGINEERING_CANDIDATES:
            rejected.append(_rejected(index, "超出3项AI工程专业技术候选上限"))
            continue
        try:
            raw_candidate = RawEngineeringCandidate.model_validate(payload)
            if raw_candidate.engineering_id in seen:
                raise TerminologyValidationError("AI返回重复工程专业技术候选")
            seen.add(raw_candidate.engineering_id)
            term = controlled_terms.get(raw_candidate.engineering_id)
            if term is None:
                raise TerminologyValidationError("受控工程专业技术ID不存在")
            _validate_evidence_items(raw_candidate.evidence, sections)
            score = _calculate_engineering_score(raw_candidate)
            scored.append(
                EngineeringTechnology(
                    engineering_id=raw_candidate.engineering_id,
                    technology_name=term["name"],
                    category=term["category"],
                    evidence=raw_candidate.evidence,
                    relevance_level=raw_candidate.relevance_level,
                    implementation_level=raw_candidate.implementation_level,
                    term_fit=raw_candidate.term_fit,
                    match_score=score,
                    decision_reason="通过受控ID和原文证据校验，按项目内部匹配评分纳入结果",
                )
            )
        except (ValidationError, TerminologyValidationError) as error:
            rejected.append(_rejected(index, _friendly_validation_reason(error, "工程专业技术候选")))
    return scored, rejected


def _rejected(candidate_index: int, reason: str) -> RejectedCandidate:
    return RejectedCandidate(
        category="engineering",
        candidate_index=candidate_index,
        reason=reason,
    )


def _calculate_engineering_score(candidate: RawEngineeringCandidate) -> int:
    best_evidence_score = max(
        EVIDENCE_SECTION_POINTS[item.section] for item in candidate.evidence
    )
    evidence_score = min(
        30,
        best_evidence_score + (3 if len(candidate.evidence) > 1 else 0),
    )
    return (
        RELEVANCE_POINTS[candidate.relevance_level]
        + evidence_score
        + IMPLEMENTATION_POINTS[candidate.implementation_level]
        + TERM_FIT_POINTS[candidate.term_fit]
    )


def _friendly_validation_reason(error: Exception, label: str) -> str:
    if isinstance(error, TerminologyValidationError):
        return str(error)
    if isinstance(error, ValidationError):
        details = error.errors(include_input=False)
        if not details:
            return f"{label}结构校验失败"
        first = details[0]
        error_type = str(first.get("type") or "")
        location = ".".join(str(item) for item in first.get("loc", ()))
        if error_type == "string_too_long" and "evidence" in location:
            return f"{label}证据超过160字符上限"
        if error_type == "string_too_long":
            return f"{label}字段超过长度上限"
        if error_type in {"missing", "list_type", "model_type", "dict_type"}:
            return f"{label}缺少必填字段或结构不正确"
        return f"{label}字段不符合约定：{first.get('msg') or '校验失败'}"
    return f"{label}校验失败"


def _validate_evidence_items(
    evidence_items: list[EvidenceItem],
    sections: dict[EvidenceSection, str],
) -> None:
    normalized_evidence: set[str] = set()
    for evidence in evidence_items:
        normalized = _normalize_whitespace(evidence.text)
        if normalized in normalized_evidence:
            raise TerminologyValidationError("同一候选返回了重复原文证据")
        normalized_evidence.add(normalized)
        source = sections.get(evidence.section, "")
        if not source:
            raise TerminologyValidationError(f"原文不存在声明的证据章节：{evidence.section.value}")
        if normalized not in _normalize_whitespace(source):
            raise TerminologyValidationError(
                f"原文证据无法在声明章节中精确定位：{evidence.section.value}"
            )


def _split_analysis_sections(analysis_text: str) -> dict[EvidenceSection, str]:
    positions: list[tuple[int, EvidenceSection, str]] = []
    for section, heading in ANALYSIS_HEADINGS.items():
        index = analysis_text.find(heading)
        if index >= 0:
            positions.append((index, section, heading))
    positions.sort(key=lambda item: item[0])
    sections: dict[EvidenceSection, str] = {}
    for index, (start, section, heading) in enumerate(positions):
        content_start = start + len(heading)
        content_end = positions[index + 1][0] if index + 1 < len(positions) else len(analysis_text)
        sections[section] = analysis_text[content_start:content_end].strip()
    return sections


def format_analysis_sections_for_prompt(analysis_text: str) -> str:
    sections = _split_analysis_sections(analysis_text)
    heading_positions = [analysis_text.find(heading) for heading in ANALYSIS_HEADINGS.values()]
    first_heading = min(
        (position for position in heading_positions if position >= 0),
        default=len(analysis_text),
    )
    project_block = analysis_text[:first_heading].strip()
    blocks = ["【project_name｜项目名称】", project_block or "（未识别）"]
    for section in (
        EvidenceSection.ASSESSMENT_TARGETS,
        EvidenceSection.TECHNICAL_ROUTE,
        EvidenceSection.RESEARCH_PURPOSE,
    ):
        blocks.extend(
            [
                f"【{section.value}｜{ANALYSIS_HEADINGS[section]}】",
                sections.get(section, "") or "（该章节未识别到普通段落内容）",
            ]
        )
    return "\n".join(blocks)


def _normalize_whitespace(value: str) -> str:
    return re.sub(r"\s+", "", value.strip())
