import { Injectable } from '@angular/core';
import { LoggingService } from './logging.service';
import { ErrorReportingService } from './error-reporting.service';

export interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: string;
  tags?: Record<string, string>;
}

@Injectable({
  providedIn: 'root'
})
export class PerformanceMonitoringService {
  private readonly performanceThresholds = {
    pageLoad: 3000,
    apiCall: 5000,
    componentRender: 100,
    userInteraction: 200
  };

  private activeTimers = new Map<string, number>();
  private metrics: PerformanceMetric[] = [];

  constructor(
    private loggingService: LoggingService,
    private errorReportingService: ErrorReportingService
  ) {
    this.initializePerformanceObserver();
    this.monitorPageLoad();
  }

  startTimer(name: string): void {
    this.activeTimers.set(name, performance.now());
  }

  endTimer(name: string, tags?: Record<string, string>): number {
    const startTime = this.activeTimers.get(name);
    if (!startTime) {
      this.loggingService.warn(`Timer '${name}' was not started`, undefined, 'performance');
      return 0;
    }

    const duration = performance.now() - startTime;
    this.activeTimers.delete(name);

    this.recordMetric(name, duration, tags);
    return duration;
  }

  recordMetric(name: string, value: number, tags?: Record<string, string>): void {
    const metric: PerformanceMetric = {
      name,
      value,
      timestamp: new Date().toISOString(),
      tags
    };

    this.metrics.push(metric);

    // Keep only recent metrics
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000);
    }

    // Log performance metric
    this.loggingService.logPerformance(name, value, this.getThreshold(name));

    // Report slow operations
    const threshold = this.getThreshold(name);
    if (threshold && value > threshold) {
      this.errorReportingService.reportPerformanceIssue(name, value, threshold, tags);
    }
  }

  measureFunction<T>(name: string, fn: () => T, tags?: Record<string, string>): T {
    this.startTimer(name);
    try {
      const result = fn();
      this.endTimer(name, tags);
      return result;
    } catch (error) {
      this.endTimer(name, { ...tags, error: 'true' });
      throw error;
    }
  }

  async measureAsyncFunction<T>(name: string, fn: () => Promise<T>, tags?: Record<string, string>): Promise<T> {
    this.startTimer(name);
    try {
      const result = await fn();
      this.endTimer(name, tags);
      return result;
    } catch (error) {
      this.endTimer(name, { ...tags, error: 'true' });
      throw error;
    }
  }

  getMetrics(name?: string, limit?: number): PerformanceMetric[] {
    let filteredMetrics = this.metrics;

    if (name) {
      filteredMetrics = filteredMetrics.filter(metric => metric.name === name);
    }

    if (limit) {
      filteredMetrics = filteredMetrics.slice(-limit);
    }

    return filteredMetrics;
  }

  getAverageMetric(name: string, timeWindow?: number): number {
    let metrics = this.metrics.filter(metric => metric.name === name);

    if (timeWindow) {
      const cutoff = Date.now() - timeWindow;
      metrics = metrics.filter(metric => new Date(metric.timestamp).getTime() > cutoff);
    }

    if (metrics.length === 0) return 0;

    const sum = metrics.reduce((acc, metric) => acc + metric.value, 0);
    return sum / metrics.length;
  }

  private initializePerformanceObserver(): void {
    if ('PerformanceObserver' in window) {
      try {
        // Observe navigation timing
        const navObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.entryType === 'navigation') {
              const navEntry = entry as PerformanceNavigationTiming;
              this.recordMetric('page-load-time', navEntry.loadEventEnd - navEntry.navigationStart);
              this.recordMetric('dom-content-loaded', navEntry.domContentLoadedEventEnd - navEntry.navigationStart);
              this.recordMetric('first-paint', navEntry.loadEventEnd - navEntry.navigationStart);
            }
          }
        });
        navObserver.observe({ entryTypes: ['navigation'] });

        // Observe resource timing
        const resourceObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.entryType === 'resource') {
              const resourceEntry = entry as PerformanceResourceTiming;
              this.recordMetric('resource-load', resourceEntry.responseEnd - resourceEntry.startTime, {
                resource: resourceEntry.name,
                type: resourceEntry.initiatorType
              });
            }
          }
        });
        resourceObserver.observe({ entryTypes: ['resource'] });

        // Observe largest contentful paint
        const lcpObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            this.recordMetric('largest-contentful-paint', entry.startTime);
          }
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });

        // Observe first input delay
        const fidObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            this.recordMetric('first-input-delay', (entry as any).processingStart - entry.startTime);
          }
        });
        fidObserver.observe({ entryTypes: ['first-input'] });

      } catch (error) {
        this.loggingService.warn('Failed to initialize PerformanceObserver', error, 'performance');
      }
    }
  }

  private monitorPageLoad(): void {
    window.addEventListener('load', () => {
      // Measure page load performance
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navigation) {
        this.recordMetric('page-load-complete', navigation.loadEventEnd - navigation.navigationStart);
        this.recordMetric('dom-interactive', navigation.domInteractive - navigation.navigationStart);
        this.recordMetric('dom-complete', navigation.domComplete - navigation.navigationStart);
      }

      // Monitor memory usage if available
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        this.recordMetric('memory-used', memory.usedJSHeapSize);
        this.recordMetric('memory-total', memory.totalJSHeapSize);
        this.recordMetric('memory-limit', memory.jsHeapSizeLimit);
      }
    });
  }

  private getThreshold(metricName: string): number | undefined {
    // Check for specific metric thresholds
    if (metricName.includes('api') || metricName.includes('http')) {
      return this.performanceThresholds.apiCall;
    }
    if (metricName.includes('page') || metricName.includes('load')) {
      return this.performanceThresholds.pageLoad;
    }
    if (metricName.includes('render') || metricName.includes('component')) {
      return this.performanceThresholds.componentRender;
    }
    if (metricName.includes('user') || metricName.includes('interaction')) {
      return this.performanceThresholds.userInteraction;
    }

    return undefined;
  }

  clearMetrics(): void {
    this.metrics = [];
    this.activeTimers.clear();
  }

  exportMetrics(): string {
    return JSON.stringify(this.metrics, null, 2);
  }
}