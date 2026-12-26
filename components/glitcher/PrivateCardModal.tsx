"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import type { GlitcherPrivateCard } from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";

export default function PrivateCardModal({
  card,
  onClose,
}: {
  card: GlitcherPrivateCard;
  onClose: () => void;
}) {
  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const toggleReveal = () => setIsRevealed((prev) => !prev);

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
        onClick={toggleReveal}
      >
        <div className="gm-pcard__tools">
          <span
            className={`gm-pcard__status ${isRevealed ? "is-open" : ""}`}
            aria-hidden="true"
          >
            {isRevealed ? <Eye /> : <EyeOff />}
          </span>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            className="gm-icon-btn"
            aria-label="Đóng"
            autoFocus
          >
            <X aria-hidden="true" />
          </button>
        </div>

        {!isRevealed ? (
          <div className="gm-pcard__masked">
            <Image
              src={GLITCHER_ASSETS.raster.roseDataCore}
              alt=""
              aria-hidden="true"
              width={110}
              height={110}
              className="gm-pcard__core"
            />
            <strong>[ SYSTEM GLITCHED ]</strong>
            <span className="gm-pcard__unmask-pill">
              <Eye aria-hidden="true" />
              <span>Chạm để xem</span>
            </span>
          </div>
        ) : (
          <div className="gm-pcard__grid">
            <article className="gm-pcard__scene">
              <Image
                src={GLITCHER_ASSETS.raster.roseCorner}
                alt=""
                aria-hidden="true"
                width={420}
                height={320}
                className="gm-pcard__scene-art"
              />
              <div className="gm-pcard__scene-body">
                <span className="gm-label gm-label--mint">Hiện trường</span>
                <h2>{card.scene.title}</h2>
                <p>{card.scene.description}</p>
              </div>
              <Image
                src={GLITCHER_ASSETS.vector.divider}
                alt=""
                aria-hidden="true"
                width={320}
                height={14}
                unoptimized
                className="gm-pcard__divider"
              />
            </article>

            <article className="gm-pcard__role">
              <Image
                src={GLITCHER_ASSETS.raster.roleFloralFrame}
                alt=""
                aria-hidden="true"
                fill
                sizes="46vw"
                className="gm-pcard__flowers"
              />
              <div className="gm-pcard__role-body">
                <span className="gm-label gm-label--coral">Vai</span>
                <h3>{card.role.name}</h3>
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
            </article>
          </div>
        )}
      </section>
    </div>
  );
}
