import type {
  CONTENT_PROFILES,
  CONTENT_TAGS,
  CONTENT_TYPES,
  GAME_CATEGORIES,
  MIXED_SIGNALS_CATEGORIES,
  QUIZ_CATEGORIES,
  QUIZ_DIFFICULTIES,
  RELATIONSHIP_TYPES,
  REVIEW_STATUSES,
  TV_SCREENS,
  WORD_MISCHIEF_CATEGORIES,
} from './constants.js';

export type GameCategory = (typeof GAME_CATEGORIES)[number];
export type MixedSignalsCategory = (typeof MIXED_SIGNALS_CATEGORIES)[number];
export type PlayerAvatar = string;
export type TvScreen = (typeof TV_SCREENS)[number];
export type ContentProfileId = (typeof CONTENT_PROFILES)[number];
export type ContentTag = (typeof CONTENT_TAGS)[number];
export type ContentType = (typeof CONTENT_TYPES)[number];
export type QuizDifficulty = (typeof QUIZ_DIFFICULTIES)[number];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type QuizCategory = (typeof QUIZ_CATEGORIES)[number];
export type WordMischiefCategory = (typeof WORD_MISCHIEF_CATEGORIES)[number];
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];
export type HouseholdKind = 'person' | 'pet';
export type AgeClassification = 'child' | 'teen' | 'adult' | 'unspecified';
export type GameAvailability = 'coming-soon' | 'preview' | 'available';
export type ClientRole = 'operator' | 'screen' | 'host' | 'player';
export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export type DeviceCapabilityName =
  | 'accelerometer'
  | 'gyroscope'
  | 'orientation'
  | 'shake'
  | 'touch'
  | 'multiTouch'
  | 'camera'
  | 'microphone'
  | 'audioPlayback';

export interface DeviceCapabilityReport {
  secureContext: boolean;
  capabilities: Record<DeviceCapabilityName, boolean | 'unknown'>;
  userAgent: string;
  collectedAt: number;
}

export interface GameConfigField {
  key: string;
  label: string;
  type: 'number' | 'select';
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string; label: string }>;
}

export interface PublicGame {
  id: string;
  name: string;
  description: string;
  category: GameCategory;
  availability: GameAvailability;
  minPlayers: number;
  maxPlayers: number;
  requiredCapabilities: DeviceCapabilityName[];
  configFields: GameConfigField[];
  defaultConfig: Record<string, string | number>;
}

export interface PublicPlayer {
  id: string;
  displayName: string;
  avatar: PlayerAvatar;
  colour: string;
  connected: boolean;
  joinedAt: number;
  householdProfileId: string | null;
  simulated: boolean;
  isHost: boolean;
}

export interface PlayerProfilePreferences {
  displayName: string;
  avatar: PlayerAvatar;
  colour: string;
  householdProfileId: string | null;
  localPlayerKey?: string | null;
}

export interface PublicHost {
  playerId: string | null;
  connected: boolean;
  notice: string | null;
  noticeId: number;
}

export interface PublicGameplayRanking {
  playerId: string;
  score: number;
  rank: number;
}

export interface PublicGameplayStats {
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracy: number;
  averageReactionMs: number | null;
  bestReactionMs: number | null;
}

export interface PublicSoloPerformance extends PublicGameplayStats {
  playerId: string;
  score: number;
  personalBest?: {
    score: number;
    accuracy: number;
    averageReactionMs: number | null;
    isNewBest: boolean;
  } | null;
}

export interface PublicWordMischiefSubmission {
  id: string;
  text: string;
  authorId: string | null;
  authorName: string | null;
  votes: number | null;
  points: number | null;
}

export type BeliefConfidence = 'unsure' | 'confident' | 'certain';
export type BeliefRole = 'investigator' | 'factual' | 'fictional' | 'spectator';
export interface BeliefDossier {
  title: string;
  narrative: string;
  details: string[];
  responses: Array<{ question: string; answer: string }>;
  caveat: string;
}

