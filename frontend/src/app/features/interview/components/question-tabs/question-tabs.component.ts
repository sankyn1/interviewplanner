import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subject, takeUntil } from 'rxjs';

import { InterviewService } from '../../../../core/services/interview.service';
import { Question, QuestionGenerationRequest } from '../../../../core/models/interview.models';
import { DifficultyLevel } from '../../../../core/models/common.models';

@Component({
  selector: 'app-question-tabs',
  standalone: true,
  imports: [
    CommonModule,
    MatTabsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatExpansionModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="question-tabs-container">
      <mat-tab-group [(selectedIndex)]="selectedTabIndex" (selectedTabChange)="onTabChange($event)">
        <!-- Database Questions Tab -->
        <mat-tab label="Database Questions">
          <div class="tab-content">
            <div class="tab-header">
              <h3>Question Bank</h3>
              <button 
                mat-raised-button 
                color="primary"
                (click)="loadDatabaseQuestions()"
                [disabled]="loadingDatabaseQuestions">
                <mat-icon>refresh</mat-icon>
                Refresh Questions
              </button>
            </div>

            <div class="loading-container" *ngIf="loadingDatabaseQuestions">
              <mat-spinner diameter="40"></mat-spinner>
              <p>Loading questions...</p>
            </div>

            <div class="questions-container" *ngIf="!loadingDatabaseQuestions">
              <div class="technology-group" *ngFor="let group of groupedDatabaseQuestions">
                <mat-expansion-panel>
                  <mat-expansion-panel-header>
                    <mat-panel-title>
                      {{ group.technology }}
                      <mat-chip class="question-count">{{ group.questions.length }}</mat-chip>
                    </mat-panel-title>
                  </mat-expansion-panel-header>

                  <div class="questions-list">
                    <mat-card 
                      *ngFor="let question of group.questions; trackBy: trackByQuestionId"
                      class="question-card"
                      [class.selected]="selectedQuestion?.id === question.id">
                      
                      <mat-card-header>
                        <mat-card-title class="question-title">
                          {{ question.questionText }}
                        </mat-card-title>
                        <mat-card-subtitle>
                          <mat-chip 
                            [class]="'difficulty-' + question.difficulty.toLowerCase()">
                            {{ question.difficulty }}
                          </mat-chip>
                          <mat-chip class="type-chip">{{ question.type }}</mat-chip>
                        </mat-card-subtitle>
                      </mat-card-header>

                      <mat-card-content>
                        <div class="question-metadata" *ngIf="question.metadata">
                          <span class="estimated-time" *ngIf="question.metadata.estimatedTime">
                            <mat-icon>schedule</mat-icon>
                            {{ question.metadata.estimatedTime }} min
                          </span>
                          <div class="tags" *ngIf="question.metadata.tags?.length">
                            <mat-chip *ngFor="let tag of question.metadata.tags" class="tag-chip">
                              {{ tag }}
                            </mat-chip>
                          </div>
                        </div>
                      </mat-card-content>

                      <mat-card-actions>
                        <button 
                          mat-button 
                          color="primary"
                          (click)="selectQuestion(question)">
                          Select Question
                        </button>
                        <button 
                          mat-button
                          (click)="toggleAnswer(question.id)"
                          *ngIf="question.answer">
                          {{ showAnswers[question.id] ? 'Hide' : 'Show' }} Answer
                        </button>
                      </mat-card-actions>

                      <div class="answer-section" *ngIf="showAnswers[question.id] && question.answer">
                        <mat-card class="answer-card">
                          <mat-card-header>
                            <mat-card-title>Sample Answer</mat-card-title>
                          </mat-card-header>
                          <mat-card-content>
                            <pre>{{ question.answer }}</pre>
                          </mat-card-content>
                        </mat-card>
                      </div>
                    </mat-card>
                  </div>
                </mat-expansion-panel>
              </div>

              <div class="empty-state" *ngIf="groupedDatabaseQuestions.length === 0">
                <mat-icon>quiz</mat-icon>
                <h4>No questions available</h4>
                <p>No questions found for the selected technologies.</p>
                <button mat-raised-button color="primary" (click)="loadDatabaseQuestions()">
                  Load Questions
                </button>
              </div>
            </div>
          </div>
        </mat-tab>

        <!-- AI Generated Questions Tab -->
        <mat-tab label="AI Generated Questions">
          <div class="tab-content">
            <div class="tab-header">
              <h3>AI Generated Questions</h3>
              <button 
                mat-raised-button 
                color="accent"
                (click)="generateAIQuestions()"
                [disabled]="loadingAIQuestions">
                <mat-icon>auto_awesome</mat-icon>
                Generate Questions
              </button>
            </div>

            <div class="loading-container" *ngIf="loadingAIQuestions">
              <mat-spinner diameter="40"></mat-spinner>
              <p>Generating AI questions...</p>
            </div>

            <div class="questions-container" *ngIf="!loadingAIQuestions">
              <div class="questions-list">
                <mat-card 
                  *ngFor="let question of aiQuestions; trackBy: trackByQuestionId"
                  class="question-card ai-question"
                  [class.selected]="selectedQuestion?.id === question.id">
                  
                  <mat-card-header>
                    <mat-card-title class="question-title">
                      {{ question.questionText }}
                    </mat-card-title>
                    <mat-card-subtitle>
                      <mat-chip class="ai-chip">
                        <mat-icon>auto_awesome</mat-icon>
                        AI Generated
                      </mat-chip>
                      <mat-chip 
                        [class]="'difficulty-' + question.difficulty.toLowerCase()">
                        {{ question.difficulty }}
                      </mat-chip>
                      <mat-chip class="type-chip">{{ question.type }}</mat-chip>
                    </mat-card-subtitle>
                  </mat-card-header>

                  <mat-card-content>
                    <div class="question-metadata" *ngIf="question.metadata">
                      <span class="technology" *ngIf="question.technology">
                        <mat-icon>code</mat-icon>
                        {{ question.technology }}
                      </span>
                      <div class="context" *ngIf="question.metadata.context">
                        <strong>Context:</strong> {{ question.metadata.context }}
                      </div>
                      <div class="hints" *ngIf="question.metadata.hints?.length">
                        <strong>Hints:</strong>
                        <ul>
                          <li *ngFor="let hint of question.metadata.hints">{{ hint }}</li>
                        </ul>
                      </div>
                    </div>
                  </mat-card-content>

                  <mat-card-actions>
                    <button 
                      mat-button 
                      color="primary"
                      (click)="selectQuestion(question)">
                      Select Question
                    </button>
                    <button 
                      mat-button
                      (click)="toggleAnswer(question.id)"
                      *ngIf="question.answer">
                      {{ showAnswers[question.id] ? 'Hide' : 'Show' }} Answer
                    </button>
                    <button 
                      mat-button 
                      color="accent"
                      (click)="generateFollowUp(question)">
                      Generate Follow-up
                    </button>
                  </mat-card-actions>

                  <div class="answer-section" *ngIf="showAnswers[question.id] && question.answer">
                    <mat-card class="answer-card">
                      <mat-card-header>
                        <mat-card-title>Sample Answer</mat-card-title>
                      </mat-card-header>
                      <mat-card-content>
                        <pre>{{ question.answer }}</pre>
                      </mat-card-content>
                    </mat-card>
                  </div>
                </mat-card>
              </div>

              <div class="empty-state" *ngIf="aiQuestions.length === 0">
                <mat-icon>auto_awesome</mat-icon>
                <h4>No AI questions generated</h4>
                <p>Click "Generate Questions" to create AI-powered questions based on the candidate's profile.</p>
                <button mat-raised-button color="accent" (click)="generateAIQuestions()">
                  Generate Questions
                </button>
              </div>
            </div>
          </div>
        </mat-tab>
      </mat-tab-group>

      <!-- Selected Question Display -->
      <div class="selected-question-panel" *ngIf="selectedQuestion">
        <mat-card class="selected-question-card">
          <mat-card-header>
            <mat-card-title>Current Question</mat-card-title>
            <button 
              mat-icon-button 
              (click)="clearSelection()"
              matTooltip="Clear selection">
              <mat-icon>close</mat-icon>
            </button>
          </mat-card-header>
          <mat-card-content>
            <h4>{{ selectedQuestion.questionText }}</h4>
            <div class="question-details">
              <mat-chip [class]="'difficulty-' + selectedQuestion.difficulty.toLowerCase()">
                {{ selectedQuestion.difficulty }}
              </mat-chip>
              <mat-chip class="type-chip">{{ selectedQuestion.type }}</mat-chip>
              <mat-chip class="source-chip">{{ selectedQuestion.source }}</mat-chip>
            </div>
          </mat-card-content>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .question-tabs-container {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .mat-tab-group {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .tab-content {
      padding: 16px;
      height: 100%;
      overflow-y: auto;
    }

    .tab-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e0e0e0;
    }

    .tab-header h3 {
      margin: 0;
      color: #333;
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px;
      gap: 16px;
    }

    .questions-container {
      height: calc(100% - 80px);
    }

    .technology-group {
      margin-bottom: 16px;
    }

    .question-count {
      margin-left: 8px;
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .questions-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px 0;
    }

    .question-card {
      cursor: pointer;
      transition: all 0.2s ease;
      border-left: 4px solid transparent;
    }

    .question-card:hover {
      box-shadow: 0 4px 8px rgba(0,0,0,0.12);
      transform: translateY(-1px);
    }

    .question-card.selected {
      border-left-color: #1976d2;
      background-color: #f3f9ff;
    }

    .question-card.ai-question {
      border-left-color: #9c27b0;
    }

    .question-card.ai-question.selected {
      background-color: #faf4ff;
    }

    .question-title {
      font-size: 16px;
      line-height: 1.4;
      margin-bottom: 8px;
    }

    .mat-card-subtitle {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 12px;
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

    .ai-chip {
      background-color: #f3e5f5;
      color: #7b1fa2;
    }

    .ai-chip mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      margin-right: 4px;
    }

    .source-chip {
      background-color: #e1f5fe;
      color: #0277bd;
    }

    .question-metadata {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 14px;
      color: #666;
    }

    .estimated-time {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .estimated-time mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .technology {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .technology mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .tags {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }

    .tag-chip {
      font-size: 12px;
      height: 24px;
      background-color: #f0f0f0;
      color: #666;
    }

    .context {
      font-style: italic;
      background-color: #f9f9f9;
      padding: 8px;
      border-radius: 4px;
      border-left: 3px solid #2196f3;
    }

    .hints ul {
      margin: 4px 0;
      padding-left: 16px;
    }

    .answer-section {
      margin-top: 16px;
    }

    .answer-card {
      background-color: #f8f9fa;
      border-left: 4px solid #28a745;
    }

    .answer-card pre {
      white-space: pre-wrap;
      font-family: 'Roboto Mono', monospace;
      font-size: 14px;
      line-height: 1.4;
      margin: 0;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px;
      text-align: center;
      color: #666;
    }

    .empty-state mat-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      margin-bottom: 16px;
      color: #ccc;
    }

    .empty-state h4 {
      margin: 0 0 8px 0;
      color: #333;
    }

    .empty-state p {
      margin: 0 0 24px 0;
      max-width: 400px;
    }

    .selected-question-panel {
      border-top: 1px solid #e0e0e0;
      padding: 16px;
      background-color: #fafafa;
    }

    .selected-question-card {
      margin: 0;
    }

    .selected-question-card .mat-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .question-details {
      display: flex;
      gap: 8px;
      margin-top: 12px;
      flex-wrap: wrap;
    }
  `]
})
export class QuestionTabsComponent implements OnInit, OnDestroy {
  @Input() technologies: string[] = [];
  @Input() experienceLevel: string = 'Mid';
  @Input() candidateResume?: string;
  @Output() questionSelected = new EventEmitter<Question>();

  selectedTabIndex = 0;
  selectedQuestion?: Question;
  
  databaseQuestions: Question[] = [];
  aiQuestions: Question[] = [];
  groupedDatabaseQuestions: { technology: string; questions: Question[] }[] = [];
  
  loadingDatabaseQuestions = false;
  loadingAIQuestions = false;
  showAnswers: { [key: string]: boolean } = {};

  private destroy$ = new Subject<void>();

  constructor(
    private interviewService: InterviewService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.setupSubscriptions();
    this.loadDatabaseQuestions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSubscriptions(): void {
    // Listen for new AI questions
    this.interviewService.questions$
      .pipe(takeUntil(this.destroy$))
      .subscribe(question => {
        if (question.source === 'AIGenerated') {
          this.aiQuestions.push(question);
        }
      });
  }

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
    if (event.index === 1 && this.aiQuestions.length === 0) {
      // Auto-generate AI questions when switching to AI tab for the first time
      this.generateAIQuestions();
    }
  }

  async loadDatabaseQuestions(): Promise<void> {
    if (this.technologies.length === 0) {
      this.showError('No technologies specified for loading questions');
      return;
    }

    this.loadingDatabaseQuestions = true;
    
    try {
      const response = await this.interviewService.getDatabaseQuestions(this.technologies).toPromise();
      
      if (response?.success && response.data) {
        this.databaseQuestions = response.data;
        this.groupQuestionsByTechnology();
      } else {
        this.showError('Failed to load database questions');
      }
    } catch (error) {
      console.error('Error loading database questions:', error);
      this.showError('Failed to load database questions');
    } finally {
      this.loadingDatabaseQuestions = false;
    }
  }

  async generateAIQuestions(): Promise<void> {
    if (this.technologies.length === 0) {
      this.showError('No technologies specified for AI question generation');
      return;
    }

    this.loadingAIQuestions = true;
    
    try {
      const request: QuestionGenerationRequest = {
        technologies: this.technologies,
        experienceLevel: this.experienceLevel as any,
        candidateResume: this.candidateResume,
        questionCount: 5
      };

      const response = await this.interviewService.generateQuestions(request).toPromise();
      
      if (response?.success && response.data) {
        this.aiQuestions = response.data.questions;
        this.showSuccess(`Generated ${this.aiQuestions.length} AI questions`);
      } else {
        this.showError('Failed to generate AI questions');
      }
    } catch (error) {
      console.error('Error generating AI questions:', error);
      this.showError('Failed to generate AI questions');
    } finally {
      this.loadingAIQuestions = false;
    }
  }

  async generateFollowUp(question: Question): Promise<void> {
    try {
      const request = {
        context: question.questionText,
        currentQuestion: question,
        technologies: this.technologies,
        experienceLevel: this.experienceLevel as any
      };

      const response = await this.interviewService.generateFollowUpQuestion(request).toPromise();
      
      if (response?.success && response.data) {
        this.aiQuestions.push(response.data);
        this.showSuccess('Follow-up question generated');
      } else {
        this.showError('Failed to generate follow-up question');
      }
    } catch (error) {
      console.error('Error generating follow-up question:', error);
      this.showError('Failed to generate follow-up question');
    }
  }

  selectQuestion(question: Question): void {
    this.selectedQuestion = question;
    this.questionSelected.emit(question);
    
    // Send question selection to other participants
    const interviewContext = this.interviewService.getCurrentInterview();
    if (interviewContext) {
      this.interviewService.sendQuestionUpdate(
        interviewContext.interview.id,
        question,
        question.source === 'AIGenerated' ? 'ai' : 'database'
      );
    }
  }

  clearSelection(): void {
    this.selectedQuestion = undefined;
  }

  toggleAnswer(questionId: string): void {
    this.showAnswers[questionId] = !this.showAnswers[questionId];
  }

  trackByQuestionId(index: number, question: Question): string {
    return question.id;
  }

  private groupQuestionsByTechnology(): void {
    const groups = new Map<string, Question[]>();
    
    this.databaseQuestions.forEach(question => {
      if (!groups.has(question.technology)) {
        groups.set(question.technology, []);
      }
      groups.get(question.technology)!.push(question);
    });

    this.groupedDatabaseQuestions = Array.from(groups.entries()).map(([technology, questions]) => ({
      technology,
      questions: questions.sort((a, b) => {
        // Sort by difficulty: Easy -> Medium -> Hard
        const difficultyOrder = { 'Easy': 1, 'Medium': 2, 'Hard': 3 };
        return difficultyOrder[a.difficulty as keyof typeof difficultyOrder] - 
               difficultyOrder[b.difficulty as keyof typeof difficultyOrder];
      })
    }));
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