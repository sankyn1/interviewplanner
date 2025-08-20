import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthService } from './auth.service';
import { environment } from '@environments/environment';
import { AuthResponse, LoginRequest, User, UserRole } from '../models/auth.models';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router>;

  const mockUser: User = {
    id: '123',
    email: 'test@example.com',
    firstName: 'John',
    lastName: 'Doe',
    role: 'HR' as UserRole,
    isActive: true,
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z'
  };

  const mockAuthResponse: AuthResponse = {
    accessToken: 'mock.jwt.token',
    refreshToken: 'mock-refresh-token',
    expiresAt: '2023-12-31T23:59:59Z',
    user: mockUser
  };

  const mockLoginRequest: LoginRequest = {
    email: 'test@example.com',
    password: 'password123'
  };

  beforeEach(() => {
    const routerSpyObj = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        AuthService,
        { provide: Router, useValue: routerSpyObj }
      ]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;

    // Clear localStorage before each test
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('Initialization', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialize with no authenticated user', () => {
      service.currentUser$.subscribe(user => {
        expect(user).toBeNull();
      });

      service.isAuthenticated$.subscribe(isAuth => {
        expect(isAuth).toBeFalse();
      });
    });

    it('should initialize with authenticated user if valid token exists', () => {
      // Setup valid token in localStorage
      const validToken = createMockJWT(Date.now() + 3600000); // 1 hour from now
      localStorage.setItem('interview_app_token', validToken);
      localStorage.setItem('interview_app_refresh_token', 'refresh-token');
      localStorage.setItem('interview_app_user', JSON.stringify(mockUser));

      // Create new service instance to test initialization
      const newService = new AuthService(TestBed.inject(HttpClientTestingModule), routerSpy);

      newService.currentUser$.subscribe(user => {
        expect(user).toEqual(mockUser);
      });

      newService.isAuthenticated$.subscribe(isAuth => {
        expect(isAuth).toBeTrue();
      });
    });
  });

  describe('login', () => {
    it('should login successfully and store tokens', () => {
      service.login(mockLoginRequest).subscribe(response => {
        expect(response).toEqual(mockAuthResponse);
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockLoginRequest);

      req.flush(mockAuthResponse);

      // Verify tokens are stored
      expect(localStorage.getItem('interview_app_token')).toBe(mockAuthResponse.accessToken);
      expect(localStorage.getItem('interview_app_refresh_token')).toBe(mockAuthResponse.refreshToken);
      expect(localStorage.getItem('interview_app_user')).toBe(JSON.stringify(mockAuthResponse.user));

      // Verify observables are updated
      service.currentUser$.subscribe(user => {
        expect(user).toEqual(mockUser);
      });

      service.isAuthenticated$.subscribe(isAuth => {
        expect(isAuth).toBeTrue();
      });
    });

    it('should handle login error', () => {
      service.login(mockLoginRequest).subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(401);
        }
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
      req.flush({ message: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });

      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
    });
  });

  describe('logout', () => {
    beforeEach(() => {
      // Setup authenticated state
      localStorage.setItem('interview_app_token', 'token');
      localStorage.setItem('interview_app_refresh_token', 'refresh-token');
      localStorage.setItem('interview_app_user', JSON.stringify(mockUser));
    });

    it('should clear storage and navigate to login', () => {
      service.logout();

      expect(localStorage.getItem('interview_app_token')).toBeNull();
      expect(localStorage.getItem('interview_app_refresh_token')).toBeNull();
      expect(localStorage.getItem('interview_app_user')).toBeNull();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);

      service.currentUser$.subscribe(user => {
        expect(user).toBeNull();
      });

      service.isAuthenticated$.subscribe(isAuth => {
        expect(isAuth).toBeFalse();
      });
    });
  });

  describe('refreshToken', () => {
    beforeEach(() => {
      localStorage.setItem('interview_app_refresh_token', 'refresh-token');
    });

    it('should refresh token successfully', () => {
      service.refreshToken().subscribe(response => {
        expect(response).toEqual(mockAuthResponse);
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ refreshToken: 'refresh-token' });

      req.flush(mockAuthResponse);
    });

    it('should logout on refresh failure', () => {
      service.refreshToken().subscribe({
        next: () => fail('Should have failed'),
        error: () => {
          expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
        }
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
      req.flush({ message: 'Invalid refresh token' }, { status: 401, statusText: 'Unauthorized' });
    });

    it('should handle missing refresh token', () => {
      localStorage.removeItem('interview_app_refresh_token');

      service.refreshToken().subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.message).toBe('No refresh token available');
        }
      });

      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('should prevent concurrent refresh requests', () => {
      const firstCall = service.refreshToken();
      const secondCall = service.refreshToken();

      secondCall.subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.message).toBe('Token refresh already in progress');
        }
      });

      // Complete first request
      const req = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
      req.flush(mockAuthResponse);
    });
  });

  describe('token validation', () => {
    it('should detect expired token', () => {
      const expiredToken = createMockJWT(Date.now() - 3600000); // 1 hour ago
      localStorage.setItem('interview_app_token', expiredToken);

      expect(service.isTokenExpired()).toBeTrue();
    });

    it('should detect valid token', () => {
      const validToken = createMockJWT(Date.now() + 3600000); // 1 hour from now
      localStorage.setItem('interview_app_token', validToken);

      expect(service.isTokenExpired()).toBeFalse();
    });

    it('should handle malformed token', () => {
      localStorage.setItem('interview_app_token', 'invalid.token');

      expect(service.isTokenExpired()).toBeTrue();
    });
  });

  describe('role management', () => {
    beforeEach(() => {
      localStorage.setItem('interview_app_user', JSON.stringify(mockUser));
      service['currentUserSubject'].next(mockUser);
    });

    it('should check user role correctly', () => {
      expect(service.hasRole('HR')).toBeTrue();
      expect(service.hasRole('SuperAdmin')).toBeFalse();
    });

    it('should check multiple roles correctly', () => {
      expect(service.hasAnyRole(['HR', 'Interviewer'])).toBeTrue();
      expect(service.hasAnyRole(['SuperAdmin', 'Interviewer'])).toBeFalse();
    });

    it('should return false for roles when no user', () => {
      service['currentUserSubject'].next(null);

      expect(service.hasRole('HR')).toBeFalse();
      expect(service.hasAnyRole(['HR', 'SuperAdmin'])).toBeFalse();
    });
  });

  describe('token getters', () => {
    it('should return stored token', () => {
      localStorage.setItem('interview_app_token', 'test-token');
      expect(service.getToken()).toBe('test-token');
    });

    it('should return null when no token', () => {
      expect(service.getToken()).toBeNull();
    });

    it('should return stored refresh token', () => {
      localStorage.setItem('interview_app_refresh_token', 'refresh-token');
      expect(service.getRefreshToken()).toBe('refresh-token');
    });

    it('should return current user', () => {
      service['currentUserSubject'].next(mockUser);
      expect(service.getCurrentUser()).toEqual(mockUser);
    });
  });

  describe('redirectToDashboard', () => {
    beforeEach(() => {
      service['currentUserSubject'].next(mockUser);
    });

    it('should redirect to return URL when provided and valid', () => {
      service.redirectToDashboard('/admin/users');
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin/users']);
    });

    it('should not redirect to login page as return URL', () => {
      service.redirectToDashboard('/login');
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/hr']);
    });

    it('should not redirect to logout page as return URL', () => {
      service.redirectToDashboard('/logout');
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/hr']);
    });

    it('should redirect HR to HR dashboard', () => {
      service.redirectToDashboard();
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/hr']);
    });

    it('should redirect SuperAdmin to admin dashboard', () => {
      const superAdminUser = { ...mockUser, role: 'SuperAdmin' as UserRole };
      service['currentUserSubject'].next(superAdminUser);
      
      service.redirectToDashboard();
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin']);
    });

    it('should redirect Interviewer to interview dashboard', () => {
      const interviewerUser = { ...mockUser, role: 'Interviewer' as UserRole };
      service['currentUserSubject'].next(interviewerUser);
      
      service.redirectToDashboard();
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/interview']);
    });

    it('should redirect to login when no user', () => {
      service['currentUserSubject'].next(null);
      
      service.redirectToDashboard();
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('should redirect to home for unknown role', () => {
      const unknownRoleUser = { ...mockUser, role: 'UnknownRole' as any };
      service['currentUserSubject'].next(unknownRoleUser);
      
      service.redirectToDashboard();
      
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
    });
  });

  describe('isAuthenticated', () => {
    it('should return true when user has valid token', () => {
      const validToken = createMockJWT(Date.now() + 3600000);
      localStorage.setItem('interview_app_token', validToken);
      
      expect(service.isAuthenticated()).toBeTrue();
    });

    it('should return false when no token', () => {
      expect(service.isAuthenticated()).toBeFalse();
    });

    it('should return false when token is expired', () => {
      const expiredToken = createMockJWT(Date.now() - 3600000);
      localStorage.setItem('interview_app_token', expiredToken);
      
      expect(service.isAuthenticated()).toBeFalse();
    });
  });

  // Helper function to create mock JWT tokens
  function createMockJWT(exp: number): string {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = btoa(JSON.stringify({ 
      sub: '123', 
      email: 'test@example.com',
      exp: Math.floor(exp / 1000) // JWT exp is in seconds
    }));
    const signature = 'mock-signature';
    
    return `${header}.${payload}.${signature}`;
  }
});