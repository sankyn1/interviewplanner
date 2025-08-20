import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatDividerModule } from '@angular/material/divider';
import { Subject, takeUntil } from 'rxjs';

import { InterviewService } from '../../../../core/services/interview.service';
import { 
  Question, 
  QuestionGenerationRequest, 
  FollowUpQuestionRequest,
  TranscriptionChunk,
  InterviewContext
} from '../../../../core/models/interview.models';
import { DifficultyLevel } from '../../../../core/models/common.models';

interface AIRequest {
  id: string;
  type: 'question-generation' | 'follow-up' | 'assessment' | 'suggestion';
  prompt: string;
  timestamp: Date;
  status: 'pending' | 'completed' | 'error';
  result?: any;
  error?: string;
}

@Component({
  selector: 'app-ai-assistant-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatExpansionModule,
    MatDividerModule
  ],
  template: `
    <div class="ai-assistant-panel">
      <mat-card class="assistant-header">
        <mat-card-header>
          <mat-card-title>
            <mat-icon>auto_awesome</mat-icon>
            AI Assistant
          </mat-card-title>
          <mat-card-subtitle>
            Real-time interview assistance powered by AI
          </mat-card-subtitle>
        </mat-card-header>
      </mat-card>

      <!-- Quick Actions -->
      <mat-card class="quick-actions">
        <mat-card-header>
          <mat-card-title>Quick Actions</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="action-buttons">
            <button 
              mat-raised-button 
              color="primary"
              (click)="generateContextualQuestions()"
              [disabled]="isProcessing">
              <mat-icon>quiz</mat-icon>
              Generate Questions
            </button>
            
            <button 
              mat-raised-button 
              color="accent"
              (click)="generateFollowUp()"
              [disabled]="isProcessing || !hasRecentTranscription">
              <mat-icon>chat</mat-icon>
              Follow-up Question
            </button>
            
            <button 
              mat-raised-button
              (click)="assessCandidate()"
              [disabled]="isProcessing || !hasTranscription">
              <mat-icon>assessment</mat-icon>
              Assess Response
            </button>
            
            <button 
              mat-raised-button
              (click)="getSuggestions()"
              [disabled]="isProcessing">
              <mat-icon>lightbulb</mat-icon>
              Get Suggestions
            </button>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Custom Prompt -->
      <mat-card class="custom-prompt">
        <mat-card-header>
          <mat-card-title>Custom AI Request</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Enter your prompt</mat-label>
            <textarea 
              matInput 
              [(ngModel)]="customPrompt"
              placeholder="Ask AI for specific help, questions, or analysis..."
              rows="3">
            </textarea>
          </mat-form-field>
          
          <div class="prompt-controls">
            <mat-form-field appearance="outline">
              <mat-label>Difficulty Level</mat-label>
              <mat-select [(ngModel)]="selectedDifficulty">
                <mat-option value="Easy">Easy</mat-option>
                <mat-option value="Medium">Medium</mat-option>
                <mat-option value="Hard">Hard</mat-option>
              </mat-select>
            </mat-form-field>
            
            <button 
              mat-raised-button 
              color="primary"
              (click)="submitCustomPrompt()"
              [disabled]="!customPrompt.trim() || isProcessing">
              <mat-icon>send</mat-icon>
              Send Request
            </button>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- AI Responses -->
      <mat-card class="ai-responses">
        <mat-card-header>
          <mat-card-title>AI Responses</mat-card-title>
          <button 
            mat-icon-button 
            (click)="clearResponses()"
            matTooltip="Clear all responses">
            <mat-icon>clear_all</mat-icon>
          </button>
        </mat-card-header>
        <mat-card-content>
          <div class="responses-container">
            <div 
              *ngFor="let request of aiRequests; trackBy: trackByRequestId"
              class="response-item">
              
              <mat-expansion-panel [expanded]="request.status === 'completed'">
                <mat-expansion-panel-header>
                  <mat-panel-title>
                    <mat-icon [class]="getRequestStatusClass(request.status)">
                      {{ getRequestStatusIcon(request.status) }}
                    </mat-icon>
                    {{ getRequestTypeLabel(request.type) }}
                  </mat-panel-title>
                  <mat-panel-description>
                    {{ request.timestamp | date:'short' }}
                  </mat-panel-description>
                </mat-expansion-panel-header>

                <div class="request-content">
                  <div class="request-prompt">
                    <strong>Request:</strong>
                    <p>{{ request.prompt }}</p>
                  </div>

                  <mat-divider></mat-divider>

                  <div class="request-result" *ngIf="request.status === 'completed' && request.result">
                    <strong>Response:</strong>
                    
                    <!-- Question Results -->
                    <div *ngIf="request.type === 'question-generation' || request.type === 'follow-up'" 
                         class="question-results">
                      <div 
                        *ngFor="let question of request.result.questions || [request.result]"
                        class="generated-question">
                        <mat-card class="question-card">
                          <mat-card-header>
                            <mat-card-title>{{ question.questionText }}</mat-card-title>
                            <mat-card-subtitle>
                              <mat-chip [class]="'difficulty-' + question.difficulty?.toLowerCase()">
                                {{ question.difficulty }}
                              </mat-chip>
                              <mat-chip class="type-chip">{{ question.type }}</mat-chip>
                            </mat-card-subtitle>
                          </mat-card-header>
                          <mat-card-actions>
                            <button 
                              mat-button 
                              color="primary"
                              (click)="useQuestion(question)">
                              Use Question
                            </button>
                          </mat-card-actions>
                        </mat-card>
                      </div>
                    </div>

                    <!-- Assessment Results -->
                    <div *ngIf="request.type === 'assessment'" class="assessment-results">
                      <div class="assessment-summary">
                        <h4>Candidate Assessment</h4>
                        <div class="assessment-scores" *ngIf="request.result.technicalSkills">
                          <div 
                            *ngFor="let skill of request.result.technicalSkills"
                            class="skill-score">
                            <span class="skill-name">{{ skill.technology }}</span>
                            <div class="score-bar">
                              <div 
                                class="score-fill"
                                [style.width.%]="skill.score * 10">
                              </div>
                            </div>
                            <span class="score-value">{{ skill.score }}/10</span>
                          </div>
                        </div>
                        <div class="assessment-feedback" *ngIf="request.result.overallRecommendation">
                          <p><strong>Recommendation:</strong> {{ request.result.overallRecommendation }}</p>
                        </div>
                      </div>
                    </div>

                    <!-- General Text Results -->
                    <div *ngIf="request.type === 'suggestion'" class="text-results">
                      <pre>{{ request.result }}</pre>
                    </div>
                  </div>

                  <div class="request-error" *ngIf="request.status === 'error'">
                    <mat-icon color="warn">error</mat-icon>
                    <span>{{ request.error }}</span>
                  </div>

                  <div class="request-loading" *ngIf="request.status === 'pending'">
                    <mat-spinner diameter="24"></mat-spinner>
                    <span>Processing request...</span>
                  </div>
                </div>
              </mat-expansion-panel>
            </div>

            <div class="empty-state" *ngIf="aiRequests.length === 0">
              <mat-icon>auto_awesome</mat-icon>
              <h4>No AI requests yet</h4>
              <p>Use the quick actions or custom prompt to get AI assistance during the interview.</p>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Context Information -->
      <mat-card class="context-info">
        <mat-card-header>
          <mat-card-title>Interview Context</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="context-details">
            <div class="context-item">
              <strong>Technologies:</strong>
              <div class="tech-chips">
                <mat-chip *ngFor="let tech of technologies">{{ tech }}</mat-chip>
              </div>
            </div>
            <div class="context-item">
              <strong>Experience Level:</strong> {{ experienceLevel }}
            </div>
            <div class="context-item">
              <strong>Transcription Available:</strong> 
              <mat-icon [color]="hasTranscription ? 'primary' : 'warn'">
                {{ hasTranscription ? 'check_circle' : 'cancel' }}
              </mat-icon>
            </div>
          </div>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .ai-assistant-panel {
      height: 100%;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .assistant-header .mat-card-title {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .assistant-header mat-icon {
      color: #9c27b0;
    }

    .action-buttons {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    .action-buttons button {
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: flex-start;
    }

    .full-width {
      width: 100%;
    }

    .prompt-controls {
      display: flex;
      gap: 12px;
      align-items: flex-end;
      margin-top: 12px;
    }

    .prompt-controls mat-form-field {
      flex: 1;
    }

    .responses-container {
      max-height: 400px;
      overflow-y: auto;
    }

    .response-item {
      margin-bottom: 12px;
    }

    .mat-expansion-panel-header mat-icon {
      margin-right: 8px;
    }

    .mat-expansion-panel-header mat-icon.status-pending {
      color: #ff9800;
      animation: spin 1s linear infinite;
    }

    .mat-expansion-panel-header mat-icon.status-completed {
      color: #4caf50;
    }

    .mat-expansion-panel-header mat-icon.status-error {
      color: #f44336;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    .request-content {
      padding: 16px 0;
    }

    .request-prompt {
      margin-bottom: 16px;
    }

    .request-prompt p {
      background-color: #f5f5f5;
      padding: 12px;
      border-radius: 4px;
      margin: 8px 0;
      font-style: italic;
    }

    .request-result {
      margin-top: 16px;
    }

    .question-results {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .generated-question .question-card {
      margin: 0;
      background-color: #f8f9ff;
      border-left: 4px solid #9c27b0;
    }

    .difficulty-easy {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .difficulty-medium {
      background-color: #fff3e0;
      color: #f57c00;
    }

    .difficulty-hard {
      background-color: #ffebee;
      color: #d32f2f;
    }

    .type-chip {
      background-color: #f5f5f5;
      color: #666;
    }

    .assessment-results {
      background-color: #f8f9fa;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #17a2b8;
    }

    .assessment-scores {
      margin: 16px 0;
    }

    .skill-score {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;
    }

    .skill-name {
      min-width: 100px;
      font-weight: 500;
    }

    .score-bar {
      flex: 1;
      height: 8px;
      background-color: #e0e0e0;
      border-radius: 4px;
      overflow: hidden;
    }

    .score-fill {
      height: 100%;
      background-color: #4caf50;
      transition: width 0.3s ease;
    }

    .score-value {
      min-width: 40px;
      text-align: right;
      font-weight: 500;
    }

    .assessment-feedback {
      margin-top: 16px;
      padding: 12px;
      background-color: #e3f2fd;
      border-radius: 4px;
    }

    .text-results pre {
      white-space: pre-wrap;
      font-family: inherit;
      background-color: #f8f9fa;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #6c757d;
    }

    .request-error {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #f44336;
      background-color: #ffebee;
      padding: 12px;
      border-radius: 4px;
    }

    .request-loading {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      color: #666;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 32px;
      text-align: center;
      color: #666;
    }

    .empty-state mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: 16px;
      color: #ccc;
    }

    .context-details {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .context-item {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .tech-chips {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }

    .tech-chips mat-chip {
      font-size: 12px;
      height: 24px;
    }
  `]
})
export class AIAssistantPanelComponent implements OnInit, OnDestroy {
  @Input() technologies: string[] = [];
  @Input() experienceLevel: string = 'Mid';
  @Input() candidateResume?: string;
  @Output() questionGenerated = new EventEmitter<Question>();

