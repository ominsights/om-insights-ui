export type LegalMatterType = 'litigation' | 'advisory' | 'transactional' | 'arbitration';
export type LegalMatterStatus = 'active' | 'disposed' | 'archived' | 'stayed';
export type LegalCourtType =
  | 'supreme_court'
  | 'high_court'
  | 'district_court'
  | 'tribunal'
  | 'consumer_forum'
  | 'nclt'
  | 'arbitration'
  | 'other';
export type LegalClientRole =
  | 'petitioner'
  | 'respondent'
  | 'applicant'
  | 'complainant'
  | 'accused'
  | 'appellant'
  | 'defendant'
  | 'claimant'
  | 'other';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export interface LegalMatter {
  matter_id: string;
  business_id: string;
  title: string;
  matter_type: LegalMatterType;
  status: LegalMatterStatus;
  court_type: LegalCourtType;
  court_name: string;
  case_type?: string | null;
  case_number?: string | null;
  cnr_number?: string | null;
  filing_number?: string | null;
  client_name: string;
  client_role: LegalClientRole;
  opponent_name?: string | null;
  next_date?: string | null;
  limitation_date?: string | null;
  filing_date?: string | null;
  linked_project_id?: string | null;
  linked_document_ids: string[];
  practice_area?: string | null;
  notes?: string | null;
  tags: string[];
  next_date_source?: string | null;
  last_verified_at?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LegalMatterListResponse {
  matters: LegalMatter[];
  total: number;
  page: number;
  page_size: number;
}

export interface LegalMatterListParams {
  status?: LegalMatterStatus;
  q?: string;
  page?: number;
  page_size?: number;
}

export interface LegalMatterFormPayload {
  title: string;
  matter_type: LegalMatterType;
  status: LegalMatterStatus;
  court_type: LegalCourtType;
  court_name: string;
  case_type?: string | null;
  case_number?: string | null;
  cnr_number?: string | null;
  filing_number?: string | null;
  client_name: string;
  client_role: LegalClientRole;
  opponent_name?: string | null;
  next_date?: string | null;
  limitation_date?: string | null;
  filing_date?: string | null;
  linked_project_id?: string | null;
  linked_document_ids?: string[];
  practice_area?: string | null;
  notes?: string | null;
  tags: string[];
}

export type CreateLegalMatterPayload = LegalMatterFormPayload;
export type UpdateLegalMatterPayload = Partial<LegalMatterFormPayload>;

export const MATTER_TYPE_OPTIONS: readonly SelectOption<LegalMatterType>[] = [
  { value: 'litigation', label: 'Litigation' },
  { value: 'advisory', label: 'Advisory' },
  { value: 'transactional', label: 'Transactional' },
  { value: 'arbitration', label: 'Arbitration' },
];

export const MATTER_STATUS_OPTIONS: readonly SelectOption<LegalMatterStatus>[] = [
  { value: 'active', label: 'Active' },
  { value: 'stayed', label: 'Stayed' },
  { value: 'disposed', label: 'Disposed' },
  { value: 'archived', label: 'Archived' },
];

export const COURT_TYPE_OPTIONS: readonly SelectOption<LegalCourtType>[] = [
  { value: 'supreme_court', label: 'Supreme Court' },
  { value: 'high_court', label: 'High Court' },
  { value: 'district_court', label: 'District Court' },
  { value: 'tribunal', label: 'Tribunal' },
  { value: 'consumer_forum', label: 'Consumer Forum' },
  { value: 'nclt', label: 'NCLT' },
  { value: 'arbitration', label: 'Arbitration' },
  { value: 'other', label: 'Other' },
];

export const CLIENT_ROLE_OPTIONS: readonly SelectOption<LegalClientRole>[] = [
  { value: 'petitioner', label: 'Petitioner' },
  { value: 'respondent', label: 'Respondent' },
  { value: 'applicant', label: 'Applicant' },
  { value: 'complainant', label: 'Complainant' },
  { value: 'accused', label: 'Accused' },
  { value: 'appellant', label: 'Appellant' },
  { value: 'defendant', label: 'Defendant' },
  { value: 'claimant', label: 'Claimant' },
  { value: 'other', label: 'Other' },
];

export function labelForOption<T extends string>(options: readonly SelectOption<T>[], value: T | string | null | undefined): string {
  return options.find(option => option.value === value)?.label ?? '';
}
