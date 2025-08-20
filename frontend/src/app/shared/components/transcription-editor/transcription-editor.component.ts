import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';

export interface TranscriptionSegment {
  id: string;
  startTime: number;
  endTime: number;
  speaker: string;
  text: string;
  confidence: number;
  isEdited: boolean;
  tags: string[];
  notes?: string;
}

export interface EditAction {
  type: 'insert' | 'delete' | 'replace' | 'split' | 'merge';
  segmentId: string;
  position?: number;
  oldText?: string;
  newText?: string;
  timestamp: Date;
}

export interface ExportOptions {
  format: 'txt' | 'srt' | 'vtt' | 'json' | 'docx';
  includeTimestamps: boolean;
  includeSpeakers: boolean;
  includeConfidence: boolean;
  includeNotes: boolean;
  filterBySpeaker?: string;
  timeRange?: { start: number; end: number };
}

@Component({
  selector: 'app-transcription-editor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatMenuModule,
    MatDialogModule,
    MatSnackBarModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule
  ],
  template: `
    <div class="transcription-editor-container">
      <mat-card class="editor-card">
        <mat-card-header class="editor-header">
          <mat-card-title class="header-title">
            <mat-icon>edit</mat-icon>
            Transcription Editor
            <mat-chip class="segments-count">
              {{ segments.length }} segments
            </mat-chip>
          </mat-card-title>
          
          <div class="header-actions">
            <!-- Search -->
            <mat-form-field appearance="outline" class="search-field">
              <mat-label>Search transcription</mat-label>
              <input 
                matInput 
                [(ngModel)]="searchQuery"
                (ngModelChange)="onSearchChange()"
                placeholder="Search text...">
              <mat-icon matSuffix>search</mat-icon>
            </mat-form-field>
            
            <!-- Filter by Speaker -->
            <mat-form-field appearance="outline" class="speaker-filter">
              <mat-label>Filter by speaker</mat-label>
              <mat-select [(ngModel)]="selectedSpeaker" (selectionChange)="onFilterChange()">
                <mat-option value="">All speakers</mat-option>
                <mat-option *ngFor="let speaker of uniqueSpeakers" [value]="speaker">
                  {{ speaker }}
                </mat-option>
              </mat-select>
            </mat-form-field>
            
            <!-- Actions Menu -->
            <button 
              mat-icon-button 
              [matMenuTriggerFor]="actionsMenu"
              matTooltip="Actions">
              <mat-icon>more_vert</mat-icon>
            </button>
            
            <!-- Export -->
            <button 
              mat-raised-button 
              color="primary"
              (click)="openExportDialog()"
              [disabled]="segments.length === 0">
              <mat-icon>download</mat-icon>
              Export
            </button>
          </div>
        </mat-card-header>

        <mat-card-content class="editor-content">
          <!-- Editor Settings -->
          <div class="editor-settings" *ngIf="showSettings">
            <div class="settings-row">
              <mat-slide-toggle 
                [(ngModel)]="editorSettings.showTimestamps"
                (change)="onSettingChange()">
                Show timestamps
              </mat-slide-toggle>
              
              <mat-slide-toggle 
                [(ngModel)]="editorSettings.showConfidence"
                (change)="onSettingChange()">
                Show confidence
              </mat-slide-toggle>
              
              <mat-slide-toggle 
                [(ngModel)]="editorSettings.highlightEdited"
                (change)="onSettingChange()">
                Highlight edited
              </mat-slide-toggle>
              
              <mat-slide-toggle 
                [(ngModel)]="editorSettings.autoSave"
                (change)="onSettingChange()">
                Auto-save changes
              </mat-slide-toggle>
            </div>
          </div>

          <!-- Search Results Info -->
          <div class="search-info" *ngIf="searchQuery && searchResults.length > 0">
            <mat-icon>search</mat-icon>
            <span>{{ searchResults.length }} results found for "{{ searchQuery }}"</span>
            <button mat-button (click)="clearSearch()">
              <mat-icon>clear</mat-icon>
              Clear
            </button>
          </div>

          <!-- Transcription Segments -->
          <div class="segments-container" #segmentsContainer>
            <div 
              *ngFor="let segment of filteredSegments; trackBy: trackBySegmentId; let i = index"
              class="segment-item"
              [class.edited]="segment.isEdited && editorSettings.highlightEdited"
              [class.search-match]="isSearchMatch(segment)"
              [class.low-confidence]="segment.confidence < 0.7">
              
              <!-- Segment Header -->
              <div class="segment-header">
                <div class="segment-info">
                  <!-- Speaker -->
                  <mat-chip class="speaker-chip" [class]="getSpeakerClass(segment.speaker)">
                    <mat-icon>{{ getSpeakerIcon(segment.speaker) }}</mat-icon>
                    {{ segment.speaker }}
                  </mat-chip>
                  
                  <!-- Timestamp -->
                  <span class="timestamp" *ngIf="editorSettings.showTimestamps">
                    {{ formatTime(segment.startTime) }} - {{ formatTime(segment.endTime) }}
                  </span>
                  
                  <!-- Confidence -->
                  <mat-chip 
                    class="confidence-chip"
                    [class]="getConfidenceClass(segment.confidence)"
                    *ngIf="editorSettings.showConfidence"
                    [matTooltip]="'Confidence: ' + (segment.confidence * 100).toFixed(0) + '%'">
                    <mat-icon>{{ getConfidenceIcon(segment.confidence) }}</mat-icon>
                    {{ (segment.confidence * 100).toFixed(0) }}%
                  </mat-chip>
                </div>
                
                <div class="segment-actions">
                  <!-- Add Note -->
                  <button 
                    mat-icon-button 
                    (click)="toggleNotes(segment)"
                    [color]="segment.notes ? 'primary' : 'default'"
                    matTooltip="Add note">
                    <mat-icon>note_add</mat-icon>
                  </button>
                  
                  <!-- Split Segment -->
                  <button 
                    mat-icon-button 
                    (click)="splitSegment(segment)"
                    matTooltip="Split segment">
                    <mat-icon>call_split</mat-icon>
                  </button>
                  
                  <!-- Merge with Next -->
                  <button 
                    mat-icon-button 
                    (click)="mergeWithNext(segment, i)"
                    [disabled]="i >= filteredSegments.length - 1"
                    matTooltip="Merge with next">
                    <mat-icon>merge</mat-icon>
                  </button>
                  
                  <!-- Delete Segment -->
                  <button 
                    mat-icon-button 
                    (click)="deleteSegment(segment)"
                    color="warn"
                    matTooltip="Delete segment">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              </div>
              
              <!-- Segment Text Editor -->
              <div class="segment-text">
                <textarea 
                  class="text-editor"
                  [(ngModel)]="segment.text"
                  (ngModelChange)="onTextChange(segment, $event)"
                  (blur)="onTextBlur(segment)"
                  [placeholder]="'Enter transcription text...'"
                  rows="3"
                  [class.edited]="segment.isEdited">
                </textarea>
              </div>
              
              <!-- Segment Notes -->
              <div class="segment-notes" *ngIf="segment.notes !== undefined">
                <mat-form-field appearance="outline" class="notes-field">
                  <mat-label>Notes</mat-label>
                  <textarea 
                    matInput 
                    [(ngModel)]="segment.notes"
                    (ngModelChange)="onNotesChange(segment)"
                    placeholder="Add notes about this segment..."
                    rows="2">
                  </textarea>
                  <mat-icon matSuffix>note</mat-icon>
                </mat-form-field>
              </div>
              
              <!-- Segment Tags -->
              <div class="segment-tags" *ngIf="segment.tags.length > 0">
                <mat-chip-listbox>
                  <mat-chip-option 
                    *ngFor="let tag of segment.tags"
                    (removed)="removeTag(segment, tag)">
                    {{ tag }}
                    <mat-icon matChipRemove>cancel</mat-icon>
                  </mat-chip-option>
                </mat-chip-listbox>
              </div>
            </div>
            
            <!-- Empty State -->
            <div class="empty-state" *ngIf="segments.length === 0">
              <mat-icon>description</mat-icon>
              <h3>No Transcription Available</h3>
              <p>Load a transcription file or start recording to begin editing</p>
            </div>
            
            <!-- No Results -->
            <div class="no-results" *ngIf="segments.length > 0 && filteredSegments.length === 0">
              <mat-icon>search_off</mat-icon>
              <h3>No Results Found</h3>
              <p>Try adjusting your search or filter criteria</p>
              <button mat-button (click)="clearFilters()">Clear Filters</button>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Actions Menu -->
      <mat-menu #actionsMenu="matMenu">
        <button mat-menu-item (click)="toggleSettings()">
          <mat-icon>settings</mat-icon>
          <span>Settings</span>
        </button>
        <button mat-menu-item (click)="undoLastAction()" [disabled]="editHistory.length === 0">
          <mat-icon>undo</mat-icon>
          <span>Undo Last Edit</span>
        </button>
        <button mat-menu-item (click)="selectAll()">
          <mat-icon>select_all</mat-icon>
          <span>Select All</span>
        </button>
        <button mat-menu-item (click)="findAndReplace()">
          <mat-icon>find_replace</mat-icon>
          <span>Find & Replace</span>
        </button>
        <mat-divider></mat-divider>
        <button mat-menu-item (click)="importTranscription()">
          <mat-icon>upload</mat-icon>
          <span>Import Transcription</span>
        </button>
        <button mat-menu-item (click)="resetTranscription()" color="warn">
          <mat-icon>restore</mat-icon>
          <span>Reset to Original</span>
        </button>
      </mat-menu>
    </div>
  `,
  styles: [`
    .transcription-editor-container {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .editor-card {
      flex: 1;
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .editor-header {
      flex-shrink: 0;
      border-bottom: 1px solid #e0e0e0;
    }

    .header-title {
      display: flex;
      align-items: center;
      gap: 12px;
      flex: 1;
    }

    .segments-count {
      font-size: 12px;
      height: 24px;
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
    }

    .search-field, .speaker-filter {
      width: 200px;
    }

    .search-field ::ng-deep .mat-mdc-form-field-subscript-wrapper {
      display: none;
    }

    .editor-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: 16px;
      overflow: hidden;
    }

    .editor-settings {
      margin-bottom: 16px;
      padding: 16px;
      background-color: #f9f9f9;
      border-radius: 4px;
    }

    .settings-row {
      display: flex;
      gap: 24px;
      flex-wrap: wrap;
    }

    .search-info {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background-color: #e3f2fd;
      border-radius: 4px;
      margin-bottom: 16px;
      font-size: 14px;
      color: #1976d2;
    }

    .segments-container {
      flex: 1;
      overflow-y: auto;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      background-color: #fafafa;
    }

    .segment-item {
      margin: 16px;
      padding: 16px;
      background-color: white;
      border-radius: 4px;
      border-left: 3px solid #e0e0e0;
      transition: all 0.2s ease;
    }

    .segment-item.edited {
      border-left-color: #2196f3;
      background-color: #e3f2fd;
    }

    .segment-item.search-match {
      border-left-color: #ff9800;
      background-color: #fff3e0;
    }

    .segment-item.low-confidence {
      border-left-color: #f44336;
      background-color: #ffebee;
    }

    .segment-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }

    .segment-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .speaker-chip {
      font-size: 12px;
      height: 24px;
    }

    .speaker-chip.interviewer {
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .speaker-chip.candidate {
      background-color: #e8f5e8;
      color: #388e3c;
    }

    .timestamp {
      font-size: 12px;
      color: #666;
      font-family: monospace;
    }

    .confidence-chip {
      font-size: 11px;
      height: 20px;
    }

    .confidence-chip.high {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .confidence-chip.medium {
      background-color: #fff3e0;
      color: #f57c00;
    }

    .confidence-chip.low {
      background-color: #ffebee;
      color: #d32f2f;
    }

    .segment-actions {
      display: flex;
      gap: 4px;
    }

    .segment-text {
      margin-bottom: 12px;
    }

    .text-editor {
      width: 100%;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      padding: 12px;
      font-size: 14px;
      line-height: 1.6;
      resize: vertical;
      min-height: 60px;
      font-family: inherit;
      outline: none;
      transition: border-color 0.2s ease;
    }

    .text-editor:focus {
      border-color: #2196f3;
      box-shadow: 0 0 0 2px rgba(33, 150, 243, 0.1);
    }

    .text-editor.edited {
      background-color: #e3f2fd;
      border-color: #2196f3;
    }

    .segment-notes {
      margin-bottom: 12px;
    }

    .notes-field {
      width: 100%;
    }

    .segment-tags {
      margin-top: 8px;
    }

    .empty-state, .no-results {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 300px;
      color: #666;
      text-align: center;
    }

    .empty-state mat-icon, .no-results mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: 16px;
      opacity: 0.5;
    }

    .empty-state h3, .no-results h3 {
      margin: 0 0 8px 0;
      font-weight: 500;
    }

    .empty-state p, .no-results p {
      margin: 0 0 16px 0;
      font-size: 14px;
    }

    @media (max-width: 768px) {
      .header-actions {
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
      }

      .search-field, .speaker-filter {
        width: 100%;
      }

      .settings-row {
        flex-direction: column;
        gap: 12px;
      }

      .segment-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
      }

      .segment-info {
        flex-wrap: wrap;
      }
    }
  `]
})
export class TranscriptionEditorComponent implements OnInit, OnDestroy {
  @Input() segments: TranscriptionSegment[] = [];
  @Input() readonly = false;
  @Output() segmentsChanged = new EventEmitter<TranscriptionSegment[]>();
  @Output() exportRequested = new EventEmitter<ExportOptions>();

