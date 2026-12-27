"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Users } from "lucide-react";
import useScreenWakeLock from "@/hooks/useScreenWakeLock";
import { getBackgroundUrl } from "@/utils/deceptionAssets";

const AVALON_BG = getBackgroundUrl("avalon");
const DECEPTION_BG = getBackgroundUrl("deception");
const WEREWOLF_BG = "/werewolf/werewolf_poster.jpeg";
const GLITCHER_BG = "/glitcher/raster/rose-hero.png";

interface GamePanelConfig {
  id: string;
  title: string;
  route: string;
  players: string;
  poster: string;
  posterMode: "square" | "glitcher";
  titleClass: string;
  titleStyle?: React.CSSProperties;
  badgeClass: string;
}

const GAMES: GamePanelConfig[] = [
  {
    id: "avalon",
    title: "AVALON",
    route: "/avalon",
    players: "5–10",
    poster: AVALON_BG,
    posterMode: "square",
    titleClass: "font-serif text-[#e8d2b4] group-hover:text-white",
    titleStyle: {
      fontFamily: "var(--font-cinzel-decorative), serif",
      textShadow: "0 3px 14px rgba(0,0,0,0.95)",
    },
    badgeClass: "border-[#cda372]/45 bg-black/65 text-[#e8d2b4]",
  },
  {
    id: "deception",
    title: "DECEPTION",
    route: "/deception",
    players: "4–12",
    poster: DECEPTION_BG,
    posterMode: "square",
    titleClass: "font-serif text-red-500 group-hover:text-red-400",
    titleStyle: {
      textShadow: "0 3px 14px rgba(0,0,0,0.95)",
    },
    badgeClass: "border-red-500/45 bg-black/65 text-red-300",
  },
  {
    id: "weredog",
    title: "WEREWOLF",
    route: "/weredog",
    players: "6–13",
    poster: WEREWOLF_BG,
    posterMode: "square",
    titleClass:
      "font-gothic-heading text-transparent bg-clip-text bg-linear-to-r from-red-500 via-amber-300 to-red-500",
    titleStyle: {
      textShadow: "0 3px 14px rgba(0,0,0,0.9)",
    },
    badgeClass: "border-amber-400/45 bg-black/65 text-amber-200",
  },
  {
    id: "glitcher",
    title: "THE GLITCHER",
    route: "/glitcher",
    players: "4–8",
    poster: GLITCHER_BG,
    posterMode: "glitcher",
    titleClass: "text-[#ff8a82] group-hover:text-[#f5eee8]",
    titleStyle: {
      fontFamily: "var(--font-glitcher-display), sans-serif",
      textShadow:
        "2px 0 rgba(71,215,215,0.45), -2px 0 rgba(255,116,111,0.4), 0 3px 14px rgba(0,0,0,0.95)",
    },
    badgeClass: "border-[#8be0d0]/45 bg-black/65 text-[#8be0d0]",
  },
];

export default function HomePage() {
  const router = useRouter();
  const scrollRef = useRef<HTMLElement>(null);
  const [hasScrolled, setHasScrolled] = useState(false);

  useScreenWakeLock({
    enabled: true,
    mobileOnly: true,
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => setHasScrolled(el.scrollTop > 36);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToNextRow = () => {
    const el = scrollRef.current;
    if (!el) return;
    const firstTile = el.querySelector<HTMLElement>("[data-game-tile]");
    const step = firstTile ? firstTile.offsetHeight : el.clientHeight * 0.85;
    el.scrollTo({ top: step, behavior: "smooth" });
  };

  return (
    <main
      ref={scrollRef}
      className="relative h-dvh w-full snap-y snap-proximity overflow-y-auto bg-[#06080b] antialiased selection:bg-red-500 selection:text-white"
    >
      <div className="grid w-full grid-cols-1 gap-0 min-[560px]:grid-cols-2">
        {GAMES.map((game, index) => (
          <button
            key={game.id}
            data-game-tile
            type="button"
            onClick={() => router.push(game.route)}
            className={`group relative flex aspect-square w-full cursor-pointer items-end justify-center overflow-hidden border-b border-white/10 bg-[#070a0f] p-0 text-center snap-start focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60 ${
              index % 2 === 0 ? "min-[560px]:border-r" : ""
            }`}
          >
            {/* Full uncropped poster (1:1 contain so 100% of artwork is always visible) */}
            {game.posterMode === "glitcher" ? (
              <>
                <div
                  className="absolute inset-0 bg-[radial-gradient(circle_at_50%_44%,rgba(255,116,111,0.24),rgba(71,215,215,0.1)_52%,#070a0d_88%)]"
                  aria-hidden="true"
                />
                <div
                  className="absolute inset-0 bg-contain bg-center bg-no-repeat transition-transform duration-500 ease-out group-hover:scale-105"
                  style={{ backgroundImage: `url('${game.poster}')` }}
                />
                <div
                  className="absolute inset-0 bg-[linear-gradient(rgba(71,215,215,0.06)_1px,transparent_1px)] bg-size-[100%_4px] opacity-40"
                  aria-hidden="true"
                />
              </>
            ) : (
              <div
                className="absolute inset-0 bg-contain bg-center bg-no-repeat transition-transform duration-500 ease-out group-hover:scale-105"
                style={{ backgroundImage: `url('${game.poster}')` }}
              />
            )}

            {/* Bottom readability gradient */}
            <div
              className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-transparent transition-opacity duration-300 group-hover:from-black/80"
              aria-hidden="true"
            />

            {/* Title + player count */}
            <div className="relative z-10 flex w-full flex-col items-center gap-1.5 px-3 pb-4 sm:gap-2 sm:pb-6">
              <h2
                className={`w-full truncate text-2xl font-black uppercase tracking-wider transition-colors duration-300 sm:text-3xl md:text-4xl ${game.titleClass}`}
                style={game.titleStyle}
              >
                {game.title}
              </h2>

              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 font-mono text-xs font-bold backdrop-blur-md sm:text-sm ${game.badgeClass}`}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{game.players}</span>
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Scroll cue letting users know more games are below */}
      <button
        type="button"
        onClick={scrollToNextRow}
        aria-label="Xem thêm trò chơi bên dưới"
        className={`fixed bottom-3 left-1/2 z-20 inline-flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3.5 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-white/90 uppercase shadow-lg backdrop-blur-md transition-all duration-300 hover:border-white/45 hover:bg-black/90 ${
          hasScrolled
            ? "pointer-events-none translate-y-3 opacity-0"
            : "opacity-100"
        }`}
      >
        <span>Xem thêm bên dưới</span>
        <ChevronDown className="h-3.5 w-3.5 animate-bounce" aria-hidden="true" />
      </button>
    </main>
  );
}
