import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export enum LogLevel {
  Debug = 0,
  Info = 1,
  Warn = 2,
  Error = 3
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: any;
  source?: string;
  userId?: string;
}

@Injectable({
  providedIn: 'root'
})
export class LoggingService {
  private readonly maxLogEntries = 1000;
  private logEntries: LogEntry[] = [];
  private currentLogLevel: LogLevel = environment.production ? LogLevel.Warn : LogLevel.Debug;

  constructor() {
    this.loadStoredLogs();
  }

  setLogLevel(level: LogLevel): void {
    this.currentLogLevel = level;
  }

  debug(message: string, data?: any, source?: string): void {
    this.log(LogLevel.Debug, message, data, source);
  }

  info(message: string, data?: any, source?: string): void {
    this.log(LogLevel.Info, message, data, source);
  }

  warn(message: string, data?: any, source?: string): void {
    this.log(LogLevel.Warn, message, data, source);
  }

  error(message: string, data?: any, source?: string): void {
    this.log(LogLevel.Error, message, data, source);
  }

  private log(level: LogLevel, message: string, data?: any, source?: string): void {
    if (level < this.currentLogLevel) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
      source,
      userId: this.getCurrentUserId()
    };

    this.logEntries.push(entry);

    // Keep only the most recent entries
    if (this.logEntries.length > this.maxLogEntries) {
      this.logEntries = this.logEntries.slice(-this.maxLogEntries);
    }

    // Console output with appropriate styling
    this.outputToConsole(entry);

    // Store in localStorage for debugging
    this.storeLogs();
  }

  private outputToConsole(entry: LogEntry): void {
    const timestamp = new Date(entry.timestamp).toLocaleTimeString();
    const prefix = `[${timestamp}] ${entry.source ? `[${entry.source}]` : ''}`;
    
    switch (entry.level) {
      case LogLevel.Debug:
        console.debug(`🔍 ${prefix}`, entry.message, entry.data);
        break;
      case LogLevel.Info:
        console.info(`ℹ️ ${prefix}`, entry.message, entry.data);
        break;
      case LogLevel.Warn:
        console.warn(`⚠️ ${prefix}`, entry.message, entry.data);
        break;
      case LogLevel.Error:
        console.error(`❌ ${prefix}`, entry.message, entry.data);
        break;
    }
  }

  private getCurrentUserId(): string | undefined {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        return user.id;
      }
    } catch (e) {
      // Ignore parsing errors
    }
    return undefined;
  }

  private storeLogs(): void {
    try {
      // Only store recent logs to avoid localStorage bloat
      const recentLogs = this.logEntries.slice(-100);
      localStorage.setItem('appLogs', JSON.stringify(recentLogs));
    } catch (e) {
      console.warn('Failed to store logs in localStorage:', e);
    }
  }

  private loadStoredLogs(): void {
    try {
      const storedLogs = localStorage.getItem('appLogs');
      if (storedLogs) {
        this.logEntries = JSON.parse(storedLogs);
      }
    } catch (e) {
      console.warn('Failed to load stored logs:', e);
      this.logEntries = [];
    }
  }

  getLogs(level?: LogLevel, source?: string, limit?: number): LogEntry[] {
    let filteredLogs = this.logEntries;

    if (level !== undefined) {
      filteredLogs = filteredLogs.filter(entry => entry.level >= level);
    }

    if (source) {
      filteredLogs = filteredLogs.filter(entry => entry.source === source);
    }

    if (limit) {
      filteredLogs = filteredLogs.slice(-limit);
    }

    return filteredLogs;
  }

  clearLogs(): void {
    this.logEntries = [];
    localStorage.removeItem('appLogs');
  }

  exportLogs(): string {
    return JSON.stringify(this.logEntries, null, 2);
  }

  // Performance logging helpers
  startTimer(name: string): () => void {
    const startTime = performance.now();
    return () => {
      const duration = performance.now() - startTime;
      this.info(`Timer: ${name} completed in ${duration.toFixed(2)}ms`, { duration }, 'performance');
    };
  }

  logPerformance(name: string, duration: number, threshold?: number): void {
    const level = threshold && duration > threshold ? LogLevel.Warn : LogLevel.Info;
    const message = `Performance: ${name} took ${duration.toFixed(2)}ms`;
    
    this.log(level, message, { 
      name, 
      duration, 
      threshold,
      exceedsThreshold: threshold ? duration > threshold : false 
    }, 'performance');
  }

  // User action logging
  logUserAction(action: string, details?: any): void {
    this.info(`User Action: ${action}`, details, 'user-action');
  }

  // API call logging
  logApiCall(method: string, url: string, duration: number, status: number): void {
    const level = status >= 400 ? LogLevel.Error : status >= 300 ? LogLevel.Warn : LogLevel.Info;
    const message = `API ${method} ${url} - ${status} (${duration}ms)`;
    
    this.log(level, message, { method, url, duration, status }, 'api');
  }
}