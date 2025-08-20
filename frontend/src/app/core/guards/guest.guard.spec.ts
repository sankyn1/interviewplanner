import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

import { GuestGuard } from './guest.guard';
import { environment } from '@environments/environment';

describe('GuestGuard', () => {
  let httpMock: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router>;
  let mockRoute: ActivatedRouteSnapshot;
  let mockState: RouterStateSnapshot;

  beforeEach(() => {
    const routerSpyObj = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: Router, useValue: routerSpyObj }
      ]
    });

    httpMock = TestBed.inject(HttpTestingController);
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;

    mockRoute = {
      params: {},
      queryParams: {}
    } as ActivatedRouteSnapshot;
    mockState = { url: '/candidate/interview' } as RouterStateSnapshot;

    // Clear session storage before each test
    sessionStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('should allow access with valid token in params', (done) => {
    mockRoute.params = { token: 'valid-guest-token-123' };

    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeTrue();
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeTrue();
        expect(sessionStorage.getItem('guest_token')).toBe('valid-guest-token-123');
        expect(sessionStorage.getItem('interview_id')).toBe('interview-123');
        expect(routerSpy.navigate).not.toHaveBeenCalled();
        done();
      });

      // Mock successful token validation
      const req = httpMock.expectOne(`${environment.apiUrl}/auth/validate-guest-token`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ token: 'valid-guest-token-123' });
      
      req.flush({ valid: true, interviewId: 'interview-123' });
    }
  });

  it('should allow access with valid token in query params', (done) => {
    mockRoute.queryParams = { token: 'valid-guest-token-456' };

    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeTrue();
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeTrue();
        expect(sessionStorage.getItem('guest_token')).toBe('valid-guest-token-456');
        expect(sessionStorage.getItem('interview_id')).toBe('interview-456');
        done();
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/validate-guest-token`);
      req.flush({ valid: true, interviewId: 'interview-456' });
    }
  });

  it('should deny access when no token provided', () => {
    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('should deny access when token is too short', () => {
    mockRoute.params = { token: 'short' };

    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('should deny access when token is not a string', () => {
    mockRoute.params = { token: 123 };

    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('should deny access when backend validation fails', (done) => {
    mockRoute.params = { token: 'invalid-guest-token' };

    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeFalse();
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeFalse();
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
        expect(sessionStorage.getItem('guest_token')).toBeNull();
        done();
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/validate-guest-token`);
      req.flush({ valid: false, interviewId: null });
    }
  });

  it('should deny access when backend returns error', (done) => {
    mockRoute.params = { token: 'error-token' };

    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeFalse();
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeFalse();
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
        done();
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/validate-guest-token`);
      req.flush({ message: 'Token validation failed' }, { status: 400, statusText: 'Bad Request' });
    }
  });

  it('should prioritize params token over query params token', (done) => {
    mockRoute.params = { token: 'params-token' };
    mockRoute.queryParams = { token: 'query-token' };

    const result = TestBed.runInInjectionContext(() => 
      GuestGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeTrue();
      done();
    } else {
      result.subscribe(() => {
        done();
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/auth/validate-guest-token`);
      expect(req.request.body).toEqual({ token: 'params-token' });
      
      req.flush({ valid: true, interviewId: 'interview-123' });
    }
  });
});