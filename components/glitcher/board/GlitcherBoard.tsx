"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, LoaderCircle, X } from "lucide-react";
import { io, type Socket } from "socket.io-client";
import type {
  GlitcherActionAck,
  GlitcherClientState,
  GlitcherPublicPlayer,
} from "@/server/game/GlitcherTypes";
import { usePlayerProfile } from "@/hooks/usePlayerProfile";
import PlayerProfileModal from "@/components/shared/PlayerProfileModal";
import { getOrCreateBrowserIdentity } from "@/lib/client/playerIdentity";
import {
  readRoomCapability,
  writeRoomCapability,
} from "@/lib/client/roomCapabilityStorage";
import PrivateCardModal from "../PrivateCardModal";
import RoleReveal from "../RoleReveal";
import type { EmitGlitcherAction, GlitcherActionEvent } from "../gameTypes";
import QuestionRoundScreen from "../screens/QuestionRoundScreen";
import RevealScreen from "../screens/RevealScreen";
import VotingScreen from "../screens/VotingScreen";
import GlitcherLobby from "./GlitcherLobby";

function createActionId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeSocketError(error: unknown) {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as GlitcherActionAck).message;
    if (message) return message;
  }
  return "Dữ liệu vừa gửi không được máy chủ chấp nhận.";
}

const PHASE_LABELS: Record<GlitcherClientState["state"], string> = {
  LOBBY: "Phòng chờ",
  ROLE_REVEAL: "Diễn câm",
  QUESTIONS: "Hỏi đáp",
  VOTING: "Bỏ phiếu",
  REVEAL: "Kết quả",
};

