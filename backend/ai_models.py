"""Pydantic contracts for V0.7 core-product and engineering analysis."""

from __future__ import annotations

from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing_extensions import Annotated


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
PRODUCT_FULL_NAME_MAX_LENGTH = 30
PRODUCT_DISPLAY_NAME_MAX_LENGTH = 16
PRODUCT_EVIDENCE_MAX_LENGTH = 50
EVIDENCE_TEXT_MAX_LENGTH = 160
RELATION_REASON_MAX_LENGTH = 50

ProductFullName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=2, max_length=PRODUCT_FULL_NAME_MAX_LENGTH),
]
ProductDisplayName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=2, max_length=PRODUCT_DISPLAY_NAME_MAX_LENGTH),
]
ProductEvidenceText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=PRODUCT_EVIDENCE_MAX_LENGTH),
]
EvidenceText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=EVIDENCE_TEXT_MAX_LENGTH),
]
RelationReasonText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=RELATION_REASON_MAX_LENGTH),
]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class EvidenceSection(str, Enum):
    ASSESSMENT_TARGETS = "assessment_targets"
    TECHNICAL_ROUTE = "technical_route"
    RESEARCH_PURPOSE = "research_purpose"


class EngineeringEvidenceSection(str, Enum):
    RESEARCH_PURPOSE = "research_purpose"
    RESEARCH_CONTENT = "research_content"
    TECHNICAL_ROUTE = "technical_route"
    ASSESSMENT_TARGETS = "assessment_targets"


class EvidenceItem(StrictModel):
    text: EvidenceText
    section: EvidenceSection


class ProductEvidenceItem(StrictModel):
    text: ProductEvidenceText
    section: EvidenceSection


class EngineeringEvidenceItem(StrictModel):
    text: EvidenceText
    section: EngineeringEvidenceSection


class CoreProduct(StrictModel):
    full_name: ProductFullName
    display_name: ProductDisplayName
    evidence: list[ProductEvidenceItem] = Field(min_length=1, max_length=1)


class EngineeringTechnology(StrictModel):
    engineering_id: ShortText
    technology_name: ShortText
    category: ShortText | None = None
    relation_type: ShortText
    relation_reason: RelationReasonText
    evidence: list[EngineeringEvidenceItem] = Field(min_length=1, max_length=2)


class RawEngineeringCandidate(StrictModel):
    engineering_id: ShortText
    relation_type: ShortText
    relation_reason: RelationReasonText
    evidence: list[EngineeringEvidenceItem] = Field(min_length=1, max_length=2)


class RawProductAnalysis(StrictModel):
    core_product: Any | None


class RawEngineeringAnalysis(StrictModel):
    engineering_candidates: list[Any]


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


class ValidatedProductAnalysis(StrictModel):
    core_product: CoreProduct | None
    core_product_issue: str | None = None


class ValidatedEngineeringAnalysis(StrictModel):
    terminology_version: ShortText
    engineering_technologies: list[EngineeringTechnology] = Field(default_factory=list, max_length=3)
    rejected_candidates: list[RejectedCandidate] = Field(default_factory=list)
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


class ProductAnalysisRun(StrictModel):
    analysis: ValidatedProductAnalysis
    performance: AIAnalysisPerformance


class EngineeringAnalysisRun(StrictModel):
    analysis: ValidatedEngineeringAnalysis
    performance: AIAnalysisPerformance


class AnalyzeProductRequest(StrictModel):
    document_id: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)]
    file_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
    analysis_text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500_000)]


class AnalyzeProductResponse(StrictModel):
    status: Literal["success", "no_product", "core_product_review"]
    document_id: ShortText
    file_name: ShortText
    model: ShortText
    product_analysis: ValidatedProductAnalysis
    performance: AIAnalysisPerformance


class AnalyzeDocumentRequest(AnalyzeProductRequest):
    profile_id: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)] = "default"
    shared_core_product: CoreProduct


class AnalyzeDocumentResponse(StrictModel):
    status: Literal["success", "partial_success"]
    document_id: ShortText
    file_name: ShortText
    model: ShortText
    profile_id: ShortText
    profile_name: ShortText
    profile_version: str | None
    analysis: ValidatedAnalysis
    performance: AIAnalysisPerformance
