/**
 * Workspace project record-scope provider.
 *
 * Projects are horizontal records, not a separate Ask AI primitive. The Shell
 * maps them into the same record_scope contract used by vertical records.
 */

import type { Project } from '@core/models/business.model';
import type { RecordScopeDescriptor, RecordScopeProvider } from '@core/contracts/record-scope.contract';

const WORKSPACE_PROJECT_PROMPTS = [
  { icon: '📌', text: 'What is this project about?' },
  { icon: '📄', text: 'Summarize the documents in this project' },
  { icon: '🔎', text: 'Which documents mention the key risks?' },
  { icon: '✅', text: 'What action items appear in this project?' },
] as const;

export const WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER: RecordScopeProvider = {
  domain: 'workspace',
  kind: 'project',
  singularLabel: 'project',
  pluralLabel: 'projects',
  pickerTitle: 'Select project',
  searchPlaceholder: 'Search projects',
  emptySearchLabel: 'No projects found.',
  loadErrorLabel: 'Projects could not be loaded.',
  routeParams: {
    id: 'project_id',
    title: 'project_title',
    linkedDocumentCount: 'project_documents',
  },
  api: {
    path: '/businesses/me/projects/with-documents',
    listKey: '__root__',
    searchParam: 'q',
    pageParam: 'page',
    pageSizeParam: 'page_size',
    defaultPageSize: 25,
  },
  suggestedPrompts: [...WORKSPACE_PROJECT_PROMPTS],
  responseScopeKey: 'record_scope',
  toDescriptor(record: unknown): RecordScopeDescriptor | null {
    const project = record as Partial<Project> | null;
    const id = typeof project?.id === 'string' ? project.id.trim() : '';
    const title = typeof project?.name === 'string' ? project.name.trim() : '';
    if (!id || !title) {
      return null;
    }

    return {
      domain: 'workspace',
      kind: 'project',
      id,
      title,
      linkedDocumentCount: Array.isArray(project?.documents) ? project.documents.length : 0,
      suggestedPrompts: [...WORKSPACE_PROJECT_PROMPTS],
    };
  },
  descriptorFromRouteParam(getParam: (name: string) => string | null): RecordScopeDescriptor | null {
    const id = (getParam('project_id') || '').trim();
    if (!id) {
      return null;
    }

    const rawCount = Number(getParam('project_documents') || 0);
    return {
      domain: 'workspace',
      kind: 'project',
      id,
      title: (getParam('project_title') || 'this project').trim() || 'this project',
      linkedDocumentCount: Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0,
      suggestedPrompts: [...WORKSPACE_PROJECT_PROMPTS],
    };
  },
  coverageLabel(scope: RecordScopeDescriptor): string {
    if (scope.linkedDocumentCount <= 0) {
      return 'Project details and linked documents when available';
    }
    const label = scope.linkedDocumentCount === 1 ? '1 project document' : `${scope.linkedDocumentCount} project documents`;
    return `${label} available`;
  },
  responseCoverageLabel(scopeData: Record<string, unknown>): string | null {
    const linkedDocuments = Number(scopeData['linked_document_count'] || 0);
    const skippedDocuments = Number(scopeData['skipped_unready_document_count'] || 0);
    const details = Number(scopeData['record_detail_count'] || 0);
    const sourceTypes = toStringSet(scopeData['source_types']);

    if (linkedDocuments === 0 && skippedDocuments > 0 && sourceTypes.has('record_documents')) {
      return 'Linked project documents are still processing';
    }

    const labels: string[] = [];
    if (details > 0 || sourceTypes.has('record_details')) {
      labels.push('project details');
    }
    if (linkedDocuments > 0 || sourceTypes.has('record_documents')) {
      labels.push(linkedDocuments === 1 ? '1 linked project document' : 'linked project documents');
    }

    if (!labels.length) {
      return 'No usable context in this project';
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
