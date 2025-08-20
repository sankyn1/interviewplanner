import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSliderModule } from '@angular/material/slider';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatDividerModule } from '@angular/material/divider';
import { Subject, takeUntil } from 'rxjs';

import { InterviewService } from '../../../../core/services/interview.service';
import { 
  Feedback, 
  AIAssessment, 
  SkillAssessment, 
  InterviewContext,
  Question 
} from '../../../../core/models/interview.models';

@Component({
  selector: 'app-feedback-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSliderModule,
    MatCheckboxModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatExpansionModule,
    MatDividerModule
  ],
  template: `
    <div class="feedback-form-container">
      <form [formGroup]="feedbackForm" (ngSubmit)="onSubmit()">
        
        <!-- Interview Summary -->
        <mat-card class="summary-card">
          <mat-card-header>
            <mat-card-title>
              <mat-icon>assessment</mat-icon>
              Interview Summary
            </mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <div class="interview-details">
              <div class="detail-item">
                <strong>Candidate:</strong> {{ candidateName }}
              </div>
              <div class="detail-item">
                <strong>Duration:</strong> {{ formatDuration(interviewDuration) }}
              </div>
              <div class="detail-item">
                <strong>Technologies:</strong>
                <div class="tech-chips">
                  <mat-chip *ngFor="let tech of technologies">{{ tech }}</mat-chip>
                </div>
              </div>
              <div class="detail-item">
                <strong>Questions Asked:</strong> {{ questionsAsked.length }}
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <!-- Rating Section -->
        <mat-card class="rating-card">
          <mat-card-header>
            <mat-card-title>Overall Ratings</mat-card-title>
            <mat-card-subtitle>Rate the candidate on a scale of 1-10</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <div class="rating-section">
              
              <!-- Technical Rating -->
              <div class="rating-item">
                <div class="rating-header">
                  <label>Technical Skills</label>
                  <span class="rating-value">{{ feedbackForm.get('technicalRating')?.value }}/10</span>
                </div>
                <mat-slider 
                  formControlName="technicalRating"
                  min="1" 
                  max="10" 
                  step="1" 
                  discrete
                  showTickMarks>
                </mat-slider>
                <div class="rating-description">
                  {{ getTechnicalRatingDescription() }}
                </div>
              </div>

              <!-- Communication Rating -->
              <div class="rating-item">
                <div class="rating-header">
                  <label>Communication Skills</label>
                  <span class="rating-value">{{ feedbackForm.get('communicationRating')?.value }}/10</span>
                </div>
                <mat-slider 
                  formControlName="communicationRating"
                  min="1" 
                  max="10" 
                  step="1" 
                  discrete
                  showTickMarks>
                </mat-slider>
                <div class="rating-description">
                  {{ getCommunicationRatingDescription() }}
                </div>
              </div>

              <!-- Overall Rating -->
              <div class="rating-item">
                <div class="rating-header">
                  <label>Overall Performance</label>
                  <span class="rating-value">{{ feedbackForm.get('overallRating')?.value }}/10</span>
                </div>
                <mat-slider 
                  formControlName="overallRating"
                  min="1" 
                  max="10" 
                  step="1" 
                  discrete
                  showTickMarks>
                </mat-slider>
                <div class="rating-description">
                  {{ getOverallRatingDescription() }}
                </div>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <!-- Detailed Feedback -->
        <mat-card class="feedback-card">
          <mat-card-header>
            <mat-card-title>Detailed Feedback</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            
            <!-- Strengths -->
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Candidate Strengths</mat-label>
              <textarea 
                matInput 
                formControlName="strengths"
                placeholder="What did the candidate do well? Highlight their key strengths..."
                rows="3">
              </textarea>
            </mat-form-field>

            <!-- Areas for Improvement -->
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Areas for Improvement</mat-label>
              <textarea 
                matInput 
                formControlName="areasForImprovement"
                placeholder="What areas could the candidate improve on?"
                rows="3">
              </textarea>
            </mat-form-field>

            <!-- General Comments -->
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Additional Comments</mat-label>
              <textarea 
                matInput 
                formControlName="generalComments"
                placeholder="Any additional observations or comments about the interview..."
                rows="4">
              </textarea>
            </mat-form-field>

            <!-- Recommendation -->
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Recommendation</mat-label>
              <mat-select formControlName="recommendation">
                <mat-option value="strong-hire">Strong Hire</mat-option>
                <mat-option value="hire">Hire</mat-option>
                <mat-option value="no-hire">No Hire</mat-option>
                <mat-option value="strong-no-hire">Strong No Hire</mat-option>
              </mat-select>
            </mat-form-field>
          </mat-card-content>
        </mat-card>

        <!-- Technology-Specific Feedback -->
        <mat-card class="tech-feedback-card">
          <mat-card-header>
            <mat-card-title>Technology-Specific Assessment</mat-card-title>
            <mat-card-subtitle>Rate the candidate's proficiency in each technology</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <div class="tech-assessments">
              <div 
                *ngFor="let tech of technologies; let i = index"
                class="tech-assessment">
                <div class="tech-header">
                  <h4>{{ tech }}</h4>
                  <span class="tech-rating">{{ getTechRating(i) }}/10</span>
                </div>
                <!-- <mat-slider 
                  [value]="getTechRating(i)"
                  (input)="updateTechRating(i, ($event.target as any)?.value)"
                  min="1" 
                  max="10" 
                  step="1" 
                  discrete
                  showTickMarks>
                </mat-slider> -->
                <mat-form-field appearance="outline" class="tech-comments">
                  <mat-label>Comments for {{ tech }}</mat-label>
                  <textarea 
                    matInput 
                    [value]="getTechComments(i)"
                    (input)="updateTechComments(i, $event)"
                    placeholder="Specific feedback for {{ tech }} skills..."
                    rows="2">
                  </textarea>
                </mat-form-field>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <!-- AI Assessment -->
        <mat-card class="ai-assessment-card" *ngIf="aiAssessment">
          <mat-card-header>
            <mat-card-title>
              <mat-icon>auto_awesome</mat-icon>
              AI Assessment
            </mat-card-title>
            <mat-card-subtitle>AI-generated analysis based on interview transcription</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <mat-expansion-panel>
              <mat-expansion-panel-header>
                <mat-panel-title>View AI Analysis</mat-panel-title>
                <mat-panel-description>
                  Confidence: {{ (aiAssessment.confidenceScore * 100).toFixed(0) }}%
                </mat-panel-description>
              </mat-expansion-panel-header>

              <div class="ai-assessment-content">
                <!-- AI Technical Skills -->
                <div class="ai-section" *ngIf="aiAssessment.technicalSkills?.length">
                  <h4>Technical Skills Assessment</h4>
                  <div class="ai-skills">
                    <div 
                      *ngFor="let skill of aiAssessment.technicalSkills"
                      class="ai-skill">
                      <div class="skill-header">
                        <span class="skill-name">{{ skill.technology }}</span>
                        <span class="skill-score">{{ skill.score }}/10</span>
                      </div>
                      <div class="skill-feedback">{{ skill.feedback }}</div>
                      <div class="skill-examples" *ngIf="skill.examples?.length">
                        <strong>Examples:</strong>
                        <ul>
                          <li *ngFor="let example of skill.examples">{{ example }}</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- AI Communication Assessment -->
                <div class="ai-section" *ngIf="aiAssessment.communicationSkills">
                  <h4>Communication Skills Assessment</h4>
                  <div class="communication-scores">
                    <div class="comm-score">
                      <span>Clarity:</span>
                      <span>{{ aiAssessment.communicationSkills.clarity }}/10</span>
                    </div>
                    <div class="comm-score">
                      <span>Confidence:</span>
                      <span>{{ aiAssessment.communicationSkills.confidence }}/10</span>
                    </div>
                    <div class="comm-score">
                      <span>Responsiveness:</span>
                      <span>{{ aiAssessment.communicationSkills.responsiveness }}/10</span>
                    </div>
                  </div>
                  <p>{{ aiAssessment.communicationSkills.feedback }}</p>
                </div>

                <!-- AI Recommendation -->
                <div class="ai-section">
                  <h4>AI Recommendation</h4>
                  <p class="ai-recommendation">{{ aiAssessment.overallRecommendation }}</p>
                </div>

                <!-- AI Strengths and Improvements -->
                <div class="ai-section" *ngIf="aiAssessment.strengths?.length || aiAssessment.areasForImprovement?.length">
                  <div class="ai-strengths" *ngIf="aiAssessment.strengths?.length">
                    <h4>AI-Identified Strengths</h4>
                    <ul>
                      <li *ngFor="let strength of aiAssessment.strengths">{{ strength }}</li>
                    </ul>
                  </div>
                  <div class="ai-improvements" *ngIf="aiAssessment.areasForImprovement?.length">
                    <h4>AI-Identified Areas for Improvement</h4>
                    <ul>
                      <li *ngFor="let improvement of aiAssessment.areasForImprovement">{{ improvement }}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </mat-expansion-panel>
          </mat-card-content>
        </mat-card>

        <!-- Generate AI Assessment Button -->
        <mat-card class="ai-generate-card" *ngIf="!aiAssessment && !isGeneratingAssessment">
          <mat-card-content>
            <div class="ai-generate-content">
              <mat-icon>auto_awesome</mat-icon>
              <div class="ai-generate-text">
                <h4>Generate AI Assessment</h4>
                <p>Get AI-powered analysis of the candidate's performance based on the interview transcription.</p>
              </div>
              <button 
                mat-raised-button 
                color="accent"
                type="button"
                (click)="generateAIAssessment()"
                [disabled]="!hasTranscription">
                Generate Assessment
              </button>
            </div>
          </mat-card-content>
        </mat-card>

        <!-- AI Assessment Loading -->
        <mat-card class="ai-loading-card" *ngIf="isGeneratingAssessment">
          <mat-card-content>
            <div class="ai-loading-content">
              <mat-spinner diameter="40"></mat-spinner>
              <div class="loading-text">
                <h4>Generating AI Assessment</h4>
                <p>Analyzing interview transcription and generating detailed assessment...</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <!-- Form Actions -->
        <div class="form-actions">
          <button 
            mat-button 
            type="button"
            (click)="onCancel()">
            Cancel
          </button>
          
          <button 
            mat-button 
            type="button"
            (click)="saveDraft()"
            [disabled]="isSubmitting">
            Save Draft
          </button>
          
          <button 
            mat-raised-button 
            color="primary"
            type="submit"
            [disabled]="feedbackForm.invalid || isSubmitting">
            <mat-spinner diameter="20" *ngIf="isSubmitting"></mat-spinner>
            <!-- {{ isSubmitting ? 'Submitting...' : 'Submit Feedback' }} -->
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .feedback-form-container {
      max-width: 800px;
      margin: 0 auto;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .mat-card {
      margin-bottom: 0;
    }

    .mat-card-title {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .summary-card .interview-details {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .detail-item {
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

    .rating-section {
      display: flex;
      flex-direction: column;
      gap: 32px;
    }

    .rating-item {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .rating-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .rating-header label {
      font-weight: 500;
      color: #333;
    }

    .rating-value {
      font-weight: bold;
      color: #1976d2;
      font-size: 18px;
    }

    .rating-description {
      font-size: 14px;
      color: #666;
      font-style: italic;
    }

    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }

    .tech-assessments {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .tech-assessment {
      padding: 16px;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      background-color: #fafafa;
    }

    .tech-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }

    .tech-header h4 {
      margin: 0;
      color: #333;
    }

    .tech-rating {
      font-weight: bold;
      color: #1976d2;
      font-size: 16px;
    }

    .tech-comments {
      width: 100%;
      margin-top: 16px;
    }

    .ai-assessment-content {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .ai-section h4 {
      color: #333;
      margin: 0 0 12px 0;
      border-bottom: 1px solid #e0e0e0;
      padding-bottom: 8px;
    }

    .ai-skills {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .ai-skill {
      padding: 12px;
      background-color: #f8f9fa;
      border-radius: 4px;
      border-left: 4px solid #9c27b0;
    }

    .skill-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .skill-name {
      font-weight: 500;
      color: #333;
    }

    .skill-score {
      font-weight: bold;
      color: #9c27b0;
    }

    .skill-feedback {
      color: #666;
      margin-bottom: 8px;
    }

    .skill-examples ul {
      margin: 4px 0;
      padding-left: 16px;
    }

    .communication-scores {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 16px;
      margin-bottom: 16px;
    }

    .comm-score {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      background-color: #f0f0f0;
      border-radius: 4px;
    }

    .ai-recommendation {
      background-color: #e3f2fd;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #2196f3;
      font-style: italic;
    }

    .ai-strengths, .ai-improvements {
      margin-bottom: 16px;
    }

    .ai-strengths ul, .ai-improvements ul {
      margin: 8px 0;
      padding-left: 16px;
    }

    .ai-generate-card, .ai-loading-card {
      background-color: #f8f9ff;
      border: 1px solid #e1e5f2;
    }

    .ai-generate-content, .ai-loading-content {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px;
    }

    .ai-generate-content mat-icon, .ai-loading-content mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      color: #9c27b0;
    }

    .ai-generate-text, .loading-text {
      flex: 1;
    }

    .ai-generate-text h4, .loading-text h4 {
      margin: 0 0 8px 0;
      color: #333;
    }

    .ai-generate-text p, .loading-text p {
      margin: 0;
      color: #666;
    }

    .form-actions {
      display: flex;
      justify-content: flex-end;
      gap: 16px;
      padding: 24px 0;
      border-top: 1px solid #e0e0e0;
    }

    .form-actions button {
      min-width: 120px;
    }

    .form-actions button[type="submit"] {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Responsive Design */
    @media (max-width: 768px) {
      .feedback-form-container {
        padding: 16px;
      }

      .communication-scores {
        grid-template-columns: 1fr;
      }

      .form-actions {
        flex-direction: column;
      }

      .form-actions button {
        width: 100%;
      }
    }
  `]
})
export class FeedbackFormComponent implements OnInit, OnDestroy {
  @Input() interviewId!: string;
  @Input() interviewSessionId!: string;
  @Input() candidateName!: string;
  @Input() technologies: string[] = [];
  @Input() questionsAsked: Question[] = [];
  @Input() interviewDuration = 0;
  @Output() feedbackSubmitted = new EventEmitter<Feedback>();
  @Output() cancelled = new EventEmitter<void>();