export interface BeliefPublic {
  subject: string;
  category: string;
  roundId: string;
  stories: Array<{ id: string; title: string; playerId: string | null; summary?: string; clues?: string[]; invented?: boolean }>;
  activeStoryId: string | null;
  votesIn: number;
  eligibleVotes: number;
  truth?: { storyId: string; explanation: string; date: string; location: string; sources?: Array<{ name: string; url: string }> };
  tallies?: Record<string, number>;
  roundPoints?: Record<string, number>;
  opportunities: Record<string, { factual: number; fictional: number; investigator: number }>;
  roleScores?: Record<string, { factual: number; fictional: number; investigator: number }>;
  comparable: boolean;
  practice: boolean;
  scenario?: boolean;
  disconnectedStoryteller?: boolean;
  skipped?: boolean;
}

export interface BeliefPrivate {
  role: BeliefRole;
  dossier?: BeliefDossier & { factual: boolean };
  canVote: boolean;
  vote?: { storyId: string; confidence: BeliefConfidence };
  confidenceEnabled: boolean;
  questions?: string[];
}

export interface PublicDoodleArtwork {
  schemaVersion: 1;
  width: 800;
  height: 600;
  actions: unknown[];
}

export interface PublicDoodleStep {
  kind: 'prompt' | 'draw' | 'write' | 'overview';
  label: string;
  prompt?: string;
  text?: string;
  artwork?: PublicDoodleArtwork | null;
  missing?: boolean;
  hidden?: boolean;
  authorName?: string | null;
  challengeLabel?: string | null;
  contributionId?: string;
}

export interface PublicDoodleStory {
  id: string;
  index: number;
  title: string;
  prompt: string;
  panelCount: number;
  contributors: string[];
  steps: PublicDoodleStep[];
}

export interface PublicDoodleState {
  setIndex: number;
  setCount: number;
  stageIndex: number;
  storyLength: number;
  finishedPlayerIds: string[];
  playerStatuses: Array<{ playerId: string; displayName: string; finished: boolean }>;
  premiere: {
    storyIndex: number;
    storyCount: number;
    stepIndex: number;
    stepCount: number;
    title: string | null;
    current: PublicDoodleStep | null;
    previousThumb: PublicDoodleStep | null;
    replayRevision: number;
    skipAnimation: boolean;
  } | null;
  awards: {
    categories: Array<{ id: string; label: string; candidates: Array<{ id: string; label: string; text?: string; artwork?: PublicDoodleArtwork | null }> }>;
    votesIn: number;
    eligibleVotes: number;
    results?: Array<{ category: string; label: string; winners: Array<{ id: string; label: string; votes: number }> }>;
  } | null;
  gallery: PublicDoodleStory[];
  durationHint: string;
}

export interface PrivateDoodleState {
  assignmentId: string | null;
  kind: 'draw' | 'write' | null;
  prompt: string | null;
  previousArtwork: PublicDoodleArtwork | null;
  previousText: string | null;
  previousMissing: boolean;
  challenge: { id: string; label: string; instruction: string; twist: string | null; skipped: boolean; colour: string | null } | null;
  tools: { pen: boolean; eraser: boolean; shapes: boolean; colours: readonly string[]; widths: readonly number[]; oneStroke: boolean };
  draftArtwork: PublicDoodleArtwork | null;
  draftText: string;
  draftRevision: number;
  submitted: boolean;
  canDraw: boolean;
  canWrite: boolean;
  canSkipChallenge: boolean;
  individualDeadlineAt: number | null;
  finalWriting: boolean;
  practice: boolean;
  canVote: boolean;
  voted: boolean;
  voteCategories: Array<{ id: string; label: string; candidates: Array<{ id: string; label: string }> }>;
  gallery: PublicDoodleStory[];
}

export type MixedSignalsVerificationVote = 'confirm' | 'disagree' | 'abstain';

export interface MixedSignalsPublicDecision {
  prompt: string;
  kind: 'options' | 'player-nomination';
  options: Array<{ id: string; label: string }>;
  allowAbstain: boolean;
  submittedCount: number;
  eligibleCount: number;
  tallies?: Record<string, number>;
  winningOptionIds?: string[];
}

