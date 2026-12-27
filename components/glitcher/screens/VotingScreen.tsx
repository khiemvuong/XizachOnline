"use client";

import Image from "next/image";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Crosshair,
  Eye,
  Lock,
} from "lucide-react";
import AvatarDisplay from "@/components/shared/AvatarDisplay";
import type {
  GlitcherClientState,
  GlitcherPublicPlayer,
} from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";
import type { EmitGlitcherAction } from "../gameTypes";

export default function VotingScreen({
  gameState,
  me,
  emitAction,
  onExit,
  onOpenPrivateCard,
}: {
  gameState: GlitcherClientState;
  me?: GlitcherPublicPlayer;
  emitAction: EmitGlitcherAction;
  onExit: () => void;
  onOpenPrivateCard: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submittedLocally, setSubmittedLocally] = useState(false);

  const requiredVotes = gameState.votesRequiredPerPlayer || 1;
  const hasSubmitted = Boolean(me?.hasVoted || submittedLocally);
  const effectiveSelectedIds =
    gameState.myVoteTargetIds.length > 0 ? gameState.myVoteTargetIds : selectedIds;

  const seatedPlayers = gameState.players
    .filter((player) => !player.isSpectator)
    .sort((left, right) => left.seatIndex - right.seatIndex);

  const playerById = new Map(seatedPlayers.map((p) => [p.userId, p]));

  const submittedCount =
    gameState.voteProgress?.submitted ??
    seatedPlayers.filter((player) => player.hasVoted).length;
  const totalCount = gameState.voteProgress?.required ?? seatedPlayers.length;
  const waitingCount = Math.max(0, totalCount - submittedCount);

  const gridColsClass =
    seatedPlayers.length <= 4
      ? "is-cols-2"
      : seatedPlayers.length <= 6
        ? "is-cols-3"
        : "is-cols-4";

  const toggleSelect = (userId: string) => {
    if (hasSubmitted || userId === me?.userId) return;

    if (requiredVotes === 1) {
      setSelectedIds((prev) => (prev[0] === userId ? [] : [userId]));
      return;
    }

    setSelectedIds((prev) => {
      if (prev.includes(userId)) {
        return prev.filter((id) => id !== userId);
      }
      if (prev.length >= requiredVotes) {
        return prev;
      }
      return [...prev, userId];
    });
  };

  const submitVote = () => {
    if (hasSubmitted || selectedIds.length !== requiredVotes) return;
    setSubmittedLocally(true);
    emitAction("submitVote", { targetUserIds: selectedIds });
  };

  const canConfirm = !hasSubmitted && selectedIds.length === requiredVotes;

  return (
    <div className="gm-stage gm-stage--voting">
      <div className="glitcher-glitch-overlay" aria-hidden="true" />
      <Image
        src={GLITCHER_ASSETS.raster.roseCorner}
        alt=""
        aria-hidden="true"
        width={1448}
        height={1086}
        sizes="38vw"
        className="glitcher-stage-rose-corner"
      />

      <header className="gm-topbar gm-topbar--voting">
        <div className="gm-topbar__left">
          <button
            type="button"
            onClick={onExit}
            className="gm-icon-btn"
            aria-label="Rời phòng"
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <h1 className="gm-voting-title">Bỏ phiếu</h1>
        </div>

        <button
          type="button"
          onClick={onOpenPrivateCard}
          className="gm-peek-btn gm-peek-btn--stacked"
        >
          <Eye aria-hidden="true" />
          <span className="gm-peek-btn__copy">
            <strong>Thẻ vai</strong>
            <small>Xem lại</small>
          </span>
        </button>
      </header>

      <main className="gm-stage-body gm-stage-body--voting">
        {/* Left: Adaptive Tactical Target Grid */}
        <section
          className="gm-target-stage"
          aria-label="Danh sách người chơi để bỏ phiếu"
        >
          <div className={`gm-target-grid ${gridColsClass}`}>
            {seatedPlayers.map((player) => {
              const isSelf = player.userId === me?.userId;
              const pickedIndex = effectiveSelectedIds.indexOf(player.userId);
              const isSelected = pickedIndex !== -1;
              const atLimit =
                requiredVotes > 1 &&
                selectedIds.length >= requiredVotes &&
                !isSelected;
              const isDisabled = isSelf || hasSubmitted || atLimit;

              const suspectTag =
                requiredVotes > 1
                  ? `NGHI PHẠM ${pickedIndex + 1}`
                  : "NGHI PHẠM";

              return (
                <button
                  key={player.userId}
                  type="button"
                  onClick={() => toggleSelect(player.userId)}
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                  className={`gm-target-card ${isSelected ? "is-selected" : ""} ${
                    isSelf ? "is-self" : ""
                  }`}
                >
                  {!isSelf ? (
                    <>
                      <span className="gm-tbracket is-tl" aria-hidden="true" />
                      <span className="gm-tbracket is-tr" aria-hidden="true" />
                      <span className="gm-tbracket is-bl" aria-hidden="true" />
                      <span className="gm-tbracket is-br" aria-hidden="true" />
                    </>
                  ) : null}

                  {isSelected ? (
                    <>
                      <span className="gm-reticle-line is-top" aria-hidden="true" />
                      <span className="gm-reticle-line is-bottom" aria-hidden="true" />
                      <span className="gm-reticle-line is-left" aria-hidden="true" />
                      <span className="gm-reticle-line is-right" aria-hidden="true" />
                      <span className="gm-suspect-stamp">
                        <Crosshair aria-hidden="true" />
                        <span>{suspectTag}</span>
                      </span>
                    </>
                  ) : null}

                  {isSelf ? (
                    <Lock className="gm-target-card__lock" aria-hidden="true" />
                  ) : null}

                  <div className="gm-target-card__wave" aria-hidden="true" />

                  <div className="gm-target-card__avatar-wrap">
                    <AvatarDisplay
                      avatarUrl={player.avatarUrl}
                      name={player.name}
                      className="gm-target-card__avatar"
                    />
                  </div>

                  <strong className="gm-target-card__name" title={player.name}>
                    {player.name}
                  </strong>

                  {isSelf ? (
                    <span className="gm-target-pill-tag is-self">
                      [ BẠN · MIỄN TRỪ ]
                    </span>
                  ) : isSelected ? (
                    <span className="gm-target-pill-tag is-selected">
                      [ ĐÃ CHỌN ]
                    </span>
                  ) : (
                    <span
                      className={`gm-target-pill-tag ${
                        player.hasVoted ? "is-voted" : ""
                      }`}
                    >
                      • {player.hasVoted ? "ĐÃ NỘP" : "CHƯA CHỌN"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <span className="gm-voting-room-foot">PHÒNG #{gameState.roomId}</span>
        </section>

        {/* Right: Tactical Command Console */}
        <aside className="gm-vote-console">
          <Image
            src={GLITCHER_ASSETS.raster.roseHero}
            alt=""
            aria-hidden="true"
            width={420}
            height={520}
            sizes="30vw"
            className="gm-vote-console__art"
          />

          <div className="gm-vote-console__head">
            <span className="gm-console-mode-tag">
              <i className="gm-cbracket is-tl" aria-hidden="true" />
              <i className="gm-cbracket is-tr" aria-hidden="true" />
              <i className="gm-cbracket is-bl" aria-hidden="true" />
              <i className="gm-cbracket is-br" aria-hidden="true" />
              CHẾ ĐỘ {gameState.glitchCount} GLITCHER
            </span>
            <h2>AI LÀ GLITCHER?</h2>
          </div>

          <div className="gm-console-hud">
            <div className="gm-console-section">
              <span className="gm-console-label">
                MỤC TIÊU ĐÃ CHỌN ({effectiveSelectedIds.length}/{requiredVotes})
              </span>

              <div className="gm-console-slots">
                {Array.from({ length: requiredVotes }).map((_, slotIdx) => {
                  const targetId = effectiveSelectedIds[slotIdx];
                  const target = targetId ? playerById.get(targetId) : undefined;
                  const slotLabel =
                    requiredVotes > 1
                      ? `[ NGHI PHẠM ${slotIdx + 1} ]`
                      : "[ NGHI PHẠM ]";

                  if (!target) {
                    return (
                      <div key={slotIdx} className="gm-console-slot is-empty">
                        <Crosshair aria-hidden="true" />
                        <span>Chọn mục tiêu {requiredVotes > 1 ? slotIdx + 1 : ""}…</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => toggleSelect(target.userId)}
                      disabled={hasSubmitted}
                      className="gm-console-slot is-filled"
                      title={hasSubmitted ? target.name : "Bấm để bỏ chọn"}
                    >
                      <Crosshair className="gm-console-slot__icon" aria-hidden="true" />
                      <AvatarDisplay
                        avatarUrl={target.avatarUrl}
                        name={target.name}
                        size={26}
                        className="gm-avatar-ring"
                      />
                      <div className="gm-console-slot__copy">
                        <strong>{target.name}</strong>
                        <small>{slotLabel}</small>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="gm-console-section gm-console-progress">
              <div className="gm-console-progress__top">
                <span className="gm-console-label">
                  TIẾN ĐỘ CẢ BÀN ({submittedCount}/{totalCount})
                </span>
              </div>

              <div className="gm-console-progress__row">
                <div className="gm-console-progress__meta">
                  <strong>
                    {submittedCount}/{totalCount} ĐÃ NỘP
                  </strong>
                  <small>
                    {submittedCount} đã nộp · {waitingCount} đang chọn
                  </small>
                </div>

                <div className="gm-console-dots" aria-hidden="true">
                  {seatedPlayers.map((player) => (
                    <span
                      key={player.userId}
                      className={`gm-console-dot ${player.hasVoted ? "is-done" : ""}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="gm-vote-console__footer">
            {hasSubmitted ? (
              <div className="gm-locked-banner" role="status">
                <CheckCircle2 aria-hidden="true" />
                <div>
                  <strong>Đã chốt phiếu</strong>
                  <span>Chờ {waitingCount} người còn lại…</span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={submitVote}
                disabled={!canConfirm}
                className="glitcher-cyber-btn gm-vote-submit-btn"
              >
                <Check aria-hidden="true" />
                <span>
                  {requiredVotes > 1
                    ? `CHỐT ${requiredVotes} NGHI PHẠM`
                    : "CHỐT NGHI PHẠM"}
                </span>
              </button>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
