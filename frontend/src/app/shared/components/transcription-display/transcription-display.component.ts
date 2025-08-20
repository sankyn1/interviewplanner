import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSelectModule } from '@angular/material/select';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil, debounceTime } from 'rxjs';

import { TranscriptionService, TranscriptionResult, TranscriptionState } from '../../../core/services/transcription.service';
import { SocketService, TranscriptionUpdate } from '../../../core/services/socket.service';

export interface TranscriptionEntry {
  id: string;
  speaker: string;
  text: string;
  timestamp: Date;
  confidence: number;
  isPartial: boolean;
  isEdited?: boolean;
}

export interface TranscriptionSettings {
  autoScroll: boolean;
  showTimestamps: boolean;
  showConfidence: boolean;
  showSpeakerLabels: boolean;
  fontSize: 'small' | 'medium' | 'large';
  language: string;
}

@Component({
  selector: 'app-transcription-display',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatMenuModule,
    MatSlideToggleModule,
    MatSelectModule,
    FormsModule
  ],
  template: `
    <div class="transcription-container">
      <mat-card class="transcription-card">
        <mat-card-header class="transcription-header">
          <mat-card-title class="header-title">
            <mat-icon [color]="transcriptionState.isListening ? 'primary' : 'default'">
              {{ transcriptionState.isListening ? 'mic' : 'mic_off' }}
            </mat-icon>
            Live Transcription
            <mat-chip 
              class="status-chip"
              [class]="getStatusClass()">
              {{ getStatusText() }}
            </mat-chip>
          </mat-card-title>
          
          <div class="header-actions">
            <!-- Settings Menu -->
            <button 
              mat-icon-button 
              [matMenuTriggerFor]="settingsMenu"
              matTooltip="Transcription Settings">
              <mat-icon>settings</mat-icon>
            </button>
            
            <!-- Clear Transcription -->
            <button 
              mat-icon-button 
              (click)="clearTranscription()"
              matTooltip="Clear Transcription"
              [disabled]="transcriptionEntries.length === 0">
              <mat-icon>clear_all</mat-icon>
            </button>
            
            <!-- Download Transcription -->
            <button 
              mat-icon-button 
              (click)="downloadTranscription()"
              matTooltip="Download Transcription"
              [disabled]="transcriptionEntries.length === 0">
              <mat-icon>download</mat-icon>
            </button>
            
            <!-- Toggle Transcription -->
            <button 
              mat-icon-button 
              (click)="toggleTranscription()"
              [matTooltip]="transcriptionState.isActive ? 'Stop Transcription' : 'Start Transcription'"
              [color]="transcriptionState.isActive ? 'warn' : 'primary'">
              <mat-icon>{{ transcriptionState.isActive ? 'stop' : 'play_arrow' }}</mat-icon>
            </button>
          </div>
        </mat-card-header>

        <mat-card-content class="transcription-content">
          <!-- Transcription Stats -->
          <div class="transcription-stats" *ngIf="showStats">
            <div class="stat-item">
              <mat-icon>schedule</mat-icon>
              <span>{{ formatDuration(transcriptionState.sessionDuration) }}</span>
            </div>
            <div class="stat-item">
              <mat-icon>text_fields</mat-icon>
              <span>{{ transcriptionState.totalWords }} words</span>
            </div>
            <div class="stat-item" *ngIf="averageConfidence > 0">
              <mat-icon>trending_up</mat-icon>
              <span>{{ (averageConfidence * 100).toFixed(0) }}% confidence</span>
            </div>
          </div>

          <!-- Error Display -->
          <div class="error-display" *ngIf="transcriptionState.error">
            <mat-icon color="warn">error</mat-icon>
            <span>{{ transcriptionState.error }}</span>
            <button mat-button color="primary" (click)="retryTranscription()">
              <mat-icon>refresh</mat-icon>
              Retry
            </button>
          </div>

          <!-- Transcription Display -->
          <div 
            class="transcription-display"
            [class]="'font-size-' + settings.fontSize"
            #transcriptionContainer>
            
            <!-- Empty State -->
            <div class="empty-state" *ngIf="transcriptionEntries.length === 0 && !transcriptionState.isActive">
              <mat-icon>mic_none</mat-icon>
              <h3>No Transcription Available</h3>
              <p>Start transcription to see live speech-to-text conversion</p>
            </div>

            <!-- Waiting State -->
            <div class="waiting-state" *ngIf="transcriptionEntries.length === 0 && transcriptionState.isActive">
              <mat-spinner diameter="32"></mat-spinner>
              <p>Listening for speech...</p>
            </div>

            <!-- Transcription Entries -->
            <div class="transcription-entries" *ngIf="transcriptionEntries.length > 0">
              <div 
                *ngFor="let entry of transcriptionEntries; trackBy: trackByEntryId"
                class="transcription-entry"
                [class.partial]="entry.isPartial"
                [class.edited]="entry.isEdited"
                [class.low-confidence]="entry.confidence < 0.7">
                
                <!-- Speaker Label -->
                <div class="speaker-info" *ngIf="settings.showSpeakerLabels">
                  <mat-chip class="speaker-chip" [class]="getSpeakerClass(entry.speaker)">
                    <mat-icon>{{ getSpeakerIcon(entry.speaker) }}</mat-icon>
                    {{ entry.speaker }}
                  </mat-chip>
                </div>

                <!-- Transcription Text -->
                <div class="transcription-text">
                  <span 
                    class="text-content"
                    [contentEditable]="allowEditing && !entry.isPartial"
                    (blur)="onTextEdit(entry, $event)"
                    [attr.data-placeholder]="entry.isPartial ? 'Listening...' : ''">
                    {{ entry.text }}
                  </span>
                  
                  <!-- Confidence Indicator -->
                  <div class="confidence-indicator" *ngIf="settings.showConfidence && !entry.isPartial">
                    <mat-icon 
                      class="confidence-icon"
                      [matTooltip]="'Confidence: ' + (entry.confidence * 100).toFixed(0) + '%'"
                      [class]="getConfidenceClass(entry.confidence)">
                      {{ getConfidenceIcon(entry.confidence) }}
                    </mat-icon>
                  </div>
                </div>

                <!-- Timestamp -->
                <div class="timestamp" *ngIf="settings.showTimestamps">
                  {{ formatTimestamp(entry.timestamp) }}
                </div>
              </div>

              <!-- Current Partial Text -->
              <div class="current-partial" *ngIf="currentPartialText">
                <div class="speaker-info" *ngIf="settings.showSpeakerLabels">
                  <mat-chip class="speaker-chip current">
                    <mat-icon>mic</mat-icon>
                    Speaking...
                  </mat-chip>
                </div>
                <div class="transcription-text partial-text">
                  <span class="text-content">{{ currentPartialText }}</span>
                  <mat-spinner diameter="16" class="listening-spinner"></mat-spinner>
                </div>
              </div>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Settings Menu -->
      <mat-menu #settingsMenu="matMenu" class="settings-menu">
        <div class="menu-content" (click)="$event.stopPropagation()">
          <h4>Display Settings</h4>
          
          <div class="setting-item">
            <mat-slide-toggle 
              [(ngModel)]="settings.autoScroll"
              (change)="onSettingChange()">
              Auto-scroll to latest
            </mat-slide-toggle>
          </div>
          
          <div class="setting-item">
            <mat-slide-toggle 
              [(ngModel)]="settings.showTimestamps"
              (change)="onSettingChange()">
              Show timestamps
            </mat-slide-toggle>
          </div>
          
          <div class="setting-item">
            <mat-slide-toggle 
              [(ngModel)]="settings.showConfidence"
              (change)="onSettingChange()">
              Show confidence scores
            </mat-slide-toggle>
          </div>
          
          <div class="setting-item">
            <mat-slide-toggle 
              [(ngModel)]="settings.showSpeakerLabels"
              (change)="onSettingChange()">
              Show speaker labels
            </mat-slide-toggle>
          </div>
          
          <div class="setting-item">
            <label>Font Size:</label>
            <mat-select 
              [(ngModel)]="settings.fontSize"
              (selectionChange)="onSettingChange()">
              <mat-option value="small">Small</mat-option>
              <mat-option value="medium">Medium</mat-option>
              <mat-option value="large">Large</mat-option>
            </mat-select>
          </div>
          
          <div class="setting-item">
            <label>Language:</label>
            <mat-select 
              [(ngModel)]="settings.language"
              (selectionChange)="onLanguageChange()">
              <mat-option *ngFor="let lang of supportedLanguages" [value]="lang.code">
                {{ lang.name }}
              </mat-option>
            </mat-select>
          </div>
        </div>
      </mat-menu>
    </div>
  `,
  styles: [`
    .transcription-container {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .transcription-card {
      flex: 1;
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .transcription-header {
      flex-shrink: 0;
      border-bottom: 1px solid #e0e0e0;
    }

    .header-title {
      display: flex;
      align-items: center;
      gap: 12px;
      flex: 1;
    }

    .status-chip {
      font-size: 12px;
      height: 24px;
    }

    .status-chip.active {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .status-chip.inactive {
      background-color: #f5f5f5;
      color: #666;
    }

    .status-chip.error {
      background-color: #ffebee;
      color: #d32f2f;
    }

    .header-actions {
      display: flex;
      gap: 8px;
    }

    .transcription-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: 16px;
      overflow: hidden;
    }

    .transcription-stats {
      display: flex;
      gap: 24px;
      margin-bottom: 16px;
      padding: 12px;
      background-color: #f9f9f9;
      border-radius: 4px;
    }

    .stat-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 14px;
      color: #666;
    }

    .stat-item mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .error-display {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px;
      background-color: #ffebee;
      border-radius: 4px;
      color: #d32f2f;
      margin-bottom: 16px;
    }

    .transcription-display {
      flex: 1;
      overflow-y: auto;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      background-color: #fafafa;
    }

    .transcription-display.font-size-small {
      font-size: 12px;
    }

    .transcription-display.font-size-medium {
      font-size: 14px;
    }

    .transcription-display.font-size-large {
      font-size: 16px;
    }

    .empty-state, .waiting-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 200px;
      color: #666;
      text-align: center;
    }

    .empty-state mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: 16px;
      opacity: 0.5;
    }

    .empty-state h3 {
      margin: 0 0 8px 0;
      font-weight: 500;
    }

    .empty-state p {
      margin: 0;
      font-size: 14px;
    }

    .waiting-state {
      gap: 16px;
    }

    .transcription-entries {
      padding: 16px;
    }

    .transcription-entry {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 16px;
      padding: 12px;
      background-color: white;
      border-radius: 4px;
      border-left: 3px solid #e0e0e0;
      transition: all 0.2s ease;
    }

    .transcription-entry.partial {
      border-left-color: #ff9800;
      background-color: #fff8e1;
    }

    .transcription-entry.edited {
      border-left-color: #2196f3;
      background-color: #e3f2fd;
    }

    .transcription-entry.low-confidence {
      border-left-color: #f44336;
      background-color: #ffebee;
    }

    .speaker-info {
      display: flex;
      align-items: center;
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

    .speaker-chip.current {
      background-color: #fff3e0;
      color: #f57c00;
      animation: pulse 2s infinite;
    }

    .transcription-text {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      flex: 1;
    }

    .text-content {
      flex: 1;
      line-height: 1.6;
      word-wrap: break-word;
      outline: none;
    }

    .text-content[contenteditable="true"]:hover {
      background-color: #f0f0f0;
      cursor: text;
    }

    .text-content[contenteditable="true"]:focus {
      background-color: #fff;
      border: 1px solid #2196f3;
      border-radius: 2px;
      padding: 4px;
    }

    .partial-text {
      opacity: 0.7;
      font-style: italic;
    }

    .confidence-indicator {
      flex-shrink: 0;
    }

    .confidence-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .confidence-icon.high {
      color: #4caf50;
    }

    .confidence-icon.medium {
      color: #ff9800;
    }

    .confidence-icon.low {
      color: #f44336;
    }

    .timestamp {
      font-size: 12px;
      color: #999;
      align-self: flex-end;
    }

    .current-partial {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      background-color: #fff8e1;
      border-radius: 4px;
      border-left: 3px solid #ff9800;
      animation: pulse 2s infinite;
    }

    .listening-spinner {
      margin-left: 8px;
    }

    .settings-menu .menu-content {
      padding: 16px;
      min-width: 250px;
    }

    .settings-menu h4 {
      margin: 0 0 16px 0;
      color: #333;
      font-weight: 500;
    }

    .setting-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      gap: 16px;
    }

    .setting-item label {
      font-size: 14px;
      color: #666;
      min-width: 80px;
    }

    .setting-item mat-select {
      min-width: 120px;
    }

    @keyframes pulse {
      0% { opacity: 1; }
      50% { opacity: 0.7; }
      100% { opacity: 1; }
    }

    @media (max-width: 768px) {
      .transcription-stats {
        flex-direction: column;
        gap: 8px;
      }

      .header-actions {
        flex-wrap: wrap;
      }

      .settings-menu .menu-content {
        min-width: 200px;
      }
    }
  `]
})
export class TranscriptionDisplayComponent implements OnInit, OnDestroy, AfterViewChecked {
  @Input() interviewId?: string;
  @Input() allowEditing = true;
  @Input() showStats = true;
  @Input() autoStart = false;
  @Output() transcriptionChanged = new EventEmitter<TranscriptionEntry[]>();
  @Output() transcriptionError = new EventEmitter<string>();