  customPrompt = '';
  selectedDifficulty: DifficultyLevel = 'Medium';
  isProcessing = false;
  
  aiRequests: AIRequest[] = [];
  transcriptionChunks: TranscriptionChunk[] = [];
  interviewContext?: InterviewContext;

  private destroy$ = new Subject<void>();

  constructor(
    private interviewService: InterviewService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.setupSubscriptions();
    this.loadInterviewContext();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get hasTranscription(): boolean {
    return this.transcriptionChunks.length > 0;
  }

  get hasRecentTranscription(): boolean {
    if (this.transcriptionChunks.length === 0) return false;
    
    const lastChunk = this.transcriptionChunks[this.transcriptionChunks.length - 1];
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return new Date(lastChunk.timestamp) > fiveMinutesAgo;
  }

  private setupSubscriptions(): void {
    // Listen for transcription updates
    this.interviewService.transcription$
      .pipe(takeUntil(this.destroy$))
      .subscribe(chunk => {
        this.transcriptionChunks.push(chunk);
        // Keep only last 50 chunks to manage memory
        if (this.transcriptionChunks.length > 50) {
          this.transcriptionChunks = this.transcriptionChunks.slice(-50);
        }
      });

    // Listen for interview context updates
    this.interviewService.currentInterview$
      .pipe(takeUntil(this.destroy$))
      .subscribe(context => {
        this.interviewContext = context || undefined;
      });
  }

  private loadInterviewContext(): void {
    this.interviewContext = this.interviewService.getCurrentInterview() || undefined;
  }

  async generateContextualQuestions(): Promise<void> {
    const request: AIRequest = {
      id: this.generateRequestId(),
      type: 'question-generation',
      prompt: `Generate interview questions for ${this.technologies.join(', ')} at ${this.experienceLevel} level`,
      timestamp: new Date(),
      status: 'pending'
    };

    this.aiRequests.unshift(request);
    this.isProcessing = true;

    try {
      const questionRequest: QuestionGenerationRequest = {
        technologies: this.technologies,
        experienceLevel: this.experienceLevel as any,
        candidateResume: this.candidateResume,
        difficulty: this.selectedDifficulty,
        questionCount: 3
      };

      const response = await this.interviewService.generateQuestions(questionRequest).toPromise();
      
      if (response?.success && response.data) {
        request.status = 'completed';
        request.result = response.data;
        this.showSuccess('Questions generated successfully');
      } else {
        throw new Error('Failed to generate questions');
      }
    } catch (error) {
      request.status = 'error';
      request.error = error instanceof Error ? error.message : 'Unknown error';
      this.showError('Failed to generate questions');
    } finally {
      this.isProcessing = false;
    }
  }

  async generateFollowUp(): Promise<void> {
    if (!this.hasRecentTranscription) {
      this.showError('No recent transcription available for follow-up questions');
      return;
    }

    const recentTranscription = this.transcriptionChunks
      .slice(-5)
      .map(chunk => `${chunk.speaker}: ${chunk.text}`)
      .join('\n');

    const request: AIRequest = {
      id: this.generateRequestId(),
      type: 'follow-up',
      prompt: `Generate follow-up question based on recent conversation`,
      timestamp: new Date(),
      status: 'pending'
    };

    this.aiRequests.unshift(request);
    this.isProcessing = true;

    try {
      const followUpRequest: FollowUpQuestionRequest = {
        context: recentTranscription,
        technologies: this.technologies,
        experienceLevel: this.experienceLevel as any
      };

      const response = await this.interviewService.generateFollowUpQuestion(followUpRequest).toPromise();
      
      if (response?.success && response.data) {
        request.status = 'completed';
        request.result = response.data;
        this.showSuccess('Follow-up question generated');
      } else {
        throw new Error('Failed to generate follow-up question');
      }
    } catch (error) {
      request.status = 'error';
      request.error = error instanceof Error ? error.message : 'Unknown error';
      this.showError('Failed to generate follow-up question');
    } finally {
      this.isProcessing = false;
    }
  }

  async assessCandidate(): Promise<void> {
    if (!this.hasTranscription) {
      this.showError('No transcription available for assessment');
      return;
    }

    const fullTranscription = this.transcriptionChunks
      .map(chunk => `${chunk.speaker}: ${chunk.text}`)
      .join('\n');

    const request: AIRequest = {
      id: this.generateRequestId(),
      type: 'assessment',
      prompt: 'Assess candidate performance based on interview transcription',
      timestamp: new Date(),
      status: 'pending'
    };

    this.aiRequests.unshift(request);
    this.isProcessing = true;

    try {
      // This would call a backend endpoint for AI assessment
      // For now, simulate the response
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      request.status = 'completed';
      request.result = {
        technicalSkills: this.technologies.map(tech => ({
          technology: tech,
          score: Math.floor(Math.random() * 4) + 6, // 6-10 range
          feedback: `Demonstrated good understanding of ${tech} concepts`
        })),
        overallRecommendation: 'Candidate shows strong technical skills and good communication'
      };
      
      this.showSuccess('Assessment completed');
    } catch (error) {
      request.status = 'error';
      request.error = error instanceof Error ? error.message : 'Unknown error';
      this.showError('Failed to assess candidate');
    } finally {
      this.isProcessing = false;
    }
  }

  async getSuggestions(): Promise<void> {
    const context = this.hasTranscription ? 
      this.transcriptionChunks.slice(-3).map(c => c.text).join(' ') :
      'No conversation context available';

    const request: AIRequest = {
      id: this.generateRequestId(),
      type: 'suggestion',
      prompt: 'Get interview suggestions based on current context',
      timestamp: new Date(),
      status: 'pending'
    };

    this.aiRequests.unshift(request);
    this.isProcessing = true;

    try {
      // Simulate AI suggestion generation
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const suggestions = [
        'Consider asking about specific project experiences',
        'Explore problem-solving approach with a coding challenge',
        'Discuss team collaboration and communication skills',
        'Ask about handling technical challenges and learning new technologies'
      ];

      request.status = 'completed';
      request.result = suggestions.join('\n\n');
      this.showSuccess('Suggestions generated');
    } catch (error) {
      request.status = 'error';
      request.error = error instanceof Error ? error.message : 'Unknown error';
      this.showError('Failed to get suggestions');
    } finally {
      this.isProcessing = false;
    }
  }

  async submitCustomPrompt(): Promise<void> {
    if (!this.customPrompt.trim()) return;

    const request: AIRequest = {
      id: this.generateRequestId(),
      type: 'suggestion',
      prompt: this.customPrompt,
      timestamp: new Date(),
      status: 'pending'
    };

    this.aiRequests.unshift(request);
    this.isProcessing = true;

    try {
      // This would send the custom prompt to the AI service
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      request.status = 'completed';
      request.result = `AI response to: "${this.customPrompt}"\n\nThis is a simulated response. In the actual implementation, this would be processed by the AI service.`;
      
      this.customPrompt = '';
      this.showSuccess('Custom request processed');
    } catch (error) {
      request.status = 'error';
      request.error = error instanceof Error ? error.message : 'Unknown error';
      this.showError('Failed to process custom request');
    } finally {
      this.isProcessing = false;
    }
  }

  useQuestion(question: Question): void {
    this.questionGenerated.emit(question);
    this.showSuccess('Question added to interview');
  }

  clearResponses(): void {
    this.aiRequests = [];
  }

  trackByRequestId(index: number, request: AIRequest): string {
    return request.id;
  }

  getRequestStatusIcon(status: string): string {
    switch (status) {
      case 'pending': return 'hourglass_empty';
      case 'completed': return 'check_circle';
      case 'error': return 'error';
      default: return 'help';
    }
  }

  getRequestStatusClass(status: string): string {
    return `status-${status}`;
  }

  getRequestTypeLabel(type: string): string {
    switch (type) {
      case 'question-generation': return 'Question Generation';
      case 'follow-up': return 'Follow-up Question';
      case 'assessment': return 'Candidate Assessment';
      case 'suggestion': return 'AI Suggestions';
      default: return 'AI Request';
    }
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }

  private showError(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 5000,
      panelClass: ['error-snackbar']
    });
  }
}