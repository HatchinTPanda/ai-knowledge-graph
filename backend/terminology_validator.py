"""Controlled terminology and mechanical evidence validation."""

from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

from pydantic import ValidationError

try:
    from .ai_models import (
        CoreProduct,
        EngineeringTechnology,
        EngineeringEvidenceItem,
        EngineeringEvidenceSection,
        EVIDENCE_TEXT_MAX_LENGTH,
        EvidenceItem,
        EvidenceSection,
        PRODUCT_EVIDENCE_MAX_LENGTH,
        ProductEvidenceItem,
        RawEngineeringAnalysis,
        RawEngineeringCandidate,
        RawProductAnalysis,
        RejectedCandidate,
        ValidatedEngineeringAnalysis,
        ValidatedProductAnalysis,
    )
    from .terminology_repository import (
        TerminologyRepository,
        get_profile_repository,
    )
except ImportError:  # Direct execution support
    from ai_models import (
        CoreProduct,
        EngineeringTechnology,
        EngineeringEvidenceItem,
        EngineeringEvidenceSection,
        EVIDENCE_TEXT_MAX_LENGTH,
        EvidenceItem,
        EvidenceSection,
        PRODUCT_EVIDENCE_MAX_LENGTH,
        ProductEvidenceItem,
        RawEngineeringAnalysis,
        RawEngineeringCandidate,
        RawProductAnalysis,
        RejectedCandidate,
        ValidatedEngineeringAnalysis,
        ValidatedProductAnalysis,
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
ENGINEERING_ANALYSIS_HEADINGS = {
    EngineeringEvidenceSection.RESEARCH_PURPOSE: "一、研究目的及国内外水平",
    EngineeringEvidenceSection.RESEARCH_CONTENT: "主要研究内容",
    EngineeringEvidenceSection.TECHNICAL_ROUTE: "三、技术路线",
    EngineeringEvidenceSection.ASSESSMENT_TARGETS: "二、拟达到的考核指标及技术经济效益",
}
INVALID_PRODUCT_NAMES = {
    "本项目成果",
    "相关系统",
    "相关产品",
    "技术成果",
    "研究成果",
    "智能平台",
}
RELATION_TYPES_BY_PROFILE = {
    "default": {"research", "apply", "implement", "capability", "support"},
    "industry": {"apply", "involve", "support", "improve"},
    "academic": {
        "discipline_context",
        "discipline_knowledge",
        "research_object",
        "supporting_discipline",
    },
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


def validate_core_product_analysis(
    raw: RawProductAnalysis,
    analysis_text: str,
) -> ValidatedProductAnalysis:
    sections = _split_analysis_sections(analysis_text)
    if raw.core_product is None:
        return ValidatedProductAnalysis(
            core_product=None,
            core_product_issue=None,
        )

    try:
        product = CoreProduct.model_validate(raw.core_product)
        _validate_core_product(product, sections)
    except (ValidationError, TerminologyValidationError) as error:
        return ValidatedProductAnalysis(
            core_product=None,
            core_product_issue=_friendly_validation_reason(error, "核心产品"),
        )
    return ValidatedProductAnalysis(core_product=product, core_product_issue=None)


def validate_shared_core_product(
    product: CoreProduct,
    analysis_text: str,
) -> CoreProduct:
    _validate_core_product(product, _split_analysis_sections(analysis_text))
    return product


def validate_engineering_analysis(
    raw: RawEngineeringAnalysis,
    analysis_text: str,
    catalog: TerminologyCatalog,
) -> ValidatedEngineeringAnalysis:
    sections = _split_engineering_analysis_sections(analysis_text)
    accepted, rejected = _validate_engineering_candidates(
        raw.engineering_candidates,
        catalog.engineering_terms_by_id,
        sections,
        catalog.profile_id,
    )
    return ValidatedEngineeringAnalysis(
        terminology_version=catalog.version,
        engineering_technologies=accepted,
        rejected_candidates=rejected,
        engineering_technology_issue=NO_ENGINEERING_REASON if not accepted else None,
    )


def _validate_core_product(product: CoreProduct, sections: dict[EvidenceSection, str]) -> None:
    if product.full_name in INVALID_PRODUCT_NAMES or product.display_name in INVALID_PRODUCT_NAMES:
        raise TerminologyValidationError("核心产品名称过于模糊")
    _validate_evidence_items(product.evidence, sections)


def _validate_engineering_candidates(
    candidates: list[Any],
    controlled_terms: dict[str, dict[str, Any]],
    sections: dict[EngineeringEvidenceSection, str],
    profile_id: str,
) -> tuple[list[EngineeringTechnology], list[RejectedCandidate]]:
    seen: set[str] = set()
    accepted: list[EngineeringTechnology] = []
    rejected: list[RejectedCandidate] = []
    allowed_relation_types = RELATION_TYPES_BY_PROFILE.get(profile_id)
    if allowed_relation_types is None:
        raise TerminologyValidationError(f"未知Profile关系类型规则：{profile_id}")
    for index, payload in enumerate(candidates, start=1):
        if index > MAX_ENGINEERING_CANDIDATES:
            rejected.append(_rejected(index, "超出3项AI工程专业技术候选上限"))
            continue
        try:
            raw_candidate = RawEngineeringCandidate.model_validate(payload)
            if raw_candidate.engineering_id in seen:
                raise TerminologyValidationError("AI返回重复工程专业技术候选")
            term = controlled_terms.get(raw_candidate.engineering_id)
            if term is None:
                raise TerminologyValidationError("受控工程专业技术ID不存在")
            if raw_candidate.relation_type not in allowed_relation_types:
                raise TerminologyValidationError(
                    f"relation_type不符合当前Profile：{raw_candidate.relation_type}"
                )
            _validate_engineering_evidence_items(raw_candidate.evidence, sections)
            accepted.append(
                EngineeringTechnology(
                    engineering_id=raw_candidate.engineering_id,
                    technology_name=term["name"],
                    category=term["category"],
                    relation_type=raw_candidate.relation_type,
                    relation_reason=raw_candidate.relation_reason,
                    evidence=raw_candidate.evidence,
                )
            )
            seen.add(raw_candidate.engineering_id)
        except (ValidationError, TerminologyValidationError) as error:
            rejected.append(_rejected(index, _friendly_validation_reason(error, "工程专业技术候选")))
    return accepted, rejected


def _rejected(candidate_index: int, reason: str) -> RejectedCandidate:
    return RejectedCandidate(
        category="engineering",
        candidate_index=candidate_index,
        reason=reason,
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
            evidence_limit = PRODUCT_EVIDENCE_MAX_LENGTH if label == "核心产品" else EVIDENCE_TEXT_MAX_LENGTH
            return f"{label}证据超过{evidence_limit}字符上限"
        if error_type == "string_too_long":
            return f"{label}字段超过长度上限"
        if error_type in {"missing", "list_type", "model_type", "dict_type"}:
            return f"{label}缺少必填字段或结构不正确"
        return f"{label}字段不符合约定：{first.get('msg') or '校验失败'}"
    return f"{label}校验失败"


def _validate_evidence_items(
    evidence_items: list[ProductEvidenceItem],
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


def _validate_engineering_evidence_items(
    evidence_items: list[EngineeringEvidenceItem],
    sections: dict[EngineeringEvidenceSection, str],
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
    positions: list[tuple[int, EvidenceSection | None, str]] = []
    for section, heading in ANALYSIS_HEADINGS.items():
        index = analysis_text.find(heading)
        if index >= 0:
            positions.append((index, section, heading))
    research_content_heading = ENGINEERING_ANALYSIS_HEADINGS[
        EngineeringEvidenceSection.RESEARCH_CONTENT
    ]
    research_content_index = analysis_text.find(research_content_heading)
    if research_content_index >= 0:
        positions.append((research_content_index, None, research_content_heading))
    positions.sort(key=lambda item: item[0])
    sections: dict[EvidenceSection, str] = {}
    for index, (start, section, heading) in enumerate(positions):
        content_start = start + len(heading)
        content_end = positions[index + 1][0] if index + 1 < len(positions) else len(analysis_text)
        if section is not None:
            sections[section] = analysis_text[content_start:content_end].strip()
    return sections


def _split_engineering_analysis_sections(
    analysis_text: str,
) -> dict[EngineeringEvidenceSection, str]:
    return _split_sections(analysis_text, ENGINEERING_ANALYSIS_HEADINGS)


def _split_sections(analysis_text: str, headings: dict[Any, str]) -> dict[Any, str]:
    positions: list[tuple[int, Any, str]] = []
    for section, heading in headings.items():
        index = analysis_text.find(heading)
        if index >= 0:
            positions.append((index, section, heading))
    positions.sort(key=lambda item: item[0])
    sections: dict[Any, str] = {}
    for index, (start, section, heading) in enumerate(positions):
        content_start = start + len(heading)
        content_end = positions[index + 1][0] if index + 1 < len(positions) else len(analysis_text)
        sections[section] = analysis_text[content_start:content_end].strip()
    return sections


def format_analysis_sections_for_prompt(analysis_text: str) -> str:
    sections = _split_analysis_sections(analysis_text)
    heading_positions = [
        analysis_text.find(heading) for heading in ENGINEERING_ANALYSIS_HEADINGS.values()
    ]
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


def format_engineering_analysis_sections_for_prompt(analysis_text: str) -> str:
    sections = _split_engineering_analysis_sections(analysis_text)
    heading_positions = [
        analysis_text.find(heading) for heading in ENGINEERING_ANALYSIS_HEADINGS.values()
    ]
    first_heading = min(
        (position for position in heading_positions if position >= 0),
        default=len(analysis_text),
    )
    project_block = analysis_text[:first_heading].strip()
    blocks = ["【project_name｜项目名称】", project_block or "（未识别）"]
    for section in (
        EngineeringEvidenceSection.RESEARCH_PURPOSE,
        EngineeringEvidenceSection.RESEARCH_CONTENT,
        EngineeringEvidenceSection.TECHNICAL_ROUTE,
        EngineeringEvidenceSection.ASSESSMENT_TARGETS,
    ):
        blocks.extend(
            [
                f"【{section.value}｜{ENGINEERING_ANALYSIS_HEADINGS[section]}】",
                sections.get(section, "") or "（该章节未识别到普通段落内容）",
            ]
        )
    return "\n".join(blocks)


def _normalize_whitespace(value: str) -> str:
    return re.sub(r"\s+", "", value.strip())
