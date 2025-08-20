import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

describe('AuthInterceptor', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    const authSpy = jasmine.createSpyObj('AuthService', [
      'getToken', 
      'refreshToken', 
      'logout', 
      'isTokenExpired'
    ]);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        { provide: AuthService, useValue: authSpy }
      ]
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;

    // Clear session storage before each test
    sessionStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('should add Authorization header with Bearer token', () => {
    authServiceSpy.getToken.and.returnValue('test-jwt-token');

    httpClient.get('/api/test').subscribe();

    const req = httpMock.expectOne('/api/test');
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-jwt-token');
    
    req.flush({ data: 'test' });
  });

  it('should add Authorization header with Guest token for candidate routes', () => {
    sessionStorage.setItem('guest_token', 'guest-token-123');
    authServiceSpy.getToken.and.returnValue(null);

    httpClient.get('/api/candidate/interview').subscribe();

    const req = httpMock.expectOne('/api/candidate/interview');
    expect(req.request.headers.get('Authorization')).toBe('Guest guest-token-123');
    
    req.flush({ data: 'test' });
  });

  it('should not add Authorization header when no token available', () => {
    authServiceSpy.getToken.and.returnValue(null);

    httpClient.get('/api/test').subscribe();

    const req = httpMock.expectOne('/api/test');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    
    req.flush({ data: 'test' });
  });

  it('should skip auth for login endpoint', () => {
    authServiceSpy.getToken.and.returnValue('test-jwt-token');

    httpClient.post('/api/auth/login', { email: 'test@test.com', password: 'password' }).subscribe();

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    
    req.flush({ token: 'new-token' });
  });

  it('should skip auth for refresh endpoint', () => {
    authServiceSpy.getToken.and.returnValue('test-jwt-token');

    httpClient.post('/api/auth/refresh', { refreshToken: 'refresh-token' }).subscribe();

    const req = httpMock.expectOne('/api/auth/refresh');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    
    req.flush({ token: 'new-token' });
  });

  it('should skip auth for guest token validation endpoint', () => {
    authServiceSpy.getToken.and.returnValue('test-jwt-token');

    httpClient.post('/api/auth/validate-guest-token', { token: 'guest-token' }).subscribe();

    const req = httpMock.expectOne('/api/auth/validate-guest-token');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    
    req.flush({ valid: true });
  });

  it('should attempt token refresh on 401 error and retry request', () => {
    authServiceSpy.getToken.and.returnValue('expired-token');
    authServiceSpy.isTokenExpired.and.returnValue(false);
    authServiceSpy.refreshToken.and.returnValue(of({
      accessToken: 'new-token',
      refreshToken: 'new-refresh-token',
      expiresAt: '2024-12-31T23:59:59Z',
      user: {
        id: '123',
        email: 'test@test.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'HR',
        isActive: true,
        createdAt: '2023-01-01T00:00:00Z',
        updatedAt: '2023-01-01T00:00:00Z'
      }
    }));

    // Mock getToken to return new token after refresh
    authServiceSpy.getToken.and.returnValues('expired-token', 'new-token');

    httpClient.get('/api/test').subscribe(
      response => {
        expect(response).toEqual({ data: 'success' });
      }
    );

    // First request with expired token
    const firstReq = httpMock.expectOne('/api/test');
    expect(firstReq.request.headers.get('Authorization')).toBe('Bearer expired-token');
    
    // Simulate 401 error
    firstReq.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    // Retry request with new token
    const retryReq = httpMock.expectOne('/api/test');
    expect(retryReq.request.headers.get('Authorization')).toBe('Bearer new-token');
    
    retryReq.flush({ data: 'success' });

    expect(authServiceSpy.refreshToken).toHaveBeenCalled();
  });

  it('should logout user when token refresh fails', () => {
    authServiceSpy.getToken.and.returnValue('expired-token');
    authServiceSpy.isTokenExpired.and.returnValue(false);
    authServiceSpy.refreshToken.and.returnValue(throwError(() => new Error('Refresh failed')));

    httpClient.get('/api/test').subscribe({
      next: () => fail('Should have failed'),
      error: (error) => {
        expect(error.status).toBe(401);
      }
    });

    const req = httpMock.expectOne('/api/test');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(authServiceSpy.refreshToken).toHaveBeenCalled();
    expect(authServiceSpy.logout).toHaveBeenCalled();
  });

  it('should not attempt refresh when token is expired', () => {
    authServiceSpy.getToken.and.returnValue('expired-token');
    authServiceSpy.isTokenExpired.and.returnValue(true);

    httpClient.get('/api/test').subscribe({
      next: () => fail('Should have failed'),
      error: (error) => {
        expect(error.status).toBe(401);
      }
    });

    const req = httpMock.expectOne('/api/test');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(authServiceSpy.refreshToken).not.toHaveBeenCalled();
  });

  it('should pass through non-401 errors without refresh attempt', () => {
    authServiceSpy.getToken.and.returnValue('valid-token');

    httpClient.get('/api/test').subscribe({
      next: () => fail('Should have failed'),
      error: (error) => {
        expect(error.status).toBe(500);
      }
    });

    const req = httpMock.expectOne('/api/test');
    req.flush({ message: 'Server Error' }, { status: 500, statusText: 'Internal Server Error' });

    expect(authServiceSpy.refreshToken).not.toHaveBeenCalled();
    expect(authServiceSpy.logout).not.toHaveBeenCalled();
  });

  it('should prioritize guest token over JWT token for candidate routes', () => {
    sessionStorage.setItem('guest_token', 'guest-token-123');
    authServiceSpy.getToken.and.returnValue('jwt-token');

    httpClient.get('/api/candidate/test').subscribe();

    const req = httpMock.expectOne('/api/candidate/test');
    expect(req.request.headers.get('Authorization')).toBe('Guest guest-token-123');
    
    req.flush({ data: 'test' });
  });
});