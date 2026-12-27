import type { RoomTimingConfig } from "./shared/timing";

export type GlitcherGameState =
  | "LOBBY"
  | "ROLE_REVEAL"
  | "QUESTIONS"
  | "VOTING"
  | "REVEAL";

export type GlitcherOutcome = "GLITCH_WIN" | "NORMAL_WIN";

export type GlitcherOutcomeReasonCode =
  | "CAUGHT_GLITCHER"
  | "TOP1_TIE"
  | "WRONG_TARGET"
  | "CAUGHT_ALL_GLITCHERS"
  | "SUSPECT_GROUP_TOO_LARGE"
  | "MISSED_GLITCHER";

export type GlitcherQuestionCategory = "action" | "ambiguous" | "clear";

export type GlitcherPlayerStatus = "connected" | "disconnected";
export type GlitcherAnswerMap = Record<string, boolean>;

export const GLITCHER_NAMESPACE = "/glitcher" as const;

export const GLITCHER_CLIENT_EVENTS = {
  checkRoom: "checkRoom",
  createRoom: "createRoom",
  joinRoom: "joinRoom",
  selectScene: "selectScene",
  toggleReady: "toggleReady",
  startTour: "startTour",
  confirmRole: "confirmRole",
  prevQuestion: "prevQuestion",
  nextQuestion: "nextQuestion",
  startVoting: "startVoting",
  submitVote: "submitVote",
  returnToLobby: "returnToLobby",
  explicitLeave: "explicitLeave",
  transferHost: "transferHost",
  changeName: "changeName",
  updateProfile: "updateProfile",
  measurePing: "measurePing",
  updatePing: "updatePing",
} as const;

export const GLITCHER_SERVER_EVENTS = {
  stateUpdate: "stateUpdate",
  error: "glitcherError",
  playerPing: "playerPing",
} as const;

export interface GlitcherGameMetadata {
  id: string;
  title: string;
  version: string;
  language: string;
}

export interface GlitcherQuestion {
  id: string;
  text: string;
  category?: GlitcherQuestionCategory;
}

export interface GlitcherRole {
  id: string;
  name: string;
  action: string;
  image?: string;
  answers?: GlitcherAnswerMap;
}

export interface GlitcherGlitchRole extends GlitcherRole {
  shadow_role_id?: string;
}

export interface GlitcherSceneSummary {
  title: string;
  description: string;
  image?: string;
}

export interface GlitcherGlitchScene extends GlitcherSceneSummary {
  roles: GlitcherGlitchRole[];
}

export interface GlitcherScene extends GlitcherSceneSummary {
  id: string;
  slug: string;
  questions: GlitcherQuestion[];
  roles: GlitcherRole[];
  glitch_scene: GlitcherGlitchScene;
}

export interface GlitcherGameData {
  game: GlitcherGameMetadata;
  scenes: GlitcherScene[];
}

export interface GlitcherSettings {
  minPlayers: 4;
  maxPlayers: 8;
  questionsPerRound: 4;
}

export interface GlitcherAssignment {
  sceneId: string;
  role: GlitcherRole | GlitcherGlitchRole;
  isGlitch: boolean;
}

export interface GlitcherPlayer {
  /** Current Socket.IO socket id. Never exposed in GlitcherClientState. */
  id: string;
  /** Persistent browser identity used to reclaim a seat after reconnecting. */
  userId: string;
  /** Hash of the secret reconnect capability. Never exposed to clients. */
  reconnectTokenHash?: string;
  connectionState?: "connected" | "temporarily_disconnected" | "abandoned";
  disconnectedAt?: number;
  reconnectDeadlineAt?: number;
  name: string;
  avatarUrl?: string;
  seatIndex: number;
  isHost: boolean;
  isSpectator: boolean;
  status: GlitcherPlayerStatus;
  isReady: boolean;
  hasConfirmedRole: boolean;
  hasVoted: boolean;
  assignment?: GlitcherAssignment;
}

export interface GlitcherVoteRecord {
  voterUserId: string;
  targetUserIds: string[];
  submittedAt: number;
}

export interface GlitcherRevealedVote {
  voterUserId: string;
  voterName: string;
  targetUserIds: string[];
  targetNames: string[];
}

export interface GlitcherVoteTally {
  userId: string;
  name: string;
  votes: number;
  rank: number;
  isGlitch: boolean;
  isSuspect: boolean;
}

export interface GlitcherRevealedPlayerRole {
  userId: string;
  name: string;
  roleName: string;
  roleAction: string;
  isGlitch: boolean;
}

