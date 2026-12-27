"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  UsersRound,
} from "lucide-react";
import type {
  GlitcherClientState,
  GlitcherPublicPlayer,
} from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";
import BrandMark from "./BrandMark";
import GlitchScanLayers, {
  type GlitchCardMode,
  type GlitchScanDirection,
} from "./GlitchScanLayers";
import type { EmitGlitcherAction } from "./gameTypes";

const SCAN_DURATION_MS = 460;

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
  const card = gameState.privateCard;

  const [isRevealed, setIsRevealed] = useState(false);
  const [sceneMode, setSceneMode] = useState<GlitchCardMode>("img");
  const [roleMode, setRoleMode] = useState<GlitchCardMode>("img");
  const [sceneScan, setSceneScan] = useState<GlitchScanDirection>(null);
  const [roleScan, setRoleScan] = useState<GlitchScanDirection>(null);
  const [sceneImgFailed, setSceneImgFailed] = useState(false);
  const [roleImgFailed, setRoleImgFailed] = useState(false);

  const hasSceneImage = Boolean(card?.scene.imageUrl) && !sceneImgFailed;
  const hasRoleImage = Boolean(card?.role.imageUrl) && !roleImgFailed;

  const sceneTimerRef = useRef<number | null>(null);
  const roleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sceneTimerRef.current) window.clearTimeout(sceneTimerRef.current);
      if (roleTimerRef.current) window.clearTimeout(roleTimerRef.current);
    };
  }, []);

  const effectiveSceneMode: GlitchCardMode = hasSceneImage ? sceneMode : "raw";
  const effectiveRoleMode: GlitchCardMode = hasRoleImage ? roleMode : "raw";

  const triggerSceneToggle = () => {
    if (!isRevealed) {
      setIsRevealed(true);
      return;
    }
    if (!hasSceneImage) {
      setIsRevealed(false);
      return;
    }
    const next: GlitchCardMode = effectiveSceneMode === "img" ? "raw" : "img";
    setSceneMode(next);
    setSceneScan(next === "raw" ? "to-raw" : "to-img");
    if (sceneTimerRef.current) window.clearTimeout(sceneTimerRef.current);
    sceneTimerRef.current = window.setTimeout(() => {
      setSceneScan(null);
    }, SCAN_DURATION_MS);
  };

  const triggerRoleToggle = () => {
    if (!isRevealed) {
      setIsRevealed(true);
      return;
    }
    if (!hasRoleImage) {
      setIsRevealed(false);
      return;
    }
    const next: GlitchCardMode = effectiveRoleMode === "img" ? "raw" : "img";
    setRoleMode(next);
    setRoleScan(next === "raw" ? "to-raw" : "to-img");
    if (roleTimerRef.current) window.clearTimeout(roleTimerRef.current);
    roleTimerRef.current = window.setTimeout(() => {
      setRoleScan(null);
    }, SCAN_DURATION_MS);
  };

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
            className={`glitcher-role-toggle-btn ${isRevealed ? "is-active" : ""}`}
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
          {/* Left Column: 2-Layer Stacked Scene Card + Cyber Done Button */}
          <section className="glitcher-role-left">
            <div className="glitcher-card-stack glitcher-card-stack--scene">
              {/* Tilted Back Layer Card */}
              <div
                className={`glitcher-stack-back is-scene ${
                  isRevealed && effectiveSceneMode === "raw" ? "shows-img-peek" : ""
                }`}
                aria-hidden="true"
              >
                {isRevealed && hasSceneImage && effectiveSceneMode === "raw" ? (
                  <Image
                    src={card.scene.imageUrl!}
                    alt=""
                    fill
                    sizes="38vw"
                    unoptimized
                    className="glitcher-stack-back__img"
                  />
                ) : null}
              </div>

              {/* Front Scene Card */}
              <div
                className={`glitcher-role-scene-data ${isRevealed ? "is-revealed" : "is-hidden"}`}
                aria-labelledby="glitcher-scene-title"
                onClick={triggerSceneToggle}
              >
                <span className="glitcher-bracket is-tl" aria-hidden="true" />
                <span className="glitcher-bracket is-tr" aria-hidden="true" />
                <span className="glitcher-bracket is-bl" aria-hidden="true" />
                <span className="glitcher-bracket is-br" aria-hidden="true" />

                <div className="glitcher-role-scene-data__head">
                  <span className="glitcher-role-scene-data__eyebrow">
                    <span>{isRevealed ? "HIỆN TRƯỜNG" : "ĐANG ẨN"}</span>
                    {isRevealed ? <i className="glitcher-eyebrow-dot" aria-hidden="true" /> : null}
                  </span>

                  {isRevealed && hasSceneImage ? (
                    <span className="glitcher-mode-badge is-mint">
                      {effectiveSceneMode === "img" ? (
                        <>
                          <FileText aria-hidden="true" />
                          <span>RAW</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon aria-hidden="true" />
                          <span>IMG</span>
                        </>
                      )}
                    </span>
                  ) : null}
                </div>

                <h1 id="glitcher-scene-title" className="glitcher-scene-heading">
                  {card.scene.title}
                </h1>

                {hasSceneImage ? (
                  <GlitchScanLayers
                    mode={effectiveSceneMode}
                    scanDirection={sceneScan}
                    className="glitcher-scene-scan"
                    imgLayer={
                      <div className="glitcher-scene-art-frame">
                        <Image
                          src={card.scene.imageUrl!}
                          alt={card.scene.title}
                          fill
                          sizes="40vw"
                          unoptimized
                          onError={() => setSceneImgFailed(true)}
                          className="glitcher-scene-art-img"
                        />
                      </div>
                    }
                    rawLayer={
                      <div className="glitcher-scene-raw-layer">
                        <Image
                          src={card.scene.imageUrl!}
                          alt=""
                          aria-hidden="true"
                          fill
                          sizes="40vw"
                          unoptimized
                          className="glitcher-scene-raw-bg"
                        />
                        <div className="glitcher-scene-raw-scrim" aria-hidden="true" />
                        <p className="glitcher-scene-raw-desc">
                          {card.scene.description}
                        </p>
                        <Image
                          src={GLITCHER_ASSETS.vector.divider}
                          alt=""
                          aria-hidden="true"
                          width={640}
                          height={20}
                          unoptimized
                          className="glitcher-role-scene-data__divider"
                        />
                      </div>
                    }
                  />
                ) : (
                  <div className="glitcher-scene-text-only">
                    <p>{card.scene.description}</p>
                    <Image
                      src={GLITCHER_ASSETS.vector.divider}
                      alt=""
                      aria-hidden="true"
                      width={640}
                      height={20}
                      unoptimized
                      className="glitcher-role-scene-data__divider"
                    />
                  </div>
                )}
              </div>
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

          {/* Right Column: 2-Layer Stacked Floral Cyber Role Card */}
          <div className="glitcher-card-stack glitcher-card-stack--role">
            {/* Tilted Back Layer Card */}
            <div
              className={`glitcher-stack-back is-role ${
                isRevealed && effectiveRoleMode === "raw" ? "shows-img-peek" : ""
              }`}
              aria-hidden="true"
            >
              {isRevealed && effectiveRoleMode === "raw" ? (
                <Image
                  src={GLITCHER_ASSETS.raster.roleFloralFrame}
                  alt=""
                  fill
                  sizes="55vw"
                  className="glitcher-stack-back__img"
                />
              ) : null}
            </div>

            <section
              className={`glitcher-role-card ${isRevealed ? "is-revealed" : "is-hidden"}`}
              aria-labelledby="glitcher-role-title"
              onClick={triggerRoleToggle}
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

              {isRevealed && hasRoleImage ? (
                <span className="glitcher-mode-badge is-coral glitcher-role-card__badge">
                  {effectiveRoleMode === "img" ? (
                    <>
                      <FileText aria-hidden="true" />
                      <span>RAW</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon aria-hidden="true" />
                      <span>IMG</span>
                    </>
                  )}
                </span>
              ) : null}

              <div
                className={`glitcher-role-card__inner ${
                  hasRoleImage ? "" : "is-text-only"
                }`}
              >
                <div className="glitcher-role-card__header">
                  <div className="glitcher-role-card__kicker">
                    <span>|||</span>
                    VAI CỦA BẠN
                    <span>|||</span>
                  </div>
                  <h2 id="glitcher-role-title">{card.role.name}</h2>
                </div>

                {hasRoleImage ? (
                  <GlitchScanLayers
                    mode={effectiveRoleMode}
                    scanDirection={roleScan}
                    className="glitcher-role-scan"
                    imgLayer={
                      <div className="glitcher-role-art-stage">
                        <Image
                          src={card.role.imageUrl!}
                          alt={card.role.name}
                          fill
                          sizes="48vw"
                          unoptimized
                          onError={() => setRoleImgFailed(true)}
                          className="glitcher-role-art-img"
                        />
                      </div>
                    }
                    rawLayer={
                      <div className="glitcher-role-raw-stage">
                        <Image
                          src={card.role.imageUrl!}
                          alt=""
                          aria-hidden="true"
                          fill
                          sizes="48vw"
                          unoptimized
                          className="glitcher-role-raw-bg"
                        />
                        <div className="glitcher-role-raw-scrim" aria-hidden="true" />
                        <div className="glitcher-role-card__action-box">
                          <p>{card.role.action}</p>
                        </div>
                      </div>
                    }
                  />
                ) : (
                  <div className="glitcher-role-text-only">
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
                )}
              </div>
            </section>
          </div>
        </main>
      ) : (
        <div className="glitcher-role-loading" role="status">
          Đang giải mã dữ liệu riêng…
        </div>
      )}
    </div>
  );
}
