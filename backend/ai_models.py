"""Pydantic contracts for V0.7 core-product and engineering analysis."""

from __future__ import annotations

from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing_extensions import Annotated


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
ProductFullName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=30)]
ProductDisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=16)]
EvidenceText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class EvidenceSection(str, Enum):
    ASSESSMENT_TARGETS = "assessment_targets"
    TECHNICAL_ROUTE = "technical_route"
    RESEARCH_PURPOSE = "research_purpose"


class RelevanceLevel(str, Enum):
    DIRECT = "direct"
    SUPPORTING = "supporting"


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


class EngineeringTechnology(StrictModel):
    engineering_id: ShortText
    technology_name: ShortText
    category: ShortText | None = None
    evidence: list[EvidenceItem] = Field(min_length=1, max_length=2)
    relevance_level: RelevanceLevel
    implementation_level: ImplementationLevel
    term_fit: TermFit
    match_score: int = Field(ge=0, le=100)
    decision_reason: ShortText


class RawEngineeringCandidate(BaseModel):
    # engineering_id is authoritative; echoed names or categories are ignored.
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    engineering_id: ShortText
    evidence: list[EvidenceItem] = Field(min_length=1, max_length=2)
    relevance_level: RelevanceLevel
    implementation_level: ImplementationLevel
    term_fit: TermFit


class RawAIAnalysis(StrictModel):
    # Keep the envelope strict while validating the product and each candidate independently.
    core_product: Any | None
    engineering_candidates: list[Any] = Field(default_factory=list)


class RejectedCandidate(StrictModel):
    category: Literal["engineering"]
    candidate_index: int = Field(ge=1)
    reason: ShortText


class FrontierTechnology(StrictModel):
    frontier_id: ShortText
    name: ShortText
    category: ShortText
    reference_scenario: str
    authority_score: float
    source: ShortText


class EngineeringFrontierMapping(StrictModel):
    mapping_id: ShortText
    engineering_id: ShortText
    frontier_id: ShortText


class ValidatedAnalysis(StrictModel):
    terminology_version: ShortText
    core_product: CoreProduct | None
    engineering_technologies: list[EngineeringTechnology] = Field(default_factory=list, max_length=3)
    frontier_technologies: list[FrontierTechnology] = Field(default_factory=list)
    engineering_frontier_mappings: list[EngineeringFrontierMapping] = Field(default_factory=list)
    rejected_candidates: list[RejectedCandidate] = Field(default_factory=list)
    core_product_issue: str | None = None
    engineering_technology_issue: str | None = None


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
    profile_id: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)] = "default"


class AnalyzeDocumentResponse(StrictModel):
    status: Literal["success", "partial_success", "no_product", "core_product_review"]
    document_id: ShortText
    file_name: ShortText
    model: ShortText
    profile_id: ShortText
    profile_name: ShortText
    profile_version: str | None
    analysis: ValidatedAnalysis
    performance: AIAnalysisPerformance
