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
    text: str = Field(..., description="Client request message (1 to 10,000 characters).")


# ---------------------------------------------------------------------------
# Raw LLM extraction schemas (no offsets; Python verifier computes all spans)
# ---------------------------------------------------------------------------

class RawRequirement(BaseModel):
    type: RequirementType
    status: RequirementStatus
    risk_type: RiskType
    summary: str
    quote: Optional[str] = None


class RawVagueTerm(BaseModel):
    term: str
    surrounding_phrase: str
    clarification_note: str
    risk_type: RiskType


class RawFeasibilityTension(BaseModel):
    title: str
    description: str
    risk_type: RiskType
    quote_a: str
    quote_b: str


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
# Final Verified API Response (exact 7-part contract + normalized_text)
# ---------------------------------------------------------------------------

class AuditSummary(BaseModel):
    input_char_count: int
    verified_quotes_count: int
    filtered_claims_count: int


class VerifiedQuote(BaseModel):
    quote: str
    start_index: int
    end_index: int


class ExtractedRequirement(BaseModel):
    id: str
    type: RequirementType
    status: RequirementStatus
    risk_type: RiskType
    summary: str
    quote: Optional[str] = None
    start_index: Optional[int] = None
    end_index: Optional[int] = None


class VagueTerm(BaseModel):
    id: str
    term: str
    surrounding_phrase: str
    start_index: int
    end_index: int
    clarification_note: str
    risk_type: RiskType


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
    item: str
    status: DeliverableStatus = "To be confirmed"
    quote: Optional[str] = None
    start_index: Optional[int] = None
    end_index: Optional[int] = None


class ClientQuestion(BaseModel):
    id: str
    priority: QuestionPriority
    question: str
    reason: str
    risk_type: RiskType


class AnalyzeResponse(BaseModel):
    normalized_text: str
    audit_summary: AuditSummary
    extracted_requirements: list[ExtractedRequirement]
    vague_terms: list[VagueTerm]
    feasibility_tensions: list[FeasibilityTension]
    draft_brief: DraftBrief
    deliverables_checklist: list[DeliverableItem]
    client_questions: list[ClientQuestion]
