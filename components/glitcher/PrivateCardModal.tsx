"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, FileText, Image as ImageIcon, X } from "lucide-react";
import type { GlitcherPrivateCard } from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";
import GlitchScanLayers, {
  type GlitchCardMode,
  type GlitchScanDirection,
} from "./GlitchScanLayers";

const SCAN_DURATION_MS = 460;

export default function PrivateCardModal({
  card,
  onClose,
}: {
  card: GlitcherPrivateCard;
  onClose: () => void;
}) {
  const [isRevealed, setIsRevealed] = useState(false);
  const [sceneMode, setSceneMode] = useState<GlitchCardMode>("img");
  const [roleMode, setRoleMode] = useState<GlitchCardMode>("img");
  const [sceneScan, setSceneScan] = useState<GlitchScanDirection>(null);
  const [roleScan, setRoleScan] = useState<GlitchScanDirection>(null);
  const [sceneImgFailed, setSceneImgFailed] = useState(false);
  const [roleImgFailed, setRoleImgFailed] = useState(false);

  const sceneTimerRef = useRef<number | null>(null);
  const roleTimerRef = useRef<number | null>(null);

  const hasSceneImage = Boolean(card.scene.imageUrl) && !sceneImgFailed;
  const hasRoleImage = Boolean(card.role.imageUrl) && !roleImgFailed;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (sceneTimerRef.current) window.clearTimeout(sceneTimerRef.current);
      if (roleTimerRef.current) window.clearTimeout(roleTimerRef.current);
    };
  }, [onClose]);

  const effectiveSceneMode: GlitchCardMode = hasSceneImage ? sceneMode : "raw";
  const effectiveRoleMode: GlitchCardMode = hasRoleImage ? roleMode : "raw";

  const handleSceneCardClick = () => {
    if (!hasSceneImage) {
      setIsRevealed(false);
      return;
    }
    const next: GlitchCardMode = effectiveSceneMode === "img" ? "raw" : "img";
    setSceneMode(next);
    setSceneScan(next === "raw" ? "to-raw" : "to-img");
    if (sceneTimerRef.current) window.clearTimeout(sceneTimerRef.current);
    sceneTimerRef.current = window.setTimeout(
      () => setSceneScan(null),
      SCAN_DURATION_MS,
    );
  };

  const handleRoleCardClick = () => {
    if (!hasRoleImage) {
      setIsRevealed(false);
      return;
    }
    const next: GlitchCardMode = effectiveRoleMode === "img" ? "raw" : "img";
    setRoleMode(next);
    setRoleScan(next === "raw" ? "to-raw" : "to-img");
    if (roleTimerRef.current) window.clearTimeout(roleTimerRef.current);
    roleTimerRef.current = window.setTimeout(
      () => setRoleScan(null),
      SCAN_DURATION_MS,
    );
  };

  return (
    <div className="gm-modal-layer">
      <button
        type="button"
        className="gm-modal-backdrop"
        onClick={onClose}
        aria-label="Đóng"
      />

      <section
        className={`gm-pcard ${isRevealed ? "is-revealed" : "is-hidden"}`}
        role="dialog"
        aria-modal="true"
        aria-label="Thẻ vai"
      >
        <div className="gm-pcard__topbar">
          <span className="gm-pcard__topbar-title">THẺ VAI</span>

          <div className="gm-pcard__tools">
            <button
              type="button"
              onClick={() => setIsRevealed((prev) => !prev)}
              className={`gm-pcard__hide-btn ${isRevealed ? "is-open" : ""}`}
            >
              {isRevealed ? (
                <>
                  <EyeOff aria-hidden="true" />
                  <span>Ẩn thẻ</span>
                </>
              ) : (
                <>
                  <Eye aria-hidden="true" />
                  <span>Xem thẻ</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="gm-icon-btn"
              aria-label="Đóng"
              autoFocus
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="gm-pcard__body">
          {!isRevealed ? (
            <button
              type="button"
              className="gm-pcard__masked"
              onClick={() => setIsRevealed(true)}
            >
              <Image
                src={GLITCHER_ASSETS.raster.roseDataCore}
                alt=""
                aria-hidden="true"
                width={104}
                height={104}
                className="gm-pcard__core"
              />
              <strong>[ SYSTEM GLITCHED ]</strong>
              <span className="gm-pcard__unmask-pill">
                <Eye aria-hidden="true" />
                <span>Chạm để xem</span>
              </span>
            </button>
          ) : (
            <div className="gm-pcard__grid">
              <article
                className="gm-pcard__scene"
                onClick={handleSceneCardClick}
              >
                <Image
                  src={GLITCHER_ASSETS.raster.roseCorner}
                  alt=""
                  aria-hidden="true"
                  width={420}
                  height={320}
                  className="gm-pcard__scene-art"
                />

                <div className="gm-pcard__scene-top">
                  <span className="gm-label gm-label--mint">Hiện trường</span>
                  {hasSceneImage ? (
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

                <h2 className="gm-pcard__scene-title">{card.scene.title}</h2>

                {hasSceneImage ? (
                  <GlitchScanLayers
                    mode={effectiveSceneMode}
                    scanDirection={sceneScan}
                    className="gm-pcard__scan"
                    imgLayer={
                      <div className="glitcher-scene-art-frame">
                        <Image
                          src={card.scene.imageUrl!}
                          alt={card.scene.title}
                          fill
                          sizes="36vw"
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
                          sizes="36vw"
                          unoptimized
                          className="glitcher-scene-raw-bg"
                        />
                        <div className="glitcher-scene-raw-scrim" aria-hidden="true" />
                        <p className="glitcher-scene-raw-desc">
                          {card.scene.description}
                        </p>
                      </div>
                    }
                  />
                ) : (
                  <div className="gm-pcard__scene-body">
                    <p>{card.scene.description}</p>
                  </div>
                )}
              </article>

              <article
                className="gm-pcard__role"
                onClick={handleRoleCardClick}
              >
                <Image
                  src={GLITCHER_ASSETS.raster.roleFloralFrame}
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes="46vw"
                  className="gm-pcard__flowers"
                />

                <div
                  className={`gm-pcard__role-inner ${
                    hasRoleImage ? "" : "is-text-only"
                  }`}
                >
                  <div className="gm-pcard__role-top">
                    <span className="gm-label gm-label--coral">Vai của bạn</span>
                    {hasRoleImage ? (
                      <span className="glitcher-mode-badge is-coral">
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
                  </div>

                  <div className="gm-pcard__role-head">
                    <h3>{card.role.name}</h3>
                  </div>

                  {hasRoleImage ? (
                    <GlitchScanLayers
                      mode={effectiveRoleMode}
                      scanDirection={roleScan}
                      className="gm-pcard__role-scan"
                      imgLayer={
                        <div className="glitcher-role-art-stage">
                          <Image
                            src={card.role.imageUrl!}
                            alt={card.role.name}
                            fill
                            sizes="42vw"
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
                            sizes="42vw"
                            unoptimized
                            className="glitcher-role-raw-bg"
                          />
                          <div className="glitcher-role-raw-scrim" aria-hidden="true" />
                          <div className="gm-pcard__action-box">
                            <p>{card.role.action}</p>
                          </div>
                        </div>
                      }
                    />
                  ) : (
                    <div className="gm-pcard__role-body">
                      <Image
                        src={GLITCHER_ASSETS.vector.divider}
                        alt=""
                        aria-hidden="true"
                        width={260}
                        height={14}
                        unoptimized
                        className="gm-pcard__role-divider"
                      />
                      <div className="gm-pcard__action-box">
                        <p>{card.role.action}</p>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
