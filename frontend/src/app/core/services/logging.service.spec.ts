import { TestBed } from '@angular/core/testing';
import { LoggingService, LogLevel } from './logging.service';

describe('LoggingService', () => {
  let service: LoggingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LoggingService);
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should log debug messages when log level allows', () => {
    service.setLogLevel(LogLevel.Debug);
    spyOn(console, 'debug');

    service.debug('Debug message', { data: 'test' }, 'test-source');

    expect(console.debug).toHaveBeenCalled();
  });

  it('should not log debug messages when log level is higher', () => {
    service.setLogLevel(LogLevel.Error);
    spyOn(console, 'debug');

    service.debug('Debug message');

    expect(console.debug).not.toHaveBeenCalled();
  });

  it('should log info messages', () => {
    spyOn(console, 'info');

    service.info('Info message', { data: 'test' }, 'test-source');

    expect(console.info).toHaveBeenCalled();
  });

  it('should log warning messages', () => {
    spyOn(console, 'warn');

    service.warn('Warning message', { data: 'test' }, 'test-source');

    expect(console.warn).toHaveBeenCalled();
  });

  it('should log error messages', () => {
    spyOn(console, 'error');

    service.error('Error message', { data: 'test' }, 'test-source');

    expect(console.error).toHaveBeenCalled();
  });

  it('should store logs in memory', () => {
    service.info('Test message 1');
    service.warn('Test message 2');
    service.error('Test message 3');

    const logs = service.getLogs();
    expect(logs.length).toBe(3);
    expect(logs[0].message).toBe('Test message 1');
    expect(logs[1].message).toBe('Test message 2');
    expect(logs[2].message).toBe('Test message 3');
  });

  it('should filter logs by level', () => {
    service.info('Info message');
    service.warn('Warning message');
    service.error('Error message');

    const errorLogs = service.getLogs(LogLevel.Error);
    expect(errorLogs.length).toBe(1);
    expect(errorLogs[0].message).toBe('Error message');

    const warnAndErrorLogs = service.getLogs(LogLevel.Warn);
    expect(warnAndErrorLogs.length).toBe(2);
  });

  it('should filter logs by source', () => {
    service.info('Message 1', undefined, 'source1');
    service.info('Message 2', undefined, 'source2');
    service.info('Message 3', undefined, 'source1');

    const source1Logs = service.getLogs(undefined, 'source1');
    expect(source1Logs.length).toBe(2);
    expect(source1Logs.every(log => log.source === 'source1')).toBe(true);
  });

  it('should limit logs when requested', () => {
    for (let i = 0; i < 10; i++) {
      service.info(`Message ${i}`);
    }

    const limitedLogs = service.getLogs(undefined, undefined, 5);
    expect(limitedLogs.length).toBe(5);
  });

  it('should clear logs', () => {
    service.info('Test message');
    expect(service.getLogs().length).toBe(1);

    service.clearLogs();
    expect(service.getLogs().length).toBe(0);
  });

  it('should export logs as JSON', () => {
    service.info('Test message', { data: 'test' });
    
    const exported = service.exportLogs();
    const parsed = JSON.parse(exported);
    
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBe(1);
    expect(parsed[0].message).toBe('Test message');
  });

  it('should create timer and measure duration', () => {
    const endTimer = service.startTimer('test-operation');
    
    // Simulate some work
    setTimeout(() => {
      endTimer();
    }, 10);

    // Check that performance log was created
    setTimeout(() => {
      const logs = service.getLogs(undefined, 'performance');
      expect(logs.length).toBe(1);
      expect(logs[0].message).toContain('Timer: test-operation completed');
    }, 20);
  });

  it('should log performance metrics', () => {
    service.logPerformance('api-call', 1500, 1000);

    const logs = service.getLogs(undefined, 'performance');
    expect(logs.length).toBe(1);
    expect(logs[0].message).toContain('Performance: api-call took 1500.00ms');
    expect(logs[0].level).toBe(LogLevel.Warn); // Exceeds threshold
  });

  it('should log user actions', () => {
    service.logUserAction('login', { username: 'testuser' });

    const logs = service.getLogs(undefined, 'user-action');
    expect(logs.length).toBe(1);
    expect(logs[0].message).toBe('User Action: login');
    expect(logs[0].data).toEqual({ username: 'testuser' });
  });

  it('should log API calls', () => {
    service.logApiCall('GET', '/api/users', 500, 200);

    const logs = service.getLogs(undefined, 'api');
    expect(logs.length).toBe(1);
    expect(logs[0].message).toBe('API GET /api/users - 200 (500ms)');
    expect(logs[0].level).toBe(LogLevel.Info);
  });

  it('should log API errors with error level', () => {
    service.logApiCall('POST', '/api/users', 1000, 500);

    const logs = service.getLogs(undefined, 'api');
    expect(logs.length).toBe(1);
    expect(logs[0].level).toBe(LogLevel.Error);
  });

  it('should maintain maximum log entries', () => {
    // Add more than the maximum (1000) entries
    for (let i = 0; i < 1100; i++) {
      service.info(`Message ${i}`);
    }

    const logs = service.getLogs();
    expect(logs.length).toBe(1000);
    expect(logs[0].message).toBe('Message 100'); // First 100 should be removed
  });

  it('should store and load logs from localStorage', () => {
    service.info('Persistent message');
    
    // Create new service instance to test loading
    const newService = new LoggingService();
    const logs = newService.getLogs();
    
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.some(log => log.message === 'Persistent message')).toBe(true);
  });

  it('should handle localStorage errors gracefully', () => {
    spyOn(localStorage, 'setItem').and.throwError('Storage quota exceeded');
    spyOn(console, 'warn');

    service.info('Test message');

    expect(console.warn).toHaveBeenCalledWith('Failed to store logs in localStorage:', jasmine.any(Error));
  });
});