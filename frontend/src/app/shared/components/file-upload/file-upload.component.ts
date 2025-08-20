import { Component, Input, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-file-upload',
  template: `
    <div class="file-upload-container">
      <input
        #fileInput
        type="file"
        [accept]="acceptedTypes"
        [multiple]="multiple"
        (change)="onFileSelected($event)"
        style="display: none;">
      
      <div class="upload-area" 
           [class.dragover]="isDragOver"
           (click)="fileInput.click()"
           (dragover)="onDragOver($event)"
           (dragleave)="onDragLeave($event)"
           (drop)="onDrop($event)">
        <mat-icon class="upload-icon">cloud_upload</mat-icon>
        <p class="upload-text">
          {{ dragText || 'Drag and drop files here or click to browse' }}
        </p>
        <p class="upload-hint" *ngIf="hint">{{ hint }}</p>
      </div>

      <div class="file-list" *ngIf="selectedFiles.length > 0">
        <div class="file-item" *ngFor="let file of selectedFiles; let i = index">
          <mat-icon class="file-icon">description</mat-icon>
          <span class="file-name">{{ file.name }}</span>
          <span class="file-size">({{ formatFileSize(file.size) }})</span>
          <button mat-icon-button (click)="removeFile(i)">
            <mat-icon>close</mat-icon>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .file-upload-container {
      width: 100%;
    }

    .upload-area {
      border: 2px dashed #ccc;
      border-radius: 8px;
      padding: 40px 20px;
      text-align: center;
      cursor: pointer;
      transition: all 0.3s ease;
    }

    .upload-area:hover,
    .upload-area.dragover {
      border-color: #1976d2;
      background-color: #f5f5f5;
    }

    .upload-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      color: #666;
      margin-bottom: 16px;
    }

    .upload-text {
      margin: 0 0 8px 0;
      font-size: 16px;
      color: #333;
    }

    .upload-hint {
      margin: 0;
      font-size: 14px;
      color: #666;
    }

    .file-list {
      margin-top: 16px;
    }

    .file-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      margin-bottom: 8px;
    }

    .file-icon {
      color: #666;
    }

    .file-name {
      flex: 1;
      font-size: 14px;
    }

    .file-size {
      font-size: 12px;
      color: #666;
    }
  `]
})
export class FileUploadComponent {
  @Input() acceptedTypes = '*';
  @Input() multiple = false;
  @Input() maxSize?: number; // in bytes
  @Input() dragText?: string;
  @Input() hint?: string;
  @Input() required?: boolean;

  @Output() filesSelected = new EventEmitter<File[]>();
  @Output() fileRemoved = new EventEmitter<number>();

  selectedFiles: File[] = [];
  isDragOver = false;

  onFileSelected(event: any): void {
    const files = Array.from(event.target.files) as File[];
    this.handleFiles(files);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    
    const files = Array.from(event.dataTransfer?.files || []) as File[];
    this.handleFiles(files);
  }

  removeFile(index: number): void {
    this.selectedFiles.splice(index, 1);
    this.fileRemoved.emit(index);
    this.filesSelected.emit(this.selectedFiles);
  }

  private handleFiles(files: File[]): void {
    const validFiles = files.filter(file => this.isValidFile(file));
    
    if (this.multiple) {
      this.selectedFiles = [...this.selectedFiles, ...validFiles];
    } else {
      this.selectedFiles = validFiles.slice(0, 1);
    }

    this.filesSelected.emit(this.selectedFiles);
  }

  private isValidFile(file: File): boolean {
    if (this.maxSize && file.size > this.maxSize) {
      return false;
    }
    return true;
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}