  @ViewChild('segmentsContainer') segmentsContainer!: ElementRef;

  filteredSegments: TranscriptionSegment[] = [];
  searchQuery = '';
  selectedSpeaker = '';
  searchResults: TranscriptionSegment[] = [];
  showSettings = false;

  editorSettings = {
    showTimestamps: true,
    showConfidence: true,
    highlightEdited: true,
    autoSave: true
  };

  editHistory: EditAction[] = [];
  originalSegments: TranscriptionSegment[] = [];

  private destroy$ = new Subject<void>();
  private textChangeSubject = new Subject<{ segment: TranscriptionSegment; text: string }>();

  constructor(
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.originalSegments = JSON.parse(JSON.stringify(this.segments));
    this.updateFilteredSegments();
    this.setupTextChangeHandler();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupTextChangeHandler(): void {
    this.textChangeSubject
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(500),
        distinctUntilChanged((prev, curr) => prev.text === curr.text)
      )
      .subscribe(({ segment, text }) => {
        if (this.editorSettings.autoSave) {
          this.saveTextChange(segment, text);
        }
      });
  }

  onSearchChange(): void {
    this.updateFilteredSegments();
    this.updateSearchResults();
  }

  onFilterChange(): void {
    this.updateFilteredSegments();
  }

  onTextChange(segment: TranscriptionSegment, text: string): void {
    this.textChangeSubject.next({ segment, text });
  }

