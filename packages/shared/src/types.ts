export type UserRole =
  | 'host'
  | 'ta'
  | 'tutor-reviewer'
  | 'collaborator'
  | 'reviewer'
  | 'observer';

export type WorkspaceMode =
  | 'pad'
  | 'canvas'
  | 'ide'
  | 'pm'
  | 'tutor'
  | 'connect'
  | 'split';

export type StickyStatus = 'green' | 'yellow' | 'red' | 'idle';

export type ReviewStatus = 'pending' | 'approved' | 'needs-revision';

export type BlackboardSurface = 'blackboard' | 'whiteboard' | 'grid';

export type RoomTemplateId =
  | 'workshop-studio'
  | 'rd-experiment-lab'
  | 'devops-cloudops-warroom'
  | 'product-agile-retro';

export interface Participant {
  id: string;
  name: string;
  pronouns?: string;
  institution?: string;
  handle?: string;
  role: UserRole;
  color: string;
  avatarUrl?: string;
  sticky: StickyStatus;
  stickyNote?: string;
  online: boolean;
  activeMode?: WorkspaceMode;
  cursorLine?: number;
  joinedAt: string;
}

export interface PadLine {
  id: string;
  lineNumber: number;
  text: string;
  kind: 'h1' | 'h2' | 'h3' | 'bullet' | 'paragraph' | 'callout' | 'code' | 'divider';
  authorId: string;
  authorName: string;
  authorColor: string;
  authorAvatarUrl?: string;
  updatedAt: string;
  lockedBy?: string;
  language?: string;
  group?: string;
}

export interface AttendanceEntry {
  id: string;
  name: string;
  pronouns: string;
  institution: string;
  role: string;
  contact: string;
  color: string;
  avatarUrl?: string;
  group?: string;
  checkedInAt: string;
}

