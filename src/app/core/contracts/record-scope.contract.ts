/**
 * Record Scope Contract
 * Shared Ask AI contract for user-selected domain records.
 * The Shell renders these descriptors and sends the record ID to Business Service;
 * vertical packages own how domain records are loaded and mapped into this shape.
 */

export interface RecordScopePrompt {
  icon: string;
  text: string;
}

export interface RecordScopeDescriptor {
  kind: 'matter' | 'project' | 'engagement' | string;
  id: string;
  domain?: string | null;
  title: string;
  linkedDocumentCount: number;
  suggestedPrompts: RecordScopePrompt[];
}

export interface RecordScopeSearchParams {
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface RecordScopeListResult {
  records: RecordScopeDescriptor[];
  total?: number;
}

export interface RecordScopeQuery {
  kind: RecordScopeDescriptor['kind'];
  id: string;
  domain?: string | null;
}

export interface RecordScopeRouteParams {
  id: string;
  title: string;
  linkedDocumentCount: string;
}

export interface RecordScopeProvider {
  domain: string;
  kind: RecordScopeDescriptor['kind'];
  singularLabel: string;
  pluralLabel: string;
  pickerTitle: string;
  searchPlaceholder: string;
  emptySearchLabel: string;
  loadErrorLabel: string;
  routeParams: RecordScopeRouteParams;
  api: {
    path: string;
    listKey: string;
    searchParam: string;
    pageParam: string;
    pageSizeParam: string;
    defaultPageSize: number;
  };
  suggestedPrompts: RecordScopePrompt[];
  responseScopeKey: string;
  toDescriptor(record: unknown): RecordScopeDescriptor | null;
  descriptorFromRouteParam(getParam: (name: string) => string | null): RecordScopeDescriptor | null;
  coverageLabel(scope: RecordScopeDescriptor): string;
  responseCoverageLabel(scopeData: Record<string, unknown>): string | null;
}