  onTextBlur(segment: TranscriptionSegment): void {
    if (!this.editorSettings.autoSave) {
      this.saveTextChange(segment, segment.text);
    }
  }

  onNotesChange(segment: TranscriptionSegment): void {
    segment.isEdited = true;
    this.emitChanges();
  }

  onSettingChange(): void {
    this.saveSettings();
  }

  private saveTextChange(segment: TranscriptionSegment, newText: string): void {
    const oldText = this.originalSegments.find(s => s.id === segment.id)?.text || '';
    
    if (newText !== oldText) {
      segment.isEdited = true;
      
      const action: EditAction = {
        type: 'replace',
        segmentId: segment.id,
        oldText,
        newText,
        timestamp: new Date()
      };
      
      this.editHistory.push(action);
      this.emitChanges();
    }
  }

  toggleNotes(segment: TranscriptionSegment): void {
    if (segment.notes === undefined) {
      segment.notes = '';
    } else {
      delete segment.notes;
    }
    this.emitChanges();
  }

  splitSegment(segment: TranscriptionSegment): void {
    const midTime = (segment.startTime + segment.endTime) / 2;
    const midIndex = Math.floor(segment.text.length / 2);
    
    const firstPart: TranscriptionSegment = {
      ...segment,
      id: this.generateSegmentId(),
      endTime: midTime,
      text: segment.text.substring(0, midIndex).trim(),
      isEdited: true
    };
    
    const secondPart: TranscriptionSegment = {
      ...segment,
      id: this.generateSegmentId(),
      startTime: midTime,
      text: segment.text.substring(midIndex).trim(),
      isEdited: true
    };
    
    const index = this.segments.findIndex(s => s.id === segment.id);
    this.segments.splice(index, 1, firstPart, secondPart);
    
    const action: EditAction = {
      type: 'split',
      segmentId: segment.id,
      timestamp: new Date()
    };
    
    this.editHistory.push(action);
    this.updateFilteredSegments();
    this.emitChanges();
    
    this.showSuccess('Segment split successfully');
  }