  feedbackForm!: FormGroup;
  aiAssessment?: AIAssessment;
  isSubmitting = false;
  isGeneratingAssessment = false;
  hasTranscription = false;

  private techAssessments: SkillAssessment[] = [];
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private interviewService: InterviewService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.initializeForm();
    this.initializeTechAssessments();
    this.checkTranscriptionAvailability();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeForm(): void {
    this.feedbackForm = this.fb.group({
      technicalRating: [5, [Validators.required, Validators.min(1), Validators.max(10)]],
      communicationRating: [5, [Validators.required, Validators.min(1), Validators.max(10)]],
      overallRating: [5, [Validators.required, Validators.min(1), Validators.max(10)]],
      strengths: ['', Validators.required],
      areasForImprovement: [''],
      generalComments: ['', Validators.required],
      recommendation: ['', Validators.required]
    });
  }

  private initializeTechAssessments(): void {
    this.techAssessments = this.technologies.map(tech => ({
      technology: tech,
      score: 5,
      feedback: '',
      examples: []
    }));
  }

  private checkTranscriptionAvailability(): void {
    const context = this.interviewService.getCurrentInterview();
    this.hasTranscription = !!(context?.session?.transcription);
  }

  async generateAIAssessment(): Promise<void> {
    this.isGeneratingAssessment = true;
    
    try {
      // This would call the AI assessment service
      // For now, simulate the API call
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Mock AI assessment
      this.aiAssessment = {
        technicalSkills: this.techAssessments.map(tech => ({
          ...tech,
          score: Math.floor(Math.random() * 4) + 6, // 6-10 range
          feedback: `Demonstrated ${tech.score >= 8 ? 'strong' : 'good'} understanding of ${tech.technology}`,
          examples: [`Used ${tech.technology} effectively in problem solving`]
        })),
        communicationSkills: {
          clarity: Math.floor(Math.random() * 3) + 7,
          confidence: Math.floor(Math.random() * 3) + 7,
          responsiveness: Math.floor(Math.random() * 3) + 7,
          feedback: 'Clear communication with good technical explanations'
        },
        overallRecommendation: 'Candidate demonstrates solid technical skills and good communication abilities',
        strengths: [
          'Strong problem-solving approach',
          'Good technical knowledge',
          'Clear communication'
        ],
        areasForImprovement: [
          'Could improve on advanced concepts',
          'More practice with edge cases'
        ],
        confidenceScore: 0.85
      };
      
      this.showSuccess('AI assessment generated successfully');
    } catch (error) {
      this.showError('Failed to generate AI assessment');
    } finally {
      this.isGeneratingAssessment = false;
    }
  }

