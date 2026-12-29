from typing import Literal, Optional

from pydantic import BaseModel, Field

RequirementType = Literal[
    "Deliverable",
    "Feature",
    "Constraint",
    "Timeline",
    "Responsibility",
    "Acceptance Criteria",
]
RequirementStatus = Literal["Confirmed", "Unclear", "Missing"]
RiskType = Literal["Scope", "Timeline", "Ownership"]
Authorship = Literal["Client-Stated", "Builder-Added", "To be confirmed"]
DeliverableStatus = Literal["Confirmed", "To be confirmed"]
QuestionPriority = Literal["P0", "P1"]


class AnalyzeRequest(BaseModel):
    text: str = Field(..., description="Client request message (1 to 20,000 characters).")
    project_type: Optional[str] = Field(default=None, description="Optional project type hint.")
    force_fallback: bool = Field(default=False, description="Force deterministic rule-based fallback.")


# ---------------------------------------------------------------------------
# Multi-document & thread source attribution
# ---------------------------------------------------------------------------

class SourceSegment(BaseModel):
    segment_id: str
    source_label: str
    speaker: Optional[str] = None
    timestamp_optional: Optional[str] = None
    page_number_optional: Optional[int] = None
    text: str
    char_offset_start: int
    char_offset_end: int


# ---------------------------------------------------------------------------
# Raw LLM extraction schemas (no offsets; Python verifier computes all spans)
# ---------------------------------------------------------------------------

class RawRequirement(BaseModel):
    type: RequirementType
    status: RequirementStatus
    risk_type: RiskType
    summary: str
    quote: Optional[str] = None
    source_label: Optional[str] = None


class RawVagueTerm(BaseModel):
    term: str
    surrounding_phrase: str
    clarification_note: str
    risk_type: RiskType
    source_label: Optional[str] = None


class RawFeasibilityTension(BaseModel):
    title: str
    description: str
    risk_type: RiskType
    quote_a: str
    quote_b: str
    source_label_a: Optional[str] = None
    source_label_b: Optional[str] = None


class RawBriefField(BaseModel):
    value: str = "To be confirmed"
    supporting_quotes: list[str] = Field(default_factory=list)


class RawDraftBrief(BaseModel):
    project_title: RawBriefField = Field(default_factory=RawBriefField)
    objective: RawBriefField = Field(default_factory=RawBriefField)
    confirmed_scope: RawBriefField = Field(default_factory=RawBriefField)
    timeline: RawBriefField = Field(default_factory=RawBriefField)
    constraints_and_budget: RawBriefField = Field(default_factory=RawBriefField)
    content_and_responsibilities: RawBriefField = Field(default_factory=RawBriefField)
    definition_of_done: RawBriefField = Field(default_factory=RawBriefField)


class RawDeliverableItem(BaseModel):
    item: str
    status: DeliverableStatus = "To be confirmed"
    quote: Optional[str] = None


class RawClientQuestion(BaseModel):
    priority: QuestionPriority
    question: str
    reason: str
    risk_type: RiskType


class RawExtractionResult(BaseModel):
    extracted_requirements: list[RawRequirement] = Field(default_factory=list)
    vague_terms: list[RawVagueTerm] = Field(default_factory=list)
    feasibility_tensions: list[RawFeasibilityTension] = Field(default_factory=list)
    draft_brief: RawDraftBrief = Field(default_factory=RawDraftBrief)
    deliverables_checklist: list[RawDeliverableItem] = Field(default_factory=list)
    client_questions: list[RawClientQuestion] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Final Verified API Response (exact 7-part contract + segments)
# ---------------------------------------------------------------------------

class AuditSummary(BaseModel):
    input_char_count: int
    verified_quotes_count: int
    filtered_claims_count: int


class VerifiedQuote(BaseModel):
    quote: str
    start_index: int
    end_index: int
    segment_id: Optional[str] = None
    source_label: Optional[str] = None


class ExtractedRequirement(BaseModel):
    id: str
    br_id: Optional[str] = None
    type: RequirementType
    status: RequirementStatus
    risk_type: RiskType
    summary: str
    quote: Optional[str] = None
    start_index: Optional[int] = None
    end_index: Optional[int] = None
    segment_id: Optional[str] = None
    source_label: Optional[str] = None
    acceptance_criteria: Optional[str] = None


class VagueTerm(BaseModel):
    id: str
    term: str
    surrounding_phrase: str
    start_index: int
    end_index: int
    clarification_note: str
    risk_type: RiskType
    segment_id: Optional[str] = None
    source_label: Optional[str] = None
    suggested_choices: list[str] = Field(default_factory=list)


class FeasibilityTension(BaseModel):
    id: str
    title: str
    description: str
    risk_type: RiskType
    quote_a: str
    start_a: int
    end_a: int
    quote_b: str
    start_b: int
    end_b: int
    segment_id_a: Optional[str] = None
    source_label_a: Optional[str] = None
    segment_id_b: Optional[str] = None
    source_label_b: Optional[str] = None
    is_cross_message: bool = False