export default function GlitcherBoard({ roomId }: { roomId: string }) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const { profile, updateProfile } = usePlayerProfile();
  const [nameDraft, setNameDraft] = useState("");
  const [joinedName, setJoinedName] = useState<string | null>(null);
  const [userId] = useState(() => getOrCreateBrowserIdentity());
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameState, setGameState] = useState<GlitcherClientState | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [showPrivateCard, setShowPrivateCard] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const validRoomId = /^\d{6}$/.test(roomId);
  const playerName = (joinedName ?? profile.name).trim();
  const avatarUrlRef = useRef<string | null>(profile.avatarUrl);

  useEffect(() => {
    avatarUrlRef.current = profile.avatarUrl;
  }, [profile.avatarUrl]);

  useEffect(() => {
    if (!hydrated || !validRoomId || !playerName || !userId) return;

    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "";
    const socketio = io(`${socketUrl}/glitcher`, {
      reconnectionDelayMax: 10000,
    });

    socketio.on("connect", () => {
      setSocket(socketio);
      setErrorMessage("");
      const reconnectToken = readRoomCapability("glitcher", roomId, userId);
      socketio.emit("joinRoom", {
        roomId,
        playerName,
        userId,
        avatarUrl: avatarUrlRef.current,
        reconnectToken,
      });
    });

    socketio.on("stateUpdate", (nextState: GlitcherClientState) => {
      setGameState(nextState);
      setErrorMessage("");
    });

    socketio.on(
      "sessionEstablished",
      ({ reconnectToken }: { reconnectToken: string }) => {
        writeRoomCapability("glitcher", roomId, userId, reconnectToken);
      },
    );

    socketio.on("glitcherError", (error: unknown) => {
      setErrorMessage(normalizeSocketError(error));
    });

    socketio.on("connect_error", () => {
      setErrorMessage("Không thể kết nối máy chủ The Glitcher.");
    });

    socketio.on("sessionReplaced", () => {
      setErrorMessage(
        "Phiên chơi này vừa được tiếp quản ở một tab hoặc thiết bị khác.",
      );
    });

    return () => {
      socketio.disconnect();
      setSocket((currentSocket) =>
        currentSocket === socketio ? null : currentSocket,
      );
    };
  }, [hydrated, playerName, roomId, userId, validRoomId]);

  const me = useMemo<GlitcherPublicPlayer | undefined>(() => {
    if (!gameState) return undefined;
    const viewerUserId = gameState.viewerUserId ?? userId;
    return gameState.players.find((player) => player.userId === viewerUserId);
  }, [gameState, userId]);

  const emitAction = useCallback<EmitGlitcherAction>(
    (event: GlitcherActionEvent, payload = {}) => {
      if (!socket?.connected) {
        setErrorMessage("Mất kết nối máy chủ. Đang thử kết nối lại…");
        return;
      }

      socket.emit(event, {
        ...payload,
        actionId: createActionId(),
      });
    },
    [socket],
  );

  const handleSaveProfile = useCallback(
    (nextName: string, nextAvatarUrl: string | null) => {
      const cleaned = nextName.trim().slice(0, 18);
      if (!cleaned) return;
      updateProfile({ name: cleaned, avatarUrl: nextAvatarUrl });
      setJoinedName(cleaned);
      if (socket?.connected) {
        socket.emit("updateProfile", {
          name: cleaned,
          avatarUrl: nextAvatarUrl,
        });
      }
    },
    [socket, updateProfile],
  );

  const leaveRoom = useCallback(() => {
    let finished = false;
    const finishLeaving = () => {
      if (finished) return;
      finished = true;
      router.push("/glitcher");
    };

    if (!socket?.connected) {
      finishLeaving();
      return;
    }

    const fallbackTimer = window.setTimeout(finishLeaving, 700);
    socket.emit("explicitLeave", { actionId: createActionId() }, () => {
      window.clearTimeout(fallbackTimer);
      finishLeaving();
    });
  }, [router, socket]);

  if (!validRoomId) {
    return (
      <div className="gm-center-screen">
        <div className="gm-card gm-center-card">
          <AlertTriangle className="gm-icon-coral" aria-hidden="true" />
          <h1>Mã phòng không hợp lệ</h1>
          <p>Đường dẫn phòng phải gồm đúng 6 chữ số.</p>
          <button
            type="button"
            onClick={() => router.push("/glitcher")}
            className="gm-btn gm-btn--secondary"
          >
            <ArrowLeft aria-hidden="true" />
            <span>Về trang nhập mã</span>
          </button>
        </div>
      </div>
    );
  }

  if (!hydrated || (playerName && !userId)) {
    return (
      <div className="gm-center-screen" role="status">
        <LoaderCircle className="glitcher-spinner gm-icon-mint" aria-hidden="true" />
        <p className="gm-muted">Đang khôi phục phiên chơi…</p>
      </div>
    );
  }

  if (!playerName) {
    return (
      <div className="gm-center-screen">
        <form
          className="gm-card gm-name-form"
          onSubmit={(event) => {
            event.preventDefault();
            const finalName = nameDraft.trim().slice(0, 18);
            if (!finalName) return;
            updateProfile({ name: finalName });
            setJoinedName(finalName);
          }}
        >
          <span className="gm-eyebrow">Phòng {roomId}</span>
          <h1>Tên của bạn</h1>
          <p className="gm-muted">Tên hiển thị để mọi người nhận ra khi bỏ phiếu.</p>
          <input
            id="glitcher-player-name"
            className="gm-input"
            value={nameDraft}
            onChange={(event) => setNameDraft(event.target.value.slice(0, 18))}
            autoComplete="nickname"
            autoFocus
            placeholder="Ví dụ: Minh"
            aria-label="Tên hiển thị của bạn"
          />
          <button
            type="submit"
            disabled={!nameDraft.trim()}
            className="gm-btn gm-btn--primary"
          >
            Vào phòng
          </button>
        </form>
      </div>
    );
  }

  if (!gameState) {
    return (
      <div className="gm-center-screen" role="status">
        <LoaderCircle className="glitcher-spinner gm-icon-mint" aria-hidden="true" />
        <h1>Đang vào phòng {roomId}</h1>
        <p className="gm-muted">
          {errorMessage || "Đang đồng bộ trạng thái phòng…"}
        </p>
        <button
          type="button"
          onClick={leaveRoom}
          className="gm-btn gm-btn--secondary"
        >
          <ArrowLeft aria-hidden="true" />
          <span>Quay lại</span>
        </button>
      </div>
    );
  }

  if (me?.isSpectator) {
    return (
      <div className="gm-center-screen">
        <div className="gm-card gm-center-card">
          <span className="gm-eyebrow">Khán giả · Phòng {roomId}</span>
          <h1>Ván chơi đang diễn ra</h1>
          <p className="gm-muted">
            Bạn sẽ tự động được mời vào ghế khi chủ phòng đưa cả bàn về Lobby.
          </p>
          <div className="gm-pill">
            Pha hiện tại: <strong>{PHASE_LABELS[gameState.state]}</strong>
          </div>
          <button
            type="button"
            onClick={leaveRoom}
            className="gm-btn gm-btn--secondary"
          >
            <ArrowLeft aria-hidden="true" />
            <span>Rời phòng</span>
          </button>
        </div>
      </div>
    );
  }

  const canPeekPrivateCard =
    Boolean(gameState.privateCard) &&
    (gameState.state === "QUESTIONS" ||
      gameState.state === "VOTING" ||
      gameState.state === "REVEAL");

  let screen: React.ReactNode;
  switch (gameState.state) {
    case "LOBBY":
      screen = (
        <GlitcherLobby
          gameState={gameState}
          me={me}
          profileAvatarUrl={profile.avatarUrl}
          profileName={playerName}
          onOpenProfile={() => setShowProfileModal(true)}
          emitAction={emitAction}
          onExit={leaveRoom}
        />
      );
      break;
    case "ROLE_REVEAL":
      screen = (
        <RoleReveal
          key={`role-${gameState.phaseId}`}
          gameState={gameState}
          me={me}
          emitAction={emitAction}
          onExit={leaveRoom}
        />
      );
      break;
    case "QUESTIONS":
      screen = (
        <QuestionRoundScreen
          gameState={gameState}
          me={me}
          emitAction={emitAction}
          onExit={leaveRoom}
          onOpenPrivateCard={() => setShowPrivateCard(true)}
        />
      );
      break;
    case "VOTING":
      screen = (
        <VotingScreen
          key={`voting-${gameState.phaseId}`}
          gameState={gameState}
          me={me}
          emitAction={emitAction}
          onExit={leaveRoom}
          onOpenPrivateCard={() => setShowPrivateCard(true)}
        />
      );
      break;
    case "REVEAL":
      screen = (
        <RevealScreen
          gameState={gameState}
          me={me}
          emitAction={emitAction}
          onExit={leaveRoom}
          onOpenPrivateCard={() => setShowPrivateCard(true)}
        />
      );
      break;
    default:
      screen = null;
  }

  return (
    <>
      {screen}

      {showPrivateCard && canPeekPrivateCard && gameState.privateCard ? (
        <PrivateCardModal
          key={`pcard-${gameState.phaseId}`}
          card={gameState.privateCard}
          onClose={() => setShowPrivateCard(false)}
        />
      ) : null}

      <PlayerProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        name={playerName}
        avatarUrl={profile.avatarUrl}
        userId={userId}
        onSave={handleSaveProfile}
      />

      {errorMessage ? (
        <div className="gm-toast" role="alert">
          <AlertTriangle aria-hidden="true" />
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage("")}
            aria-label="Đóng thông báo lỗi"
          >
            <X aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}