  getTechRating(index: any): number {
    return this.techAssessments[index]?.score || 5;
  }

  updateTechRating(index: number, value: number): void {
    if (this.techAssessments[index]) {
      this.techAssessments[index].score = value;
    }
  }

  getTechComments(index: number): string {
    return this.techAssessments[index]?.feedback || '';
  }

  updateTechComments(index: number, event: any): void {
    if (this.techAssessments[index]) {
      this.techAssessments[index].feedback = event.target.value;
    }
  }

  getTechnicalRatingDescription(): string {
    const rating = this.feedbackForm.get('technicalRating')?.value || 5;
    const descriptions = {
      1: 'Poor - Significant gaps in technical knowledge',
      2: 'Below Average - Limited technical understanding',
      3: 'Below Average - Some technical knowledge with gaps',
      4: 'Fair - Basic technical understanding',
      5: 'Average - Adequate technical skills',
      6: 'Above Average - Good technical knowledge',
      7: 'Good - Strong technical skills',
      8: 'Very Good - Excellent technical understanding',
      9: 'Excellent - Outstanding technical expertise',
      10: 'Exceptional - Expert-level technical mastery'
    };
    return descriptions[rating as keyof typeof descriptions] || '';
  }

  getCommunicationRatingDescription(): string {
    const rating = this.feedbackForm.get('communicationRating')?.value || 5;
    const descriptions = {
      1: 'Poor - Difficulty expressing ideas clearly',
      2: 'Below Average - Limited communication skills',
      3: 'Below Average - Some communication challenges',
      4: 'Fair - Basic communication abilities',
      5: 'Average - Adequate communication skills',
      6: 'Above Average - Good communication',
      7: 'Good - Clear and effective communication',
      8: 'Very Good - Excellent communication skills',
      9: 'Excellent - Outstanding communicator',
      10: 'Exceptional - Exceptional communication abilities'
    };
    return descriptions[rating as keyof typeof descriptions] || '';
  }

