export type RequirementType =
  | 'Deliverable'
  | 'Feature'
  | 'Constraint'
  | 'Timeline'
  | 'Responsibility'
  | 'Acceptance Criteria';

export type RequirementStatus = 'Confirmed' | 'Unclear' | 'Missing';
export type RiskType = 'Scope' | 'Timeline' | 'Ownership';
export type Authorship = 'Client-Stated' | 'Builder-Added' | 'To be confirmed';
export type DeliverableStatus = 'Confirmed' | 'To be confirmed';
export type QuestionPriority = 'P0' | 'P1';

export interface AuditSummary {
  input_char_count: number;
  verified_quotes_count: number;
  filtered_claims_count: number;
}

export interface VerifiedQuote {
  quote: string;
  start_index: number;
  end_index: number;
}

export interface ExtractedRequirement {
  id: string;
  type: RequirementType;
  status: RequirementStatus;
  risk_type: RiskType;
  summary: string;
  quote: string | null;
  start_index: number | null;
  end_index: number | null;
}

export interface VagueTerm {
  id: string;
  term: string;
  surrounding_phrase: string;
  start_index: number;
  end_index: number;
  clarification_note: string;
  risk_type: RiskType;
}

export interface FeasibilityTension {
  id: string;
  title: string;
  description: string;
  risk_type: RiskType;
  quote_a: string;
  start_a: number;
  end_a: number;
  quote_b: string;
  start_b: number;
  end_b: number;
}

export interface BriefField {
  key: string;
  label: string;
  value: string;
  authorship: Authorship;
  supporting_quotes: VerifiedQuote[];
  builder_notes: string;
}

export interface DraftBrief {
  project_title: BriefField;
  objective: BriefField;
  confirmed_scope: BriefField;
  timeline: BriefField;
  constraints_and_budget: BriefField;
  content_and_responsibilities: BriefField;
  definition_of_done: BriefField;
}

export interface DeliverableItem {
  id: string;
  item: string;
  status: DeliverableStatus;
  quote: string | null;
  start_index: number | null;
  end_index: number | null;
}

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  question: string;
  reason: string;
  risk_type: RiskType;
}

export interface AnalyzeResponse {
  normalized_text: string;
  audit_summary: AuditSummary;
  extracted_requirements: ExtractedRequirement[];
  vague_terms: VagueTerm[];
  feasibility_tensions: FeasibilityTension[];
  draft_brief: DraftBrief;
  deliverables_checklist: DeliverableItem[];
  client_questions: ClientQuestion[];
}

export interface EditableBriefField extends BriefField {
  original_value: string;
  original_authorship: Authorship;
}

export interface EditableDeliverable extends DeliverableItem {
  is_builder_added?: boolean;
}

export interface EditableQuestion extends ClientQuestion {
  selected: boolean;
}

export interface HighlightSpan {
  start: number;
  end: number;
}