export interface MixedSignalsRevealState {
  index: number;
  count: number;
  playerId: string;
  agenda: {
    id: string;
    title: string;
    description: string;
    usedAccessibleAlternative: boolean;
  };
  investigatorGuesses: Array<{
    investigatorId: string;
    guessedAgendaId: string | null;
    guessedAgendaTitle: string | null;
    correct: boolean;
    submitted: boolean;
  }>;
  missionClaimed: boolean | null;
  verificationStatus: 'pending' | 'verified' | 'unverified';
  verificationDetail: string;
  confirmCount: number;
  disagreeCount: number;
  abstainCount: number;
  eligibleVoters: number;
  votesCast: number;
  roundPoints: {
    mission: number;
    deductions: number;
    undetected: number;
    total: number;
  } | null;
}

export interface MixedSignalsRoundBreakdownRow {
  playerId: string;
  agendaTitle: string;
  agendaDescription: string;
  missionVerified: boolean;
  missionDetail: string;
  correctDeductions: number;
  deductionTargets: number;
  undetected: boolean;
  missionPoints: number;
  deductionPoints: number;
  undetectedPoints: number;
  totalRoundPoints: number;
}

export interface MixedSignalsPublic {
  roundId: string;
  packId: string;
  roundCategory: MixedSignalsCategory;
  roundCategoryLabel: string;
  title: string;
  publicScenario: string;
  publicInstructions: string;
  fictionalNotice: boolean;
  verificationMethod: 'automatic' | 'participant';
  presenterLine: string;
  participantIds: string[];
  decision: MixedSignalsPublicDecision | null;
  anonymousAgendas: Array<{ id: string; title: string; description: string }>;
  deductionProgress: { submittedCount: number; eligibleCount: number } | null;
  reveal: MixedSignalsRevealState | null;
  roundBreakdown: MixedSignalsRoundBreakdownRow[] | null;
  voidedRound: { reason: string } | null;
  winnerIds: string[];
  practice: boolean;
  practiceCategories?: Array<{ id: MixedSignalsCategory; label: string }>;
  durationEstimateMinutes: number;
}

export interface MixedSignalsPrivate {
  participating: boolean;
  myAgenda: {
    id: string;
    title: string;
    description: string;
    hasAccessibleAlternative: boolean;
    usingAccessibleAlternative: boolean;
    accessibleAlternativeLabel: string | null;
  } | null;
  canSwapAccessibleAgenda: boolean;
  canVoteDecision: boolean;
  myDecisionChoiceId: string | null;
  decisionSubmitted: boolean;
  investigatorTargets: Array<{
    targetPlayerId: string;
    guessedAgendaId: string | null;
  }>;
  deductionSubmitted: boolean;
  canSubmitDeduction: boolean;
  canDeclareMission: boolean;
  myMissionClaim: boolean | null;
  canVoteVerification: boolean;
  myVerificationVote: MixedSignalsVerificationVote | null;
  verificationLocked: boolean;
  practiceExampleDeductions?: Array<{
    label: string;
    agendaId: string;
    title: string;
    description: string;
    note: string;
  }>;
}

export interface PublicGameplayState {
  gameId?: string;
  belief?: BeliefPublic;
  doodle?: PublicDoodleState;
  signals?: MixedSignalsPublic;
  phase: string;
  mode: 'solo' | 'multiplayer' | 'creative' | 'competitive' | 'practice' | 'party';
  questionNumber: number;
  questionCount: number;
  questionId: string | null;
  category: string | null;
  difficulty: string | null;
  prompt: string | null;
  format: 'multiple' | 'boolean' | null;
  choices: string[];
  activePlayerId: string | null;
  lockedOutPlayerIds: string[];
  deadlineAt: number | null;
  remainingMs: number | null;
  paused: boolean;
  scores: Record<string, number>;
  lastOutcome: 'correct' | 'incorrect' | 'timeout' | 'nobody' | 'skipped' | null;
  revealedAnswer: string | null;
  revealedExplanation: string | null;
  rankings: PublicGameplayRanking[] | null;
  soloPerformance: PublicSoloPerformance | null;
  audioCue: { id: number; name: string } | null;
  audioVolume: number;
  audioMuted: boolean;
  progression: string;
  roundNumber?: number;
  roundCount?: number;
  submittedPlayerIds?: string[];
  votedPlayerIds?: string[];
  submissions?: PublicWordMischiefSubmission[];
  currentSubmissionIndex?: number | null;
  submissionCount?: number;
  roundWinnerIds?: string[];
  competitive?: boolean;
}

