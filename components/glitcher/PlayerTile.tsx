import type { ReactNode } from "react";
import AvatarDisplay from "@/components/shared/AvatarDisplay";
import type { GlitcherPublicPlayer } from "@/server/game/GlitcherTypes";

export type PlayerTileTone =
  | "default"
  | "viewer"
  | "questioner"
  | "selected"
  | "glitch"
  | "winner";

export default function PlayerTile({
  player,
  layout,
  tone = "default",
  children,
  className = "",
}: {
  player: GlitcherPublicPlayer;
  layout: "lobby" | "ring" | "ranking";
  tone?: PlayerTileTone;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`glitcher-player-tile glitcher-player-tile--${layout} is-${tone} ${className}`}
    >
      <div className="glitcher-player-tile__avatar">
        <AvatarDisplay
          avatarUrl={player.avatarUrl}
          name={player.name}
          className="h-full w-full rounded-none text-sm"
        />
        <span
          className={`glitcher-player-tile__connection is-${player.status}`}
          aria-hidden="true"
        />
      </div>

      <div className="glitcher-player-tile__copy">
        <div className="glitcher-player-tile__name-row">
          <strong title={player.name}>{player.name}</strong>
          {player.isHost ? (
            <span className="glitcher-player-tile__host">Host</span>
          ) : null}
        </div>
        {children ? (
          <div className="glitcher-player-tile__meta">{children}</div>
        ) : null}
      </div>
    </div>
  );
}