  @ViewChild('transcriptionContainer') transcriptionContainer!: ElementRef;

  transcriptionEntries: TranscriptionEntry[] = [];
  currentPartialText = '';
  transcriptionState: TranscriptionState = {
    isActive: false,
    isListening: false,
    language: 'en-US',
    totalWords: 0,
    sessionDuration: 0
  };

  settings: TranscriptionSettings = {
    autoScroll: true,
    showTimestamps: true,
    showConfidence: true,
    showSpeakerLabels: true,
    fontSize: 'medium',
    language: 'en-US'
  };

  supportedLanguages = [
    { code: 'en-US', name: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)' },
    { code: 'es-ES', name: 'Spanish' },
    { code: 'fr-FR', name: 'French' },
    { code: 'de-DE', name: 'German' },
    { code: 'it-IT', name: 'Italian' },
    { code: 'pt-BR', name: 'Portuguese (Brazil)' },
    { code: 'ja-JP', name: 'Japanese' },
    { code: 'ko-KR', name: 'Korean' },
    { code: 'zh-CN', name: 'Chinese (Simplified)' }
  ];

  private destroy$ = new Subject<void>();
  private shouldScrollToBottom = false;

  constructor(
    private transcriptionService: TranscriptionService,
    private socketService: SocketService
  ) {}

