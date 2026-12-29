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

export interface SourceSegment {
  segment_id: string;
  source_label: string;
  speaker?: string | null;
  timestamp_optional?: string | null;
  page_number_optional?: number | null;
  text: string;
  char_offset_start: number;
  char_offset_end: number;
}

export interface AuditSummary {
  input_char_count: number;
  verified_quotes_count: number;
  filtered_claims_count: number;
}

export interface VerifiedQuote {
  quote: string;
  start_index: number;
  end_index: number;
  segment_id?: string | null;
  source_label?: string | null;
}

export interface ExtractedRequirement {
  id: string;
  br_id?: string | null;
  type: RequirementType;
  status: RequirementStatus;
  risk_type: RiskType;
  summary: string;
  quote: string | null;
  start_index: number | null;
  end_index: number | null;
  segment_id?: string | null;
  source_label?: string | null;
  acceptance_criteria?: string | null;
}

export interface VagueTerm {
  id: string;
  term: string;
  surrounding_phrase: string;
  start_index: number;
  end_index: number;
  clarification_note: string;
  risk_type: RiskType;
  segment_id?: string | null;
  source_label?: string | null;
  suggested_choices?: string[];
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
  segment_id_a?: string | null;
  source_label_a?: string | null;
  segment_id_b?: string | null;
  source_label_b?: string | null;
  is_cross_message?: boolean;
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
  br_id?: string | null;
  item: string;
  status: DeliverableStatus;
  quote: string | null;
  start_index: number | null;
  end_index: number | null;
  segment_id?: string | null;
  source_label?: string | null;
  acceptance_criteria?: string | null;
}

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  question: string;
  reason: string;
  risk_type: RiskType;
}

export interface FilteredClaim {
  category: string;
  claim: string;
  reason: string;
}

export interface DeterministicCheck {
  id: string;
  kind: 'budget_math' | 'calendar';
  severity: 'warning' | 'danger';
  title: string;
  detail: string;
  quote?: string | null;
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
  segments?: SourceSegment[];
  pii_redacted_server_side?: boolean;
  fallback_used?: boolean;
  filtered_claims?: FilteredClaim[];
  deterministic_checks?: DeterministicCheck[];
}

export interface FieldHistoryEntry {
  timestamp: string;
  from: string;
  to: string;
  source: string;
}

export interface EditableBriefField extends BriefField {
  original_value: string;
  original_authorship: Authorship;
  history?: FieldHistoryEntry[];
}

export interface EditableDeliverable extends DeliverableItem {
  is_builder_added?: boolean;
  phase?: 'MVP' | 'Phase 2';
}

export interface EditableQuestion extends ClientQuestion {
  selected: boolean;
  inline_answer?: string;
  resolved?: boolean;
  resolved_quote?: string;
  resolved_source?: string;
}

export interface HighlightSpan {
  start: number;
  end: number;
}

// ---------------------------------------------------------------------------
// Improvement 2: Interactive Conflict Resolution & Scope Lock
// ---------------------------------------------------------------------------

export interface QuestionAnswerInput {
  question_id: string;
  question_text: string;
  client_answer: string;
}

export interface ResolveRequest {
  current_brief: DraftBrief;
  open_tensions: FeasibilityTension[];
  deliverables: DeliverableItem[];
  original_segments: SourceSegment[];
  client_reply_text: string;
  question_answers: QuestionAnswerInput[];
  reply_round: number;
}

export interface ResolvedTension {
  tension_id: string;
  title: string;
  resolution_summary: string;
  verified_quote: VerifiedQuote;
}

export interface BriefFieldUpdate {
  field_key: string;
  field_label: string;
  previous_value: string;
  proposed_value: string;
  authorship: Authorship;
  verified_quote: VerifiedQuote;
  has_builder_notes: boolean;
}

export interface PromotedDeliverable {
  deliverable_id: string;
  item: string;
  previous_status: DeliverableStatus;
  new_status: DeliverableStatus;
  verified_quote: VerifiedQuote;
}

export interface ScopeCreepAlert {
  id: string;
  summary: string;
  impact_type: 'Scope' | 'Timeline' | 'Budget';
  verified_quote: VerifiedQuote;
  recommended_action: string;
}

export interface ResolutionDiff {
  resolved_tensions: ResolvedTension[];
  updated_brief_fields: BriefFieldUpdate[];
  promoted_deliverables: PromotedDeliverable[];
  scope_creep_alerts?: ScopeCreepAlert[];
  still_open_items: string[];
  verified_quotes_count: number;
  filtered_claims_count: number;
  filtered_claims?: FilteredClaim[];
  reply_source_label: string;
}

export interface ClientApprovalRecord {
  approvedBy: string;
  approvedEmail?: string;
  approvedAt: string;
  receiptHash: string;
}

export interface ScopeLockState {
  locked: boolean;
  lockedAt: string | null;
  acknowledgedAssumptions: string[];
  lockHash?: string | null;
  clientApproval?: ClientApprovalRecord | null;
}

// ---------------------------------------------------------------------------
// Improvement 3: Local Session History (browser localStorage only)
// ---------------------------------------------------------------------------

export interface VagueTermResolution {
  vague_term_id: string;
  term: string;
  chosen_definition: string;
  provenance: 'Resolved by freelancer' | 'Resolved by client' | 'Sent to client';
  resolved_at: string;
}

export interface TimelineConfigState {
  startDate: string;
  workdaysOnly: boolean;
  bufferPercent: number;
  hoursPerDay: number;
  defaultDaysPerDeliverable: number;
  customDurations: Record<string, number>;
  customTitles: Record<string, string>;
  excludedIds: string[];
}

export interface PersistedSowConfig {
  totalFee: number;
  currency: 'USD' | 'INR' | 'EUR' | 'GBP';
  depositPct: number;
  betaPct: number;
  handoffPct: number;
  revisionCap: number;
  paymentTerms: string;
  validityDays: number;
}

export interface ChangeOrderRecord {
  id: string;
  createdAt: string;
  v1LockHash: string;
  newRequestText: string;
  summary: string;
  costDelta: string;
  timelineDelta: string;
}

export interface PersistedWorkspace {
  rawText: string;
  result: AnalyzeResponse;
  briefFields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  questions: EditableQuestion[];
  resolvedTensions: Record<string, ResolvedTension>;
  resolvedVagueTerms?: Record<string, VagueTermResolution>;
  replyRound: number;
  scopeLock: ScopeLockState;
  exclusions?: string[];
  timelineConfig?: TimelineConfigState;
  sowConfig?: PersistedSowConfig;
  changeOrders?: ChangeOrderRecord[];
  activeSampleId?: string | null;
  updatedAt: string;
}

export interface WorkspaceSnapshot {
  id: string;
  name: string;
  createdAt: string;
  workspace: PersistedWorkspace;
}
