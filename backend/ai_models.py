"""Pydantic contracts for V0.5B AI analysis and validated results."""

from __future__ import annotations

from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing_extensions import Annotated


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
ProductFullName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=30)]
ProductDisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=16)]
EvidenceText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class EvidenceSection(str, Enum):
    ASSESSMENT_TARGETS = "assessment_targets"
    TECHNICAL_ROUTE = "technical_route"
    RESEARCH_PURPOSE = "research_purpose"


class RelevanceLevel(str, Enum):
    DIRECT = "direct"
    SUPPORTING = "supporting"


class EvidenceLevel(str, Enum):
    STRONG = "strong"
    MODERATE = "moderate"


class ImplementationLevel(str, Enum):
    CONCRETE = "concrete"
    GENERIC = "generic"


class TermFit(str, Enum):
    EXACT = "exact"
    BROAD = "broad"


class EvidenceItem(StrictModel):
    text: EvidenceText
    section: EvidenceSection


class CoreProduct(StrictModel):
    full_name: ProductFullName
    display_name: ProductDisplayName
    evidence: list[EvidenceItem] = Field(min_length=1, max_length=1)


class TechnologyCandidate(StrictModel):
    technology_name: ShortText
    sector: ShortText
    evidence: list[EvidenceItem] = Field(min_length=1, max_length=2)
    relevance_level: RelevanceLevel
    evidence_level: EvidenceLevel
    implementation_level: ImplementationLevel
    term_fit: TermFit


class RawTechnologyCandidate(BaseModel):
    # term_id is authoritative; harmless echoed names/sectors are ignored rather than trusted.
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    term_id: ShortText
    evidence: list[EvidenceItem] = Field(min_length=1, max_length=2)
    relevance_level: RelevanceLevel
    evidence_level: EvidenceLevel
    implementation_level: ImplementationLevel
    term_fit: TermFit


class RawAIAnalysis(StrictModel):
    # Keep the envelope strict while validating the product and each candidate independently.
    core_product: Any | None
    key_field_candidates: list[Any] = Field(default_factory=list)
    frontier_candidates: list[Any] = Field(default_factory=list)


class ScoredTechnology(TechnologyCandidate):
    number: ShortText
    technology_key: ShortText
    match_score: int = Field(ge=0, le=10)
    decision_reason: ShortText


class ReviewCandidates(StrictModel):
    key_field_technologies: list[ScoredTechnology] = Field(default_factory=list)
    frontier_technologies: list[ScoredTechnology] = Field(default_factory=list)


class RejectedCandidate(StrictModel):
    category: Literal["key_field", "frontier"]
    candidate_index: int = Field(ge=1)
    reason: ShortText


class ValidatedAnalysis(StrictModel):
    terminology_version: ShortText
    core_product: CoreProduct | None
    key_field_technologies: list[ScoredTechnology] = Field(default_factory=list, max_length=3)
    frontier_technologies: list[ScoredTechnology] = Field(default_factory=list, max_length=2)
    review_candidates: ReviewCandidates = Field(default_factory=ReviewCandidates)
    rejected_candidates: list[RejectedCandidate] = Field(default_factory=list)
    core_product_issue: str | None = None


class TokenUsage(StrictModel):
    prompt_tokens: int | None = Field(default=None, ge=0)
    completion_tokens: int | None = Field(default=None, ge=0)
    cache_hit_tokens: int | None = Field(default=None, ge=0)
    cache_miss_tokens: int | None = Field(default=None, ge=0)


class AIAnalysisPerformance(StrictModel):
    total_elapsed_ms: float = Field(ge=0)
    api_elapsed_ms: float = Field(ge=0)
    validation_elapsed_ms: float = Field(ge=0)
    attempt_count: int = Field(ge=1, le=2)
    retried: bool
    token_usage: TokenUsage = Field(default_factory=TokenUsage)


class AIAnalysisRun(StrictModel):
    analysis: ValidatedAnalysis
    performance: AIAnalysisPerformance


class AnalyzeDocumentRequest(StrictModel):
    document_id: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)]
    file_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
    analysis_text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500_000)]


class AnalyzeDocumentResponse(StrictModel):
    status: Literal["success", "partial_success", "no_product", "core_product_review"]
    document_id: ShortText
    file_name: ShortText
    model: ShortText
    analysis: ValidatedAnalysis
    performance: AIAnalysisPerformance
