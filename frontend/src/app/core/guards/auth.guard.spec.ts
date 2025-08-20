import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { of } from 'rxjs';

import { AuthGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('AuthGuard', () => {
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let mockRoute: ActivatedRouteSnapshot;
  let mockState: RouterStateSnapshot;

  beforeEach(() => {
    const authSpy = jasmine.createSpyObj('AuthService', [], {
      isAuthenticated$: of(false)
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

    mockRoute = {} as ActivatedRouteSnapshot;
    mockState = { url: '/protected-route' } as RouterStateSnapshot;
  });

  it('should allow access when user is authenticated', (done) => {
    // Setup authenticated state
    Object.defineProperty(authServiceSpy, 'isAuthenticated$', {
      value: of(true)
    });

    const result = TestBed.runInInjectionContext(() => 
      AuthGuard(mockRoute, mockState)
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

  it('should deny access and redirect to login when user is not authenticated', (done) => {
    // Setup unauthenticated state
    Object.defineProperty(authServiceSpy, 'isAuthenticated$', {
      value: of(false)
    });

    const result = TestBed.runInInjectionContext(() => 
      AuthGuard(mockRoute, mockState)
    );

    if (typeof result === 'boolean') {
      expect(result).toBeFalse();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { returnUrl: '/protected-route' }
      });
      done();
    } else {
      result.subscribe(canActivate => {
        expect(canActivate).toBeFalse();
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
          queryParams: { returnUrl: '/protected-route' }
        });
        done();
      });
    }
  });

  it('should include return URL in navigation', (done) => {
    const customState = { url: '/admin/dashboard' } as RouterStateSnapshot;
    
    Object.defineProperty(authServiceSpy, 'isAuthenticated$', {
      value: of(false)
    });

    const result = TestBed.runInInjectionContext(() => 
      AuthGuard(mockRoute, customState)
    );

    if (typeof result === 'boolean') {
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { returnUrl: '/admin/dashboard' }
      });
      done();
    } else {
      result.subscribe(() => {
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
          queryParams: { returnUrl: '/admin/dashboard' }
        });
        done();
      });
    }
  });
});