  ngOnInit(): void {
    this.setupSubscriptions();
    this.loadSettings();
    
    if (this.autoStart && this.transcriptionService.isTranscriptionSupported()) {
      this.startTranscription();
    }
  }

  ngOnDestroy(): void {
    this.transcriptionService.cleanup();
    this.destroy$.next();
    this.destroy$.complete();
    this.saveSettings();
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom && this.settings.autoScroll) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  private setupSubscriptions(): void {
    // Local transcription service
    this.transcriptionService.transcriptionState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.transcriptionState = state;
      });

    this.transcriptionService.transcriptionResult$
      .pipe(takeUntil(this.destroy$))
      .subscribe(result => {
        this.handleTranscriptionResult(result);
      });

    this.transcriptionService.error$
      .pipe(takeUntil(this.destroy$))
      .subscribe(error => {
        this.transcriptionError.emit(error);
      });

    // Remote transcription updates via SignalR
    if (this.interviewId) {
      this.socketService.transcriptionUpdates$
        .pipe(takeUntil(this.destroy$))
        .subscribe(update => {
          if (update.sessionId === this.interviewId) {
            this.handleRemoteTranscriptionUpdate(update);
          }
        });
    }
  }

  private handleTranscriptionResult(result: TranscriptionResult): void {
    if (result.isFinal) {
      // Add final transcription entry
      const entry: TranscriptionEntry = {
        id: this.generateEntryId(),
        speaker: this.getCurrentSpeaker(),
        text: result.text.trim(),
        timestamp: result.timestamp,
        confidence: result.confidence,
        isPartial: false
      };

      if (entry.text) {
        this.transcriptionEntries.push(entry);
        this.currentPartialText = '';
        this.shouldScrollToBottom = true;
        this.transcriptionChanged.emit(this.transcriptionEntries);
        
        // Send to other participants if in interview
        if (this.interviewId) {
          this.sendTranscriptionUpdate(entry);
        }
      }
    } else {
      // Update partial text
      this.currentPartialText = result.text.trim();
    }
  }

  private handleRemoteTranscriptionUpdate(update: TranscriptionUpdate): void {
    if (update.isPartial) {
      // Handle partial updates from remote participants
      return;
    }

    const entry: TranscriptionEntry = {
      id: this.generateEntryId(),
      speaker: update.speakerId || 'Remote Participant',
      text: update.text.trim(),
      timestamp: update.timestamp,
      confidence: 0.9, // Default confidence for remote updates
      isPartial: false
    };

    if (entry.text) {
      this.transcriptionEntries.push(entry);
      this.shouldScrollToBottom = true;
      this.transcriptionChanged.emit(this.transcriptionEntries);
    }
  }

  async toggleTranscription(): Promise<void> {
    if (this.transcriptionState.isActive) {
      this.stopTranscription();
    } else {
      await this.startTranscription();
    }
  }

  private async startTranscription(): Promise<void> {
    try {
      await this.transcriptionService.startTranscription({
        language: this.settings.language,
        continuous: true,
        interimResults: true
      });
    } catch (error) {
      console.error('Failed to start transcription:', error);
      this.transcriptionError.emit('Failed to start transcription');
    }
  }

  private stopTranscription(): void {
    this.transcriptionService.stopTranscription();
    this.currentPartialText = '';
  }

  retryTranscription(): void {
    this.stopTranscription();
    setTimeout(() => {
      this.startTranscription();
    }, 1000);
  }

  clearTranscription(): void {
    this.transcriptionEntries = [];
    this.currentPartialText = '';
    this.transcriptionChanged.emit(this.transcriptionEntries);
  }

  downloadTranscription(): void {
    const content = this.generateTranscriptionText();
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcription-${this.interviewId || 'session'}-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  onTextEdit(entry: TranscriptionEntry, event: Event): void {
    const target = event.target as HTMLElement;
    const newText = target.textContent?.trim() || '';
    
    if (newText !== entry.text) {
      entry.text = newText;
      entry.isEdited = true;
      this.transcriptionChanged.emit(this.transcriptionEntries);
    }
  }

  onSettingChange(): void {
    this.saveSettings();
    if (this.settings.autoScroll) {
      this.shouldScrollToBottom = true;
    }
  }

  onLanguageChange(): void {
    this.saveSettings();
    
    // Restart transcription with new language if active
    if (this.transcriptionState.isActive) {
      this.stopTranscription();
      setTimeout(() => {
        this.startTranscription();
      }, 500);
    }
  }

  getStatusText(): string {
    if (this.transcriptionState.error) {
      return 'Error';
    } else if (this.transcriptionState.isListening) {
      return 'Active';
    } else if (this.transcriptionState.isActive) {
      return 'Ready';
    } else {
      return 'Inactive';
    }
  }

  getStatusClass(): string {
    if (this.transcriptionState.error) {
      return 'error';
    } else if (this.transcriptionState.isActive) {
      return 'active';
    } else {
      return 'inactive';
    }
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

  formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
  }

  formatTimestamp(timestamp: Date): string {
    return timestamp.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit' 
    });
  }

  trackByEntryId(index: number, entry: TranscriptionEntry): string {
    return entry.id;
  }

  get averageConfidence(): number {
    if (this.transcriptionEntries.length === 0) return 0;
    
    const total = this.transcriptionEntries.reduce((sum, entry) => sum + entry.confidence, 0);
    return total / this.transcriptionEntries.length;
  }

  private generateEntryId(): string {
    return `entry-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private getCurrentSpeaker(): string {
    // This could be enhanced to detect different speakers
    // For now, assume current user is the speaker
    return 'Current User';
  }

  private generateTranscriptionText(): string {
    let content = `Interview Transcription\n`;
    content += `Generated: ${new Date().toLocaleString()}\n`;
    content += `Duration: ${this.formatDuration(this.transcriptionState.sessionDuration)}\n`;
    content += `Total Words: ${this.transcriptionState.totalWords}\n\n`;
    content += `${'='.repeat(50)}\n\n`;

    this.transcriptionEntries.forEach(entry => {
      const timestamp = this.settings.showTimestamps ? `[${this.formatTimestamp(entry.timestamp)}] ` : '';
      const speaker = this.settings.showSpeakerLabels ? `${entry.speaker}: ` : '';
      const confidence = this.settings.showConfidence ? ` (${(entry.confidence * 100).toFixed(0)}%)` : '';
      const edited = entry.isEdited ? ' [EDITED]' : '';
      
      content += `${timestamp}${speaker}${entry.text}${confidence}${edited}\n\n`;
    });

    return content;
  }

  private async sendTranscriptionUpdate(entry: TranscriptionEntry): Promise<void> {
    if (!this.interviewId) return;

    try {
      await this.socketService.sendTranscriptionUpdate(
        this.interviewId,
        entry.text,
        false,
        entry.speaker
      );
    } catch (error) {
      console.error('Failed to send transcription update:', error);
    }
  }

  private scrollToBottom(): void {
    if (this.transcriptionContainer?.nativeElement) {
      const element = this.transcriptionContainer.nativeElement;
      element.scrollTop = element.scrollHeight;
    }
  }

  private loadSettings(): void {
    const saved = localStorage.getItem('transcription-settings');
    if (saved) {
      try {
        this.settings = { ...this.settings, ...JSON.parse(saved) };
      } catch (error) {
        console.error('Failed to load transcription settings:', error);
      }
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem('transcription-settings', JSON.stringify(this.settings));
    } catch (error) {
      console.error('Failed to save transcription settings:', error);
    }
  }
}