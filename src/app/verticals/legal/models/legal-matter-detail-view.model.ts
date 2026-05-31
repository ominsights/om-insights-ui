/**
 * View-only DTOs for the Legal matter detail surface. Keep backend contracts in
 * legal-matter.model.ts and keep component-local presentation shapes here.
 */
import { LegalTimelineEvent } from './legal-matter.model';

export interface MatterDocument {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  status: string;
  processingError?: string | null;
  uploadedAt: string;
}

export interface TimelineLinkedDocument {
  id: string;
  name: string;
  noteLinked: boolean;
}

export interface TimelineMonthGroup {
  month: string;
  events: LegalTimelineEvent[];
}

export interface TimelineYearGroup {
  year: string;
  count: number;
  months: TimelineMonthGroup[];
}

export interface HeroCourtDateState {
  label: string;
  value: string;
  detail: string;
  source: string;
}

export interface CaseDiaryItem {
  label: string;
  value: string;
  hint?: string;
}

export interface CaseDiarySection {
  title: string;
  items: CaseDiaryItem[];
}

export interface LegalContextItem {
  label: string;
  value: string;
  detail?: string;
  attention?: boolean;
}

export interface CaseOriginItem {
  label: string;
  value: string;
  detail?: string;
}

export interface MatterSyncNotice {
  className: string;
  label: string;
  detail: string;
}

export interface CourtOrderRecord {
  id: string;
  title: string;
  subtitle: string;
  orderUrl: string;
  textAvailable: boolean;
  markdownAvailable: boolean;
  warningCount: number;
  searchText: string;
  pdfStatus: string;
  linkedDocumentId: string;
}

export interface PreparationBrief {
  checkedLine: string;
  lastOrder: string;
  hasLastOrder: boolean;
  actions: string[];
  missing: string[];
  warnings: string[];
  sourceLine: string;
  isCurrent: boolean;
  needsOrderPdf: boolean;
  aiUnavailable: boolean;
}

export interface PreparationWarning {
  message: string;
  priority: number;
}
