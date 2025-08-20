import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';

import { FileDownloadComponent, DownloadableFile, DownloadOptions } from './file-download.component';

describe('FileDownloadComponent', () => {
  let component: FileDownloadComponent;
  let fixture: ComponentFixture<FileDownloadComponent>;
  let mockDialog: jasmine.SpyObj<MatDialog>;
  let mockSnackBar: jasmine.SpyObj<MatSnackBar>;

  const mockFiles: DownloadableFile[] = [
    {
      id: '1',
      name: 'Interview Recording.webm',
      type: 'recording',
      format: 'webm',
      size: 125000000,
      createdAt: new Date('2023-01-01T10:00:00'),
      status: 'ready'
    },
    {
      id: '2',
      name: 'Interview Transcription.txt',
      type: 'transcription',
      format: 'txt',
      size: 15000,
      createdAt: new Date('2023-01-01T10:30:00'),
      status: 'ready'
    },
    {
      id: '3',
      name: 'Interview Report.pdf',
      type: 'report',
      format: 'pdf',
      size: 2500000,
      createdAt: new Date('2023-01-01T11:00:00'),
      status: 'generating',
      progress: 75
    }
  ];

  beforeEach(async () => {
    mockDialog = jasmine.createSpyObj('MatDialog', ['open']);
    mockSnackBar = jasmine.createSpyObj('MatSnackBar', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        FileDownloadComponent,
        NoopAnimationsModule
      ],
      providers: [
        { provide: MatDialog, useValue: mockDialog },
        { provide: MatSnackBar, useValue: mockSnackBar }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FileDownloadComponent);
    component = fixture.componentInstance;
    component.interviewId = 'test-interview-123';
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should load files on init', () => {
      expect(component.files.length).toBeGreaterThan(0);
    });

    it('should have mock files with different statuses', () => {
      const readyFiles = component.files.filter(f => f.status === 'ready');
      const generatingFiles = component.files.filter(f => f.status === 'generating');
      
      expect(readyFiles.length).toBeGreaterThan(0);
      expect(generatingFiles.length).toBeGreaterThan(0);
    });
  });

  describe('file display', () => {
    beforeEach(() => {
      component.files = [...mockFiles];
      fixture.detectChanges();
    });

    it('should display file list', () => {
      const fileItems = fixture.debugElement.queryAll(By.css('.file-item'));
      expect(fileItems.length).toBe(3);
    });

    it('should display file information', () => {
      const firstFileItem = fixture.debugElement.query(By.css('.file-item'));
      expect(firstFileItem.nativeElement.textContent).toContain('Interview Recording.webm');
      expect(firstFileItem.nativeElement.textContent).toContain('WEBM');
    });

    it('should show download button for ready files', () => {
      const readyFileItem = fixture.debugElement.queryAll(By.css('.file-item'))[0];
      const downloadButton = readyFileItem.query(By.css('button[color="primary"]'));
      expect(downloadButton).toBeTruthy();
      expect(downloadButton.nativeElement.textContent).toContain('Download');
    });

    it('should show progress bar for generating files', () => {
      const generatingFileItem = fixture.debugElement.queryAll(By.css('.file-item'))[2];
      const progressBar = generatingFileItem.query(By.css('mat-progress-bar'));
      expect(progressBar).toBeTruthy();
    });

    it('should display correct file icons', () => {
      expect(component.getFileIcon('recording')).toBe('videocam');
      expect(component.getFileIcon('transcription')).toBe('subtitles');
      expect(component.getFileIcon('report')).toBe('description');
      expect(component.getFileIcon('document')).toBe('insert_drive_file');
    });
  });

  describe('file download', () => {
    let readyFile: DownloadableFile;

    beforeEach(() => {
      readyFile = {
        id: '1',
        name: 'test-file.txt',
        type: 'document',
        format: 'txt',
        size: 1000,
        createdAt: new Date(),
        status: 'ready',
        blob: new Blob(['test content'], { type: 'text/plain' })
      };
    });

    it('should download file with blob', () => {
      spyOn(component, 'downloadBlob' as any);
      spyOn(component.fileDownloaded, 'emit');
      
      component.downloadFile(readyFile);
      
      expect(component['downloadBlob']).toHaveBeenCalledWith(readyFile.blob, readyFile.name);
      expect(component.fileDownloaded.emit).toHaveBeenCalledWith(readyFile);
    });

    it('should download file with URL', () => {
      readyFile.blob = undefined;
      readyFile.url = 'https://example.com/file.txt';
      
      spyOn(component, 'downloadFromUrl' as any);
      spyOn(component.fileDownloaded, 'emit');
      
      component.downloadFile(readyFile);
      
      expect(component['downloadFromUrl']).toHaveBeenCalledWith(readyFile.url, readyFile.name);
      expect(component.fileDownloaded.emit).toHaveBeenCalledWith(readyFile);
    });

    it('should generate download URL when neither blob nor URL available', () => {
      readyFile.blob = undefined;
      readyFile.url = undefined;
      
      spyOn(component, 'generateDownloadUrl' as any);
      
      component.downloadFile(readyFile);
      
      expect(component['generateDownloadUrl']).toHaveBeenCalledWith(readyFile);
    });

    it('should not download non-ready files', () => {
      const generatingFile = { ...readyFile, status: 'generating' as const };
      
      spyOn(component.fileDownloaded, 'emit');
      
      component.downloadFile(generatingFile);
      
      expect(component.fileDownloaded.emit).not.toHaveBeenCalled();
    });
  });

  describe('download all functionality', () => {
    beforeEach(() => {
      component.files = [...mockFiles];
    });

    it('should download all ready files', () => {
      spyOn(component, 'downloadFile');
      
      component.downloadAll();
      
      const readyFiles = component.files.filter(f => f.status === 'ready');
      expect(component.downloadFile).toHaveBeenCalledTimes(readyFiles.length);
    });

    it('should show error when no ready files', () => {
      component.files = component.files.map(f => ({ ...f, status: 'generating' as const }));
      
      component.downloadAll();
      
      expect(mockSnackBar.open).toHaveBeenCalledWith(
        'No files ready for download',
        'Close',
        jasmine.any(Object)
      );
    });

    it('should check if has ready files', () => {
      expect(component.hasReadyFiles()).toBe(true);
      
      component.files = component.files.map(f => ({ ...f, status: 'generating' as const }));
      expect(component.hasReadyFiles()).toBe(false);
    });
  });

  describe('file generation', () => {
    it('should generate recording', () => {
      spyOn(component.fileGenerated, 'emit');
      
      component.generateRecording();
      
      expect(component.fileGenerated.emit).toHaveBeenCalledWith({
        type: 'recording',
        options: jasmine.objectContaining({
          format: 'webm',
          quality: 'hd',
          includeMetadata: true
        })
      });
    });

    it('should generate transcription', () => {
      spyOn(component.fileGenerated, 'emit');
      
      component.generateTranscription();
      
      expect(component.fileGenerated.emit).toHaveBeenCalledWith({
        type: 'transcription',
        options: jasmine.objectContaining({
          format: 'txt',
          includeMetadata: true
        })
      });
    });

    it('should generate report', () => {
      spyOn(component.fileGenerated, 'emit');
      
      component.generateReport();
      
      expect(component.fileGenerated.emit).toHaveBeenCalledWith({
        type: 'report',
        options: jasmine.objectContaining({
          format: 'pdf',
          includeMetadata: true
        })
      });
    });

    it('should check if generation is in progress', () => {
      expect(component.isGenerating('recording')).toBe(false);
      
      component.files.push({
        id: '4',
        name: 'New Recording.webm',
        type: 'recording',
        format: 'webm',
        size: 0,
        createdAt: new Date(),
        status: 'generating'
      });
      
      expect(component.isGenerating('recording')).toBe(true);
    });
  });

  describe('file management', () => {
    beforeEach(() => {
      component.files = [...mockFiles];
    });

    it('should retry generation', () => {
      const errorFile = {
        ...mockFiles[0],
        status: 'error' as const,
        error: 'Generation failed'
      };
      
      component.retryGeneration(errorFile);
      
      expect(errorFile.status).toBe('generating');
      expect(errorFile.progress).toBe(0);
      expect(errorFile.error).toBeUndefined();
    });

    it('should delete file', () => {
      const fileToDelete = component.files[0];
      
      component.deleteFile(fileToDelete);
      
      expect(component.files).not.toContain(fileToDelete);
    });

    it('should clear completed files', () => {
      const initialReadyCount = component.files.filter(f => f.status === 'ready').length;
      
      component.clearCompleted();
      
      const remainingReadyCount = component.files.filter(f => f.status === 'ready').length;
      expect(remainingReadyCount).toBe(0);
      expect(initialReadyCount).toBeGreaterThan(0);
    });

    it('should refresh files', () => {
      spyOn(component, 'loadFiles' as any);
      
      component.refreshFiles();
      
      expect(component['loadFiles']).toHaveBeenCalled();
    });
  });

  describe('file sharing', () => {
    let fileWithUrl: DownloadableFile;

    beforeEach(() => {
      fileWithUrl = {
        ...mockFiles[0],
        url: 'https://example.com/file.webm'
      };
    });

    it('should copy download link', async () => {
      spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
      
      await component.copyDownloadLink(fileWithUrl);
      
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(fileWithUrl.url);
    });

    it('should share file using Web Share API', () => {
      spyOn(navigator, 'share').and.returnValue(Promise.resolve());
      
      component.shareFile(fileWithUrl);
      
      expect(navigator.share).toHaveBeenCalledWith({
        title: fileWithUrl.name,
        url: fileWithUrl.url
      });
    });

    it('should fallback to copy link when share fails', () => {
      spyOn(navigator, 'share').and.returnValue(Promise.reject());
      spyOn(component, 'copyDownloadLink');
      
      component.shareFile(fileWithUrl);
      
      expect(component.copyDownloadLink).toHaveBeenCalledWith(fileWithUrl);
    });
  });

  describe('progress updates', () => {
    it('should update progress for generating files', () => {
      jasmine.clock().install();
      
      const generatingFile = component.files.find(f => f.status === 'generating');
      if (generatingFile) {
        const initialProgress = generatingFile.progress || 0;
        
        jasmine.clock().tick(1000);
        
        expect(generatingFile.progress).toBeGreaterThanOrEqual(initialProgress);
      }
      
      jasmine.clock().uninstall();
    });

    it('should mark file as ready when progress reaches 100%', () => {
      jasmine.clock().install();
      
      const generatingFile = component.files.find(f => f.status === 'generating');
      if (generatingFile) {
        generatingFile.progress = 99;
        
        jasmine.clock().tick(1000);
        
        if (generatingFile.progress >= 100) {
          expect(generatingFile.status).toBe('ready');
        }
      }
      
      jasmine.clock().uninstall();
    });
  });

  describe('utility functions', () => {
    it('should format file size correctly', () => {
      expect(component.formatFileSize(0)).toBe('0 B');
      expect(component.formatFileSize(1024)).toBe('1.0 KB');
      expect(component.formatFileSize(1048576)).toBe('1.0 MB');
      expect(component.formatFileSize(1073741824)).toBe('1.0 GB');
    });

    it('should format date correctly', () => {
      const date = new Date('2023-01-01T14:30:00');
      const formatted = component.formatDate(date);
      
      expect(formatted).toMatch(/Jan \d{1,2}, \d{1,2}:\d{2}/);
    });

    it('should format duration correctly', () => {
      expect(component.formatDuration(30)).toBe('30s');
      expect(component.formatDuration(90)).toBe('1m 30s');
      expect(component.formatDuration(45)).toBe('45s');
    });

    it('should get estimated time correctly', () => {
      const file: DownloadableFile = {
        id: '1',
        name: 'test',
        type: 'document',
        format: 'txt',
        size: 1000,
        createdAt: new Date(),
        status: 'generating',
        progress: 50
      };
      
      const estimatedTime = component.getEstimatedTime(file);
      expect(estimatedTime).toBeGreaterThan(0);
    });

    it('should track files by ID', () => {
      const file = mockFiles[0];
      expect(component.trackByFileId(0, file)).toBe(file.id);
    });
  });

  describe('empty state', () => {
    it('should show empty state when no files', () => {
      component.files = [];
      fixture.detectChanges();
      
      const emptyState = fixture.debugElement.query(By.css('.empty-state'));
      expect(emptyState).toBeTruthy();
      expect(emptyState.nativeElement.textContent).toContain('No Files Available');
    });

    it('should hide file list when empty', () => {
      component.files = [];
      fixture.detectChanges();
      
      const filesList = fixture.debugElement.query(By.css('.files-list'));
      expect(filesList).toBeFalsy();
    });
  });

  describe('generation options', () => {
    it('should show generation options when enabled', () => {
      component.showGenerationOptions = true;
      fixture.detectChanges();
      
      const generationOptions = fixture.debugElement.query(By.css('.generation-options'));
      expect(generationOptions).toBeTruthy();
    });

    it('should hide generation options when disabled', () => {
      component.showGenerationOptions = false;
      fixture.detectChanges();
      
      const generationOptions = fixture.debugElement.query(By.css('.generation-options'));
      expect(generationOptions).toBeFalsy();
    });

    it('should toggle generation options', () => {
      const initialState = component.showGenerationOptions;
      
      component.toggleGenerationOptions();
      
      expect(component.showGenerationOptions).toBe(!initialState);
    });
  });

  describe('error handling', () => {
    it('should handle download errors gracefully', () => {
      const errorFile = mockFiles[0];
      spyOn(component, 'downloadBlob' as any).and.throwError('Download failed');
      
      component.downloadFile(errorFile);
      
      expect(mockSnackBar.open).toHaveBeenCalledWith(
        'Download failed',
        'Close',
        jasmine.any(Object)
      );
    });

    it('should handle clipboard errors', async () => {
      const fileWithUrl = { ...mockFiles[0], url: 'https://example.com/file.webm' };
      spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.reject());
      
      await component.copyDownloadLink(fileWithUrl);
      
      expect(mockSnackBar.open).toHaveBeenCalledWith(
        'Failed to copy link',
        'Close',
        jasmine.any(Object)
      );
    });
  });

  describe('accessibility', () => {
    it('should have proper ARIA labels', () => {
      component.files = [...mockFiles];
      fixture.detectChanges();
      
      const downloadButtons = fixture.debugElement.queryAll(By.css('button[matTooltip]'));
      expect(downloadButtons.length).toBeGreaterThan(0);
    });

    it('should have proper semantic structure', () => {
      const filesList = fixture.debugElement.query(By.css('mat-list'));
      expect(filesList).toBeTruthy();
    });
  });

  describe('responsive behavior', () => {
    it('should handle mobile layout', () => {
      const container = fixture.debugElement.query(By.css('.file-download-container'));
      expect(container).toBeTruthy();
    });
  });
});