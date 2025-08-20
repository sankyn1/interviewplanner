import { User } from './auth.models';
import { ExperienceLevel, DifficultyLevel, QuestionType, InterviewStatus, SessionStatus } from './common.models';

// Interview Models
export interface Interview {
  id: string;
  hrId: string;
  interviewerId: string;
  candidateName: string;
  candidateEmail: string;
  candidateResume?: string;
  requiredTechnologies: string[];
  experienceLevel: ExperienceLevel;
  scheduledAt: string;
  status: InterviewStatus;
  meetingLink: string;
  createdAt: string;
  
  // Navigation properties
  hr?: User;
  interviewer?: User;
  session?: InterviewSession;
}

export interface InterviewSession {
  id: string;
  interviewId: string;
  startedAt: string;
  endedAt?: string;
  recordingUrl?: string;
  transcription?: string;
  aiGeneratedQuestions: Question[];
  databaseQuestionsUsed: Question[];
  status: SessionStatus;
  
  // Navigation properties
  interview?: Interview;
  feedback?: Feedback;
}

export interface Question {
  id: string;
  technology: string;
  difficulty: DifficultyLevel;
  type: QuestionType;
  questionText: string;
  answer?: string;
  source: 'Database' | 'AIGenerated';
  metadata?: QuestionMetadata;
  createdBy?: string;
  createdAt?: string;
}

export interface QuestionMetadata {
  tags?: string[];
  estimatedTime?: number;
  followUpQuestions?: string[];
  hints?: string[];
  context?: string;
  [key: string]: any;
}

export interface Feedback {
  id: string;
  interviewSessionId: string;
  interviewerId: string;
  technicalRating: number; // 1-10
  communicationRating: number; // 1-10
  overallRating: number; // 1-10
  interviewerFeedback: string;
  aiAssessment?: AIAssessment;
  createdAt: string;
  
  // Navigation properties
  interviewSession?: InterviewSession;
  interviewer?: User;
}

export interface AIAssessment {
  technicalSkills: SkillAssessment[];
  communicationSkills: CommunicationAssessment;
  overallRecommendation: string;
  strengths: string[];
  areasForImprovement: string[];
  confidenceScore: number; // 0-1
}

export interface SkillAssessment {
  technology: string;
  score: number; // 1-10
  feedback: string;
  examples: string[];
}

export interface CommunicationAssessment {
  clarity: number; // 1-10
  confidence: number; // 1-10
  responsiveness: number; // 1-10
  feedback: string;
}

// Request/Response Models
export interface QuestionGenerationRequest {
  technologies: string[];
  experienceLevel: ExperienceLevel;
  candidateResume?: string;
  jobContext?: string;
  aiProvider?: string;
  difficulty?: DifficultyLevel;
  questionCount?: number;
}

export interface QuestionGenerationResponse {
  questions: Question[];
  provider: string;
  tokensUsed: number;
  cost: number;
}

export interface FollowUpQuestionRequest {
  context: string;
  candidateResponse?: string;
  currentQuestion?: Question;
  technologies: string[];
  experienceLevel: ExperienceLevel;
}

export interface RecordingSession {
  id: string;
  sessionId: string;
  participants: string[];
  startedAt: string;
  endedAt?: string;
  recordingUrl?: string;
  status: 'Recording' | 'Stopped' | 'Processing' | 'Ready' | 'Failed';
}

export interface TranscriptionChunk {
  id: string;
  sessionId: string;
  speaker: string;
  text: string;
  timestamp: string;
  confidence: number;
}

export interface InterviewContext {
  interview: Interview;
  session: InterviewSession;
  currentQuestions: Question[];
  transcriptionChunks: TranscriptionChunk[];
  participants: InterviewParticipant[];
}

export interface InterviewParticipant {
  id: string;
  name: string;
  role: 'Interviewer' | 'Candidate';
  connectionId: string;
  isConnected: boolean;
  hasVideo: boolean;
  hasAudio: boolean;
}

// WebRTC Models
export interface MediaStreamConfig {
  video: boolean | MediaTrackConstraints;
  audio: boolean | MediaTrackConstraints;
}

export interface PeerConnectionConfig {
  iceServers: RTCIceServer[];
  iceCandidatePoolSize?: number;
}

export interface WebRTCMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'media-state';
  data: any;
  from: string;
  to: string;
}

// Code Editor Models
export interface CodeEditorConfig {
  language: string;
  theme: 'vs-dark' | 'vs-light';
  readOnly: boolean;
  fontSize: number;
  wordWrap: 'on' | 'off';
}

export interface CodeSnippet {
  id: string;
  language: string;
  code: string;
  title?: string;
  description?: string;
  createdAt: string;
  updatedBy: string;
}

// SignalR Message Types
export interface SignalRMessage {
  type: string;
  data: any;
  timestamp: string;
  from: string;
}

export interface InterviewRoomMessage extends SignalRMessage {
  interviewId: string;
}

export interface TranscriptionMessage extends InterviewRoomMessage {
  type: 'transcription-update';
  data: {
    chunk: TranscriptionChunk;
    isPartial: boolean;
  };
}

export interface QuestionMessage extends InterviewRoomMessage {
  type: 'question-generated' | 'question-selected';
  data: {
    question: Question;
    source: 'ai' | 'database';
  };
}

export interface RecordingMessage extends InterviewRoomMessage {
  type: 'recording-started' | 'recording-stopped' | 'recording-consent';
  data: {
    status: string;
    consentGiven?: boolean;
    participantId?: string;
  };
}