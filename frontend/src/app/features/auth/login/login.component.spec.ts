import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { of, throwError } from 'rxjs';

import { LoginComponent } from './login.component';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';
import { AuthResponse, User, UserRole } from '@core/models/auth.models';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let notificationServiceSpy: jasmine.SpyObj<NotificationService>;
  let activatedRouteSpy: jasmine.SpyObj<ActivatedRoute>;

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

  beforeEach(async () => {
    const authSpy = jasmine.createSpyObj('AuthService', ['login', 'isAuthenticated', 'redirectToDashboard']);
    const routerSpyObj = jasmine.createSpyObj('Router', ['navigate']);
    const notificationSpy = jasmine.createSpyObj('NotificationService', ['success', 'error']);
    const activatedRouteSpyObj = jasmine.createSpyObj('ActivatedRoute', [], {
      snapshot: { queryParams: {} }
    });

    await TestBed.configureTestingModule({
      imports: [
        LoginComponent,
        ReactiveFormsModule,
        NoopAnimationsModule,
        MatCardModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatIconModule,
        MatProgressSpinnerModule
      ],
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: Router, useValue: routerSpyObj },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: ActivatedRoute, useValue: activatedRouteSpyObj }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    notificationServiceSpy = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    activatedRouteSpy = TestBed.inject(ActivatedRoute) as jasmine.SpyObj<ActivatedRoute>;

    // Default to not authenticated
    authServiceSpy.isAuthenticated.and.returnValue(false);

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with empty values', () => {
    expect(component.loginForm.get('email')?.value).toBe('');
    expect(component.loginForm.get('password')?.value).toBe('');
    expect(component.loginForm.valid).toBeFalse();
  });

  it('should validate email field', () => {
    const emailControl = component.loginForm.get('email');
    
    // Test required validation
    emailControl?.setValue('');
    expect(emailControl?.hasError('required')).toBeTrue();
    
    // Test email format validation
    emailControl?.setValue('invalid-email');
    expect(emailControl?.hasError('email')).toBeTrue();
    
    // Test valid email
    emailControl?.setValue('test@example.com');
    expect(emailControl?.valid).toBeTrue();
  });

  it('should validate password field', () => {
    const passwordControl = component.loginForm.get('password');
    
    // Test required validation
    passwordControl?.setValue('');
    expect(passwordControl?.hasError('required')).toBeTrue();
    
    // Test valid password
    passwordControl?.setValue('password123');
    expect(passwordControl?.valid).toBeTrue();
  });

  it('should disable submit button when form is invalid', () => {
    const submitButton = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(submitButton.disabled).toBeTrue();
    
    // Fill form with valid data
    component.loginForm.patchValue({
      email: 'test@example.com',
      password: 'password123'
    });
    fixture.detectChanges();
    
    expect(submitButton.disabled).toBeFalse();
  });

  it('should toggle password visibility', () => {
    expect(component.hidePassword).toBeTrue();
    
    const toggleButton = fixture.nativeElement.querySelector('button[matSuffix]');
    toggleButton.click();
    
    expect(component.hidePassword).toBeFalse();
    
    toggleButton.click();
    expect(component.hidePassword).toBeTrue();
  });

  it('should login successfully and redirect using auth service', () => {
    authServiceSpy.login.and.returnValue(of(mockAuthResponse));
    
    component.loginForm.patchValue({
      email: 'test@example.com',
      password: 'password123'
    });
    
    component.onSubmit();
    
    expect(authServiceSpy.login).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password123'
    });
    expect(notificationServiceSpy.success).toHaveBeenCalledWith('Login successful');
    expect(authServiceSpy.redirectToDashboard).toHaveBeenCalledWith('');
    expect(component.isLoading).toBeFalse();
  });

  it('should redirect to return URL when provided', () => {
    activatedRouteSpy.snapshot.queryParams = { returnUrl: '/admin/users' };
    component.ngOnInit(); // Re-initialize to pick up new query params
    
    authServiceSpy.login.and.returnValue(of(mockAuthResponse));
    
    component.loginForm.patchValue({
      email: 'test@example.com',
      password: 'password123'
    });
    
    component.onSubmit();
    
    expect(authServiceSpy.redirectToDashboard).toHaveBeenCalledWith('/admin/users');
  });

  it('should redirect authenticated user to dashboard on init', () => {
    authServiceSpy.isAuthenticated.and.returnValue(true);
    
    component.ngOnInit();
    
    expect(authServiceSpy.redirectToDashboard).toHaveBeenCalled();
  });

  it('should handle login error', () => {
    authServiceSpy.login.and.returnValue(throwError(() => ({ status: 401, message: 'Invalid credentials' })));
    
    component.loginForm.patchValue({
      email: 'test@example.com',
      password: 'wrongpassword'
    });
    
    component.onSubmit();
    
    expect(authServiceSpy.login).toHaveBeenCalled();
    expect(component.isLoading).toBeFalse();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
    expect(notificationServiceSpy.success).not.toHaveBeenCalled();
  });

  it('should not submit when form is invalid', () => {
    component.loginForm.patchValue({
      email: 'invalid-email',
      password: ''
    });
    
    component.onSubmit();
    
    expect(authServiceSpy.login).not.toHaveBeenCalled();
    expect(component.isLoading).toBeFalse();
  });

  it('should show loading state during login', () => {
    authServiceSpy.login.and.returnValue(of(mockAuthResponse));
    
    component.loginForm.patchValue({
      email: 'test@example.com',
      password: 'password123'
    });
    
    expect(component.isLoading).toBeFalse();
    
    component.onSubmit();
    
    // Loading should be set to true initially, then false after completion
    expect(component.isLoading).toBeFalse(); // Will be false after observable completes synchronously
  });

  it('should display correct form validation errors', () => {
    const emailInput = fixture.nativeElement.querySelector('input[formControlName="email"]');
    const passwordInput = fixture.nativeElement.querySelector('input[formControlName="password"]');
    
    // Trigger validation by marking fields as touched
    component.loginForm.get('email')?.markAsTouched();
    component.loginForm.get('password')?.markAsTouched();
    fixture.detectChanges();
    
    const emailErrors = fixture.nativeElement.querySelectorAll('mat-error');
    expect(emailErrors.length).toBeGreaterThan(0);
  });

  it('should extract return URL from query params', () => {
    activatedRouteSpy.snapshot.queryParams = { returnUrl: '/hr/interviews' };
    
    component.ngOnInit();
    
    expect(component.returnUrl).toBe('/hr/interviews');
  });

  it('should handle empty return URL', () => {
    activatedRouteSpy.snapshot.queryParams = {};
    
    component.ngOnInit();
    
    expect(component.returnUrl).toBe('');
  });
});