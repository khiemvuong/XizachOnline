"use client";

import Image from "next/image";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  UsersRound,
} from "lucide-react";
import type {
  GlitcherClientState,
  GlitcherPublicPlayer,
} from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";
import BrandMark from "./BrandMark";
import type { EmitGlitcherAction } from "./gameTypes";

export default function RoleReveal({
  gameState,
  me,
  emitAction,
  onExit,
}: {
  gameState: GlitcherClientState;
  me?: GlitcherPublicPlayer;
  emitAction: EmitGlitcherAction;
  onExit: () => void;
}) {
  const [isRevealed, setIsRevealed] = useState(false);

  const card = gameState.privateCard;
  const seatedPlayers = gameState.players.filter((player) => !player.isSpectator);
  const confirmedCount = seatedPlayers.filter(
    (player) => player.hasConfirmedRole,
  ).length;
  const isDone = Boolean(me?.hasConfirmedRole);

  return (
    <div className="glitcher-role-shell">
      <div className="glitcher-glitch-overlay" aria-hidden="true" />
      <Image
        src={GLITCHER_ASSETS.raster.roseCorner}
        alt=""
        aria-hidden="true"
        width={1448}
        height={1086}
        sizes="40vw"
        className="glitcher-stage-rose-corner"
      />

      <header className="glitcher-role-scene__header">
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

        <div className="glitcher-role-header-right">
          <button
            type="button"
            onClick={() => setIsRevealed((prev) => !prev)}
            className="glitcher-role-toggle-btn"
          >
            {isRevealed ? (
              <EyeOff aria-hidden="true" />
            ) : (
              <Eye aria-hidden="true" />
            )}
            <span>{isRevealed ? "Ẩn thẻ" : "Xem thẻ"}</span>
          </button>

          <div
            className="glitcher-room-count"
            title="Số người đã bấm Done"
          >
            <UsersRound aria-hidden="true" />
            <strong>
              {confirmedCount}/{seatedPlayers.length}
            </strong>
          </div>
        </div>
      </header>

      {card ? (
        <main className="glitcher-role-layout">
          {/* Left Column: Classified Dossier Scene Card + Cyber Done Button */}
          <section className="glitcher-role-left">
            <div
              className={`glitcher-role-scene-data ${isRevealed ? "is-revealed" : "is-hidden"}`}
              aria-labelledby="glitcher-scene-title"
              onClick={() => setIsRevealed((prev) => !prev)}
            >
              <span className="glitcher-bracket is-tl" aria-hidden="true" />
              <span className="glitcher-bracket is-tr" aria-hidden="true" />
              <span className="glitcher-bracket is-bl" aria-hidden="true" />
              <span className="glitcher-bracket is-br" aria-hidden="true" />

              <div className="glitcher-role-scene-data__stack">
                <span className="glitcher-role-scene-data__eyebrow">
                  {isRevealed ? "HIỆN TRƯỜNG" : "ĐANG ẨN"}
                </span>

                <div className="glitcher-role-scene-data__body">
                  <h1 id="glitcher-scene-title">{card.scene.title}</h1>
                  <p>{card.scene.description}</p>
                </div>
              </div>

              <Image
                src={GLITCHER_ASSETS.vector.divider}
                alt=""
                aria-hidden="true"
                width={640}
                height={24}
                unoptimized
                className="glitcher-role-scene-data__divider"
              />
            </div>

            <button
              type="button"
              onClick={() => emitAction("confirmRole")}
              className={`glitcher-cyber-btn glitcher-role-done-btn ${isDone ? "is-done-state" : ""}`}
            >
              {isDone ? (
                <>
                  <CheckCircle2 aria-hidden="true" />
                  <span>Đã Done</span>
                </>
              ) : (
                <>
                  <Check aria-hidden="true" />
                  <span>Done</span>
                </>
              )}
            </button>
          </section>

          {/* Right Column: Floral Cyber Role Card with Frosted Action Box */}
          <section
            className={`glitcher-role-card ${isRevealed ? "is-revealed" : "is-hidden"}`}
            aria-labelledby="glitcher-role-title"
            onClick={() => setIsRevealed((prev) => !prev)}
          >
            <Image
              src={GLITCHER_ASSETS.raster.roleFloralFrame}
              alt=""
              aria-hidden="true"
              fill
              priority
              sizes="60vw"
              className="glitcher-role-card__flowers"
            />

            {!isRevealed ? (
              <div className="glitcher-role-card__cover">
                <div className="glitcher-role-card__core">
                  <Image
                    src={GLITCHER_ASSETS.raster.roseDataCore}
                    alt=""
                    aria-hidden="true"
                    width={120}
                    height={120}
                  />
                </div>

                <div>
                  <strong>[ SYSTEM GLITCHED ]</strong>
                  <span>CHẠM ĐỂ XEM VAI &amp; HIỆN TRƯỜNG</span>
                </div>

                <div className="glitcher-role-card__cta">
                  <Eye aria-hidden="true" />
                  <span>XEM THẺ VAI</span>
                </div>
              </div>
            ) : null}

            <div className="glitcher-role-card__content">
              <div className="glitcher-role-card__kicker">
                <span>|||</span>
                VAI CỦA BẠN
                <span>|||</span>
              </div>

              <h2 id="glitcher-role-title">{card.role.name}</h2>

              <Image
                src={GLITCHER_ASSETS.vector.divider}
                alt=""
                aria-hidden="true"
                width={380}
                height={18}
                unoptimized
                className="glitcher-role-card__divider"
              />

              <div className="glitcher-role-card__action-box">
                <p>{card.role.action}</p>
              </div>
            </div>
          </section>
        </main>
      ) : (
        <div className="glitcher-role-loading" role="status">
          Đang giải mã dữ liệu riêng…
        </div>
      )}
    </div>
  );
}
