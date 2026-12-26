"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowLeft, Check, Copy, Play, UsersRound } from "lucide-react";
import AvatarDisplay from "@/components/shared/AvatarDisplay";
import type {
  GlitcherClientState,
  GlitcherPublicPlayer,
} from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";
import BrandMark from "../BrandMark";
import PlayerTile from "../PlayerTile";
import type { EmitGlitcherAction } from "../gameTypes";

export default function GlitcherLobby({
  gameState,
  me,
  profileAvatarUrl,
  profileName,
  onOpenProfile,
  emitAction,
  onExit,
}: {
  gameState: GlitcherClientState;
  me?: GlitcherPublicPlayer;
  profileAvatarUrl?: string | null;
  profileName?: string;
  onOpenProfile: () => void;
  emitAction: EmitGlitcherAction;
  onExit: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const connectedPlayers = gameState.players
    .filter((player) => player.status === "connected" && !player.isSpectator)
    .sort((left, right) => left.seatIndex - right.seatIndex);

  const playerCount = connectedPlayers.length;
  const minPlayers = gameState.settings.minPlayers;
  const maxPlayers = gameState.settings.maxPlayers;
  const readyCount = connectedPlayers.filter((player) => player.isReady).length;
  const allReady = playerCount > 0 && readyCount === playerCount;
  const enoughPlayers = playerCount >= minPlayers && playerCount <= maxPlayers;
  const canStart = Boolean(me?.isHost && enoughPlayers && allReady);
  const glitchCountPreview = playerCount >= 7 ? 2 : 1;

  const copyRoomCode = () => {
    navigator.clipboard
      ?.writeText(gameState.roomId)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => undefined);
  };

  return (
    <div className="glitcher-lobby">
      <div className="glitcher-glitch-overlay" aria-hidden="true" />
      <Image
        src={GLITCHER_ASSETS.raster.roseCorner}
        alt=""
        aria-hidden="true"
        width={1448}
        height={1086}
        sizes="42vw"
        className="glitcher-lobby__rose"
      />

      <header className="glitcher-lobby__header">
        <div className="glitcher-lobby__header-left">
          <button
            type="button"
            onClick={onExit}
            className="glitcher-icon-button glitcher-icon-button--sm"
            aria-label="Rời phòng"
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <BrandMark compact />
        </div>

        <div className="glitcher-room-facts">
          <div className="glitcher-room-code">
            <strong>{gameState.roomId}</strong>
            <button
              type="button"
              onClick={copyRoomCode}
              className="glitcher-copy-inline"
              aria-label="Sao chép mã phòng"
              title={copied ? "Đã sao chép" : "Sao chép mã phòng"}
            >
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            </button>
          </div>

          <div
            className="glitcher-room-count"
            title={`Tối thiểu ${minPlayers}, tối đa ${maxPlayers} người`}
          >
            <UsersRound aria-hidden="true" />
            <strong>
              {playerCount}/{maxPlayers}
            </strong>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          className="glitcher-profile-chip"
          title="Đổi tên & avatar"
        >
          <AvatarDisplay
            avatarUrl={profileAvatarUrl ?? me?.avatarUrl}
            name={profileName || me?.name || "?"}
            size={26}
          />
          <span>{profileName || me?.name || "Hồ sơ"}</span>
        </button>
      </header>

      <main className="glitcher-lobby__main">
        <section
          className="glitcher-lobby__roster"
          aria-labelledby="glitcher-roster-heading"
        >
          <div className="glitcher-lobby__roster-head">
            <h1 id="glitcher-roster-heading">Đội hình</h1>
            <span>
              {enoughPlayers
                ? `${glitchCountPreview} Glitcher · Vote ${glitchCountPreview}`
                : `${minPlayers}–${maxPlayers} người`}
            </span>
          </div>

          <div className="glitcher-lobby__players">
            {connectedPlayers.map((player) => (
              <PlayerTile
                key={player.userId}
                player={player}
                layout="lobby"
                tone={player.userId === me?.userId ? "viewer" : "default"}
              >
                <span
                  className={`glitcher-ready-pill ${player.isReady ? "is-ready" : ""}`}
                >
                  {player.isReady ? "Sẵn sàng" : "Chưa xong"}
                </span>
              </PlayerTile>
            ))}
          </div>

          <Image
            src={GLITCHER_ASSETS.raster.roseHero}
            alt=""
            aria-hidden="true"
            width={560}
            height={700}
            sizes="36vw"
            className="glitcher-lobby__roster-art"
          />
        </section>

        <aside
          className="glitcher-lobby__ready-panel"
          aria-labelledby="glitcher-ready-heading"
        >
          <Image
            src={GLITCHER_ASSETS.raster.roseDataCore}
            alt=""
            aria-hidden="true"
            width={340}
            height={340}
            className="glitcher-lobby__ready-core"
          />
          <div className="glitcher-lobby__ready-top">
            <div className="glitcher-ready-score">
              <strong>
                {readyCount}
                <span>/{playerCount}</span>
              </strong>
              <h2 id="glitcher-ready-heading">Sẵn sàng</h2>
            </div>

            <Image
              src={GLITCHER_ASSETS.vector.divider}
              alt=""
              aria-hidden="true"
              width={640}
              height={24}
              unoptimized
              className="glitcher-ready-divider"
            />

            <p className="glitcher-lobby__status-text">
              {enoughPlayers
                ? allReady
                  ? `Đủ điều kiện (${glitchCountPreview} Glitcher).`
                  : `Chờ ${playerCount - readyCount} người sẵn sàng.`
                : `Cần thêm ${minPlayers - playerCount} người (tối thiểu ${minPlayers}).`}
            </p>

            {me?.isHost ? (
              <div className="glitcher-lobby__scene-select">
                <select
                  aria-label="Chọn màn chơi"
                  value={gameState.selectedSceneIndex ?? ""}
                  onChange={(event) => {
                    const val = event.target.value;
                    emitAction("selectScene", {
                      sceneIndex: val === "" ? null : Number(val),
                    });
                  }}
                >
                  <option value="">Hiện trường: Ngẫu nhiên</option>
                  {Array.from({
                    length: gameState.totalAvailableScenes || 1,
                  }).map((_, idx) => (
                    <option key={idx} value={idx}>
                      Màn {idx + 1}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div className="glitcher-lobby__actions">
            <button
              type="button"
              onClick={() => emitAction("toggleReady")}
              className={`glitcher-primary-button ${me?.isReady ? "is-confirmed" : ""}`}
            >
              {me?.isReady ? "Hủy sẵn sàng" : "Sẵn sàng"}
            </button>

            {me?.isHost ? (
              <button
                type="button"
                onClick={() => emitAction("startTour")}
                disabled={!canStart}
                className="glitcher-secondary-button glitcher-start-button"
              >
                <Play aria-hidden="true" />
                <span>Bắt đầu</span>
              </button>
            ) : (
              <span className="glitcher-lobby__host-note">
                Chờ chủ phòng bắt đầu…
              </span>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
