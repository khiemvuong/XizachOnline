import { randomUUID } from "node:crypto";
import type { Namespace, Server, Socket } from "socket.io";
import {
  GLITCHER_SCENES,
  GLITCHER_SETTINGS,
  evaluateGlitcherOutcome,
  getGlitchCountForPlayers,
  resolveGlitcherRoleImage,
  resolveGlitcherSceneImage,
  selectGlitcherQuestions,
  shuffleGlitcherItems,
} from "./GlitcherData";
import { GLITCHER_NAMESPACE } from "./GlitcherTypes";
import type {
  GlitcherActionAck,
  GlitcherActionPayload,
  GlitcherAssignment,
  GlitcherClientState,
  GlitcherJoinRoomPayload,
  GlitcherPlayer,
  GlitcherPrivateCard,
  GlitcherPublicPlayer,
  GlitcherRoom,
  GlitcherScene,
  GlitcherSceneReveal,
  GlitcherSelectScenePayload,
  GlitcherSubmitVotePayload,
  GlitcherTransferHostPayload,
  GlitcherUpdateProfilePayload,
} from "./GlitcherTypes";
import {
  MAX_SPECTATORS_PER_ROOM,
  issueReconnectCapability,
  markConnectionAbandoned,
  markConnectionInterrupted,
  markConnectionRestored,
  verifyReconnectCapability,
} from "./shared/connection";
import { disabledGameplayTimer } from "./shared/timing";

type ActionAckCallback = (ack: GlitcherActionAck) => void;
type BooleanAckCallback = (result: boolean) => void;

const ROOM_CODE_PATTERN = /^\d{6}$/;
const MAX_PLAYER_NAME_LENGTH = 24;
const MAX_USER_ID_LENGTH = 160;
const MAX_ACTION_ID_LENGTH = 160;
const MAX_PROCESSED_ACTIONS_PER_ROOM = 2_048;
const EMPTY_ROOM_CLEANUP_MS = 5 * 60 * 1_000;

function ok(code?: string): GlitcherActionAck {
  return code ? { ok: true, code } : { ok: true };
}

function fail(code: string, message: string): GlitcherActionAck {
  return { ok: false, code, message };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ").slice(0, MAX_PLAYER_NAME_LENGTH);
  return name.length > 0 ? name : null;
}

function normalizeUserId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const userId = value.trim();
  if (userId.length === 0 || userId.length > MAX_USER_ID_LENGTH) return null;
  return userId;
}

function normalizeActionId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const actionId = value.trim();
  if (actionId.length === 0 || actionId.length > MAX_ACTION_ID_LENGTH) return null;
  return actionId;
}

export class GlitcherEngine {
  private readonly io: Namespace;
  private readonly rooms = new Map<string, GlitcherRoom>();
  private readonly emptyRoomCleanupTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();
  private readonly reconnectGraceTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  constructor(server: Server) {
    this.io = server.of(GLITCHER_NAMESPACE);
    this.setupListeners();
  }

  public dispose() {
    this.emptyRoomCleanupTimers.forEach((timer) => clearTimeout(timer));
    this.emptyRoomCleanupTimers.clear();
    this.reconnectGraceTimers.forEach((timer) => clearTimeout(timer));
    this.reconnectGraceTimers.clear();
    this.rooms.clear();
  }

  private setupListeners() {
    this.io.on("connection", (socket: Socket) => {
      socket.on("checkRoom", (roomId: string, callback: BooleanAckCallback) => {
        if (typeof callback !== "function") return;
        callback(
          typeof roomId === "string" &&
            ROOM_CODE_PATTERN.test(roomId) &&
            this.rooms.has(roomId),
        );
      });

      socket.on("createRoom", (roomId: string, callback: BooleanAckCallback) => {
        if (typeof callback !== "function") return;
        if (
          typeof roomId !== "string" ||
          !ROOM_CODE_PATTERN.test(roomId) ||
          this.rooms.has(roomId)
        ) {
          callback(false);
          return;
        }
        this.createRoom(roomId);
        callback(true);
      });

      socket.on("joinRoom", (payload: GlitcherJoinRoomPayload) => {
        void this.joinRoom(socket, payload);
      });

      socket.on(
        "selectScene",
        (payload: GlitcherSelectScenePayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.selectScene(room, player, payload.sceneIndex),
          );
        },
      );

      socket.on(
        "toggleReady",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.toggleReady(room, player),
          );
        },
      );

