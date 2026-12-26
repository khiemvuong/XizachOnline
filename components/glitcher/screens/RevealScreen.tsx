"use client";

import Image from "next/image";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Eye,
  Fingerprint,
  Home,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  GlitcherClientState,
  GlitcherPublicPlayer,
} from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";
import type { EmitGlitcherAction } from "../gameTypes";

type RevealTab = "tally" | "votes" | "roles";

export default function RevealScreen({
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
  const [activeTab, setActiveTab] = useState<RevealTab>("tally");
  const reveal = gameState.latestReveal;

  if (!reveal) {
    return (
      <div className="gm-center-screen" role="status">
        <p className="gm-muted">Đang tổng hợp kết quả…</p>
      </div>
    );
  }

  const isNormalWin = reveal.outcome === "NORMAL_WIN";
  const glitchSet = new Set(reveal.glitchUserIds);
  const playerById = new Map(gameState.players.map((p) => [p.userId, p]));
  const maxVotes = Math.max(
    1,
    ...reveal.voteTallies.map((entry) => entry.votes),
  );

  return (
    <div className="gm-stage gm-stage--reveal">
      <div className="glitcher-glitch-overlay" aria-hidden="true" />
      <Image
        src={GLITCHER_ASSETS.raster.roseCorner}
        alt=""
        aria-hidden="true"
        width={1448}
        height={1086}
        sizes="38vw"
        className="glitcher-stage-rose-corner is-subtle"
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
            <strong>Kết quả</strong>
          </span>
        </div>

        <div className="gm-topbar__actions">
          {gameState.privateCard ? (
            <button
              type="button"
              onClick={onOpenPrivateCard}
              className="gm-peek-btn"
            >
              <Eye aria-hidden="true" />
              <span>Thẻ vai</span>
            </button>
          ) : null}

          {me?.isHost ? (
            <>
              <button
                type="button"
                onClick={() => emitAction("returnToLobby")}
                className="gm-btn-mini gm-btn-mini--secondary"
              >
                <Home aria-hidden="true" />
                <span>Lobby</span>
              </button>
              <button
                type="button"
                onClick={() => emitAction("startTour")}
                className="gm-btn-mini gm-btn-mini--primary"
              >
                <span>Màn tiếp</span>
                <ChevronRight aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      </header>

      <main className="gm-stage-body gm-stage-body--reveal">
        {/* Left Main Stage: Centerpiece Outcome + Glitcher Identity + 2 Scene Titles */}
        <section className="gm-reveal-hero-panel">
          <Image
            src={GLITCHER_ASSETS.raster.roleFloralFrame}
            alt=""
            aria-hidden="true"
            fill
            sizes="55vw"
            className="gm-reveal-hero-panel__frame"
          />

          <div className="gm-reveal-hero-panel__content">
            {/* 1. Outcome Centerpiece */}
            <div
              className={`gm-outcome-banner ${isNormalWin ? "is-normal-win" : "is-glitch-win"}`}
            >
              <div className="gm-outcome-banner__title">
                <span className="gm-outcome-banner__icon" aria-hidden="true">
                  {isNormalWin ? <ShieldCheck /> : <ShieldAlert />}
                </span>
                <h1>{isNormalWin ? "Phe Thường thắng" : "Phe Glitcher thắng"}</h1>
              </div>
              <p>{reveal.outcomeReason}</p>
            </div>

            {/* 2. True Glitcher(s) Identity */}
            <div className="gm-reveal-glitchers">
              <Image
                src={GLITCHER_ASSETS.raster.roseDataCore}
                alt=""
                aria-hidden="true"
                width={180}
                height={180}
                className="gm-reveal-glitchers__core"
              />
              <div className="gm-reveal-glitchers__label">
                <Fingerprint aria-hidden="true" />
                <span>
                  {reveal.glitchUserIds.length > 1 ? "2 Glitcher" : "Glitcher"}
                </span>
              </div>
              <div className="gm-glitch-names">
                {reveal.glitchUserIds.map((gid, idx) => {
                  const player = playerById.get(gid);
                  const displayName =
                    reveal.glitchPlayerNames[idx] ?? player?.name ?? "Glitcher";
                  return (
                    <span key={gid} className="gm-glitch-badge">
                      <strong>{displayName}</strong>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 3. Two Scene Titles */}
            <div className="gm-scene-compare">
              <article className="gm-scene-card is-true">
                <span className="gm-label gm-label--mint">Scene đúng</span>
                <h3>{reveal.trueScene.title}</h3>
              </article>
              <article className="gm-scene-card is-glitch">
                <span className="gm-label gm-label--coral">Scene tầm bậy</span>
                <h3>{reveal.glitchScene.title}</h3>
              </article>
            </div>
          </div>
        </section>

        {/* Right Panel: Clean Internal Tabs + Scrollable Breakdown */}
        <aside className="gm-reveal-right">
          <div
            className="gm-reveal-tabs"
            role="tablist"
            aria-label="Chi tiết kết quả"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "tally"}
              onClick={() => setActiveTab("tally")}
              className={activeTab === "tally" ? "is-active" : ""}
            >
              Tổng vote
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "votes"}
              onClick={() => setActiveTab("votes")}
              className={activeTab === "votes" ? "is-active" : ""}
            >
              Lịch sử
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "roles"}
              onClick={() => setActiveTab("roles")}
              className={activeTab === "roles" ? "is-active" : ""}
            >
              Vai bàn
            </button>
          </div>

          <div className="gm-reveal-right__scroll">
            {activeTab === "votes" ? (
              <ul className="gm-vote-history">
                {reveal.votes.map((vote) => {
                  return (
                    <li key={vote.voterUserId} className="gm-vote-history__row">
                      <span className="gm-vote-history__voter">
                        <span className="gm-truncate">{vote.voterName}</span>
                        {glitchSet.has(vote.voterUserId) ? (
                          <em className="gm-dot-coral" title="Glitcher" />
                        ) : null}
                      </span>
                      <ArrowRight
                        className="gm-vote-history__arrow"
                        aria-hidden="true"
                      />
                      <div className="gm-vote-history__targets">
                        {vote.targetUserIds.map((targetId, idx) => {
                          const hitGlitch = glitchSet.has(targetId);
                          return (
                            <span
                              key={`${targetId}-${idx}`}
                              className={`gm-target-pill ${hitGlitch ? "is-hit" : ""}`}
                            >
                              {vote.targetNames[idx] ?? "—"}
                            </span>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}

            {activeTab === "tally" ? (
              <ul className="gm-tally-list">
                {reveal.voteTallies.map((entry) => {
                  const pct = Math.round((entry.votes / maxVotes) * 100);
                  return (
                    <li
                      key={entry.userId}
                      className={`gm-tally-row ${entry.isSuspect ? "is-suspect" : ""} ${
                        entry.isGlitch ? "is-glitch" : ""
                      }`}
                    >
                      <span
                        className="gm-tally-row__fill"
                        style={{ width: `${pct}%` }}
                        aria-hidden="true"
                      />
                      <div className="gm-tally-row__left">
                        <span className="gm-rank-tag">#{entry.rank}</span>
                        <strong className="gm-truncate">{entry.name}</strong>
                        {entry.isGlitch ? (
                          <span className="gm-inline-badge is-coral">Glitcher</span>
                        ) : null}
                        {entry.isSuspect ? (
                          <span className="gm-inline-badge is-mint">
                            {reveal.glitchCount === 2 ? "Nghi phạm" : "Top 1"}
                          </span>
                        ) : null}
                      </div>
                      <span className="gm-vote-num">{entry.votes}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}

            {activeTab === "roles" ? (
              <ul className="gm-role-recap">
                {reveal.playerRoles.map((item) => {
                  return (
                    <li
                      key={item.userId}
                      className={`gm-role-recap__item ${item.isGlitch ? "is-glitch" : ""}`}
                    >
                      <div className="gm-role-recap__top">
                        <span className="gm-role-recap__who">
                          <strong className="gm-truncate">{item.name}</strong>
                        </span>
                        <span
                          className={
                            item.isGlitch ? "gm-text-coral" : "gm-text-mint"
                          }
                        >
                          {item.roleName}
                        </span>
                      </div>
                      <p>{item.roleAction}</p>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </aside>
      </main>
    </div>
  );
}
