/**
 * Document Upload Modal Component
 * 
 * Modern drag & drop file upload with:
 * - Drag and drop zone
 * - File type validation
 * - Upload progress
 * - Multiple file support
 */

import { Component, output, input, inject, signal, computed, ViewChild, ElementRef, DestroyRef } from '@angular/core';

import { HttpClient, HttpEventType } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '@env';
import { ToastService } from '@core/services/toast.service';
import { AuthService } from '@core/services/auth.service';
import { ResponsiveOverlayComponent } from '../responsive-overlay/responsive-overlay.component';
import { readableDocumentIssue } from '@shared/utils/document-issue.util';

interface UploadingFile {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'processing' | 'success' | 'error';
  error?: string;
  message?: string;
  documentId?: string;
}

interface DocumentStatusResponse {
  success: boolean;
  data: {
    document_id: string;
    filename: string;
    status: string;
    processing_error?: string | null;
  };
}

@Component({
  selector: 'app-document-upload-modal',
  standalone: true,
  imports: [ResponsiveOverlayComponent],
  template: `
    <app-responsive-overlay
      [open]="true"
      mode="auto"
      panelClass="md:max-w-lg"
      labelledBy="document-upload-title"
      (closed)="closeModal()">
        <!-- ═══ COMPLETION STATE ═══ -->
        @if (uploadComplete()) {
          <div class="p-8 text-center">
            <!-- Success Icon -->
            <div class="w-20 h-20 mx-auto mb-5 rounded-full flex items-center justify-center"
                 [class]="errorCount() > 0 && successCount() === 0 && processingCount() === 0 ? 'bg-red-100' : processingCount() > 0 ? 'bg-amber-100' : 'bg-emerald-100'">
              @if (errorCount() > 0 && successCount() === 0 && processingCount() === 0) {
                <svg class="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
              } @else if (processingCount() > 0) {
                <svg class="w-10 h-10 text-amber-600 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
              } @else {
                <svg class="w-10 h-10 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                </svg>
              }
            </div>
            
            <h2 id="document-upload-title" class="text-2xl font-bold text-gray-900 mb-2">{{ completionTitle() }}</h2>
            <p class="text-gray-500 mb-1">
              {{ successCount() }} ready · {{ processingCount() }} processing · {{ errorCount() }} failed
            </p>
            <p class="text-sm text-gray-400 mb-6">
              {{ completionMessage() }}
            </p>

            @if (errorCount() > 0) {
              <div class="mb-6 space-y-3 rounded-lg border border-red-100 bg-red-50 p-3 text-left">
                <p class="text-sm font-semibold text-red-800">
                  {{ errorCount() }} file{{ errorCount() > 1 ? 's' : '' }} failed to upload.
                  You can try again later.
                </p>
                @for (item of failedFiles(); track item.file.name) {
                  <div class="rounded-md bg-white/70 px-3 py-2">
                    <p class="text-sm font-semibold text-gray-900 break-words">{{ item.file.name }}</p>
                    <p class="mt-0.5 text-xs font-medium text-red-700">{{ readableDocumentIssue(item) }}</p>
                  </div>
                }
              </div>
            }

            <button (click)="onDone()" class="btn-primary px-8 py-3 text-base">
              Done
            </button>
          </div>
        }

        <!-- ═══ UPLOAD STATE ═══ -->
        @else {
        <!-- Header -->
        <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 id="document-upload-title" class="text-xl font-bold text-gray-900">Upload Documents</h2>
            <p class="text-sm text-gray-500">Add files to enhance AI responses</p>
          </div>
          <button
            (click)="closeModal()"
            class="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            [disabled]="isUploading()"
            aria-label="Close upload modal">
            <svg class="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        
        <!-- Content -->
        <div class="p-6">
          <!-- Hidden file input OUTSIDE the drop zone to prevent click event loop -->
          <input 
            #fileInput
            type="file" 
            style="display: none;" 
            multiple 
            accept=".pdf,.docx,.txt"
            (change)="onFileSelect($event)"
          >

          <!-- Drop Zone -->
          <div 
            class="border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer"
            [class]="isDragging() ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'"
            (dragover)="onDragOver($event)"
            (dragleave)="onDragLeave($event)"
            (drop)="onDrop($event)"
            (click)="openFilePicker()"
          >
            
            <div class="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center"
                 [class]="isDragging() ? 'bg-blue-100' : 'bg-gray-100'">
              <svg class="w-8 h-8" [class]="isDragging() ? 'text-blue-600' : 'text-gray-400'" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
              </svg>
            </div>
            
            @if (isDragging()) {
              <p class="text-lg font-medium text-blue-600 mb-2">Drop files to upload</p>
            } @else {
              <p class="text-lg font-medium text-gray-900 mb-3">Drag & drop files here</p>
              <div class="inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white font-semibold text-sm rounded-lg shadow-sm mb-4 hover:bg-blue-700 transition-colors">
                <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"/></svg>
                Browse Files
              </div>
            }
            
            <p class="text-xs text-gray-400">
              Supported: PDF, DOCX, TXT (max 10MB each)
            </p>
          </div>
          
          <!-- File List -->
          @if (files().length > 0) {
            <div class="mt-6 space-y-3">
              <h3 class="text-sm font-medium text-gray-700">Files to upload</h3>
              
              @for (item of files(); track item.file.name) {
                <div class="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <!-- File Icon -->
                  <div class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                       [class]="item.status === 'error' ? 'bg-red-100' : item.status === 'success' ? 'bg-green-100' : item.status === 'processing' ? 'bg-amber-100' : 'bg-blue-100'">
                    @if (item.status === 'success') {
                      <svg class="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                      </svg>
                    } @else if (item.status === 'error') {
                      <svg class="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                      </svg>
                    } @else if (item.status === 'processing') {
                      <svg class="w-5 h-5 text-amber-600 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                      </svg>
                    } @else {
                      <svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                      </svg>
                    }
                  </div>
                  
                  <!-- File Info -->
                  <div class="flex-1 min-w-0">
                    <p class="font-medium text-gray-900 truncate text-sm">{{ item.file.name }}</p>
                    <p class="text-xs text-gray-500">{{ formatFileSize(item.file.size) }}</p>
                    
                    @if (item.status === 'uploading') {
                      <div class="mt-1 w-full bg-gray-200 rounded-full h-1.5">
                        <div class="bg-blue-600 h-1.5 rounded-full transition-all" [style.width.%]="item.progress"></div>
                      </div>
                    }

                    @if (item.status !== 'pending') {
                      <p class="text-xs mt-1"
                         [class]="item.status === 'success' ? 'text-emerald-600' : item.status === 'processing' ? 'text-amber-600' : item.status === 'error' ? 'text-red-600' : 'text-blue-600'">
                        {{ item.message || statusMessage(item) }}
                      </p>
                    }
                    
                    @if (item.status === 'error') {
                      <p class="text-xs text-red-600 mt-1">{{ item.error }}</p>
                    }
                  </div>
                  
                  <!-- Remove Button -->
                  @if (item.status !== 'uploading' && item.status !== 'processing') {
                    <button
                      (click)="removeFile(item)"
                      class="p-1 hover:bg-gray-200 rounded transition-colors"
                      [attr.aria-label]="'Remove file ' + item.file.name">
                      <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                      </svg>
                    </button>
                  }
                </div>
              }
            </div>
          }
        </div>
        
        <!-- Footer -->
        <div class="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
          <p class="text-sm text-gray-500">
            {{ successCount() }} ready · {{ processingCount() }} processing · {{ errorCount() }} failed
          </p>
          <div class="flex items-center gap-3">
            <button (click)="closeModal()" class="btn-secondary btn-sm" [disabled]="isUploading()">
              Cancel
            </button>
            <button 
              (click)="uploadAll()" 
              class="btn-primary btn-sm"
              [disabled]="isUploading() || pendingCount() === 0"
            >
              @if (isUploading()) {
                <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                {{ processingCount() > 0 ? 'Processing...' : 'Uploading...' }}
              } @else {
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
                </svg>
                Upload {{ pendingCount() }} file{{ pendingCount() > 1 ? 's' : '' }}
              }
            </button>
          </div>
        </div>
        }
    </app-responsive-overlay>
  `
})
export class DocumentUploadModalComponent {
  readonly projectId = input<string | undefined>();
  readonly close = output<void>();
  readonly uploaded = output<{documentId: string; filename: string}[]>();
  
