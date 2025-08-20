export const environment = {
  production: false,
  apiUrl: 'https://staging-api.interviewapp.com/api',
  signalRUrl: 'https://staging-api.interviewapp.com/hubs',
  enableLogging: true,
  enableMockData: false,
  aiProviders: {
    openai: {
      enabled: true,
      maxTokens: 2000
    },
    claude: {
      enabled: true,
      maxTokens: 2000
    },
    gemini: {
      enabled: true,
      maxTokens: 2000
    },
    ollama: {
      enabled: false,
      baseUrl: ''
    }
  },
  recording: {
    maxDurationMinutes: 60,
    supportedFormats: ['webm', 'mp4'],
    chunkSizeKB: 512
  },
  webrtc: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' }
    ],
    enableTurn: true
  }
};