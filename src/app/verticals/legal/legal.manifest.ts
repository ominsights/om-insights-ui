/**
 * Legal Vertical Manifest
 * Owns Legal workspace navigation and Legal matter record-scope mapping for
 * generic Shell surfaces. The Shell consumes these descriptors without
 * importing Legal services, pages, or models.
 */

import type { RecordScopeDescriptor, RecordScopeProvider } from '@core/contracts/record-scope.contract';
import type { WorkspaceVerticalNavItem } from '../vertical-manifest';
import type { LegalMatter } from './models/legal-matter.model';

export const LEGAL_WORKSPACE_NAV_ITEMS = [
  {
    id: 'legal.dashboard',
    domain: 'legal',
    path: '/my/business/vertical/legal',
    label: 'Legal Overview',
    icon: 'layout-grid',
    exact: true,
    section: 'vertical.case-management',
    sectionLabel: 'Case Management',
    priority: 25,
  },
  {
    id: 'legal.matters',
    domain: 'legal',
    path: '/my/business/vertical/legal/matters',
    label: 'Matters',
    icon: 'briefcase',
    exact: false,
    section: 'vertical.case-management',
    sectionLabel: 'Case Management',
    priority: 30,
  },
] as const satisfies readonly WorkspaceVerticalNavItem[];

const LEGAL_MATTER_PROMPTS = [
  { icon: '👥', text: 'Who are the parties in this matter?' },
  { icon: '👤', text: 'Who is respondent 2?' },
  { icon: '📄', text: 'What did the last order say?' },
  { icon: '✅', text: 'What directions are still pending?' },
  { icon: '🔎', text: 'What happened at the last hearing?' },
] as const;

export const LEGAL_MATTER_RECORD_SCOPE_PROVIDER: RecordScopeProvider = {
  domain: 'legal',
  kind: 'matter',
  singularLabel: 'matter',
  pluralLabel: 'matters',
  pickerTitle: 'Select matter',
  searchPlaceholder: 'Search matters',
  emptySearchLabel: 'No matters found.',
  loadErrorLabel: 'Matters could not be loaded.',
  routeParams: {
    id: 'matter_id',
    title: 'matter_title',
    linkedDocumentCount: 'linked_documents',
  },
  api: {
    path: '/businesses/me/verticals/legal/matters',
    listKey: 'matters',
    searchParam: 'q',
    pageParam: 'page',
    pageSizeParam: 'page_size',
    defaultPageSize: 25,
  },
  suggestedPrompts: [...LEGAL_MATTER_PROMPTS],
  responseScopeKey: 'record_scope',
  toDescriptor(record: unknown): RecordScopeDescriptor | null {
    const matter = record as Partial<LegalMatter> | null;
    const id = typeof matter?.matter_id === 'string' ? matter.matter_id.trim() : '';
    const title = typeof matter?.title === 'string' ? matter.title.trim() : '';
    if (!id || !title) {
      return null;
    }

    const linkedDocumentIds = matter?.linked_document_ids;

    return {
      domain: 'legal',
      kind: 'matter',
      id,
      title,
      linkedDocumentCount: Array.isArray(linkedDocumentIds) ? linkedDocumentIds.length : 0,
      suggestedPrompts: [...LEGAL_MATTER_PROMPTS],
    };
  },
  descriptorFromRouteParam(getParam: (name: string) => string | null): RecordScopeDescriptor | null {
    const id = (getParam('matter_id') || '').trim();
    if (!id) {
      return null;
    }

    const rawCount = Number(getParam('linked_documents') || 0);
    return {
      domain: 'legal',
      kind: 'matter',
      id,
      title: (getParam('matter_title') || 'this matter').trim() || 'this matter',
      linkedDocumentCount: Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0,
      suggestedPrompts: [...LEGAL_MATTER_PROMPTS],
    };
  },
  coverageLabel(scope: RecordScopeDescriptor): string {
    const documentLabel = scope.linkedDocumentCount === 1
      ? '1 linked document available'
      : scope.linkedDocumentCount > 1
        ? `${scope.linkedDocumentCount} linked documents available`
        : 'Matter details, timeline, and directions when available';
    return documentLabel;
  },
  responseCoverageLabel(scopeData: Record<string, unknown>): string | null {
    const linkedDocuments = Number(scopeData['linked_document_count'] || 0);
    const skippedDocuments = Number(scopeData['skipped_unready_document_count'] || 0);
    const details = Number(scopeData['record_detail_count'] || 0);
    const events = Number(scopeData['event_count'] || scopeData['timeline_event_count'] || 0);
    const actions = Number(scopeData['action_count'] || scopeData['verified_obligation_count'] || 0);
    const sourceTypes = toStringSet(scopeData['source_types']);

    if (linkedDocuments === 0 && skippedDocuments > 0 && sourceTypes.has('record_documents')) {
      return 'Linked matter documents are still processing';
    }

    const labels: string[] = [];
    if (details > 0 || sourceTypes.has('record_details')) {
      labels.push('matter details');
    }
    if (events > 0 || sourceTypes.has('record_events')) {
      labels.push(events === 1 ? '1 court event' : 'court timeline');
    }
    if (actions > 0 || sourceTypes.has('record_actions')) {
      labels.push(actions === 1 ? '1 verified direction' : 'verified directions');
    }
    if (linkedDocuments > 0 || sourceTypes.has('record_documents')) {
      labels.push(linkedDocuments === 1 ? '1 linked matter document' : 'linked matter documents');
    }

    if (!labels.length) {
      return 'No usable context in this matter';
    }
    return `Answered from ${joinLabels(labels)}`;
  },
};

function toStringSet(value: unknown): Set<string> {
  if (!Array.isArray(value)) {
    return new Set();
  }
  return new Set(value.map(item => String(item || '').trim()).filter(Boolean));
}

function joinLabels(labels: string[]): string {
  if (labels.length <= 1) {
    return labels[0] || '';
  }
  if (labels.length === 2) {
    return `${labels[0]} and ${labels[1]}`;
  }
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}
