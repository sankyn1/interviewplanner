import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { BehaviorSubject } from 'rxjs';

import { UserMenuComponent } from './user-menu.component';
import { AuthService } from '@core/services/auth.service';
import { User, UserRole } from '@core/models/auth.models';

describe('UserMenuComponent', () => {
  let component: UserMenuComponent;
  let fixture: ComponentFixture<UserMenuComponent>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let currentUserSubject: BehaviorSubject<User | null>;

  const mockUser: User = {
    id: '123',
    email: 'john.doe@example.com',
    firstName: 'John',
    lastName: 'Doe',
    role: 'HR' as UserRole,
    isActive: true,
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z'
  };

  beforeEach(async () => {
    currentUserSubject = new BehaviorSubject<User | null>(null);
    const authSpy = jasmine.createSpyObj('AuthService', [], {
      currentUser$: currentUserSubject.asObservable()
    });
    const routerSpyObj = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [
        UserMenuComponent,
        NoopAnimationsModule,
        MatButtonModule,
        MatIconModule,
        MatMenuModule,
        MatDividerModule
      ],
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: Router, useValue: routerSpyObj }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserMenuComponent);
    component = fixture.componentInstance;
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not display menu when no user is logged in', () => {
    currentUserSubject.next(null);
    fixture.detectChanges();

    const userMenu = fixture.nativeElement.querySelector('.user-menu');
    expect(userMenu).toBeFalsy();
  });

  it('should display user menu when user is logged in', () => {
    currentUserSubject.next(mockUser);
    fixture.detectChanges();

    const userMenu = fixture.nativeElement.querySelector('.user-menu');
    expect(userMenu).toBeTruthy();

    const userName = fixture.nativeElement.querySelector('.user-name');
    expect(userName.textContent.trim()).toBe('John Doe');

    const userRole = fixture.nativeElement.querySelector('.user-role');
    expect(userRole.textContent.trim()).toBe('HR');
  });

  it('should generate correct user initials', () => {
    component.currentUser = mockUser;
    expect(component.getUserInitials()).toBe('JD');
  });

  it('should handle empty names for initials', () => {
    component.currentUser = {
      ...mockUser,
      firstName: '',
      lastName: ''
    };
    expect(component.getUserInitials()).toBe('');
  });

  it('should handle single name for initials', () => {
    component.currentUser = {
      ...mockUser,
      firstName: 'John',
      lastName: ''
    };
    expect(component.getUserInitials()).toBe('J');
  });

  it('should navigate to HR profile when HR user clicks profile', () => {
    component.currentUser = mockUser;
    
    component.navigateToProfile();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/hr/profile']);
  });

  it('should navigate to SuperAdmin profile when SuperAdmin user clicks profile', () => {
    component.currentUser = {
      ...mockUser,
      role: 'SuperAdmin' as UserRole
    };
    
    component.navigateToProfile();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin/profile']);
  });

  it('should navigate to Interviewer profile when Interviewer user clicks profile', () => {
    component.currentUser = {
      ...mockUser,
      role: 'Interviewer' as UserRole
    };
    
    component.navigateToProfile();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/interview/profile']);
  });

  it('should navigate to HR settings when HR user clicks settings', () => {
    component.currentUser = mockUser;
    
    component.navigateToSettings();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/hr/settings']);
  });

  it('should navigate to SuperAdmin settings when SuperAdmin user clicks settings', () => {
    component.currentUser = {
      ...mockUser,
      role: 'SuperAdmin' as UserRole
    };
    
    component.navigateToSettings();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin/settings']);
  });

  it('should navigate to Interviewer settings when Interviewer user clicks settings', () => {
    component.currentUser = {
      ...mockUser,
      role: 'Interviewer' as UserRole
    };
    
    component.navigateToSettings();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/interview/settings']);
  });

  it('should navigate to logout when logout is clicked', () => {
    component.logout();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/logout']);
  });

  it('should update current user when auth service emits new user', () => {
    expect(component.currentUser).toBeNull();
    
    currentUserSubject.next(mockUser);
    
    expect(component.currentUser).toEqual(mockUser);
  });

  it('should display user email in dropdown menu', () => {
    currentUserSubject.next(mockUser);
    fixture.detectChanges();

    // Open the menu
    const menuTrigger = fixture.nativeElement.querySelector('[matMenuTriggerFor]');
    menuTrigger.click();
    fixture.detectChanges();

    const userEmail = fixture.nativeElement.querySelector('.user-email');
    expect(userEmail.textContent.trim()).toBe('john.doe@example.com');
  });

  it('should display role badge in dropdown menu', () => {
    currentUserSubject.next(mockUser);
    fixture.detectChanges();

    // Open the menu
    const menuTrigger = fixture.nativeElement.querySelector('[matMenuTriggerFor]');
    menuTrigger.click();
    fixture.detectChanges();

    const roleBadge = fixture.nativeElement.querySelector('.user-role-badge');
    expect(roleBadge.textContent.trim()).toBe('HR');
  });
});