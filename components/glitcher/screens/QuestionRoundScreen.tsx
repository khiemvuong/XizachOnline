"use client";

import Image from "next/image";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  Vote,
} from "lucide-react";
import type {
  GlitcherClientState,
  GlitcherPublicPlayer,
} from "@/server/game/GlitcherTypes";
import { GLITCHER_ASSETS } from "@/utils/glitcherAssets";
import type { EmitGlitcherAction } from "../gameTypes";

export default function QuestionRoundScreen({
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
  const totalQuestions = gameState.questions.length;
  const currentIndex = Math.min(
    Math.max(gameState.currentQuestionIndex, 0),
    Math.max(totalQuestions - 1, 0),
  );
  const currentQuestion = gameState.questions[currentIndex];
  const isFirst = currentIndex <= 0;
  const isLast = totalQuestions > 0 && currentIndex >= totalQuestions - 1;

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
            <strong>Hỏi đáp</strong>
            <span>
              {currentIndex + 1}/{totalQuestions || 4}
            </span>
          </span>
        </div>

        <div
          className="gm-progress-bars"
          aria-label={`Câu hỏi ${currentIndex + 1} trên ${totalQuestions}`}
        >
          {gameState.questions.map((question, idx) => (
            <span
              key={question.id}
              className={`gm-progress-bar ${
                idx < currentIndex
                  ? "is-passed"
                  : idx === currentIndex
                    ? "is-current"
                    : ""
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenPrivateCard}
          className="gm-peek-btn"
        >
          <Eye aria-hidden="true" />
          <span>Thẻ vai</span>
        </button>
      </header>

      <main className="gm-stage-body gm-stage-body--question-full">
        <section className="gm-question-hero" aria-live="polite">
          <Image
            src={GLITCHER_ASSETS.raster.roleFloralFrame}
            alt=""
            aria-hidden="true"
            fill
            priority
            sizes="96vw"
            className="gm-question-hero__frame"
          />

          <div className="gm-question-hero__inner">
            <span className="gm-question-badge">
              Câu {currentIndex + 1} / {totalQuestions || 4}
            </span>

            <h1 className="gm-question-text">
              {currentQuestion?.text ?? "Đang đồng bộ câu hỏi…"}
            </h1>

            <Image
              src={GLITCHER_ASSETS.vector.divider}
              alt=""
              aria-hidden="true"
              width={320}
              height={16}
              unoptimized
              className="gm-question-hero__divider"
            />

            {me?.isHost ? (
              <div className="gm-question-controls">
                <button
                  type="button"
                  onClick={() => emitAction("prevQuestion")}
                  disabled={isFirst}
                  className="gm-btn gm-btn--secondary"
                >
                  <ChevronLeft aria-hidden="true" />
                  <span>Trước</span>
                </button>

                {isLast ? (
                  <button
                    type="button"
                    onClick={() => emitAction("startVoting")}
                    className="gm-btn gm-btn--primary"
                  >
                    <Vote aria-hidden="true" />
                    <span>Bắt đầu Vote</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => emitAction("nextQuestion")}
                    className="gm-btn gm-btn--accent"
                  >
                    <span>Sau</span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </section>
      </main>
    </div>
  );
}
