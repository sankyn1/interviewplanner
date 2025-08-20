import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { of } from 'rxjs';

import { RoleGuard } from './role.guard';
import { AuthService } from '../services/auth.service';
import { User, UserRole } from '../models/auth.models';

describe('RoleGuard', () => {
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let mockRoute: ActivatedRouteSnapshot;
  let mockState: RouterStateSnapshot;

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

  beforeEach(() => {
    const authSpy = jasmine.createSpyObj('AuthService', [], {
      currentUser$: of(null)
    });
    const routerSpyObj = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: Router, useValue: routerSpyObj }
      ]
    });

    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;

    mockRoute = {
      data: {}
    } as ActivatedRouteSnapshot;
    mockState = { url: '/protected-route' } as RouterStateSnapshot;
  });

  it('should allow access when user has required role', (done) => {
    mockRoute.data = { roles: ['HR'] };
    
    Object.defineProperty(authServiceSpy, 'currentUser$', {
      value: of(mockUser)
    });

    const result = TestBed.runInInjectionContext(() => 
      RoleGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeTrue();
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeTrue();
        expect(routerSpy.navigate).not.toHaveBeenCalled();
        done();
      });
    }
  });

  it('should allow access when user has one of multiple required roles', (done) => {
    mockRoute.data = { roles: ['SuperAdmin', 'HR'] };
    
    Object.defineProperty(authServiceSpy, 'currentUser$', {
      value: of(mockUser)
    });

    const result = TestBed.runInInjectionContext(() => 
      RoleGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeTrue();
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeTrue();
        expect(routerSpy.navigate).not.toHaveBeenCalled();
        done();
      });
    }
  });

  it('should allow access when no roles are specified', (done) => {
    mockRoute.data = {};
    
    Object.defineProperty(authServiceSpy, 'currentUser$', {
      value: of(mockUser)
    });

    const result = TestBed.runInInjectionContext(() => 
      RoleGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeTrue();
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeTrue();
        expect(routerSpy.navigate).not.toHaveBeenCalled();
        done();
      });
    }
  });

  it('should deny access and redirect to login when no user', (done) => {
    mockRoute.data = { roles: ['HR'] };
    
    Object.defineProperty(authServiceSpy, 'currentUser$', {
      value: of(null)
    });

    const result = TestBed.runInInjectionContext(() => 
      RoleGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeFalse();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeFalse();
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
        done();
      });
    }
  });

  it('should deny access and redirect to appropriate dashboard when user lacks required role', (done) => {
    mockRoute.data = { roles: ['SuperAdmin'] };
    
    Object.defineProperty(authServiceSpy, 'currentUser$', {
      value: of(mockUser) // HR user trying to access SuperAdmin route
    });

    const result = TestBed.runInInjectionContext(() => 
      RoleGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeFalse();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/hr']);
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeFalse();
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/hr']);
        done();
      });
    }
  });

  it('should redirect SuperAdmin to admin dashboard when lacking role', (done) => {
    const superAdminUser = { ...mockUser, role: 'SuperAdmin' as UserRole };
    mockRoute.data = { roles: ['HR'] };
    
    Object.defineProperty(authServiceSpy, 'currentUser$', {
      value: of(superAdminUser)
    });

    const result = TestBed.runInInjectionContext(() => 
      RoleGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeFalse();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin']);
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeFalse();
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin']);
        done();
      });
    }
  });

  it('should redirect Interviewer to interview dashboard when lacking role', (done) => {
    const interviewerUser = { ...mockUser, role: 'Interviewer' as UserRole };
    mockRoute.data = { roles: ['HR'] };
    
    Object.defineProperty(authServiceSpy, 'currentUser$', {
      value: of(interviewerUser)
    });

    const result = TestBed.runInInjectionContext(() => 
      RoleGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeFalse();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/interview']);
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeFalse();
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/interview']);
        done();
      });
    }
  });
});