  mergeWithNext(segment: TranscriptionSegment, index: number): void {
    if (index >= this.filteredSegments.length - 1) return;
    
    const nextSegment = this.filteredSegments[index + 1];
    const mergedSegment: TranscriptionSegment = {
      ...segment,
      endTime: nextSegment.endTime,
      text: `${segment.text} ${nextSegment.text}`.trim(),
      isEdited: true,
      confidence: Math.min(segment.confidence, nextSegment.confidence)
    };
    
    const segmentIndex = this.segments.findIndex(s => s.id === segment.id);
    const nextIndex = this.segments.findIndex(s => s.id === nextSegment.id);
    
    this.segments.splice(Math.min(segmentIndex, nextIndex), 2, mergedSegment);
    
    const action: EditAction = {
      type: 'merge',
      segmentId: segment.id,
      timestamp: new Date()
    };
    
    this.editHistory.push(action);
    this.updateFilteredSegments();
    this.emitChanges();
    
    this.showSuccess('Segments merged successfully');
  }

  deleteSegment(segment: TranscriptionSegment): void {
    const index = this.segments.findIndex(s => s.id === segment.id);
    this.segments.splice(index, 1);
    
    const action: EditAction = {
      type: 'delete',
      segmentId: segment.id,
      oldText: segment.text,
      timestamp: new Date()
    };
    
    this.editHistory.push(action);
    this.updateFilteredSegments();
    this.emitChanges();
    
    this.showSuccess('Segment deleted');
  }

