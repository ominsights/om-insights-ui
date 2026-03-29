/**
 * Document Models
 * Types for document search and selection in the document picker.
 */

export interface DocumentSearchResult {
  document_id: string;
  filename: string;
  project_name: string | null;
  uploaded_at: string;
  file_size: number;
  status: string;
}

export interface DocumentSearchResponse {
  documents: DocumentSearchResult[];
  total: number;
  query: string;
}