export interface ExerciseResponse {
  id: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  authorAvatarUrl?: string;
  promptId: string;
  content: string;
  category?: string;
  votes: number;
  createdAt: string;
  reviewStatus?: ReviewStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ExercisePrompt {
  id: string;
  title: string;
  instructions: string;
  lineRef: number;
  anonymous: boolean;
  revealed: boolean;
  responses: ExerciseResponse[];
}

export interface TutorReviewItem {
  id: string;
  targetType: 'pad-line' | 'exercise' | 'notebook-cell' | 'blackboard';
  targetLabel: string;
  status: ReviewStatus;
  rubricScore?: string;
  feedback: string;
  reviewerName: string;
  createdAt: string;
}

export interface PollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface LivePoll {
  id: string;
  question: string;
  active: boolean;
  multiSelect: boolean;
  options: PollOption[];
  createdAt: string;
}

export interface CanvasNode {
  id: string;
  type: 'sticky' | 'shape' | 'frame' | 'cloud' | 'code-card';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: string;
  authorName: string;
  votes: number;
  tag?: string;
  meta?: Record<string, string>;
}

export interface CanvasEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface DrawingPoint {
  x: number;
  y: number;
  pressure?: number;
}

export interface DrawingStroke {
  id: string;
  tool: 'chalk' | 'pen' | 'highlighter' | 'eraser';
  color: string;
  width: number;
  points: DrawingPoint[];
  authorName: string;
}

export type NotebookCellType = 'markdown' | 'python' | 'sql' | 'javascript' | 'devops';

export interface NotebookCell {
  id: string;
  type: NotebookCellType;
  title: string;
  code: string;
  lastOutput?: string;
  lastError?: string;
  lastRunMs?: number;
  authorName: string;
}

export interface SandboxFile {
  path: string;
  language: 'python' | 'sql' | 'javascript' | 'yaml' | 'dockerfile' | 'terraform' | 'csv' | 'markdown';
  content: string;
  updatedAt: string;
}

export type KanbanColumnId = 'backlog' | 'in-progress' | 'review' | 'done';

export interface KanbanCard {
  id: string;
  column: KanbanColumnId;
  title: string;
  description: string;
  assignee: string;
  priority: 'p0' | 'p1' | 'p2';
  tags: string[];
  points?: number;
  sourceLine?: number;
}

export interface BreakoutRoom {
  id: string;
  name: string;
  topic: string;
  participants: string[];
  summaryNotes: string;
  merged: boolean;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  tag: string;
  sourceLine?: number;
  mastered?: boolean;
}

export interface ChatMessage {
  id: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  authorAvatarUrl?: string;
  text: string;
  createdAt: string;
  channel: 'main' | 'help' | 'huddle';
}

export interface RevisionSnapshot {
  id: string;
  label: string;
  authorName: string;
  starred: boolean;
  createdAt: string;
  lineCount: number;
  lines: PadLine[];
}

export interface WorkshopTimer {
  label: string;
  durationSec: number;
  remainingSec: number;
  running: boolean;
  updatedAt: string;
}

export interface PresenterFocus {
  active: boolean;
  presenterName: string;
  mode: WorkspaceMode;
  lineNumber?: number;
  cellId?: string;
}

export interface InviteRecord {
  token: string;
  roomSlug: string;
  joinCode: string;
  role: UserRole;
  createdBy: string;
  expiresAt: string;
  uses: number;
  maxUses: number;
}

export interface RoomState {
  slug: string;
  title: string;
  subtitle: string;
  template: RoomTemplateId;
  localOnlyAssistant: boolean;
  license: string;
  createdAt: string;
  updatedAt: string;
  participants: Participant[];
  lines: PadLine[];
  attendance: AttendanceEntry[];
  exercises: ExercisePrompt[];
  tutorReviews: TutorReviewItem[];
  polls: LivePoll[];
  blackboardSurface: BlackboardSurface;
  drawingStrokes: DrawingStroke[];
  canvasNodes: CanvasNode[];
  canvasEdges: CanvasEdge[];
  notebookCells: NotebookCell[];
  sandboxFiles: SandboxFile[];
  kanbanCards: KanbanCard[];
  breakouts: BreakoutRoom[];
  flashcards: Flashcard[];
  chat: ChatMessage[];
  revisions: RevisionSnapshot[];
  timer: WorkshopTimer;
  presenterFocus: PresenterFocus;
}

export type AssistantProviderId = 'local' | 'cloud-openai-compat' | 'ollama';

export type AssistantActionType =
  | 'socratic-debug'
  | 'synthesize-cohort'
  | 'pad-to-flashcards'
  | 'pad-to-kanban'
  | 'pad-to-canvas'
  | 'devops-lint'
  | 'ask';

export interface AssistantRequest {
  provider: AssistantProviderId;
  action: AssistantActionType;
  prompt: string;
  context?: {
    roomTitle?: string;
    selectedText?: string;
    code?: string;
    errorOutput?: string;
    exerciseResponses?: Array<{ authorName: string; content: string }>;
    padLines?: string[];
  };
  apiKey?: string;
  endpointUrl?: string;
  model?: string;
  ollamaUrl?: string;
}

export interface AssistantResponse {
  provider: AssistantProviderId;
  mode: 'live' | 'local-offline';
  summary: string;
  bullets: string[];
  suggestedActions?: Array<{
    type: 'flashcards' | 'kanban' | 'canvas' | 'code-fix';
    label: string;
    payload: unknown;
  }>;
  generatedAt: string;
}

export type SignalMessage =
  | { type: 'signal:join'; roomSlug: string; peerId: string; displayName: string; media: { audio: boolean; video: boolean; screen: boolean } }
  | { type: 'signal:leave'; roomSlug: string; peerId: string }
  | { type: 'signal:peers'; roomSlug: string; peers: Array<{ peerId: string; displayName: string; media: { audio: boolean; video: boolean; screen: boolean } }> }
  | { type: 'signal:offer'; roomSlug: string; from: string; to: string; sdp: unknown }
  | { type: 'signal:answer'; roomSlug: string; from: string; to: string; sdp: unknown }
  | { type: 'signal:ice'; roomSlug: string; from: string; to: string; candidate: unknown }
  | { type: 'signal:media-state'; roomSlug: string; peerId: string; media: { audio: boolean; video: boolean; screen: boolean } };

export const AUTHOR_PALETTE = [
  '#7c3aed',
  '#0284c7',
  '#059669',
  '#d97706',
  '#db2777',
  '#4f46e5',
  '#0d9488',
  '#dc2626',
  '#2563eb',
  '#9333ea',
] as const;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  pronouns?: string;
  institution?: string;
  color: string;
  avatarUrl: string;
  isGuest?: boolean;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
  issuedAt: string;
  expiresAt: string;
  offline?: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
  institution?: string;
  pronouns?: string;
}

export interface GuestLoginRequest {
  name: string;
  role?: UserRole;
  joinCode?: string;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetConfirmRequest {
  email: string;
  resetCode: string;
  newPassword: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  issuedAt: string;
  expiresAt: string;
}

export const ROLE_PERMISSIONS: Record<
  UserRole,
  {
    label: string;
    canEdit: boolean;
    canModerate: boolean;
    canReview: boolean;
    canManageInvites: boolean;
    canRunCode: boolean;
  }
> = {
  host: { label: 'Host / Instructor', canEdit: true, canModerate: true, canReview: true, canManageInvites: true, canRunCode: true },
  ta: { label: 'Co-Instructor / TA', canEdit: true, canModerate: true, canReview: true, canManageInvites: true, canRunCode: true },
  'tutor-reviewer': { label: 'Tutor Reviewer', canEdit: true, canModerate: false, canReview: true, canManageInvites: false, canRunCode: true },
  collaborator: { label: 'Learner / Collaborator', canEdit: true, canModerate: false, canReview: false, canManageInvites: false, canRunCode: true },
  reviewer: { label: 'Reviewer (Comment)', canEdit: false, canModerate: false, canReview: true, canManageInvites: false, canRunCode: true },
  observer: { label: 'Observer (Read-Only)', canEdit: false, canModerate: false, canReview: false, canManageInvites: false, canRunCode: false },
};