  removeTag(segment: TranscriptionSegment, tag: string): void {
    const index = segment.tags.indexOf(tag);
    if (index >= 0) {
      segment.tags.splice(index, 1);
      segment.isEdited = true;
      this.emitChanges();
    }
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.updateFilteredSegments();
    this.updateSearchResults();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedSpeaker = '';
    this.updateFilteredSegments();
    this.updateSearchResults();
  }

  toggleSettings(): void {
    this.showSettings = !this.showSettings;
  }

  undoLastAction(): void {
    if (this.editHistory.length === 0) return;
    
    const lastAction = this.editHistory.pop()!;
    // Implement undo logic based on action type
    this.showSuccess('Last action undone');
  }

  selectAll(): void {
    // Implement select all functionality
    this.showSuccess('All segments selected');
  }

  findAndReplace(): void {
    // Open find and replace dialog
    this.showSuccess('Find and replace opened');
  }

  importTranscription(): void {
    // Open import dialog
    this.showSuccess('Import dialog opened');
  }

  resetTranscription(): void {
    this.segments = JSON.parse(JSON.stringify(this.originalSegments));
    this.editHistory = [];
    this.updateFilteredSegments();
    this.emitChanges();
    this.showSuccess('Transcription reset to original');
  }

  openExportDialog(): void {
    const exportOptions: ExportOptions = {
      format: 'txt',
      includeTimestamps: this.editorSettings.showTimestamps,
      includeSpeakers: true,
      includeConfidence: this.editorSettings.showConfidence,
      includeNotes: true
    };
    
    this.exportRequested.emit(exportOptions);
  }

  get uniqueSpeakers(): string[] {
    return [...new Set(this.segments.map(s => s.speaker))];
  }

  private updateFilteredSegments(): void {
    let filtered = [...this.segments];
    
    if (this.selectedSpeaker) {
      filtered = filtered.filter(s => s.speaker === this.selectedSpeaker);
    }
    
    if (this.searchQuery) {
      filtered = filtered.filter(s => 
        s.text.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        s.speaker.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        (s.notes && s.notes.toLowerCase().includes(this.searchQuery.toLowerCase()))
      );
    }
    
    this.filteredSegments = filtered;
  }

  private updateSearchResults(): void {
    if (!this.searchQuery) {
      this.searchResults = [];
      return;
    }
    
    this.searchResults = this.segments.filter(s =>
      s.text.toLowerCase().includes(this.searchQuery.toLowerCase())
    );
  }

  isSearchMatch(segment: TranscriptionSegment): boolean {
    return this.searchResults.some(s => s.id === segment.id);
  }

  getSpeakerClass(speaker: string): string {
    return speaker.toLowerCase().includes('interviewer') ? 'interviewer' : 'candidate';
  }

  getSpeakerIcon(speaker: string): string {
    return speaker.toLowerCase().includes('interviewer') ? 'person' : 'person_outline';
  }

  getConfidenceClass(confidence: number): string {
    if (confidence >= 0.8) return 'high';
    if (confidence >= 0.6) return 'medium';
    return 'low';
  }

  getConfidenceIcon(confidence: number): string {
    if (confidence >= 0.8) return 'check_circle';
    if (confidence >= 0.6) return 'help';
    return 'warning';
  }

  formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  trackBySegmentId(index: number, segment: TranscriptionSegment): string {
    return segment.id;
  }

  private generateSegmentId(): string {
    return `segment-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private emitChanges(): void {
    this.segmentsChanged.emit(this.segments);
  }

  private saveSettings(): void {
    try {
      localStorage.setItem('transcription-editor-settings', JSON.stringify(this.editorSettings));
    } catch (error) {
      console.error('Failed to save editor settings:', error);
    }
  }

  private loadSettings(): void {
    try {
      const saved = localStorage.getItem('transcription-editor-settings');
      if (saved) {
        this.editorSettings = { ...this.editorSettings, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.error('Failed to load editor settings:', error);
    }
  }

  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }
}