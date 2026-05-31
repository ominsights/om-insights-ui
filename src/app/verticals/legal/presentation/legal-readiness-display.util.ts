import { LegalReadinessSource } from '../models/legal-matter.model';

export interface ReadinessDisplayOptions {
  formatDate: (value: string) => string;
  formatDateTime: (value: string) => string;
  humanSourceRef: (value: string | null | undefined) => string;
  titleCase: (value: string | null | undefined) => string;
}

/**
 * Presentation-only helpers for preparation packets. These helpers deliberately
 * hide internal ids and provenance keys; preparation UI should show useful
 * source context, not backend debug payloads.
 */
export function readinessAuditItemTitle(
  item: Record<string, unknown>,
  options: ReadinessDisplayOptions,
): string {
  const record = asRecord(item);
  const label = asString(record['label']);
  const value = asString(record['value']);
  if (label && value) {
    return `${label}: ${formatReadinessValue(value)}`;
  }

  const titleKeys = [
    'title',
    'description',
    'message',
    'hearing_note',
    'filename',
    'event',
    'sync_status',
    'role_label',
    'status',
  ];
  for (const key of titleKeys) {
    const text = asString(record[key]);
    if (text) {
      return key === 'status' ? options.titleCase(text) : text;
    }
  }

  const firstDisplayRow = readinessAuditItemRows(item, options)[0];
  return firstDisplayRow?.value || 'Detail';
}

export function isReadableReadinessAuditItem(
  item: Record<string, unknown>,
  options: ReadinessDisplayOptions,
): boolean {
  return readinessAuditItemTitle(item, options) !== 'Detail' || readinessAuditItemRows(item, options).length > 0;
}

export function readinessAuditItemRows(
  item: Record<string, unknown>,
  options: ReadinessDisplayOptions,
): { label: string; value: string }[] {
  const record = asRecord(item);
  const hiddenKeys = new Set([
    '_id',
    'id',
    'event_id',
    'matter_id',
    'business_id',
    'obligation_id',
    'action_id',
    'document_id',
    'project_id',
    'source_snapshot_id',
    'last_refresh_snapshot_id',
    'extraction_run_id',
    'tool_slug',
    'source_model',
    'prompt_version',
    'trust_state',
    'created_at',
    'updated_at',
    'is_active',
    'field',
    'has_proof',
    'role_label',
  ]);
  const primaryKeys = new Set(['label', 'value', 'title', 'description', 'message', 'hearing_note', 'filename']);
  const priority = [
    'event_date',
    'date',
    'due_date',
    'last_checked_at',
    'sync_status',
    'status',
    'role',
    'role_label',
    'party',
    'review_status',
    'lifecycle_status',
    'parsed_available',
    'has_proof',
    'proof_document_ids',
    'note_directions',
    'note_document_ids',
    'linked_document_ids',
    'source_document_ids',
    'source_ref',
    'source_refs',
    'field',
    'count',
  ];

  return Object.entries(record)
    .filter(([key, value]) => isReadableReadinessAuditValue(key, value, hiddenKeys, primaryKeys, options))
    .sort(([left], [right]) => {
      const leftIndex = priority.indexOf(left);
      const rightIndex = priority.indexOf(right);
      return (leftIndex === -1 ? priority.length : leftIndex) - (rightIndex === -1 ? priority.length : rightIndex);
    })
    .slice(0, 5)
    .map(([key, value]) => ({
      label: readinessAuditLabel(key, options),
      value: readinessAuditValue(key, value, options),
    }));
}

export function formatReadinessValue(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (Array.isArray(value)) {
    return value.length ? value.map(item => formatReadinessValue(item)).join(', ') : '-';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

export function readinessSourceTypeLabel(source: LegalReadinessSource, options: ReadinessDisplayOptions): string {
  return options.titleCase(source.source_type);
}

export function readinessSourceProviderLabel(
  provider: string | null | undefined,
  options: ReadinessDisplayOptions,
): string {
  const normalized = String(provider || '').toLowerCase();
  if (normalized === 'ecourts_india') {
    return 'eCourts India';
  }
  return options.titleCase(provider);
}

function readinessAuditLabel(key: string, options: ReadinessDisplayOptions): string {
  const labels: Record<string, string> = {
    event_date: 'Date',
    due_date: 'Due date',
    last_checked_at: 'Last checked',
    sync_status: 'Court sync',
    review_status: 'Review',
    lifecycle_status: 'Progress',
    parsed_available: 'Analyzed',
    has_proof: 'Proof',
    proof_document_ids: 'Proof',
    note_directions: 'Direction note',
    note_document_ids: 'Note files',
    linked_document_ids: 'Linked files',
    source_document_ids: 'Source files',
    source_ref: 'Source',
    source_refs: 'Source',
    role_label: 'Role',
  };
  return labels[key] ?? options.titleCase(key);
}

function readinessAuditValue(key: string, value: unknown, options: ReadinessDisplayOptions): string {
  if (key === 'source_ref') {
    return options.humanSourceRef(asString(value));
  }
  if (key === 'source_refs' && Array.isArray(value)) {
    const sources = value
      .map(source => options.humanSourceRef(asString(source)))
      .filter(Boolean);
    return sources.length ? uniqueStrings(sources).join(', ') : 'Linked source';
  }
  if (['event_date', 'date', 'due_date'].includes(key)) {
    return formatAuditDate(asString(value), options);
  }
  if (key === 'last_checked_at') {
    return options.formatDateTime(asString(value));
  }
  if (key === 'proof_document_ids') {
    return Array.isArray(value) && value.length ? 'Proof linked' : 'No proof linked';
  }
  if (['note_document_ids', 'linked_document_ids', 'source_document_ids'].includes(key)) {
    const count = Array.isArray(value) ? value.length : 0;
    return count ? `${count} file${count === 1 ? '' : 's'}` : '-';
  }
  if (['sync_status', 'review_status', 'lifecycle_status', 'role', 'status', 'field'].includes(key)) {
    return options.titleCase(formatReadinessValue(value));
  }
  return formatReadinessValue(value);
}

function isReadableReadinessAuditValue(
  key: string,
  value: unknown,
  hiddenKeys: Set<string>,
  primaryKeys: Set<string>,
  options: ReadinessDisplayOptions,
): boolean {
  if (hiddenKeys.has(key) || primaryKeys.has(key)) {
    return false;
  }
  if (value === null || value === undefined || value === '') {
    return false;
  }
  if (Array.isArray(value) && value.length === 0) {
    return false;
  }
  if (['event_date', 'date', 'due_date'].includes(key)) {
    const raw = asString(value).trim();
    return Boolean(raw && raw !== '-' && formatAuditDate(raw, options) !== '-');
  }
  return true;
}

function formatAuditDate(value: string, options: ReadinessDisplayOptions): string {
  const raw = String(value || '').trim();
  if (!raw || raw === '-') {
    return '-';
  }
  const date = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }
  return options.formatDate(raw);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string {
  return String(value ?? '').trim();
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = value.trim().toLowerCase();
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(value);
  }
  return result;
}
