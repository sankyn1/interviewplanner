import { ErrorHandler, Injectable, NgZone } from '@angular/core';
import { ErrorReportingService } from '../services/error-reporting.service';
import { LoggingService } from '../services/logging.service';
import { NotificationService } from '../services/notification.service';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  constructor(
    private errorReportingService: ErrorReportingService,
    private loggingService: LoggingService,
    private notificationService: NotificationService,
    private ngZone: NgZone
  ) {}

  handleError(error: any): void {
    // Log the error
    this.loggingService.error('Unhandled Angular error', error, 'angular');

    // Report the error
    const context = {
      type: 'angular-error',
      url: window.location.href,
      userAgent: navigator.userAgent,
      angularVersion: this.getAngularVersion()
    };

    this.errorReportingService.reportError(error, context, 'high');

    // Show user-friendly notification
    this.ngZone.run(() => {
      let userMessage = 'An unexpected error occurred. Please refresh the page and try again.';
      
      // Customize message based on error type
      if (error?.message?.includes('ChunkLoadError')) {
        userMessage = 'The application has been updated. Please refresh the page to get the latest version.';
      } else if (error?.message?.includes('Loading chunk')) {
        userMessage = 'Failed to load application resources. Please check your internet connection and refresh the page.';
      } else if (error?.message?.includes('Script error')) {
        userMessage = 'A script error occurred. Please refresh the page and try again.';
      }

      this.notificationService.error(userMessage, {
        duration: 10000,
        action: 'Refresh',
        onAction: () => window.location.reload()
      });
    });

    // Still log to console for development
    console.error('Global error handler:', error);
  }

  private getAngularVersion(): string {
    try {
      // Try to get Angular version from global
      return (window as any).ng?.version?.full || 'unknown';
    } catch {
      return 'unknown';
    }
  }
}