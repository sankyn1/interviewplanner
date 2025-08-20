export const environment = {
  production: false,
  apiUrl: 'https://localhost:61125/api',
  signalRUrl: 'https://localhost:61125/hubs',
  enableLogging: true,
  enableMockData: false,
  aiProviders: {
    openai: {
      enabled: true,
      maxTokens: 4000
    },
    claude: {
      enabled: true,
      maxTokens: 4000
    },
    gemini: {
      enabled: true,
      maxTokens: 4000
    },
    ollama: {
      enabled: true,
      baseUrl: 'http://localhost:11434'
    }
  },
  recording: {
    maxDurationMinutes: 120,
    supportedFormats: ['webm', 'mp4'],
    chunkSizeKB: 1024
  },
  webrtc: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' }
    ],
    enableTurn: false
  }
};