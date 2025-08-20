import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';

import { LogoutComponent } from './logout.component';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';

describe('LogoutComponent', () => {
  let component: LogoutComponent;
  let fixture: ComponentFixture<LogoutComponent>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let notificationServiceSpy: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    const authSpy = jasmine.createSpyObj('AuthService', ['logout']);
    const routerSpyObj = jasmine.createSpyObj('Router', ['navigate']);
    const notificationSpy = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      imports: [
        LogoutComponent,
        NoopAnimationsModule,
        MatProgressSpinnerModule,
        MatCardModule
      ],
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: Router, useValue: routerSpyObj },
        { provide: NotificationService, useValue: notificationSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LogoutComponent);
    component = fixture.componentInstance;
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    notificationServiceSpy = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call logout on init', () => {
    fixture.detectChanges(); // This triggers ngOnInit

    expect(authServiceSpy.logout).toHaveBeenCalled();
    expect(notificationServiceSpy.success).toHaveBeenCalledWith('Logged out successfully');
  });

  it('should handle logout error gracefully', () => {
    authServiceSpy.logout.and.throwError('Logout failed');

    fixture.detectChanges(); // This triggers ngOnInit

    expect(authServiceSpy.logout).toHaveBeenCalled();
    expect(notificationServiceSpy.error).toHaveBeenCalledWith('Error during logout');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('should display loading spinner and message', () => {
    fixture.detectChanges();

    const spinner = fixture.nativeElement.querySelector('mat-spinner');
    const message = fixture.nativeElement.querySelector('p');

    expect(spinner).toBeTruthy();
    expect(message.textContent.trim()).toBe('Logging out...');
  });
});