export const environment = {
  production: true,
  apiUrl: 'https://your-domain.com/api',
  // Align with dev environment naming
  signalRUrl: 'https://your-domain.com/hubs',
  
  // Feature flags
  features: {
    enableAnalytics: true,
    enableErrorReporting: true,
    enablePerformanceMonitoring: true,
    enableDebugMode: false
  },
  
  // Security settings
  security: {
    enableCSP: true,
    enableHSTS: true,
    requireHttps: true
  },
  
  // AI Configuration
  ai: {
    maxQuestionsPerRequest: 10,
    maxTokensPerRequest: 2000,
    enableRealTimeGeneration: true
  },
  
  // WebRTC Configuration
  webrtc: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ],
    enableTURN: true,
    turnServers: [
      {
        urls: 'turn:your-turn-server.com:3478',
        username: 'your-turn-username',
        credential: 'your-turn-password'
      }
    ]
  },
  
  // Recording settings
  recording: {
    maxDurationMinutes: 120,
    videoQuality: 'high',
    audioQuality: 'high',
    enableTranscription: true
  },
  
  // Monitoring and analytics
  monitoring: {
    applicationInsights: {
      instrumentationKey: 'your-app-insights-key'
    },
    enableUserTracking: true,
    enablePerformanceTracking: true,
    enableErrorTracking: true
  },
  
  // Cache settings
  cache: {
    enableServiceWorker: true,
    cacheTimeout: 300000, // 5 minutes
    enableOfflineMode: false
  },
  
  // UI Configuration
  ui: {
    theme: 'default',
    enableAnimations: true,
    pageSize: 20,
    maxFileUploadSize: 50 * 1024 * 1024 // 50MB
  }
};