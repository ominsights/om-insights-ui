/**
 * Workspace project record-scope provider.
 *
 * Projects are horizontal records, not a separate Ask AI primitive. The Shell
 * maps them into the same record_scope contract used by vertical records.
 */

import type { Project } from '@core/models/business.model';
import type { RecordScopeDescriptor, RecordScopeProvider } from '@core/contracts/record-scope.contract';

const WORKSPACE_PROJECT_PROMPTS = [
  { icon: '📄', text: 'Summarize the documents in this project' },
  { icon: '🔎', text: 'Which documents mention the key risks?' },
  { icon: '✅', text: 'What action items appear in this project?' },
  { icon: '📌', text: 'What is not found in the linked project sources?' },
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
    const label = scope.linkedDocumentCount === 1 ? '1 project document' : `${scope.linkedDocumentCount} project documents`;
    return `${label} · project-only search`;
  },
  responseCoverageLabel(scopeData: Record<string, unknown>): string | null {
    const linkedDocuments = Number(scopeData['linked_document_count'] || 0);
    const documentLabel = linkedDocuments === 1 ? '1 linked document' : `${linkedDocuments} linked documents`;
    return `Answered from ${documentLabel} in this record`;
  },
};
