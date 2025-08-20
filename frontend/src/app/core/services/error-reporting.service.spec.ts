import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ErrorReportingService } from './error-reporting.service';

describe('ErrorReportingService', () => {
  let service: ErrorReportingService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ErrorReportingService]
    });
    service = TestBed.inject(ErrorReportingService);
    httpMock = TestBed.inject(HttpTestingController);

    // Clear localStorage before each test
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should report error with context', () => {
    const error = new Error('Test error');
    const context = { component: 'TestComponent' };

    spyOn(console, 'log');
    service.reportError(error, context, 'medium');

    expect(console.log).toHaveBeenCalledWith('Error report (dev mode):', jasmine.any(Object));
  });

  it('should not report duplicate errors', () => {
    const error = new Error('Duplicate error');
    
    spyOn(console, 'log');
    service.reportError(error, {}, 'medium');
    service.reportError(error, {}, 'medium');

    expect(console.log).toHaveBeenCalledTimes(1);
  });

  it('should limit reports per session', () => {
    spyOn(console, 'warn');
    
    // Report maximum number of errors
    for (let i = 0; i < 50; i++) {
      service.reportError(new Error(`Error ${i}`), {}, 'medium');
    }

    // Try to report one more
    service.reportError(new Error('Excess error'), {}, 'medium');

    expect(console.warn).toHaveBeenCalledWith('Maximum error reports reached for this session');
  });

  it('should store error reports locally', () => {
    const error = new Error('Local storage test');
    service.reportError(error, {}, 'medium');

    const storedReports = service.getLocalErrorReports();
    expect(storedReports.length).toBe(1);
    expect(storedReports[0].message).toBe('Local storage test');
  });

  it('should clear local error reports', () => {
    service.reportError(new Error('Test error'), {}, 'medium');
    expect(service.getLocalErrorReports().length).toBe(1);

    service.clearLocalErrorReports();
    expect(service.getLocalErrorReports().length).toBe(0);
  });

  it('should report performance issues', () => {
    spyOn(console, 'log');
    
    service.reportPerformanceIssue('api-call', 6000, 5000, { endpoint: '/api/test' });

    expect(console.log).toHaveBeenCalledWith('Error report (dev mode):', jasmine.objectContaining({
      message: 'Performance issue: api-call exceeded threshold',
      severity: 'medium'
    }));
  });

  it('should report user actions', () => {
    spyOn(console, 'log');
    
    service.reportUserAction('login', false, 1000, { username: 'testuser' });

    expect(console.log).toHaveBeenCalledWith('Error report (dev mode):', jasmine.objectContaining({
      message: 'Failed user action: login',
      severity: 'medium'
    }));
  });

  it('should not report successful fast user actions', () => {
    spyOn(console, 'log');
    
    service.reportUserAction('login', true, 1000);

    expect(console.log).not.toHaveBeenCalled();
  });

  it('should handle localStorage errors gracefully', () => {
    spyOn(localStorage, 'setItem').and.throwError('Storage quota exceeded');
    spyOn(console, 'warn');
    
    service.reportError(new Error('Storage test'), {}, 'medium');

    expect(console.warn).toHaveBeenCalledWith('Failed to store error report locally:', jasmine.any(Error));
  });

  it('should generate unique error keys for different errors', () => {
    const error1 = new Error('Error 1');
    const error2 = new Error('Error 2');

    service.reportError(error1, {}, 'medium');
    service.reportError(error2, {}, 'medium');

    const reports = service.getLocalErrorReports();
    expect(reports.length).toBe(2);
  });

  it('should include user ID in error reports when available', () => {
    const user = { id: 'user123', name: 'Test User' };
    localStorage.setItem('user', JSON.stringify(user));

    spyOn(console, 'log');
    service.reportError(new Error('User context test'), {}, 'medium');

    expect(console.log).toHaveBeenCalledWith('Error report (dev mode):', jasmine.objectContaining({
      userId: 'user123'
    }));
  });
});