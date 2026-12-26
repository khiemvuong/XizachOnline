"use client";

import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import useScreenWakeLock from "@/hooks/useScreenWakeLock";
import { getBackgroundUrl } from "@/utils/deceptionAssets";

const AVALON_BG = getBackgroundUrl("avalon");
const DECEPTION_BG = getBackgroundUrl("deception");
const WEREWOLF_BG = "/werewolf/werewolf_poster.jpeg";
const GLITCHER_BG = "/glitcher/raster/rose-hero.png";

interface GameCardConfig {
  id: string;
  title: string;
  route: string;
  players: string;
  description: string;
  poster: string;
  posterMode: "cover" | "glitcher";
  cardBg: string;
  borderClass: string;
  titleClass: string;
  titleStyle?: React.CSSProperties;
  descClass: string;
  badgeClass: string;
}

const GAMES: GameCardConfig[] = [
  {
    id: "avalon",
    title: "AVALON",
    route: "/avalon",
    players: "5–10",
    description:
      "Cuộc chiến thiện ác thời trung cổ. Tìm gián điệp của Mordred hoặc bảo vệ Arthur.",
    poster: AVALON_BG,
    posterMode: "cover",
    cardBg: "bg-linear-to-b from-[#0c1d30] to-[#07111d]",
    borderClass: "border-[#cda372]/25 hover:border-[#e1c7a5]/70",
    titleClass: "font-serif text-[#e1c7a5] group-hover:text-white",
    titleStyle: {
      fontFamily: "var(--font-cinzel-decorative), serif",
      textShadow: "0 2px 6px rgba(0,0,0,0.85)",
    },
    descClass: "font-serif italic text-[#8da8ae]",
    badgeClass: "border-[#cda372]/35 bg-[#0a1626]/80 text-[#e1c7a5]",
  },
  {
    id: "deception",
    title: "DECEPTION",
    route: "/deception",
    players: "4–12",
    description:
      "Vạch trần hung thủ ẩn mình trong tổ điều tra qua manh mối pháp y.",
    poster: DECEPTION_BG,
    posterMode: "cover",
    cardBg: "bg-linear-to-b from-[#240a0a] to-[#120404]",
    borderClass: "border-red-500/25 hover:border-red-400/75",
    titleClass: "font-serif text-red-500 group-hover:text-red-400",
    titleStyle: {
      textShadow: "0 2px 6px rgba(0,0,0,0.85)",
    },
    descClass: "font-serif italic text-[#a88e8e]",
    badgeClass: "border-red-500/35 bg-[#1b0707]/80 text-red-300",
  },
  {
    id: "weredog",
    title: "WEREWOLF",
    route: "/weredog",
    players: "6–13",
    description:
      "Đêm trăng máu nhuốm đỏ ngôi làng. Săn lùng bầy sói hay sống sót tới bình minh?",
    poster: WEREWOLF_BG,
    posterMode: "cover",
    cardBg: "bg-linear-to-b from-[#231214] to-[#12080a]",
    borderClass: "border-amber-500/25 hover:border-amber-300/75",
    titleClass:
      "font-gothic-heading text-transparent bg-clip-text bg-linear-to-r from-red-500 via-amber-300 to-red-500",
    titleStyle: {
      textShadow: "0 2px 6px rgba(0,0,0,0.8)",
    },
    descClass: "font-serif italic text-[#b09a90]",
    badgeClass: "border-amber-400/35 bg-[#1b0d0e]/80 text-amber-200",
  },
  {
    id: "glitcher",
    title: "THE GLITCHER",
    route: "/glitcher",
    players: "4–8",
    description:
      "Diễn câm không lời, đọc dấu hiệu lệch và bắt người đang ở hiện trường khác.",
    poster: GLITCHER_BG,
    posterMode: "glitcher",
    cardBg: "bg-linear-to-b from-[#10181f] to-[#070b0f]",
    borderClass: "border-[#8be0d0]/30 hover:border-[#ff8a82]/75",
    titleClass: "text-[#ff8a82] group-hover:text-[#f5eee8]",
    titleStyle: {
      fontFamily: "var(--font-glitcher-display), sans-serif",
      textShadow:
        "1.5px 0 rgba(71,215,215,0.4), -1.5px 0 rgba(255,116,111,0.35)",
    },
    descClass: "text-[#8be0d0]/80",
    badgeClass: "border-[#8be0d0]/35 bg-[#091217]/80 text-[#8be0d0]",
  },
];

export default function HomePage() {
  const router = useRouter();

  useScreenWakeLock({
    enabled: true,
    mobileOnly: true,
  });

  return (
    <main className="relative flex h-dvh w-full flex-col justify-center overflow-hidden bg-[#07090d] px-3 py-3 text-[#e8e6e3] antialiased selection:bg-red-500 selection:text-white sm:px-5 sm:py-5">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(205,163,114,0.08),transparent_40%),radial-gradient(circle_at_82%_85%,rgba(71,215,215,0.08),transparent_42%)]"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl flex-col justify-center">
        <div className="grid h-full max-h-[620px] w-full grid-cols-2 grid-rows-2 gap-2.5 min-[560px]:grid-cols-4 min-[560px]:grid-rows-1 min-[560px]:gap-3 md:gap-5">
          {GAMES.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => router.push(game.route)}
              className={`group relative flex min-h-0 flex-col overflow-hidden rounded-2xl border text-left transition-all duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${game.cardBg} ${game.borderClass}`}
            >
              {/* 1:1 Square Poster */}
              <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-[#06080b]">
                {game.posterMode === "glitcher" ? (
                  <>
                    <div
                      className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(255,116,111,0.22),rgba(71,215,215,0.08)_55%,transparent_80%)]"
                      aria-hidden="true"
                    />
                    <div
                      className="absolute inset-0 scale-105 bg-contain bg-center bg-no-repeat transition-transform duration-500 ease-out group-hover:scale-112"
                      style={{ backgroundImage: `url('${game.poster}')` }}
                    />
                    <div
                      className="absolute inset-0 bg-[linear-gradient(rgba(71,215,215,0.05)_1px,transparent_1px)] bg-size-[100%_4px] opacity-45"
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  <div
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-500 ease-out group-hover:scale-105"
                    style={{ backgroundImage: `url('${game.poster}')` }}
                  />
                )}

                <div className="absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-black/15" />

                <span
                  className={`absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold backdrop-blur-md ${game.badgeClass}`}
                >
                  <Users className="h-2.5 w-2.5" aria-hidden="true" />
                  {game.players}
                </span>
              </div>

              {/* Card Body */}
              <div className="flex min-h-0 flex-1 flex-col justify-center gap-1 px-2.5 py-2 text-center sm:gap-1.5 sm:px-3.5 sm:py-3">
                <h2
                  className={`truncate text-sm font-black uppercase tracking-wider transition-colors duration-300 sm:text-base md:text-xl ${game.titleClass}`}
                  style={game.titleStyle}
                >
                  {game.title}
                </h2>
                <p
                  className={`line-clamp-3 text-[10px] leading-snug sm:text-xs sm:leading-relaxed ${game.descClass}`}
                >
                  {game.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
