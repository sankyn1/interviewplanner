import { Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

export interface NotificationConfig extends MatSnackBarConfig {
  type?: 'success' | 'error' | 'warning' | 'info';
  action?: string;
  onAction?: () => void;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private defaultConfig: MatSnackBarConfig = {
    duration: 5000,
    horizontalPosition: 'right',
    verticalPosition: 'top'
  };

  constructor(private snackBar: MatSnackBar) {}

  initialize(): void {
    // Initialize any global notification settings
  }

  success(message: string, config?: NotificationConfig): void {
    this.show(message, {
      ...config,
      type: 'success',
      panelClass: ['notification-success']
    });
  }

  error(message: string, config?: NotificationConfig): void {
    this.show(message, {
      ...config,
      type: 'error',
      duration: 7000,
      panelClass: ['notification-error']
    });
  }

  warning(message: string, config?: NotificationConfig): void {
    this.show(message, {
      ...config,
      type: 'warning',
      panelClass: ['notification-warning']
    });
  }

  info(message: string, config?: NotificationConfig): void {
    this.show(message, {
      ...config,
      type: 'info',
      panelClass: ['notification-info']
    });
  }

  private show(message: string, config?: NotificationConfig): void {
    const finalConfig = {
      ...this.defaultConfig,
      ...config
    };

    const actionText = config?.action || 'Close';
    const snackBarRef = this.snackBar.open(message, actionText, finalConfig);

    if (config?.onAction && config?.action) {
      snackBarRef.onAction().subscribe(() => {
        config.onAction!();
      });
    }
  }

  dismiss(): void {
    this.snackBar.dismiss();
  }

  // Alias methods for backward compatibility
  showSuccess(message: string, config?: NotificationConfig): void {
    this.success(message, config);
  }

  showError(message: string, config?: NotificationConfig): void {
    this.error(message, config);
  }

  showWarning(message: string, config?: NotificationConfig): void {
    this.warning(message, config);
  }

  showInfo(message: string, config?: NotificationConfig): void {
    this.info(message, config);
  }
}