export interface GlitcherSceneReveal {
  sceneNumber: number;
  trueScene: GlitcherSceneSummary;
  glitchScene: GlitcherSceneSummary;
  glitchCount: number;
  glitchUserId: string;
  glitchPlayerName: string;
  glitchUserIds: string[];
  glitchPlayerNames: string[];
  suspectUserIds: string[];
  voteTallies: GlitcherVoteTally[];
  votes: GlitcherRevealedVote[];
  playerRoles: GlitcherRevealedPlayerRole[];
  outcome: GlitcherOutcome;
  outcomeReasonCode: GlitcherOutcomeReasonCode;
  outcomeReason: string;
  revealedAt: number;
}

export interface GlitcherPublicQuestion {
  id: string;
  text: string;
  category?: GlitcherQuestionCategory;
}

export interface GlitcherRoom {
  id: string;
  players: GlitcherPlayer[];
  state: GlitcherGameState;
  settings: GlitcherSettings;
  timing: RoomTimingConfig<"roleReveal" | "question" | "vote">;

  selectedSceneIndex: number | null;
  totalAvailableScenes: number;
  sceneNumber: number;
  usedSceneIds: string[];

  phaseId: string;
  currentScene?: GlitcherScene;
  glitchCount: number;
  votesRequiredPerPlayer: number;
  glitchUserIds: string[];
  roundQuestions: GlitcherPublicQuestion[];
  currentQuestionIndex: number;
  votes: Record<string, GlitcherVoteRecord>;
  latestReveal: GlitcherSceneReveal | null;

  /** userId + actionId keys, insertion ordered and bounded by the engine. */
  processedActionIds: Map<
    string,
    {
      processedAt: number;
      ack: GlitcherActionAck;
    }
  >;
}

export interface GlitcherPublicPlayer {
  userId: string;
  name: string;
  avatarUrl?: string;
  seatIndex: number;
  isHost: boolean;
  isSpectator: boolean;
  status: GlitcherPlayerStatus;
  isReady: boolean;
  hasConfirmedRole: boolean;
  hasVoted: boolean;
}

export interface GlitcherPrivateCard {
  scene: {
    title: string;
    description: string;
    imageUrl?: string;
  };
  role: {
    name: string;
    action: string;
    imageUrl?: string;
  };
}

export interface GlitcherVoteProgress {
  submitted: number;
  required: number;
}

export interface GlitcherClientState {
  roomId: string;
  state: GlitcherGameState;
  settings: GlitcherSettings;
  timing: RoomTimingConfig<"roleReveal" | "question" | "vote">;
  players: GlitcherPublicPlayer[];
  viewerUserId: string | null;

  selectedSceneIndex: number | null;
  totalAvailableScenes: number;
  sceneNumber: number;
  phaseId: string;

  glitchCount: number;
  votesRequiredPerPlayer: number;
  questions: GlitcherPublicQuestion[];
  currentQuestionIndex: number;
  privateCard: GlitcherPrivateCard | null;
  myVoteTargetIds: string[];
  voteProgress: GlitcherVoteProgress | null;
  latestReveal: GlitcherSceneReveal | null;
}

export interface GlitcherActionPayload {
  actionId: string;
}

export interface GlitcherSelectScenePayload extends GlitcherActionPayload {
  sceneIndex: number | null;
}

export interface GlitcherSubmitVotePayload extends GlitcherActionPayload {
  targetUserIds: string[];
}

export interface GlitcherTransferHostPayload extends GlitcherActionPayload {
  targetUserId: string;
}

export interface GlitcherJoinRoomPayload {
  roomId: string;
  playerName: string;
  userId: string;
  avatarUrl?: string | null;
  reconnectToken?: string;
}

export interface GlitcherUpdateProfilePayload {
  name: string;
  avatarUrl?: string | null;
}

export interface GlitcherActionAck {
  ok: boolean;
  code?: string;
  message?: string;
}

export interface GlitcherClientToServerEvents {
  checkRoom: (roomId: string, callback: (exists: boolean) => void) => void;
  createRoom: (roomId: string, callback: (created: boolean) => void) => void;
  joinRoom: (payload: GlitcherJoinRoomPayload) => void;
  selectScene: (
    payload: GlitcherSelectScenePayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  toggleReady: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  startTour: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  confirmRole: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  prevQuestion: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  nextQuestion: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  startVoting: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  submitVote: (
    payload: GlitcherSubmitVotePayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  returnToLobby: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  explicitLeave: (
    payload: GlitcherActionPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  transferHost: (
    payload: GlitcherTransferHostPayload,
    callback?: (ack: GlitcherActionAck) => void,
  ) => void;
  changeName: (newName: string) => void;
  updateProfile: (payload: GlitcherUpdateProfilePayload) => void;
  measurePing: (
    timestamp: number,
    callback: (timestamp: number) => void,
  ) => void;
  updatePing: (userId: string, ping: number) => void;
}

export interface GlitcherServerToClientEvents {
  stateUpdate: (state: GlitcherClientState) => void;
  glitcherError: (message: string) => void;
  playerPing: (userId: string, ping: number) => void;
}

export interface GlitcherSocketData {
  roomId?: string;
  userId?: string;
}
