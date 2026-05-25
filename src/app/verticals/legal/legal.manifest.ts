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
  { icon: '📄', text: 'What did the last order say?' },
  { icon: '✅', text: 'What directions are still pending?' },
  { icon: '🔎', text: 'Where are costs or compliance mentioned?' },
  { icon: '📌', text: 'What is not found in the linked matter sources?' },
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
    const label = scope.linkedDocumentCount === 1
      ? '1 linked document'
      : `${scope.linkedDocumentCount} linked documents`;
    return `${label} · court timeline · verified directions`;
  },
  responseCoverageLabel(scopeData: Record<string, unknown>): string | null {
    const linkedDocuments = Number(scopeData['linked_document_count'] || 0);
    const timelineEvents = Number(scopeData['timeline_event_count'] || 0);
    const verifiedDirections = Number(scopeData['verified_obligation_count'] || 0);
    const documentLabel = linkedDocuments === 1 ? '1 linked document' : `${linkedDocuments} linked documents`;
    const timelineLabel = timelineEvents === 1 ? '1 court event' : `${timelineEvents} court events`;
    const directionLabel = verifiedDirections === 1 ? '1 verified direction' : `${verifiedDirections} verified directions`;
    return `Answered from ${documentLabel}, ${timelineLabel}, and ${directionLabel}`;
  },
};