      socket.on(
        "startTour",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.startRound(room, player),
          );
        },
      );

      socket.on(
        "confirmRole",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.confirmRole(room, player),
          );
        },
      );

      socket.on(
        "prevQuestion",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.stepQuestion(room, player, -1),
          );
        },
      );

      socket.on(
        "nextQuestion",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.stepQuestion(room, player, 1),
          );
        },
      );

      socket.on(
        "startVoting",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.startVoting(room, player),
          );
        },
      );

      socket.on(
        "submitVote",
        (payload: GlitcherSubmitVotePayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.submitVote(room, player, payload.targetUserIds),
          );
        },
      );

      socket.on(
        "returnToLobby",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.returnToLobby(room, player),
          );
        },
      );

      socket.on(
        "explicitLeave",
        (payload: GlitcherActionPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(
            socket,
            payload,
            callback,
            (room, player) => this.explicitLeave(room, player, socket),
            { allowSpectator: true },
          );
        },
      );

      socket.on(
        "transferHost",
        (payload: GlitcherTransferHostPayload, callback?: ActionAckCallback) => {
          this.runRoomAction(socket, payload, callback, (room, player) =>
            this.transferHost(room, player, payload.targetUserId),
          );
        },
      );

      socket.on("changeName", (newName: string) => {
        const room = this.getSocketRoom(socket);
        const userId = socket.data.userId as string | undefined;
        const player = userId
          ? room?.players.find((candidate) => candidate.userId === userId)
          : undefined;
        const normalizedName = normalizeName(newName);
        if (
          !room ||
          !player ||
          player.id !== socket.id ||
          !normalizedName ||
          room.state !== "LOBBY"
        ) {
          return;
        }
        player.name = normalizedName;
        this.broadcastState(room.id);
      });

      socket.on("updateProfile", (payload: GlitcherUpdateProfilePayload) => {
        if (!isObject(payload)) return;
        const room = this.getSocketRoom(socket);
        const userId = socket.data.userId as string | undefined;
        const player = userId
          ? room?.players.find((candidate) => candidate.userId === userId)
          : undefined;
        if (!room || !player || player.id !== socket.id) return;

        const normalizedName = normalizeName(payload.name);
        if (normalizedName && room.state === "LOBBY") {
          player.name = normalizedName;
        }
        if (payload.avatarUrl === null || payload.avatarUrl === "") {
          player.avatarUrl = undefined;
        } else if (
          typeof payload.avatarUrl === "string" &&
          payload.avatarUrl.trim()
        ) {
          player.avatarUrl = payload.avatarUrl.trim().slice(0, 2_048);
        }
        this.broadcastState(room.id);
      });

      socket.on(
        "measurePing",
        (timestamp: number, callback: (value: number) => void) => {
          if (typeof callback === "function") callback(timestamp);
        },
      );

      socket.on("updatePing", (userId: string, ping: number) => {
        const roomId = socket.data.roomId as string | undefined;
        if (
          !roomId ||
          typeof userId !== "string" ||
          typeof ping !== "number" ||
          !Number.isFinite(ping)
        ) {
          return;
        }
        socket.to(roomId).emit("playerPing", userId, Math.max(0, ping));
      });

      socket.on("disconnect", () => {
        this.handleDisconnect(socket);
      });
    });
  }

  private createRoom(roomId: string): GlitcherRoom {
    const room: GlitcherRoom = {
      id: roomId,
      players: [],
      state: "LOBBY",
      settings: { ...GLITCHER_SETTINGS },
      timing: {
        roleReveal: disabledGameplayTimer(),
        question: disabledGameplayTimer(),
        vote: disabledGameplayTimer(),
      },
      selectedSceneIndex: null,
      totalAvailableScenes: GLITCHER_SCENES.length,
      sceneNumber: 0,
      usedSceneIds: [],
      phaseId: randomUUID(),
      glitchCount: 1,
      votesRequiredPerPlayer: 1,
      glitchUserIds: [],
      roundQuestions: [],
      currentQuestionIndex: 0,
      votes: {},
      latestReveal: null,
      processedActionIds: new Map(),
    };
    this.rooms.set(roomId, room);
    this.scheduleEmptyRoomCleanup(roomId);
    return room;
  }

  private async joinRoom(
    socket: Socket,
    payload: GlitcherJoinRoomPayload,
  ): Promise<void> {
    if (!isObject(payload)) {
      socket.emit("glitcherError", "Dữ liệu vào phòng không hợp lệ.");
      return;
    }

    const roomId =
      typeof payload.roomId === "string" ? payload.roomId.trim() : "";
    const userId = normalizeUserId(payload.userId);
    const playerName = normalizeName(payload.playerName);
    const reconnectToken =
      typeof payload.reconnectToken === "string"
        ? payload.reconnectToken.trim()
        : "";
    const avatarUrl =
      typeof payload.avatarUrl === "string" && payload.avatarUrl.trim()
        ? payload.avatarUrl.trim().slice(0, 2_048)
        : undefined;

    if (!ROOM_CODE_PATTERN.test(roomId) || !userId || !playerName) {
      socket.emit("glitcherError", "Mã phòng hoặc hồ sơ người chơi không hợp lệ.");
      return;
    }

    const assignedRoomId = socket.data.roomId as string | undefined;
    const assignedUserId = socket.data.userId as string | undefined;
    if (assignedRoomId && assignedRoomId !== roomId) {
      socket.emit(
        "glitcherError",
        "Socket này đã thuộc một phòng khác. Hãy rời phòng hiện tại trước.",
      );
      return;
    }
    if (assignedUserId && assignedUserId !== userId) {
      socket.emit("glitcherError", "Socket này đã được gắn với một ghế khác.");
      return;
    }

    const room = this.rooms.get(roomId);
    if (!room) {
      socket.emit("glitcherError", "Phòng không tồn tại hoặc đã bị giải tán.");
      return;
    }

    const existing = room.players.find((player) => player.userId === userId);
    if (existing) {
      const isCurrentSocket = existing.id === socket.id;
      if (
        !isCurrentSocket &&
        !verifyReconnectCapability(existing.reconnectTokenHash, reconnectToken)
      ) {
        socket.emit(
          "glitcherError",
          "Không thể khôi phục ghế: reconnect token không hợp lệ.",
        );
        return;
      }

      if (!isCurrentSocket) {
        const previousSocket = this.io.sockets.get(existing.id);
        existing.id = socket.id;
        previousSocket?.emit("sessionReplaced");
        previousSocket?.disconnect(true);
      }

      existing.name = playerName;
      if (payload.avatarUrl === null) {
        existing.avatarUrl = undefined;
      } else if (avatarUrl) {
        existing.avatarUrl = avatarUrl;
      }
      existing.status = "connected";
      markConnectionRestored(existing);
      this.clearReconnectGrace(room.id, existing.userId);
      const capability = issueReconnectCapability();
      existing.reconnectTokenHash = capability.reconnectTokenHash;

      socket.data.roomId = room.id;
      socket.data.userId = existing.userId;
      await socket.join(room.id);
      socket.emit("sessionEstablished", {
        reconnectToken: capability.reconnectToken,
      });
      this.clearEmptyRoomCleanup(room.id);
      this.broadcastState(room.id);
      return;
    }

    const isSpectator = room.state !== "LOBBY";
    if (
      isSpectator &&
      room.players.filter((player) => player.isSpectator).length >=
        MAX_SPECTATORS_PER_ROOM
    ) {
      socket.emit("glitcherError", {
        code: "SPECTATOR_LIMIT_REACHED",
        message: `Phòng đã đủ ${MAX_SPECTATORS_PER_ROOM} khán giả.`,
      });
      return;
    }

    const seatedPlayers = this.getSeatedPlayers(room);
    if (!isSpectator) {
      const connectedSeated = seatedPlayers.filter(
        (candidate) => candidate.status === "connected",
      );
      if (connectedSeated.length >= room.settings.maxPlayers) {
        socket.emit(
          "glitcherError",
          `Phòng đã đủ tối đa ${room.settings.maxPlayers} người chơi.`,
        );
        return;
      }

      // Evict oldest disconnected ghost seats in LOBBY if they occupy the cap
      if (seatedPlayers.length >= room.settings.maxPlayers) {
        const disconnectedSeated = seatedPlayers
          .filter((candidate) => candidate.status === "disconnected")
          .sort(
            (left, right) =>
              (left.disconnectedAt ?? 0) - (right.disconnectedAt ?? 0),
          );
        const slotsToFree =
          seatedPlayers.length - room.settings.maxPlayers + 1;
        const toEvict = new Set(
          disconnectedSeated.slice(0, slotsToFree).map((p) => p.userId),
        );
        toEvict.forEach((evictedUserId) =>
          this.clearReconnectGrace(room.id, evictedUserId),
        );
        room.players = room.players.filter((p) => !toEvict.has(p.userId));
        this.reindexPlayers(room);
      }
    }

    const activeSeated = this.getSeatedPlayers(room);
    const hasConnectedHost = activeSeated.some(
      (candidate) => candidate.isHost && candidate.status === "connected",
    );
    const isHost = !isSpectator && !hasConnectedHost;
    if (isHost) {
      activeSeated.forEach((candidate) => {
        candidate.isHost = false;
      });
    }
    const capability = issueReconnectCapability();
    const newPlayer: GlitcherPlayer = {
      id: socket.id,
      userId,
      reconnectTokenHash: capability.reconnectTokenHash,
      name: playerName,
      avatarUrl,
      seatIndex: isSpectator ? -1 : activeSeated.length,
      isHost,
      isSpectator,
      status: "connected",
      connectionState: "connected",
      isReady: isHost,
      hasConfirmedRole: false,
      hasVoted: false,
    };

    room.players.push(newPlayer);
    this.reindexPlayers(room);
    socket.data.roomId = room.id;
    socket.data.userId = newPlayer.userId;
    await socket.join(room.id);
    socket.emit("sessionEstablished", {
      reconnectToken: capability.reconnectToken,
    });
    this.clearEmptyRoomCleanup(room.id);
    this.broadcastState(room.id);
  }

  private runRoomAction(
    socket: Socket,
    payload: unknown,
    callback: ActionAckCallback | undefined,
    action: (room: GlitcherRoom, player: GlitcherPlayer) => GlitcherActionAck,
    options: { allowSpectator?: boolean } = {},
  ) {
    if (!isObject(payload)) {
      this.respondToAction(
        socket,
        callback,
        fail("BAD_PAYLOAD", "Payload không hợp lệ."),
      );
      return;
    }

    const actionId = normalizeActionId(payload.actionId);
    if (!actionId) {
      this.respondToAction(
        socket,
        callback,
        fail("BAD_ACTION_ID", "actionId không hợp lệ."),
      );
      return;
    }

    const room = this.getSocketRoom(socket);
    const userId = socket.data.userId as string | undefined;
    const player = userId
      ? room?.players.find((candidate) => candidate.userId === userId)
      : undefined;

    if (
      !room ||
      !player ||
      player.id !== socket.id ||
      player.status !== "connected" ||
      (player.isSpectator && !options.allowSpectator)
    ) {
      this.respondToAction(
        socket,
        callback,
        fail("UNAUTHORIZED", "Người chơi hoặc phòng không hợp lệ."),
      );
      return;
    }

    const actionKey = `${player.userId}:${actionId}`;
    const cachedAck = room.processedActionIds.get(actionKey);
    if (cachedAck) {
      this.respondToAction(socket, callback, cachedAck.ack);
      return;
    }

    const result = action(room, player);
    room.processedActionIds.set(actionKey, {
      processedAt: Date.now(),
      ack: result,
    });
    while (room.processedActionIds.size > MAX_PROCESSED_ACTIONS_PER_ROOM) {
      const oldestKey = room.processedActionIds.keys().next().value as
        | string
        | undefined;
      if (!oldestKey) break;
      room.processedActionIds.delete(oldestKey);
    }

    this.respondToAction(socket, callback, result);
  }

  private respondToAction(
    socket: Socket,
    callback: ActionAckCallback | undefined,
    result: GlitcherActionAck,
  ) {
    if (typeof callback === "function") callback(result);
    if (!result.ok && result.message) {
      socket.emit("glitcherError", result.message);
    }
  }

  private getSocketRoom(socket: Socket): GlitcherRoom | undefined {
    const roomId = socket.data.roomId as string | undefined;
    return roomId ? this.rooms.get(roomId) : undefined;
  }

  private selectScene(
    room: GlitcherRoom,
    player: GlitcherPlayer,
    sceneIndex: unknown,
  ): GlitcherActionAck {
    if (room.state !== "LOBBY") {
      return fail("INVALID_PHASE", "Chỉ có thể chọn màn chơi ở Lobby.");
    }
    if (!player.isHost) {
      return fail("HOST_ONLY", "Chỉ chủ phòng mới có quyền chọn màn chơi.");
    }

    if (sceneIndex === null || sceneIndex === undefined) {
      room.selectedSceneIndex = null;
    } else if (
      typeof sceneIndex === "number" &&
      Number.isInteger(sceneIndex) &&
      sceneIndex >= 0 &&
      sceneIndex < GLITCHER_SCENES.length
    ) {
      room.selectedSceneIndex = sceneIndex;
    } else {
      return fail("INVALID_SCENE_INDEX", "Màn chơi chọn không hợp lệ.");
    }

    this.broadcastState(room.id);
    return ok();
  }

  private toggleReady(
    room: GlitcherRoom,
    player: GlitcherPlayer,
  ): GlitcherActionAck {
    if (room.state !== "LOBBY") {
      return fail("INVALID_PHASE", "Chỉ có thể đổi trạng thái sẵn sàng ở Lobby.");
    }
    player.isReady = !player.isReady;
    this.broadcastState(room.id);
    return ok();
  }

  private pickSceneForRound(
    room: GlitcherRoom,
    isFromReveal: boolean,
  ): GlitcherScene | undefined {
    if (isFromReveal && room.currentScene) {
      const currentIndex = GLITCHER_SCENES.findIndex(
        (scene) => scene.id === room.currentScene?.id,
      );
      if (currentIndex !== -1) {
        const nextScene =
          GLITCHER_SCENES[(currentIndex + 1) % GLITCHER_SCENES.length];
        if (nextScene && !room.usedSceneIds.includes(nextScene.id)) {
          room.usedSceneIds.push(nextScene.id);
        }
        return nextScene;
      }
    }

    if (room.selectedSceneIndex !== null) {
      const chosen = GLITCHER_SCENES[room.selectedSceneIndex];
      room.selectedSceneIndex = null;
      if (chosen) {
        if (!room.usedSceneIds.includes(chosen.id)) {
          room.usedSceneIds.push(chosen.id);
        }
        return chosen;
      }
    }

    let unusedScenes = GLITCHER_SCENES.filter(
      (scene) => !room.usedSceneIds.includes(scene.id),
    );
    if (unusedScenes.length === 0) {
      room.usedSceneIds = [];
      unusedScenes = [...GLITCHER_SCENES];
    }

    const picked = unusedScenes[Math.floor(Math.random() * unusedScenes.length)];
    if (picked) {
      room.usedSceneIds.push(picked.id);
    }
    return picked;
  }

  private startRound(
    room: GlitcherRoom,
    player: GlitcherPlayer,
  ): GlitcherActionAck {
    if (room.state !== "LOBBY" && room.state !== "REVEAL") {
      return fail(
        "INVALID_PHASE",
        "Chỉ có thể bắt đầu ván mới từ Lobby hoặc màn Kết quả.",
      );
    }
    if (!player.isHost) {
      return fail("HOST_ONLY", "Chỉ chủ phòng mới có thể bắt đầu ván chơi.");
    }

    const connectedSeated = this.getSeatedPlayers(room).filter(
      (candidate) => candidate.status === "connected",
    );
    if (
      connectedSeated.length < room.settings.minPlayers ||
      connectedSeated.length > room.settings.maxPlayers
    ) {
      return fail(
        "INVALID_PLAYER_COUNT",
        `Cần từ ${room.settings.minPlayers} đến ${room.settings.maxPlayers} người chơi để bắt đầu.`,
      );
    }
    if (
      room.state === "LOBBY" &&
      connectedSeated.some((candidate) => !candidate.isReady)
    ) {
      return fail(
        "PLAYERS_NOT_READY",
        "Tất cả người chơi phải bấm Sẵn sàng trước khi bắt đầu.",
      );
    }

    const sceneToPlay = this.pickSceneForRound(room, room.state === "REVEAL");
    if (!sceneToPlay) {
      return fail("NO_SCENE", "Không thể tải dữ liệu màn chơi.");
    }

    const spectators = room.players.filter((candidate) => candidate.isSpectator);
    room.players = [...connectedSeated, ...spectators];
    this.ensureHost(room);
    this.reindexPlayers(room);

    const playerCount = connectedSeated.length;
    const glitchCount = getGlitchCountForPlayers(playerCount);
    const shuffledPlayers = shuffleGlitcherItems(connectedSeated);
    const glitchPlayers = shuffledPlayers.slice(0, glitchCount);
    const shuffledNormalRoles = shuffleGlitcherItems(sceneToPlay.roles);
    const shuffledGlitchRoles = shuffleGlitcherItems(
      sceneToPlay.glitch_scene.roles,
    );

    let normalRoleIndex = 0;
    connectedSeated.forEach((candidate) => {
      const glitchIndex = glitchPlayers.findIndex(
        (gp) => gp.userId === candidate.userId,
      );
      const isGlitch = glitchIndex !== -1;
      const role = isGlitch
        ? (shuffledGlitchRoles[glitchIndex] ?? shuffledGlitchRoles[0])
        : shuffledNormalRoles[normalRoleIndex++];

      const assignment: GlitcherAssignment = {
        sceneId: sceneToPlay.id,
        role,
        isGlitch,
      };
      candidate.assignment = assignment;
      candidate.isReady = false;
      candidate.hasConfirmedRole = false;
      candidate.hasVoted = false;
    });

    room.sceneNumber += 1;
    room.currentScene = sceneToPlay;
    room.glitchCount = glitchCount;
    room.votesRequiredPerPlayer = glitchCount;
    room.glitchUserIds = glitchPlayers.map((gp) => gp.userId);
    room.roundQuestions = selectGlitcherQuestions(
      sceneToPlay.questions,
      room.settings.questionsPerRound,
    );
    room.currentQuestionIndex = 0;
    room.votes = {};
    room.latestReveal = null;
    room.phaseId = randomUUID();
    room.state = "ROLE_REVEAL";

    this.broadcastState(room.id);
    return ok();
  }

  private confirmRole(
    room: GlitcherRoom,
    player: GlitcherPlayer,
  ): GlitcherActionAck {
    if (room.state !== "ROLE_REVEAL") {
      return fail("INVALID_PHASE", "Hiện không ở pha Nhận vai & Diễn câm.");
    }
    if (!player.assignment) {
      return fail("NO_ASSIGNMENT", "Bạn chưa được phát vai.");
    }

    player.hasConfirmedRole = !player.hasConfirmedRole;

    const seatedPlayers = this.getSeatedPlayers(room);
    const allConfirmed =
      seatedPlayers.length > 0 &&
      seatedPlayers.every((candidate) => candidate.hasConfirmedRole);

    if (allConfirmed) {
      room.state = "QUESTIONS";
      room.currentQuestionIndex = 0;
      room.phaseId = randomUUID();
    }

    this.broadcastState(room.id);
    return ok();
  }

  private stepQuestion(
    room: GlitcherRoom,
    player: GlitcherPlayer,
    delta: -1 | 1,
  ): GlitcherActionAck {
    if (room.state !== "QUESTIONS") {
      return fail("INVALID_PHASE", "Hiện không ở pha Hỏi đáp.");
    }
    if (!player.isHost) {
      return fail("HOST_ONLY", "Chỉ chủ phòng mới điều khiển chuyển câu hỏi.");
    }

    const nextIndex = room.currentQuestionIndex + delta;
    if (nextIndex < 0 || nextIndex >= room.roundQuestions.length) {
      return fail("OUT_OF_BOUNDS", "Không thể chuyển thêm câu hỏi theo hướng này.");
    }

    room.currentQuestionIndex = nextIndex;
    this.broadcastState(room.id);
    return ok();
  }

  private startVoting(
    room: GlitcherRoom,
    player: GlitcherPlayer,
  ): GlitcherActionAck {
    if (room.state !== "QUESTIONS") {
      return fail("INVALID_PHASE", "Hiện không ở pha Hỏi đáp.");
    }
    if (!player.isHost) {
      return fail("HOST_ONLY", "Chỉ chủ phòng mới có thể mở pha Bỏ phiếu.");
    }
    if (room.currentQuestionIndex < room.roundQuestions.length - 1) {
      return fail(
        "QUESTIONS_NOT_FINISHED",
        "Hãy đi qua hết 4 câu hỏi trước khi bắt đầu Vote.",
      );
    }

    room.state = "VOTING";
    room.votes = {};
    room.phaseId = randomUUID();
    this.getSeatedPlayers(room).forEach((candidate) => {
      candidate.hasVoted = false;
    });

    this.broadcastState(room.id);
    return ok();
  }

  private submitVote(
    room: GlitcherRoom,
    player: GlitcherPlayer,
    rawTargetUserIds: unknown,
  ): GlitcherActionAck {
    if (room.state !== "VOTING") {
      return fail("INVALID_PHASE", "Hiện không ở pha Bỏ phiếu.");
    }
    if (player.hasVoted || room.votes[player.userId]) {
      return fail("VOTE_LOCKED", "Phiếu bầu của bạn đã được xác nhận.");
    }
    if (!Array.isArray(rawTargetUserIds)) {
      return fail("INVALID_VOTE", "Danh sách người được chọn không hợp lệ.");
    }

    const targetUserIds = rawTargetUserIds.filter(
      (id): id is string => typeof id === "string" && id.trim().length > 0,
    );
    const requiredVotes = room.votesRequiredPerPlayer;

    if (targetUserIds.length !== requiredVotes) {
      return fail(
        "INVALID_VOTE_COUNT",
        requiredVotes === 1
          ? "Vui lòng chọn đúng 1 người."
          : `Vui lòng chọn đúng ${requiredVotes} người khác nhau.`,
      );
    }

    const uniqueTargets = new Set(targetUserIds);
    if (uniqueTargets.size !== requiredVotes) {
      return fail("DUPLICATE_VOTE", "Không thể chọn trùng cùng một người.");
    }
    if (uniqueTargets.has(player.userId)) {
      return fail("SELF_VOTE_FORBIDDEN", "Bạn không thể tự vote cho chính mình.");
    }

    const seatedIds = new Set(this.getSeatedPlayers(room).map((p) => p.userId));
    if (targetUserIds.some((id) => !seatedIds.has(id))) {
      return fail("INVALID_TARGET", "Người được chọn không nằm trong ván chơi.");
    }

    room.votes[player.userId] = {
      voterUserId: player.userId,
      targetUserIds,
      submittedAt: Date.now(),
    };
    player.hasVoted = true;

    const allVoted = this.getSeatedPlayers(room).every(
      (candidate) => candidate.hasVoted,
    );
    if (allVoted) {
      this.resolveVoting(room);
    } else {
      this.broadcastState(room.id);
    }
    return ok();
  }

  private resolveVoting(room: GlitcherRoom) {
    const scene = room.currentScene;
    if (!scene || room.glitchUserIds.length === 0) {
      this.resetToLobby(room);
      this.broadcastState(room.id);
      return;
    }

    const seatedPlayers = this.getSeatedPlayers(room);
    const playerById = new Map(seatedPlayers.map((p) => [p.userId, p]));
    const glitchPlayers = room.glitchUserIds
      .map((id) => playerById.get(id))
      .filter((p): p is GlitcherPlayer => Boolean(p));

    if (glitchPlayers.length === 0) {
      this.resetToLobby(room);
      this.broadcastState(room.id);
      return;
    }

    const votesByVoter: Record<string, string[]> = {};
    seatedPlayers.forEach((candidate) => {
      votesByVoter[candidate.userId] =
        room.votes[candidate.userId]?.targetUserIds ?? [];
    });

    const evaluation = evaluateGlitcherOutcome({
      seatedUserIds: seatedPlayers.map((p) => p.userId),
      glitchUserIds: room.glitchUserIds,
      votesByVoter,
    });

    const primaryGlitch = glitchPlayers[0];
    const reveal: GlitcherSceneReveal = {
      sceneNumber: room.sceneNumber,
      trueScene: {
        title: scene.title,
        description: scene.description,
      },
      glitchScene: {
        title: scene.glitch_scene.title,
        description: scene.glitch_scene.description,
      },
      glitchCount: room.glitchCount,
      glitchUserId: primaryGlitch.userId,
      glitchPlayerName: primaryGlitch.name,
      glitchUserIds: glitchPlayers.map((p) => p.userId),
      glitchPlayerNames: glitchPlayers.map((p) => p.name),
      suspectUserIds: evaluation.suspectUserIds,
      voteTallies: evaluation.tallies.map((entry) => ({
        userId: entry.userId,
        name: playerById.get(entry.userId)?.name ?? "Người chơi",
        votes: entry.votes,
        rank: entry.rank,
        isGlitch: entry.isGlitch,
        isSuspect: entry.isSuspect,
      })),
      votes: seatedPlayers.map((voter) => {
        const targetIds = room.votes[voter.userId]?.targetUserIds ?? [];
        return {
          voterUserId: voter.userId,
          voterName: voter.name,
          targetUserIds: targetIds,
          targetNames: targetIds.map(
            (id) => playerById.get(id)?.name ?? "Không rõ",
          ),
        };
      }),
      playerRoles: seatedPlayers.map((candidate) => ({
        userId: candidate.userId,
        name: candidate.name,
        roleName: candidate.assignment?.role.name ?? "—",
        roleAction: candidate.assignment?.role.action ?? "",
        isGlitch: Boolean(candidate.assignment?.isGlitch),
      })),
      outcome: evaluation.outcome,
      outcomeReasonCode: evaluation.reasonCode,
      outcomeReason: evaluation.reason,
      revealedAt: Date.now(),
    };

    room.latestReveal = reveal;
    room.state = "REVEAL";
    room.phaseId = randomUUID();
    this.broadcastState(room.id);
  }

  private returnToLobby(
    room: GlitcherRoom,
    player: GlitcherPlayer,
  ): GlitcherActionAck {
    if (room.state === "LOBBY") {
      return fail("INVALID_PHASE", "Phòng đã ở Lobby.");
    }
    if (!player.isHost) {
      return fail("HOST_ONLY", "Chỉ chủ phòng mới có thể đưa phòng về Lobby.");
    }
    this.resetToLobby(room);
    this.broadcastState(room.id);
    return ok();
  }

  private transferHost(
    room: GlitcherRoom,
    player: GlitcherPlayer,
    targetUserId: unknown,
  ): GlitcherActionAck {
    if (!player.isHost) {
      return fail("HOST_ONLY", "Chỉ chủ phòng mới có thể chuyển quyền.");
    }
    if (typeof targetUserId !== "string") {
      return fail("INVALID_TARGET", "Người nhận quyền không hợp lệ.");
    }
    const target = room.players.find(
      (candidate) =>
        candidate.userId === targetUserId &&
        candidate.status === "connected" &&
        !candidate.isSpectator &&
        candidate.userId !== player.userId,
    );
    if (!target) {
      return fail(
        "INVALID_TARGET",
        "Không tìm thấy người nhận quyền đang online.",
      );
    }
    player.isHost = false;
    target.isHost = true;
    this.broadcastState(room.id);
    return ok();
  }

  private explicitLeave(
    room: GlitcherRoom,
    player: GlitcherPlayer,
    socket: Socket,
  ): GlitcherActionAck {
    this.clearReconnectGrace(room.id, player.userId);
    if (room.state !== "LOBBY" && !player.isSpectator && !player.isHost) {
      player.status = "disconnected";
      markConnectionAbandoned(player);
      socket.leave(room.id);
      delete socket.data.roomId;
      delete socket.data.userId;
      this.broadcastState(room.id);
      return ok("SEAT_ABANDONED");
    }

    if (room.state !== "LOBBY" && player.isHost) {
      this.resetToLobby(room);
    }

    room.players = room.players.filter(
      (candidate) => candidate.userId !== player.userId,
    );
    this.ensureHost(room);
    this.reindexPlayers(room);

    socket.leave(room.id);
    delete socket.data.roomId;
    delete socket.data.userId;

    if (room.players.length === 0) {
      this.deleteRoom(room.id);
      return ok();
    }

    this.broadcastState(room.id);
    return ok();
  }

  private resetToLobby(room: GlitcherRoom) {
    room.players = room.players.filter((player) => player.status === "connected");
    let seatedCount = 0;
    room.players.forEach((player) => {
      if (seatedCount < room.settings.maxPlayers) {
        player.isSpectator = false;
        seatedCount += 1;
      } else {
        player.isSpectator = true;
      }
      player.isReady = false;
      player.hasConfirmedRole = false;
      player.hasVoted = false;
      delete player.assignment;
    });

    this.ensureHost(room);
    const host = room.players.find((p) => p.isHost && !p.isSpectator);
    if (host) host.isReady = true;
    this.reindexPlayers(room);

    room.state = "LOBBY";
    room.currentScene = undefined;
    room.glitchCount = 1;
    room.votesRequiredPerPlayer = 1;
    room.glitchUserIds = [];
    room.roundQuestions = [];
    room.currentQuestionIndex = 0;
    room.votes = {};
    room.latestReveal = null;
    room.phaseId = randomUUID();
  }

  private handleDisconnect(socket: Socket) {
    const room = this.getSocketRoom(socket);
    if (!room) return;
    const player = room.players.find((candidate) => candidate.id === socket.id);
    if (!player) return;

    player.status = "disconnected";
    markConnectionInterrupted(player);
    this.scheduleReconnectGrace(room, player);
    this.broadcastState(room.id);
  }

  private scheduleReconnectGrace(room: GlitcherRoom, player: GlitcherPlayer) {
    this.clearReconnectGrace(room.id, player.userId);
    const key = `${room.id}:${player.userId}`;
    const delay = Math.max(
      0,
      (player.reconnectDeadlineAt ?? Date.now()) - Date.now(),
    );
    const timer = setTimeout(() => {
      this.reconnectGraceTimers.delete(key);
      const currentRoom = this.rooms.get(room.id);
      const current = currentRoom?.players.find(
        (candidate) => candidate.userId === player.userId,
      );
      if (
        !currentRoom ||
        !current ||
        current.connectionState !== "temporarily_disconnected"
      ) {
        return;
      }
      markConnectionAbandoned(current);
      if (current.isHost) {
        current.isHost = false;
        this.ensureHost(currentRoom);
      }
      if (currentRoom.state === "LOBBY") {
        currentRoom.players = currentRoom.players.filter(
          (candidate) => candidate.userId !== current.userId,
        );
        this.reindexPlayers(currentRoom);
        if (currentRoom.players.length === 0) {
          this.scheduleEmptyRoomCleanup(currentRoom.id);
          return;
        }
      }
      this.broadcastState(currentRoom.id);
    }, delay);
    this.reconnectGraceTimers.set(key, timer);
  }

  private clearReconnectGrace(roomId: string, userId: string) {
    const key = `${roomId}:${userId}`;
    const timer = this.reconnectGraceTimers.get(key);
    if (timer) clearTimeout(timer);
    this.reconnectGraceTimers.delete(key);
  }

  private getSeatedPlayers(room: GlitcherRoom) {
    return room.players.filter((player) => !player.isSpectator);
  }

  private ensureHost(room: GlitcherRoom) {
    if (room.players.length === 0) return;
    const host = room.players.find(
      (player) =>
        player.isHost && !player.isSpectator && player.status === "connected",
    );
    if (host) return;
    room.players.forEach((player) => {
      player.isHost = false;
    });
    const nextHost = room.players.find(
      (player) => player.status === "connected" && !player.isSpectator,
    );
    if (nextHost) nextHost.isHost = true;
  }

  private reindexPlayers(room: GlitcherRoom) {
    let seatIndex = 0;
    room.players.forEach((player) => {
      player.seatIndex = player.isSpectator ? -1 : seatIndex++;
    });
  }

  private scheduleEmptyRoomCleanup(roomId: string) {
    this.clearEmptyRoomCleanup(roomId);
    const timer = setTimeout(() => {
      this.emptyRoomCleanupTimers.delete(roomId);
      const room = this.rooms.get(roomId);
      if (!room) return;
      if (room.players.some((player) => player.status === "connected")) {
        return;
      }
      this.deleteRoom(roomId);
    }, EMPTY_ROOM_CLEANUP_MS);
    this.emptyRoomCleanupTimers.set(roomId, timer);
  }

  private clearEmptyRoomCleanup(roomId: string) {
    const timer = this.emptyRoomCleanupTimers.get(roomId);
    if (!timer) return;
    clearTimeout(timer);
    this.emptyRoomCleanupTimers.delete(roomId);
  }

  private deleteRoom(roomId: string) {
    this.clearEmptyRoomCleanup(roomId);
    for (const [key, timer] of this.reconnectGraceTimers) {
      if (key.startsWith(`${roomId}:`)) {
        clearTimeout(timer);
        this.reconnectGraceTimers.delete(key);
      }
    }
    this.rooms.delete(roomId);
  }

  private broadcastState(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    void this.io
      .in(roomId)
      .fetchSockets()
      .then((socketList) => {
        const latestRoom = this.rooms.get(roomId);
        if (!latestRoom) return;
        socketList.forEach((socket) => {
          const userId = socket.data.userId as string | undefined;
          const viewer = userId
            ? latestRoom.players.find(
                (player) =>
                  player.userId === userId && player.id === socket.id,
              )
            : undefined;
          socket.emit(
            "stateUpdate",
            this.buildClientState(latestRoom, viewer),
          );
        });
      })
      .catch((error: unknown) => {
        console.error("Unable to broadcast Glitcher state:", error);
      });
  }

  private buildClientState(
    room: GlitcherRoom,
    viewer: GlitcherPlayer | undefined,
  ): GlitcherClientState {
    const sceneIsVisible = room.state !== "LOBBY";

    let privateCard: GlitcherPrivateCard | null = null;
    if (sceneIsVisible && room.currentScene && viewer?.assignment) {
      const assignment = viewer.assignment;
      const privateScene = assignment.isGlitch
        ? room.currentScene.glitch_scene
        : room.currentScene;
      privateCard = {
        scene: {
          title: privateScene.title,
          description: privateScene.description,
          imageUrl: resolveGlitcherSceneImage(
            room.currentScene,
            assignment.isGlitch,
          ),
        },
        role: {
          name: assignment.role.name,
          action: assignment.role.action,
          imageUrl: resolveGlitcherRoleImage(
            room.currentScene,
            assignment.role,
            assignment.isGlitch,
          ),
        },
      };
    }

    const publicPlayers: GlitcherPublicPlayer[] = room.players.map((player) => ({
      userId: player.userId,
      name: player.name,
      avatarUrl: player.avatarUrl,
      seatIndex: player.seatIndex,
      isHost: player.isHost,
      isSpectator: player.isSpectator,
      status: player.status,
      isReady: player.isReady,
      hasConfirmedRole: player.hasConfirmedRole,
      hasVoted: player.hasVoted,
    }));

    const myVoteTargetIds =
      viewer && room.votes[viewer.userId]
        ? [...room.votes[viewer.userId].targetUserIds]
        : [];

    const seatedPlayers = this.getSeatedPlayers(room);

    return {
      roomId: room.id,
      state: room.state,
      settings: { ...room.settings },
      timing: { ...room.timing },
      players: publicPlayers,
      viewerUserId: viewer?.userId ?? null,
      selectedSceneIndex: room.selectedSceneIndex,
      totalAvailableScenes: room.totalAvailableScenes,
      sceneNumber: room.sceneNumber,
      phaseId: room.phaseId,
      glitchCount: room.glitchCount,
      votesRequiredPerPlayer: room.votesRequiredPerPlayer,
      questions: sceneIsVisible
        ? room.roundQuestions.map(({ id, text }) => ({ id, text }))
        : [],
      currentQuestionIndex: room.currentQuestionIndex,
      privateCard,
      myVoteTargetIds,
      voteProgress:
        room.state === "VOTING"
          ? {
              submitted: seatedPlayers.filter((p) => p.hasVoted).length,
              required: seatedPlayers.length,
            }
          : null,
      latestReveal: room.state === "REVEAL" ? room.latestReveal : null,
    };
  }
}
