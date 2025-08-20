import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, ErrorHandler } from '@angular/core';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { ErrorReportingService } from './services/error-reporting.service';
import { LoggingService } from './services/logging.service';
import { NotificationService } from './services/notification.service';
import { GlobalErrorHandler } from './handlers/global-error.handler';
import { errorInterceptor } from './interceptors/error.interceptor';

@Component({
  template: '<div>Test Component</div>'
})
class TestComponent {
  constructor(private http: HttpClient) {}

  triggerHttpError() {
    return this.http.get('/api/test-error');
  }

  triggerJavaScriptError() {
    throw new Error('Test JavaScript error');
  }
}

describe('Error Handling End-to-End', () => {
  let component: TestComponent;
  let httpMock: HttpTestingController;
  let errorReportingService: ErrorReportingService;
  let loggingService: LoggingService;
  let notificationService: NotificationService;
  let globalErrorHandler: GlobalErrorHandler;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TestComponent],
      imports: [
        HttpClientTestingModule,
        MatSnackBarModule,
        NoopAnimationsModule
      ],
      providers: [
        ErrorReportingService,
        LoggingService,
        NotificationService,
        {
          provide: ErrorHandler,
          useClass: GlobalErrorHandler
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(TestComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    errorReportingService = TestBed.inject(ErrorReportingService);
    loggingService = TestBed.inject(LoggingService);
    notificationService = TestBed.inject(NotificationService);
    globalErrorHandler = TestBed.inject(ErrorHandler) as GlobalErrorHandler;

    // Clear any existing logs and reports
    loggingService.clearLogs();
    errorReportingService.clearLocalErrorReports();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should handle HTTP errors end-to-end', (done) => {
    spyOn(notificationService, 'error');
    spyOn(errorReportingService, 'reportError');

    // Trigger HTTP error
    component.triggerHttpError().subscribe({
      error: (error: HttpErrorResponse) => {
        expect(error.status).toBe(500);
        
        // Verify notification was shown
        expect(notificationService.error).toHaveBeenCalledWith(
          'An internal server error occurred. Please try again later.'
        );

        // Verify error was reported
        expect(errorReportingService.reportError).toHaveBeenCalledWith(
          error,
          jasmine.objectContaining({
            url: '/api/test-error',
            method: 'GET',
            status: 500
          })
        );

        // Verify error was logged
        const logs = loggingService.getLogs();
        expect(logs.length).toBeGreaterThan(0);

        done();
      }
    });

    // Mock HTTP error response
    const req = httpMock.expectOne('/api/test-error');
    req.flush({ error: { message: 'Internal server error' } }, { 
      status: 500, 
      statusText: 'Internal Server Error' 
    });
  });

  it('should handle JavaScript errors through global error handler', () => {
    spyOn(errorReportingService, 'reportError');
    spyOn(loggingService, 'error');
    spyOn(notificationService, 'error');

    // Trigger JavaScript error
    try {
      component.triggerJavaScriptError();
    } catch (error) {
      globalErrorHandler.handleError(error);
    }

    // Verify error was reported
    expect(errorReportingService.reportError).toHaveBeenCalledWith(
      jasmine.any(Error),
      jasmine.objectContaining({
        type: 'angular-error'
      }),
      'high'
    );

    // Verify error was logged
    expect(loggingService.error).toHaveBeenCalledWith(
      'Unhandled Angular error',
      jasmine.any(Error),
      'angular'
    );

    // Verify notification was shown
    expect(notificationService.error).toHaveBeenCalled();
  });

  it('should store error reports locally', () => {
    const testError = new Error('Test local storage error');
    
    errorReportingService.reportError(testError, { component: 'TestComponent' }, 'medium');

    const storedReports = errorReportingService.getLocalErrorReports();
    expect(storedReports.length).toBe(1);
    expect(storedReports[0].message).toBe('Test local storage error');
    expect(storedReports[0].context?.component).toBe('TestComponent');
  });

  it('should log performance metrics', () => {
    const endTimer = loggingService.startTimer('test-operation');
    
    // Simulate work
    setTimeout(() => {
      endTimer();
      
      const logs = loggingService.getLogs(undefined, 'performance');
      expect(logs.length).toBe(1);
      expect(logs[0].message).toContain('Timer: test-operation completed');
    }, 10);
  });

  it('should handle different HTTP error status codes appropriately', () => {
    const testCases = [
      { status: 400, expectedMessage: 'Bad Request' },
      { status: 401, expectedMessage: 'Your session has expired. Please log in again.' },
      { status: 403, expectedMessage: 'You do not have permission to perform this action.' },
      { status: 404, expectedMessage: 'The requested resource was not found.' },
      { status: 429, expectedMessage: 'Too many requests. Please try again later.' }
    ];

    testCases.forEach(testCase => {
      spyOn(notificationService, 'error');

      component.triggerHttpError().subscribe({
        error: () => {
          expect(notificationService.error).toHaveBeenCalledWith(testCase.expectedMessage);
        }
      });

      const req = httpMock.expectOne('/api/test-error');
      req.flush({ error: { message: 'Error' } }, { 
        status: testCase.status, 
        statusText: 'Error' 
      });
    });
  });

  it('should not report duplicate errors', () => {
    spyOn(console, 'log');
    
    const sameError = new Error('Duplicate error test');
    
    errorReportingService.reportError(sameError, {}, 'medium');
    errorReportingService.reportError(sameError, {}, 'medium');

    // Should only log once due to deduplication
    expect(console.log).toHaveBeenCalledTimes(1);
  });

  it('should respect maximum error reports per session', () => {
    spyOn(console, 'warn');
    
    // Report maximum number of errors (50)
    for (let i = 0; i < 50; i++) {
      errorReportingService.reportError(new Error(`Error ${i}`), {}, 'medium');
    }

    // Try to report one more
    errorReportingService.reportError(new Error('Excess error'), {}, 'medium');

    expect(console.warn).toHaveBeenCalledWith('Maximum error reports reached for this session');
  });

  it('should include user context in error reports when available', () => {
    const user = { id: 'user123', name: 'Test User' };
    localStorage.setItem('user', JSON.stringify(user));

    spyOn(console, 'log');
    
    errorReportingService.reportError(new Error('User context test'), {}, 'medium');

    expect(console.log).toHaveBeenCalledWith('Error report (dev mode):', jasmine.objectContaining({
      userId: 'user123'
    }));
  });
});