  getOverallRatingDescription(): string {
    const rating = this.feedbackForm.get('overallRating')?.value || 5;
    const descriptions = {
      1: 'Poor - Not suitable for the role',
      2: 'Below Average - Significant concerns',
      3: 'Below Average - Multiple areas need improvement',
      4: 'Fair - Some concerns but potential',
      5: 'Average - Meets basic requirements',
      6: 'Above Average - Good candidate',
      7: 'Good - Strong candidate',
      8: 'Very Good - Excellent candidate',
      9: 'Excellent - Outstanding candidate',
      10: 'Exceptional - Exceptional candidate'
    };
    return descriptions[rating as keyof typeof descriptions] || '';
  }

  formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  }

  async onSubmit(): Promise<void> {
    if (this.feedbackForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    this.isSubmitting = true;

    try {
      const formValue = this.feedbackForm.value;
      
      const feedback: Partial<Feedback> = {
        interviewSessionId: this.interviewId,
        technicalRating: formValue.technicalRating,
        communicationRating: formValue.communicationRating,
        overallRating: formValue.overallRating,
        interviewerFeedback: this.buildFeedbackText(formValue),
        aiAssessment: this.aiAssessment
      };

      const response = await this.interviewService.submitFeedback(this.interviewSessionId || this.interviewId, feedback).toPromise();
      
      this.feedbackSubmitted.emit(feedback as Feedback);
      this.showSuccess('Feedback submitted successfully');
    } catch (error) {
      console.error('Error submitting feedback:', error);
      this.showError('Failed to submit feedback');
    } finally {
      this.isSubmitting = false;
    }
  }

  saveDraft(): void {
    // Save form data to local storage or backend as draft
    const draftData = {
      ...this.feedbackForm.value,
      techAssessments: this.techAssessments,
      aiAssessment: this.aiAssessment
    };
    
    localStorage.setItem(`feedback_draft_${this.interviewId}`, JSON.stringify(draftData));
    this.showSuccess('Draft saved');
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  private buildFeedbackText(formValue: any): string {
    let feedback = '';
    
    if (formValue.strengths) {
      feedback += `Strengths:\n${formValue.strengths}\n\n`;
    }
    
    if (formValue.areasForImprovement) {
      feedback += `Areas for Improvement:\n${formValue.areasForImprovement}\n\n`;
    }
    
    if (formValue.generalComments) {
      feedback += `Additional Comments:\n${formValue.generalComments}\n\n`;
    }
    
    feedback += `Recommendation: ${formValue.recommendation}\n\n`;
    
    // Add technology-specific feedback
    if (this.techAssessments.length > 0) {
      feedback += 'Technology-Specific Assessment:\n';
      this.techAssessments.forEach(tech => {
        feedback += `${tech.technology}: ${tech.score}/10`;
        if (tech.feedback) {
          feedback += ` - ${tech.feedback}`;
        }
        feedback += '\n';
      });
    }
    
    return feedback;
  }

  private markFormGroupTouched(): void {
    Object.keys(this.feedbackForm.controls).forEach(key => {
      const control = this.feedbackForm.get(key);
      control?.markAsTouched();
    });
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