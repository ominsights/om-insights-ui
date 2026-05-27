export function readableDocumentIssue(
  error: string | null | undefined,
  filename: string | null | undefined = '',
): string {
  const normalized = String(error || '').toLowerCase();
  const name = String(filename || '').toLowerCase();

  if (/password|encrypted|decrypt/.test(normalized)) {
    return 'Password-protected files cannot be read yet. Upload an unlocked copy.';
  }
  if (/empty text|no text|parser returned empty|blank|scanned|image-only|ocr/.test(normalized)) {
    return 'No readable text was found. Upload a clear text-based PDF, DOCX, or TXT file.';
  }
  if (/unsupported|file type|mime|extension/.test(normalized)) {
    return 'This file type is not supported here. Upload a PDF, DOCX, TXT, or another accepted document.';
  }
  if (/too large|size|limit/.test(normalized)) {
    return 'This file is too large for processing. Upload a smaller copy.';
  }
  if (/virus|malware|security scan/.test(normalized)) {
    return 'This file was blocked by the security check. Upload a safe copy.';
  }
  if (/zip|package|docx|word/.test(normalized) || (!normalized && name.endsWith('.docx'))) {
    return 'This DOCX could not be read. Export it again as a valid .docx and retry.';
  }

  return 'This file could not be read. Upload a clearer copy or another supported format.';
}
