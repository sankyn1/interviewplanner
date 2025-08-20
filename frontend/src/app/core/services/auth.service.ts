import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap, catchError, throwError, timer, switchMap } from 'rxjs';
import { Router } from '@angular/router';

import { environment } from '@environments/environment';
import { User, LoginRequest, AuthResponse, UserRole } from '../models/auth.models';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly TOKEN_KEY = 'interview_app_token';
  private readonly REFRESH_TOKEN_KEY = 'interview_app_refresh_token';
  private readonly USER_KEY = 'interview_app_user';
  private readonly TOKEN_REFRESH_BUFFER = 5 * 60 * 1000; // 5 minutes before expiry

  private currentUserSubject = new BehaviorSubject<User | null>(this.getUserFromStorage());
  public currentUser$ = this.currentUserSubject.asObservable();

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(this.hasValidToken());
  public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  private refreshTokenTimer?: any;
  private isRefreshing = false;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    this.initializeTokenRefresh();
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/login`, credentials)
      .pipe(
        tap(response => this.handleAuthSuccess(response)),
        catchError(error => {
          this.handleAuthError(error);
          return throwError(() => error);
        })
      );
  }

  logout(): void {
    this.clearRefreshTimer();
    this.clearStorage();
    this.currentUserSubject.next(null);
    this.isAuthenticatedSubject.next(false);
    this.router.navigate(['/login']);
  }

  refreshToken(): Observable<AuthResponse> {
    if (this.isRefreshing) {
      return throwError(() => new Error('Token refresh already in progress'));
    }

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this.logout();
      return throwError(() => new Error('No refresh token available'));
    }

    this.isRefreshing = true;
    
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/refresh`, { refreshToken })
      .pipe(
        tap(response => {
          this.handleAuthSuccess(response);
          this.isRefreshing = false;
        }),
        catchError(error => {
          this.isRefreshing = false;
          this.logout();
          return throwError(() => error);
        })
      );
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(this.REFRESH_TOKEN_KEY);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  hasRole(role: UserRole): boolean {
    const user = this.getCurrentUser();
    return user?.role === role;
  }

  hasAnyRole(roles: UserRole[]): boolean {
    const user = this.getCurrentUser();
    return user ? roles.includes(user.role) : false;
  }

  isTokenExpired(): boolean {
    const token = this.getToken();
    if (!token) return true;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const expiry = payload.exp * 1000;
      return Date.now() > expiry;
    } catch {
      return true;
    }
  }

  private handleAuthSuccess(response: AuthResponse): void {
    localStorage.setItem(this.TOKEN_KEY, response.accessToken);
    localStorage.setItem(this.REFRESH_TOKEN_KEY, response.refreshToken);
    localStorage.setItem(this.USER_KEY, JSON.stringify(response.user));
    
    this.currentUserSubject.next(response.user);
    this.isAuthenticatedSubject.next(true);
    
    // Schedule automatic token refresh
    this.clearRefreshTimer();
    this.scheduleTokenRefresh();
  }

  private clearStorage(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }

  private getUserFromStorage(): User | null {
    const userJson = localStorage.getItem(this.USER_KEY);
    return userJson ? JSON.parse(userJson) : null;
  }

  private hasValidToken(): boolean {
    return this.getToken() !== null && !this.isTokenExpired();
  }

  private initializeTokenRefresh(): void {
    if (this.hasValidToken()) {
      this.scheduleTokenRefresh();
    }
  }

  private scheduleTokenRefresh(): void {
    const token = this.getToken();
    if (!token) return;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const expiry = payload.exp * 1000;
      const refreshTime = expiry - this.TOKEN_REFRESH_BUFFER;
      const timeUntilRefresh = refreshTime - Date.now();

      if (timeUntilRefresh > 0) {
        this.refreshTokenTimer = timer(timeUntilRefresh).pipe(
          switchMap(() => this.refreshToken())
        ).subscribe({
          next: () => {
            // Token refreshed successfully, schedule next refresh
            this.scheduleTokenRefresh();
          },
          error: () => {
            // Refresh failed, logout user
            this.logout();
          }
        });
      } else {
        // Token is already expired or about to expire, try to refresh immediately
        this.refreshToken().subscribe({
          next: () => this.scheduleTokenRefresh(),
          error: () => this.logout()
        });
      }
    } catch {
      this.logout();
    }
  }

  private clearRefreshTimer(): void {
    if (this.refreshTokenTimer) {
      this.refreshTokenTimer.unsubscribe();
      this.refreshTokenTimer = null;
    }
  }

  private handleAuthError(error: any): void {
    if (error.status === 401) {
      this.logout();
    }
  }

  /**
   * Redirects user to appropriate dashboard based on role
   * @param returnUrl Optional return URL to redirect to instead of default dashboard
   */
  redirectToDashboard(returnUrl?: string): void {
    if (returnUrl && returnUrl !== '/login' && returnUrl !== '/logout') {
      this.router.navigate([returnUrl]);
      return;
    }

    const user = this.getCurrentUser();
    if (!user) {
      this.router.navigate(['/login']);
      return;
    }

    switch (user.role) {
      case 'SuperAdmin':
        this.router.navigate(['/admin']);
        break;
      case 'HR':
        this.router.navigate(['/hr']);
        break;
      case 'Interviewer':
        this.router.navigate(['/interview']);
        break;
      default:
        this.router.navigate(['/']);
    }
  }

  /**
   * Checks if user is authenticated and has valid token
   */
  isAuthenticated(): boolean {
    return this.hasValidToken();
  }
}