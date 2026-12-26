"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowLeft, Check, CheckCircle2, Eye, Lock } from "lucide-react";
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

  const submittedCount =
    gameState.voteProgress?.submitted ??
    seatedPlayers.filter((player) => player.hasVoted).length;
  const totalCount = gameState.voteProgress?.required ?? seatedPlayers.length;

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
    <div className="gm-stage">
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

      <header className="gm-topbar">
        <div className="gm-topbar__left">
          <button
            type="button"
            onClick={onExit}
            className="gm-icon-btn"
            aria-label="Rời phòng"
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <span className="gm-phase-inline">
            <strong>Bỏ phiếu</strong>
            <span>
              {submittedCount}/{totalCount}
            </span>
          </span>
        </div>

        <span className="gm-header-note">
          {requiredVotes === 1
            ? "Chọn 1 Glitcher"
            : `Chọn ${requiredVotes} Glitcher khác nhau`}
        </span>

        <button
          type="button"
          onClick={onOpenPrivateCard}
          className="gm-peek-btn"
        >
          <Eye aria-hidden="true" />
          <span>Thẻ vai</span>
        </button>
      </header>

      <main className="gm-stage-body gm-stage-body--voting">
        <section className="gm-vote-grid-wrap" aria-label="Danh sách người chơi để bỏ phiếu">
          <ul className="gm-vote-grid">
            {seatedPlayers.map((player) => {
              const isSelf = player.userId === me?.userId;
              const isSelected = effectiveSelectedIds.includes(player.userId);
              const atLimit =
                requiredVotes > 1 &&
                selectedIds.length >= requiredVotes &&
                !isSelected;
              const isDisabled = isSelf || hasSubmitted || atLimit;

              return (
                <li key={player.userId}>
                  <button
                    type="button"
                    onClick={() => toggleSelect(player.userId)}
                    disabled={isDisabled}
                    className={`gm-vote-card ${isSelected ? "is-selected" : ""} ${
                      isSelf ? "is-self" : ""
                    }`}
                    aria-pressed={isSelected}
                  >
                    <div className="gm-vote-card__left">
                      <AvatarDisplay
                        avatarUrl={player.avatarUrl}
                        name={player.name}
                        size={36}
                        className="gm-avatar-ring"
                      />
                      <div className="gm-vote-card__info">
                        <strong>{player.name}</strong>
                        {isSelf ? (
                          <small>Bạn</small>
                        ) : player.hasVoted ? (
                          <small className="gm-text-mint">Đã vote</small>
                        ) : (
                          <small>Đang chọn</small>
                        )}
                      </div>
                    </div>

                    <span className="gm-vote-check" aria-hidden="true">
                      {isSelected ? <Check /> : isSelf ? <Lock /> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="gm-vote-side">
          <Image
            src={GLITCHER_ASSETS.raster.roseHero}
            alt=""
            aria-hidden="true"
            width={480}
            height={600}
            sizes="32vw"
            className="gm-vote-side__art"
          />
          <div className="gm-vote-side__top">
            <span className="gm-eyebrow">
              Chế độ {gameState.glitchCount} Glitcher
            </span>
            <h1>
              {requiredVotes === 1
                ? "Ai là Glitcher?"
                : "Chọn 2 nghi phạm"}
            </h1>

            <div className="gm-vote-metrics">
              <div>
                <span>Đã chọn</span>
                <strong>
                  {effectiveSelectedIds.length}/{requiredVotes}
                </strong>
              </div>
              <div>
                <span>Cả bàn</span>
                <strong>
                  {submittedCount}/{totalCount}
                </strong>
              </div>
            </div>
          </div>

          <div className="gm-vote-side__actions">
            {hasSubmitted ? (
              <div className="gm-locked-banner" role="status">
                <CheckCircle2 aria-hidden="true" />
                <div>
                  <strong>Đã khóa phiếu</strong>
                  <span>
                    Chờ {totalCount - submittedCount} người…
                  </span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={submitVote}
                disabled={!canConfirm}
                className="gm-btn gm-btn--primary"
              >
                <Check aria-hidden="true" />
                <span>Xác nhận</span>
              </button>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