  @ViewChild('fileInput') fileInputRef!: ElementRef<HTMLInputElement>;
  
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  
  isDragging = signal(false);
  files = signal<UploadingFile[]>([]);
  isUploading = signal(false);
  uploadComplete = signal(false);
  
  pendingCount = computed(() => this.files().filter(f => f.status === 'pending').length);
  successCount = computed(() => this.files().filter(f => f.status === 'success').length);
  processingCount = computed(() => this.files().filter(f => f.status === 'processing').length);
  errorCount = computed(() => this.files().filter(f => f.status === 'error').length);
  failedFiles = computed(() => this.files().filter(f => f.status === 'error'));
  completionTitle = computed(() => {
    if (this.processingCount() > 0) return 'Processing Started';
    if (this.errorCount() > 0 && this.successCount() === 0) return 'Upload Failed';
    return 'Documents Ready';
  });
  completionMessage = computed(() => {
    if (this.processingCount() > 0) {
      return 'The upload is stored and File Processing is still indexing. You can close this and the document list will keep showing the current status.';
    }
    if (this.errorCount() > 0) {
      return 'Some files need attention. Ready documents are already available for Ask AI.';
    }
    return 'The uploaded documents are indexed and ready for Ask AI search.';
  });
  
  private uploadedDocs: {documentId: string; filename: string}[] = [];
  private destroyed = false;
  