export interface PlayerWordTile {
  id: string;
  value: string;
  category: string;
}

export interface PlayerGameplayView {
  gameId?: string;
  belief?: BeliefPrivate;
  doodle?: PrivateDoodleState;
  signals?: MixedSignalsPrivate;
  phase: string;
  mode: 'solo' | 'multiplayer' | 'creative' | 'competitive' | 'practice' | 'party';
  canBuzz: boolean;
  canAnswer: boolean;
  lockedOut: boolean;
  activePlayerId: string | null;
  choices: string[];
  score: number;
  questionId: string | null;
  prompt: string | null;
  feedback: 'correct' | 'incorrect' | 'timeout' | null;
  stats: PublicGameplayStats | null;
  tiles?: PlayerWordTile[];
  reusableConnectors?: string[];
  draftTileIds?: string[];
  submitted?: boolean;
  redrawsLeft?: number;
  canWrite?: boolean;
  canVote?: boolean;
  voted?: boolean;
  voteOptions?: Array<{ id: string; text: string; mine?: boolean }>;
}

export interface PublicSessionState {
  sessionId: string;
  screen: TvScreen;
  selectedCategory: GameCategory | null;
  selectedGameId: string | null;
  gameConfig: Record<string, string | number> | null;
  players: PublicPlayer[];
  host: PublicHost;
  catalogue: PublicGame[];
  advertisedBaseUrl: string;
  playerJoinUrl: string;
  maxPlayers: number;
  matchingContentCount: number | null;
  quizPacks: Array<{ id: string; name: string; eligibleCount: number; playable: boolean; minApproved: number }>;
  contentProfile: ContentProfileId;
  simulationEnabled: boolean;
  gameplay: PublicGameplayState | null;
}

export interface NetworkAddress {
  iface: string;
  address: string;
  family: 'IPv4';
}

export type NetworkMode = 'automatic' | 'interface' | 'custom' | 'local-only';
export type InterfaceKind =
  | 'wifi'
  | 'ethernet'
  | 'hotspot'
  | 'vpn'
  | 'tunnel'
  | 'virtual'
  | 'loopback'
  | 'other';

export interface DiscoveredNetworkInterface {
  iface: string;
  address: string;
  family: 'IPv4';
  kind: InterfaceKind;
  suitableForLan: boolean;
  exclusionReason: string | null;
}

export interface OperatorDiagnostics {
  serverStartedAt: number;
  bindHost: string;
  bindPort: number;
  publicPort: number;
  advertisedBaseUrl: string;
  detectedAddresses: NetworkAddress[];
  playerJoinUrl: string;
  hostGraceMs: number;
  connectedClients: Array<{
    id: string;
    role: ClientRole | 'unknown';
    connected: boolean;
  }>;
  httpsRequiredForSensors: true;
  localOnly: true;
  networkMode: NetworkMode;
  selectedInterface: string | null;
  selectedInterfaceKind: InterfaceKind | null;
  discoveredInterfaces: DiscoveredNetworkInterface[];
  networkWarnings: string[];
  lastNetworkChangeAt: number;
  connectTestUrl: string;
  lanQrAvailable: boolean;
  health: {
    serverRunning: true;
    listeningOnLan: boolean;
    advertisedAddressValid: boolean;
    localServerReachable: true;
    remoteClientObserved: boolean;
    physicalPlayerVerified: false;
  };
  lastRemoteClientAt: number | null;
  lastRemoteClientAddress: string | null;
  sessionSummary: {
    registeredPlayers: number;
    connectedPlayers: number;
    disconnectedPlayers: number;
    hostControllers: number;
    televisionDisplays: number;
    operatorDashboards: number;
    unregisteredBrowsers: number;
  };
}

export interface PlayerCredentials {
  sessionId: string;
  playerId: string;
  reconnectToken: string;
}