class BriefField(BaseModel):
    key: str
    label: str
    value: str = "To be confirmed"
    authorship: Authorship = "To be confirmed"
    supporting_quotes: list[VerifiedQuote] = Field(default_factory=list)
    builder_notes: str = ""


class DraftBrief(BaseModel):
    project_title: BriefField
    objective: BriefField
    confirmed_scope: BriefField
    timeline: BriefField
    constraints_and_budget: BriefField
    content_and_responsibilities: BriefField
    definition_of_done: BriefField


class DeliverableItem(BaseModel):
    id: str
    br_id: Optional[str] = None
    item: str
    status: DeliverableStatus = "To be confirmed"
    quote: Optional[str] = None
    start_index: Optional[int] = None
    end_index: Optional[int] = None
    segment_id: Optional[str] = None
    source_label: Optional[str] = None
    acceptance_criteria: Optional[str] = None


class ClientQuestion(BaseModel):
    id: str
    priority: QuestionPriority
    question: str
    reason: str
    risk_type: RiskType


class FilteredClaim(BaseModel):
    category: str
    claim: str
    reason: str


class DeterministicCheck(BaseModel):
    id: str
    kind: Literal["budget_math", "calendar"]
    severity: Literal["warning", "danger"]
    title: str
    detail: str
    quote: Optional[str] = None


class AnalyzeResponse(BaseModel):
    normalized_text: str
    audit_summary: AuditSummary
    extracted_requirements: list[ExtractedRequirement]
    vague_terms: list[VagueTerm]
    feasibility_tensions: list[FeasibilityTension]
    draft_brief: DraftBrief
    deliverables_checklist: list[DeliverableItem]
    client_questions: list[ClientQuestion]
    segments: list[SourceSegment] = Field(default_factory=list)
    pii_redacted_server_side: bool = False
    fallback_used: bool = False
    filtered_claims: list[FilteredClaim] = Field(default_factory=list)
    deterministic_checks: list[DeterministicCheck] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Improvement 2: Interactive Conflict Resolution & Scope Lock schemas
# ---------------------------------------------------------------------------

class QuestionAnswerInput(BaseModel):
    question_id: str
    question_text: str
    client_answer: str


class ResolveRequest(BaseModel):
    current_brief: DraftBrief
    open_tensions: list[FeasibilityTension] = Field(default_factory=list, max_length=200)
    deliverables: list[DeliverableItem] = Field(default_factory=list, max_length=200)
    original_segments: list[SourceSegment] = Field(default_factory=list, max_length=200)
    client_reply_text: str = ""
    question_answers: list[QuestionAnswerInput] = Field(default_factory=list, max_length=200)
    reply_round: int = Field(default=1, ge=1)


class RawResolvedTension(BaseModel):
    tension_id: str
    resolution_summary: str
    quote: str


class RawBriefFieldUpdate(BaseModel):
    field_key: str
    proposed_value: str
    quote: str


class RawPromotedDeliverable(BaseModel):
    deliverable_id: str
    quote: str


class RawScopeCreepAlert(BaseModel):
    summary: str
    impact_type: Literal["Scope", "Timeline", "Budget"] = "Scope"
    quote: str
    recommended_action: str = "Defer to Phase 2 or issue a Change Order."


class RawResolutionResult(BaseModel):
    resolved_tensions: list[RawResolvedTension] = Field(default_factory=list)
    updated_brief_fields: list[RawBriefFieldUpdate] = Field(default_factory=list)
    promoted_deliverables: list[RawPromotedDeliverable] = Field(default_factory=list)
    scope_creep_alerts: list[RawScopeCreepAlert] = Field(default_factory=list)
    still_open_items: list[str] = Field(default_factory=list)


class ResolvedTension(BaseModel):
    tension_id: str
    title: str
    resolution_summary: str
    verified_quote: VerifiedQuote


class BriefFieldUpdate(BaseModel):
    field_key: str
    field_label: str
    previous_value: str
    proposed_value: str
    authorship: Authorship = "Client-Stated"
    verified_quote: VerifiedQuote
    has_builder_notes: bool = False


class PromotedDeliverable(BaseModel):
    deliverable_id: str
    item: str
    previous_status: DeliverableStatus = "To be confirmed"
    new_status: DeliverableStatus = "Confirmed"
    verified_quote: VerifiedQuote


class ScopeCreepAlert(BaseModel):
    id: str
    summary: str
    impact_type: Literal["Scope", "Timeline", "Budget"] = "Scope"
    verified_quote: VerifiedQuote
    recommended_action: str


class ResolutionDiff(BaseModel):
    resolved_tensions: list[ResolvedTension] = Field(default_factory=list)
    updated_brief_fields: list[BriefFieldUpdate] = Field(default_factory=list)
    promoted_deliverables: list[PromotedDeliverable] = Field(default_factory=list)
    scope_creep_alerts: list[ScopeCreepAlert] = Field(default_factory=list)
    still_open_items: list[str] = Field(default_factory=list)
    verified_quotes_count: int = 0
    filtered_claims_count: int = 0
    filtered_claims: list[FilteredClaim] = Field(default_factory=list)
    reply_source_label: str = "Client Reply #1"