  private readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  private readonly PROCESSING_POLL_ATTEMPTS = 45;
  private readonly PROCESSING_POLL_INTERVAL_MS = 1000;
  private readonly ALLOWED_TYPES = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ];

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
    });
  }
  
  openFilePicker(): void {
    this.fileInputRef?.nativeElement?.click();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }
  
  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }
  
  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    
    const files = event.dataTransfer?.files;
    if (files) {
      this.addFiles(Array.from(files));
    }
  }
  
  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.addFiles(Array.from(input.files));
      input.value = ''; // Reset for re-selection
    }
  }
  
  private addFiles(newFiles: File[]): void {
    const validFiles: UploadingFile[] = [];
    
    for (const file of newFiles) {
      // Check if already added
      if (this.files().some(f => f.file.name === file.name)) {
        this.toast.warning({ title: 'Duplicate', message: `${file.name} already added` });
        continue;
      }
      
      // Validate type
      if (!this.ALLOWED_TYPES.includes(file.type) && !file.name.match(/\.(pdf|docx|txt)$/i)) {
        this.toast.error({ title: 'Invalid type', message: `${file.name} is not a supported file type` });
        continue;
      }
      
      // Validate size
      if (file.size > this.MAX_FILE_SIZE) {
        this.toast.error({ title: 'Too large', message: `${file.name} exceeds 10MB limit` });
        continue;
      }
      
      validFiles.push({
        file,
        progress: 0,
        status: 'pending'
      });
    }
    
    this.files.update(current => [...current, ...validFiles]);
  }
  
  removeFile(item: UploadingFile): void {
    this.files.update(current => current.filter(f => f !== item));
  }
  
  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
  
  async uploadAll(): Promise<void> {
    const pending = this.files().filter(f => f.status === 'pending');
    if (pending.length === 0) return;
    
    this.isUploading.set(true);
    this.uploadedDocs = [];
    
    for (const item of pending) {
      try {
        item.status = 'uploading';
        this.files.update(f => [...f]); // Trigger reactivity
        
        const result = await this.uploadFile(item);
        
        item.documentId = result.document_id;
        this.uploadedDocs.push({ documentId: result.document_id, filename: item.file.name });
        await this.waitForProcessingResult(item);
        
      } catch (err: any) {
        item.status = 'error';
        item.error = err.message || 'Upload failed';
      }
      
      this.files.update(f => [...f]); // Trigger reactivity
    }
    
    this.isUploading.set(false);
    
    // Show completion state — don't auto-close. The UI now waits for the
    // document status endpoint so users see the async FP/Mongo state instead of
    // treating HTTP upload completion as retrieval readiness.
    if (this.uploadedDocs.length > 0) {
      this.uploadComplete.set(true);
    }
  }

  /**
   * Called when user clicks "Done" on the completion screen.
   * Emits uploaded docs to parent and closes.
   */
  onDone(): void {
    this.uploaded.emit(this.uploadedDocs);
    this.close.emit();
  }

  closeModal(): void {
    if (this.uploadComplete()) {
      this.onDone();
      return;
    }
    if (this.isUploading()) {
      this.toast.info({
        title: 'Upload in progress',
        message: 'Please wait until the current file reaches a stable processing state.'
      });
      return;
    }
    this.close.emit();
  }

  /**
   * Backdrop click — only close if not in completion state (let user see results)
   */
  onBackdropClick(): void {
    if (this.uploadComplete()) {
      this.onDone();
    } else if (!this.isUploading()) {
      this.close.emit();
    }
  }

  statusMessage(item: UploadingFile): string {
    switch (item.status) {
      case 'uploading':
        return 'Uploading to your workspace...';
      case 'processing':
        return 'Stored. File Processing is indexing it for Ask AI...';
      case 'success':
        return 'Ready for Ask AI search.';
      case 'error':
        return 'Needs attention.';
      default:
        return 'Waiting to upload.';
    }
  }

  readableDocumentIssue(item: UploadingFile): string {
    return readableDocumentIssue(item.error, item.file.name);
  }
  
  private uploadFile(item: UploadingFile): Promise<{document_id: string; filename: string; url: string}> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', item.file);
      if (this.projectId()) {
        formData.append('project_id', this.projectId()!);
      }
      
      const token = this.auth.getToken();
      
      this.http.post<{success: boolean; data: {document_id: string; filename: string; url: string}}>(
        `${environment.apiUrl}/businesses/me/documents`,
        formData,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          },
          reportProgress: true,
          observe: 'events'
        }
      ).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            item.progress = Math.round(100 * event.loaded / event.total);
            this.files.update(f => [...f]);
          } else if (event.type === HttpEventType.Response) {
            const body = event.body;
            if (body?.success && body.data) {
              resolve(body.data);
            } else {
              reject(new Error('Upload failed'));
            }
          }
        },
        error: (err) => {
          reject(new Error(err.error?.message || 'Upload failed'));
        }
      });
    });
  }

  private async waitForProcessingResult(item: UploadingFile): Promise<void> {
    if (!item.documentId) return;

    item.status = 'processing';
    item.progress = 100;
    item.message = 'Stored. Waiting for File Processing to index it...';
    this.files.update(f => [...f]);

    for (let attempt = 0; attempt < this.PROCESSING_POLL_ATTEMPTS && !this.destroyed; attempt += 1) {
      try {
        const result = await this.fetchDocumentStatus(item.documentId);
        const status = this.normalizeStatus(result.data?.status);
        if (this.isReadyStatus(status)) {
          item.status = 'success';
          item.message = 'Ready for Ask AI search.';
          this.files.update(f => [...f]);
          return;
        }
        if (this.isFailedStatus(status)) {
          item.status = 'error';
          item.error = result.data?.processing_error || 'File Processing failed';
          item.message = 'Processing failed.';
          this.files.update(f => [...f]);
          return;
        }
        item.message = status === 'uploaded'
          ? 'Stored. Queued for File Processing...'
          : 'File Processing is indexing it for Ask AI...';
      } catch {
        item.message = 'Stored. Waiting for the status check...';
      }
      this.files.update(f => [...f]);
      await this.sleep(this.PROCESSING_POLL_INTERVAL_MS);
    }

    if (item.status === 'processing') {
      item.message = 'Still processing in the background. You can close this window.';
      this.files.update(f => [...f]);
    }
  }

  private fetchDocumentStatus(documentId: string): Promise<DocumentStatusResponse> {
    const token = this.auth.getToken();
    return firstValueFrom(this.http.get<DocumentStatusResponse>(
      `${environment.apiUrl}/businesses/me/documents/${documentId}`,
      { headers: { 'Authorization': `Bearer ${token}` } }
    ));
  }

  private normalizeStatus(status: string | null | undefined): string {
    return (status || '').toLowerCase().trim();
  }

  private isReadyStatus(status: string): boolean {
    return ['ready', 'completed', 'processed'].includes(status);
  }

  private isFailedStatus(status: string): boolean {
    return ['failed', 'error'].includes(status);
  }

  private sleep(milliseconds: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
  }
}
