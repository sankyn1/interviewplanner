import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export interface ErrorReport {
  message: string;
  stack?: string;
  url?: string;
  userAgent: string;
  timestamp: string;
  userId?: string;
  context?: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

@Injectable({
  providedIn: 'root'
})
export class ErrorReportingService {
  private readonly maxReportsPerSession = 50;
  private reportCount = 0;
  private reportedErrors = new Set<string>();

  constructor(private http: HttpClient) {
    this.setupGlobalErrorHandler();
  }

  reportError(error: Error | any, context?: Record<string, any>, severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'): void {
    if (this.reportCount >= this.maxReportsPerSession) {
      console.warn('Maximum error reports reached for this session');
      return;
    }

    const errorKey = this.generateErrorKey(error);
    if (this.reportedErrors.has(errorKey)) {
      console.log('Duplicate error, skipping report:', errorKey);
      return;
    }

    this.reportedErrors.add(errorKey);
    this.reportCount++;

    const report: ErrorReport = {
      message: error.message || error.toString(),
      stack: error.stack,
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      context,
      severity
    };

    // Add user ID if available
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        report.userId = user.id;
      } catch (e) {
        // Ignore parsing errors
      }
    }

    this.sendErrorReport(report);
    this.logErrorLocally(report);
  }

  reportPerformanceIssue(metricName: string, value: number, threshold: number, context?: Record<string, any>): void {
    if (value <= threshold) return;

    const report: ErrorReport = {
      message: `Performance issue: ${metricName} exceeded threshold`,
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      context: {
        ...context,
        metricName,
        value,
        threshold,
        exceedBy: value - threshold
      },
      severity: value > threshold * 2 ? 'high' : 'medium'
    };

    this.sendErrorReport(report);
  }

  reportUserAction(action: string, success: boolean, duration?: number, context?: Record<string, any>): void {
    // Only report failed actions or slow successful actions
    if (success && (!duration || duration < 5000)) return;

    const report: ErrorReport = {
      message: success ? `Slow user action: ${action}` : `Failed user action: ${action}`,
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      context: {
        ...context,
        action,
        success,
        duration
      },
      severity: success ? 'low' : 'medium'
    };

    this.sendErrorReport(report);
  }

  private setupGlobalErrorHandler(): void {
    // Global error handler for unhandled JavaScript errors
    window.addEventListener('error', (event) => {
      this.reportError(event.error || new Error(event.message), {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        type: 'javascript-error'
      }, 'high');
    });

    // Global handler for unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.reportError(event.reason, {
        type: 'unhandled-promise-rejection'
      }, 'high');
    });

    // Resource loading errors
    window.addEventListener('error', (event) => {
      if (event.target !== window) {
        const target = event.target as HTMLElement;
        this.reportError(new Error(`Resource loading failed: ${target.tagName}`), {
          tagName: target.tagName,
          src: (target as any).src || (target as any).href,
          type: 'resource-error'
        }, 'medium');
      }
    }, true);
  }

  private generateErrorKey(error: any): string {
    const message = error.message || error.toString();
    const stack = error.stack || '';
    return btoa(message + stack.substring(0, 100)).substring(0, 20);
  }

  private sendErrorReport(report: ErrorReport): void {
    if (!environment.production) {
      console.log('Error report (dev mode):', report);
      return;
    }

    // In production, send to backend error reporting endpoint
    this.http.post('/api/error-reports', report).subscribe({
      next: () => console.log('Error report sent successfully'),
      error: (err) => console.error('Failed to send error report:', err)
    });
  }

  private logErrorLocally(report: ErrorReport): void {
    try {
      const existingReports = JSON.parse(localStorage.getItem('errorReports') || '[]');
      existingReports.push(report);
      
      // Keep only the last 20 reports
      const recentReports = existingReports.slice(-20);
      localStorage.setItem('errorReports', JSON.stringify(recentReports));
    } catch (e) {
      console.warn('Failed to store error report locally:', e);
    }
  }

  getLocalErrorReports(): ErrorReport[] {
    try {
      return JSON.parse(localStorage.getItem('errorReports') || '[]');
    } catch (e) {
      console.warn('Failed to retrieve local error reports:', e);
      return [];
    }
  }

  clearLocalErrorReports(): void {
    localStorage.removeItem('errorReports');
    this.reportedErrors.clear();
    this.reportCount = 0;
  }
}