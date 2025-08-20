import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { NotificationService } from '../services/notification.service';
import { LoadingService } from '../services/loading.service';
import { ErrorReportingService } from '../services/error-reporting.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificationService = inject(NotificationService);
  const loadingService = inject(LoadingService);
  const errorReportingService = inject(ErrorReportingService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Hide loading spinner on error
      loadingService.hide();

      let errorMessage = 'An unexpected error occurred';
      let shouldReportError = false;

      if (error.error instanceof ErrorEvent) {
        // Client-side error
        errorMessage = `Client Error: ${error.error.message}`;
        shouldReportError = true;
      } else {
        // Server-side error
        switch (error.status) {
          case 400:
            errorMessage = error.error?.error?.message || error.error?.message || 'Bad Request';
            if (error.error?.error?.details) {
              const details = error.error.error.details;
              if (typeof details === 'object') {
                const validationErrors = Object.values(details).flat() as string[];
                errorMessage = validationErrors.join(', ');
              }
            }
            break;
          case 401:
            errorMessage = 'Your session has expired. Please log in again.';
            break;
          case 403:
            errorMessage = 'You do not have permission to perform this action.';
            break;
          case 404:
            errorMessage = error.error?.error?.message || 'The requested resource was not found.';
            break;
          case 409:
            errorMessage = error.error?.error?.message || 'A conflict occurred with the current state.';
            break;
          case 422:
            errorMessage = 'The submitted data is invalid.';
            if (error.error?.error?.details) {
              const details = error.error.error.details;
              if (typeof details === 'object') {
                const validationErrors = Object.values(details).flat() as string[];
                errorMessage = validationErrors.join(', ');
              }
            }
            break;
          case 429:
            errorMessage = 'Too many requests. Please try again later.';
            const retryAfter = error.error?.error?.details?.retryAfter;
            if (retryAfter) {
              errorMessage += ` Retry after: ${new Date(retryAfter).toLocaleTimeString()}`;
            }
            break;
          case 500:
            errorMessage = 'An internal server error occurred. Please try again later.';
            shouldReportError = true;
            break;
          case 502:
            errorMessage = 'Service is temporarily unavailable. Please try again later.';
            shouldReportError = true;
            break;
          case 503:
            errorMessage = 'Service is temporarily unavailable. Please try again later.';
            break;
          case 504:
            errorMessage = 'Request timed out. Please try again.';
            break;
          default:
            errorMessage = error.error?.error?.message || error.error?.message || `Error ${error.status}: ${error.statusText}`;
            if (error.status >= 500) {
              shouldReportError = true;
            }
        }
      }

      // Don't show notification for certain endpoints or status codes
      const skipNotification = 
        req.url.includes('/auth/refresh') ||
        req.url.includes('/health') ||
        error.status === 401 ||
        req.headers.get('X-Skip-Error-Notification') === 'true';

      if (!skipNotification) {
        notificationService.error(errorMessage);
      }

      // Report significant errors
      if (shouldReportError) {
        const errorContext = {
          url: req.url,
          method: req.method,
          status: error.status,
          statusText: error.statusText,
          userAgent: navigator.userAgent,
          timestamp: new Date().toISOString(),
          requestId: error.error?.error?.requestId
        };

        errorReportingService.reportError(error, errorContext);
      }

      // Enhanced logging for debugging
      const logContext = {
        url: req.url,
        method: req.method,
        status: error.status,
        statusText: error.statusText,
        requestId: error.error?.error?.requestId,
        timestamp: new Date().toISOString()
      };

      console.group(`🚨 HTTP Error ${error.status}`);
      console.error('Error Details:', error);
      console.table(logContext);
      if (error.error?.error?.details) {
        console.log('Additional Details:', error.error.error.details);
      }
      console.groupEnd();

      return throwError(() => error);
    })
  );
};