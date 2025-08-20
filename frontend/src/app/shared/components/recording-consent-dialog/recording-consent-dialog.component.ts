import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { FormsModule } from '@angular/forms';

export interface ConsentDialogData {
  participantName?: string;
  interviewTitle?: string;
  recordingTypes?: string[];
  retentionPeriod?: string;
  contactEmail?: string;
}

export interface ConsentResult {
  consented: boolean;
  acknowledgedTerms: boolean;
  timestamp: Date;
}

@Component({
  selector: 'app-recording-consent-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatExpansionModule,
    FormsModule
  ],
  template: `
    <div class="consent-dialog">
      <div class="dialog-header">
        <mat-icon class="warning-icon" color="warn">videocam</mat-icon>
        <h2 mat-dialog-title>Recording Consent Required</h2>
      </div>
      
      <mat-dialog-content class="dialog-content">
        <div class="consent-intro">
          <p class="intro-text">
            <strong>{{ data.participantName || 'Participant' }}</strong>, this interview session will be recorded for evaluation and quality assurance purposes.
          </p>
          
          <div class="interview-info" *ngIf="data.interviewTitle">
            <mat-icon>event</mat-icon>
            <span>{{ data.interviewTitle }}</span>
          </div>
        </div>

        <mat-expansion-panel class="details-panel" [expanded]="showDetails">
          <mat-expansion-panel-header>
            <mat-panel-title>
              <mat-icon>info</mat-icon>
              Recording Details & Privacy Information
            </mat-panel-title>
          </mat-expansion-panel-header>
          
          <div class="recording-details">
            <div class="detail-section">
              <h4>What will be recorded:</h4>
              <ul>
                <li *ngFor="let type of recordingTypes">{{ type }}</li>
              </ul>
            </div>
            
            <div class="detail-section">
              <h4>How recordings will be used:</h4>
              <ul>
                <li>Interview evaluation and candidate assessment</li>
                <li>Quality assurance and interviewer training</li>
                <li>Compliance documentation and audit purposes</li>
                <li>Performance analysis and process improvement</li>
              </ul>
            </div>
            
            <div class="detail-section">
              <h4>Data protection and privacy:</h4>
              <ul>
                <li>All recordings are encrypted during transmission and storage</li>
                <li>Access is strictly limited to authorized personnel only</li>
                <li>Recordings are stored on secure, compliant infrastructure</li>
                <li>Data is retained for {{ data.retentionPeriod || '90 days' }} after the interview</li>
                <li>You may request deletion of your data after the evaluation period</li>
                <li>We comply with GDPR, CCPA, and other applicable privacy regulations</li>
              </ul>
            </div>
            
            <div class="detail-section">
              <h4>Your rights:</h4>
              <ul>
                <li>You have the right to withdraw consent at any time during the interview</li>
                <li>You can request access to your recorded data</li>
                <li>You can request correction or deletion of your personal data</li>
                <li>You can file a complaint with relevant data protection authorities</li>
              </ul>
            </div>
            
            <div class="contact-info" *ngIf="data.contactEmail">
              <h4>Questions or concerns:</h4>
              <p>
                If you have any questions about this recording or data privacy, 
                please contact us at 
                <a [href]="'mailto:' + data.contactEmail">{{ data.contactEmail }}</a>
              </p>
            </div>
          </div>
        </mat-expansion-panel>

        <div class="consent-actions">
          <div class="acknowledgment">
            <mat-checkbox 
              [(ngModel)]="acknowledgedTerms"
              color="primary">
              I have read and understood the recording details and privacy information above
            </mat-checkbox>
          </div>
          
          <div class="consent-notice">
            <mat-icon color="primary">info</mat-icon>
            <p>
              By clicking "I Consent to Recording", you acknowledge that you have read the information above 
              and agree to the recording of this interview session under the terms described.
            </p>
          </div>
        </div>
      </mat-dialog-content>
      
      <mat-dialog-actions class="dialog-actions">
        <button 
          mat-button 
          (click)="onDecline()" 
          color="warn"
          class="decline-button">
          <mat-icon>cancel</mat-icon>
          I Do Not Consent
        </button>
        
        <button 
          mat-raised-button 
          (click)="onConsent()" 
          color="primary"
          [disabled]="!acknowledgedTerms"
          class="consent-button">
          <mat-icon>check_circle</mat-icon>
          I Consent to Recording
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .consent-dialog {
      max-width: 700px;
      min-width: 500px;
    }
    
    .dialog-header {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 20px;
      padding: 16px 0;
      border-bottom: 1px solid #e0e0e0;
    }
    
    .warning-icon {
      font-size: 32px;
      width: 32px;
      height: 32px;
    }
    
    .dialog-header h2 {
      margin: 0;
      color: #333;
      font-weight: 500;
    }
    
    .dialog-content {
      max-height: 70vh;
      overflow-y: auto;
      padding: 0 4px;
    }
    
    .consent-intro {
      margin-bottom: 24px;
    }
    
    .intro-text {
      font-size: 16px;
      line-height: 1.6;
      margin-bottom: 16px;
      color: #333;
    }
    
    .interview-info {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 16px;
      background-color: #f5f5f5;
      border-radius: 4px;
      color: #666;
      font-weight: 500;
    }
    
    .details-panel {
      margin-bottom: 24px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    
    .details-panel .mat-expansion-panel-header {
      padding: 16px;
    }
    
    .details-panel mat-panel-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 500;
    }
    
    .recording-details {
      padding: 16px;
      line-height: 1.6;
    }
    
    .detail-section {
      margin-bottom: 24px;
    }
    
    .detail-section:last-child {
      margin-bottom: 0;
    }
    
    .detail-section h4 {
      color: #333;
      margin: 0 0 12px 0;
      font-weight: 600;
      font-size: 14px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .detail-section ul {
      margin: 0;
      padding-left: 20px;
    }
    
    .detail-section li {
      margin-bottom: 8px;
      color: #555;
    }
    
    .contact-info {
      background-color: #e3f2fd;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #2196f3;
    }
    
    .contact-info h4 {
      color: #1976d2;
    }
    
    .contact-info p {
      margin: 8px 0 0 0;
      color: #333;
    }
    
    .contact-info a {
      color: #1976d2;
      text-decoration: none;
      font-weight: 500;
    }
    
    .contact-info a:hover {
      text-decoration: underline;
    }
    
    .consent-actions {
      margin-top: 24px;
      padding-top: 24px;
      border-top: 1px solid #e0e0e0;
    }
    
    .acknowledgment {
      margin-bottom: 20px;
    }
    
    .acknowledgment ::ng-deep .mat-checkbox-label {
      font-size: 14px;
      line-height: 1.5;
    }
    
    .consent-notice {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      background-color: #e8f5e8;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #4caf50;
    }
    
    .consent-notice mat-icon {
      margin-top: 2px;
      flex-shrink: 0;
    }
    
    .consent-notice p {
      margin: 0;
      font-size: 14px;
      line-height: 1.5;
      color: #333;
    }
    
    .dialog-actions {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 24px 0 16px 0;
      border-top: 1px solid #e0e0e0;
      margin-top: 24px;
    }
    
    .decline-button, .consent-button {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 24px;
      font-weight: 500;
    }
    
    .decline-button {
      flex: 0 0 auto;
    }
    
    .consent-button {
      flex: 1;
      max-width: 250px;
    }
    
    .consent-button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    
    @media (max-width: 600px) {
      .consent-dialog {
        min-width: 300px;
        max-width: 95vw;
      }
      
      .dialog-actions {
        flex-direction: column;
      }
      
      .consent-button {
        max-width: none;
      }
    }
  `]
})
export class RecordingConsentDialogComponent {
  acknowledgedTerms = false;
  showDetails = false;

  recordingTypes = [
    'Video and audio from all participants',
    'Screen sharing and presentation content',
    'Code editor interactions and shared documents',
    'Chat messages and interview questions',
    'System interactions and timestamps'
  ];

  constructor(
    public dialogRef: MatDialogRef<RecordingConsentDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ConsentDialogData
  ) {
    // Override default recording types if provided
    if (data.recordingTypes && data.recordingTypes.length > 0) {
      this.recordingTypes = data.recordingTypes;
    }
  }

  onConsent(): void {
    const result: ConsentResult = {
      consented: true,
      acknowledgedTerms: this.acknowledgedTerms,
      timestamp: new Date()
    };
    
    this.dialogRef.close(result);
  }

  onDecline(): void {
    const result: ConsentResult = {
      consented: false,
      acknowledgedTerms: this.acknowledgedTerms,
      timestamp: new Date()
    };
    
    this.dialogRef.close(result);
  }
}