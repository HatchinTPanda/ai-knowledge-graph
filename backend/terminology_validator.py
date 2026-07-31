"""Exact terminology, evidence, scoring, and publication selection for V0.5B."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Iterable

from pydantic import ValidationError

try:
    from .ai_models import (
        CoreProduct,
        EvidenceLevel,
        EvidenceItem,
        EvidenceSection,
        ImplementationLevel,
        RawAIAnalysis,
        RawTechnologyCandidate,
        RejectedCandidate,
        RelevanceLevel,
        ReviewCandidates,
        ScoredTechnology,
        TechnologyCandidate,
        TermFit,
        ValidatedAnalysis,
    )
except ImportError:  # Direct execution support
    from ai_models import (
        CoreProduct,
        EvidenceLevel,
        EvidenceItem,
        EvidenceSection,
        ImplementationLevel,
        RawAIAnalysis,
        RawTechnologyCandidate,
        RejectedCandidate,
        RelevanceLevel,
        ReviewCandidates,
        ScoredTechnology,
        TechnologyCandidate,
        TermFit,
        ValidatedAnalysis,
    )


DEFAULT_TERMINOLOGY_PATH = (
    Path(__file__).resolve().parents[1] / "data" / "terminology" / "ai_read_view_v0_3.json"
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
    RelevanceLevel.DIRECT: 3,
    RelevanceLevel.SUPPORTING: 2,
}
EVIDENCE_POINTS = {
    EvidenceLevel.STRONG: 3,
    EvidenceLevel.MODERATE: 2,
}
IMPLEMENTATION_POINTS = {
    ImplementationLevel.CONCRETE: 2,
    ImplementationLevel.GENERIC: 1,
}
TERM_FIT_POINTS = {
    TermFit.EXACT: 2,
    TermFit.BROAD: 1,
}
SECTION_PRIORITY = {
    EvidenceSection.ASSESSMENT_TARGETS: 0,
    EvidenceSection.TECHNICAL_ROUTE: 1,
    EvidenceSection.RESEARCH_PURPOSE: 2,
}


class TerminologyValidationError(ValueError):
    """Raised when model output is not supported by controlled data or source evidence."""


@dataclass(frozen=True)
class ControlledTerm:
    term_id: str
    number: str
    sector: str
    technology_name: str

    @property
    def key(self) -> str:
        return f"{self.sector}::{self.technology_name}"


class TerminologyCatalog:
    def __init__(self, source_path: Path = DEFAULT_TERMINOLOGY_PATH) -> None:
        self.source_path = Path(source_path)
        payload = json.loads(self.source_path.read_text(encoding="utf-8"))
        metadata = payload.get("metadata", {})
        self.version = str(metadata.get("version") or "V0.3")
        self.key_field_terms, self.key_field_terms_by_id = self._load_terms(
            payload.get("key_field_technologies"), "关键领域技术", "K"
        )
        self.frontier_terms, self.frontier_terms_by_id = self._load_terms(
            payload.get("frontier_technologies"), "共性前沿技术", "F"
        )

    @staticmethod
    def _load_terms(
        records: object,
        label: str,
        prefix: str,
    ) -> tuple[dict[str, ControlledTerm], dict[str, ControlledTerm]]:
        if not isinstance(records, list) or not records:
            raise TerminologyValidationError(f"{label}受控词表为空或结构无效")
        terms: dict[str, ControlledTerm] = {}
        terms_by_id: dict[str, ControlledTerm] = {}
        for index, record in enumerate(records, start=1):
            if not isinstance(record, dict):
                raise TerminologyValidationError(f"{label}包含无效记录")
            term = ControlledTerm(
                term_id=f"{prefix}{index:03d}",
                number=str(record.get("number") or "").strip(),
                sector=str(record.get("sector") or "").strip(),
                technology_name=str(record.get("technology_name") or "").strip(),
            )
            if not term.number or not term.sector or not term.technology_name:
                raise TerminologyValidationError(f"{label}包含缺失字段的记录")
            if term.key in terms:
                raise TerminologyValidationError(f"{label}存在重复键：{term.key}")
            terms[term.key] = term
            terms_by_id[term.term_id] = term
        return terms, terms_by_id

    def compact_key_field_terms(self) -> str:
        return _compact_terms(self.key_field_terms.values())

    def compact_frontier_terms(self) -> str:
        return _compact_terms(self.frontier_terms.values())


@lru_cache(maxsize=1)
def get_terminology_catalog() -> TerminologyCatalog:
    return TerminologyCatalog()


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
            key_field_technologies=[],
            frontier_technologies=[],
            review_candidates=ReviewCandidates(),
            rejected_candidates=[],
            core_product_issue=None,
        )

    try:
        product = CoreProduct.model_validate(raw.core_product)
        _validate_core_product(product, sections)
    except (ValidationError, TerminologyValidationError) as error:
        return ValidatedAnalysis(
            terminology_version=catalog.version,
            core_product=None,
            key_field_technologies=[],
            frontier_technologies=[],
            review_candidates=ReviewCandidates(),
            rejected_candidates=[],
            core_product_issue=_friendly_validation_reason(error, "核心产品"),
        )

    key_scored, key_rejected = _validate_and_score_candidates(
        raw.key_field_candidates,
        catalog.key_field_terms_by_id,
        sections,
        category="key_field",
        limit=6,
    )
    frontier_scored, frontier_rejected = _validate_and_score_candidates(
        raw.frontier_candidates,
        catalog.frontier_terms_by_id,
        sections,
        category="frontier",
        limit=3,
    )

    key_graph, key_review = _select_key_field_terms(key_scored)
    frontier_graph, frontier_review = _select_frontier_terms(frontier_scored)
    return ValidatedAnalysis(
        terminology_version=catalog.version,
        core_product=product,
        key_field_technologies=key_graph,
        frontier_technologies=frontier_graph,
        review_candidates=ReviewCandidates(
            key_field_technologies=key_review,
            frontier_technologies=frontier_review,
        ),
        rejected_candidates=key_rejected + frontier_rejected,
        core_product_issue=None,
    )


def _validate_core_product(product: CoreProduct, sections: dict[EvidenceSection, str]) -> None:
    if product.full_name in INVALID_PRODUCT_NAMES or product.display_name in INVALID_PRODUCT_NAMES:
        raise TerminologyValidationError("核心产品名称过于模糊")
    _validate_evidence_items(product.evidence, sections)


def _validate_and_score_candidates(
    candidates: list[Any],
    controlled_terms: dict[str, ControlledTerm],
    sections: dict[EvidenceSection, str],
    category: str,
    limit: int,
) -> tuple[list[ScoredTechnology], list[RejectedCandidate]]:
    seen: set[str] = set()
    scored: list[ScoredTechnology] = []
    rejected: list[RejectedCandidate] = []
    for index, payload in enumerate(candidates, start=1):
        if index > limit:
            rejected.append(_rejected(category, index, f"超出{limit}项AI候选上限"))
            continue
        try:
            raw_candidate = RawTechnologyCandidate.model_validate(payload)
            if raw_candidate.term_id in seen:
                raise TerminologyValidationError("AI返回重复技术候选")
            seen.add(raw_candidate.term_id)
            term = controlled_terms.get(raw_candidate.term_id)
            if term is None:
                raise TerminologyValidationError("受控技术ID不存在")
            candidate = TechnologyCandidate(
                technology_name=term.technology_name,
                sector=term.sector,
                evidence=raw_candidate.evidence,
                relevance_level=raw_candidate.relevance_level,
                evidence_level=raw_candidate.evidence_level,
                implementation_level=raw_candidate.implementation_level,
                term_fit=raw_candidate.term_fit,
            )
            _validate_evidence_items(candidate.evidence, sections)
            if category == "frontier" and not _term_appears_in_source(term, sections) and len(candidate.evidence) < 2:
                raise TerminologyValidationError("共性前沿技术未在原文直接出现，必须提供两条不同证据")
            score = _calculate_score(candidate)
            scored.append(
                ScoredTechnology(
                    **candidate.model_dump(),
                    number=term.number,
                    technology_key=term.key,
                    match_score=score,
                    decision_reason=_initial_decision_reason(candidate, score, category),
                )
            )
        except (ValidationError, TerminologyValidationError) as error:
            rejected.append(_rejected(category, index, _friendly_validation_reason(error, "技术候选")))
    return sorted(scored, key=_score_sort_key), rejected


def _rejected(category: str, candidate_index: int, reason: str) -> RejectedCandidate:
    return RejectedCandidate(
        category=category,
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
            return f"{label}证据超过200字符上限"
        if error_type == "string_too_long":
            return f"{label}字段超过长度上限"
        if error_type in {"missing", "list_type", "model_type", "dict_type"}:
            return f"{label}缺少必填字段或结构不正确"
        return f"{label}字段不符合约定：{first.get('msg') or '校验失败'}"
    return f"{label}校验失败"


def _calculate_score(candidate: TechnologyCandidate) -> int:
    evidence_points = EVIDENCE_POINTS[candidate.evidence_level]
    if all(item.section == EvidenceSection.RESEARCH_PURPOSE for item in candidate.evidence):
        evidence_points = min(evidence_points, 2)
    return (
        RELEVANCE_POINTS[candidate.relevance_level]
        + evidence_points
        + IMPLEMENTATION_POINTS[candidate.implementation_level]
        + TERM_FIT_POINTS[candidate.term_fit]
    )


def _initial_decision_reason(candidate: TechnologyCandidate, score: int, category: str) -> str:
    if category == "key_field" and _passes_key_gate(candidate, score):
        return "达到关键领域技术入图条件"
    if category == "frontier" and _passes_frontier_gate(candidate, score):
        return "达到共性前沿技术入图条件"
    if score >= 6:
        return "边界候选，暂不进入图谱"
    return "匹配不足，丢弃"


def _passes_key_gate(candidate: ScoredTechnology | TechnologyCandidate, score: int) -> bool:
    return score >= 7


def _passes_frontier_gate(candidate: ScoredTechnology | TechnologyCandidate, score: int) -> bool:
    return (
        score >= 8
        and candidate.relevance_level == RelevanceLevel.DIRECT
        and candidate.term_fit == TermFit.EXACT
    )


def _select_key_field_terms(
    scored: list[ScoredTechnology],
) -> tuple[list[ScoredTechnology], list[ScoredTechnology]]:
    eligible = [item for item in scored if _passes_key_gate(item, item.match_score)]
    graph = [_with_reason(item, "达到阈值并进入关键领域技术图谱") for item in eligible[:3]]
    overflow = [_with_reason(item, "达到阈值但超出3项入图上限") for item in eligible[3:]]
    review = overflow + [
        _with_reason(item, "边界候选，暂不进入图谱")
        for item in scored
        if item not in eligible and item.match_score >= 6
    ]
    return graph, sorted(review, key=_score_sort_key)


def _select_frontier_terms(
    scored: list[ScoredTechnology],
) -> tuple[list[ScoredTechnology], list[ScoredTechnology]]:
    eligible = [item for item in scored if _passes_frontier_gate(item, item.match_score)]
    graph = [_with_reason(item, "达到严格阈值并进入共性前沿技术图谱") for item in eligible[:2]]
    overflow = [_with_reason(item, "达到阈值但超出2项入图上限") for item in eligible[2:]]
    review = overflow + [
        _with_reason(item, "边界候选，暂不进入图谱")
        for item in scored
        if item not in eligible and item.match_score >= 6
    ]
    return graph, sorted(review, key=_score_sort_key)


def _with_reason(item: ScoredTechnology, reason: str) -> ScoredTechnology:
    return item.model_copy(update={"decision_reason": reason})


def _score_sort_key(item: ScoredTechnology) -> tuple[int, int, str]:
    section_priority = min(SECTION_PRIORITY[evidence.section] for evidence in item.evidence)
    return (-item.match_score, section_priority, item.technology_key)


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


def _term_appears_in_source(
    term: ControlledTerm,
    sections: dict[EvidenceSection, str],
) -> bool:
    full_source = "\n".join(sections.values())
    return _normalize_whitespace(term.technology_name) in _normalize_whitespace(full_source)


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
    first_heading = min((position for position in heading_positions if position >= 0), default=len(analysis_text))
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


def _compact_terms(terms: Iterable[ControlledTerm]) -> str:
    return "\n".join(
        f"{term.term_id}｜{term.sector}｜{term.technology_name}"
        for term in terms
    )
