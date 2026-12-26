export type GlitcherActionEvent =
  | "selectScene"
  | "toggleReady"
  | "startTour"
  | "confirmRole"
  | "prevQuestion"
  | "nextQuestion"
  | "startVoting"
  | "submitVote"
  | "returnToLobby"
  | "explicitLeave";

export type EmitGlitcherAction = (
  event: GlitcherActionEvent,
  payload?: Record<string, unknown>,
) => void;
