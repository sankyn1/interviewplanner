import { Component, Input, Output, EventEmitter } from '@angular/core';

export interface PageAction {
  label: string;
  icon?: string;
  color?: 'primary' | 'accent' | 'warn';
  disabled?: boolean;
  action: () => void;
}

@Component({
  selector: 'app-page-header',
  template: `
    <div class="page-header">
      <div class="header-content">
        <div class="title-section">
          <h1 class="page-title">{{ title }}</h1>
          <p *ngIf="subtitle" class="page-subtitle">{{ subtitle }}</p>
        </div>
        
        <div class="actions-section" *ngIf="actions && actions.length > 0">
          <button 
            *ngFor="let action of actions"
            mat-raised-button
            [color]="action.color || 'primary'"
            [disabled]="action.disabled"
            (click)="action.action()">
            <mat-icon *ngIf="action.icon">{{ action.icon }}</mat-icon>
            {{ action.label }}
          </button>
        </div>
      </div>
      
      <div class="breadcrumb" *ngIf="breadcrumbs && breadcrumbs.length > 0">
        <span *ngFor="let crumb of breadcrumbs; let last = last">
          <a *ngIf="!last && crumb.route" [routerLink]="crumb.route">{{ crumb.label }}</a>
          <span *ngIf="last || !crumb.route">{{ crumb.label }}</span>
          <mat-icon *ngIf="!last" class="breadcrumb-separator">chevron_right</mat-icon>
        </span>
      </div>
    </div>
  `,
  styles: [`
    .page-header {
      background: white;
      border-bottom: 1px solid #e0e0e0;
      padding: 24px;
      margin-bottom: 24px;
    }

    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 16px;
    }

    .title-section {
      flex: 1;
    }

    .page-title {
      margin: 0 0 8px 0;
      font-size: 28px;
      font-weight: 400;
      color: #333;
    }

    .page-subtitle {
      margin: 0;
      color: #666;
      font-size: 16px;
    }

    .actions-section {
      display: flex;
      gap: 12px;
      align-items: center;
    }

    .breadcrumb {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      color: #666;
    }

    .breadcrumb a {
      color: #1976d2;
      text-decoration: none;
    }

    .breadcrumb a:hover {
      text-decoration: underline;
    }

    .breadcrumb-separator {
      font-size: 16px;
      color: #999;
    }

    @media (max-width: 768px) {
      .header-content {
        flex-direction: column;
        gap: 16px;
      }

      .actions-section {
        width: 100%;
        justify-content: flex-end;
      }
    }
  `]
})
export class PageHeaderComponent {
  @Input() title!: string;
  @Input() subtitle?: string;
  @Input() actions?: PageAction[];
  @Input() breadcrumbs?: { label: string; route?: string }[];
}