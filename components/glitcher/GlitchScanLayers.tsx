"use client";

import type { ReactNode } from "react";

export type GlitchCardMode = "img" | "raw";
export type GlitchScanDirection = "to-raw" | "to-img" | null;

export default function GlitchScanLayers({
  mode,
  scanDirection,
  imgLayer,
  rawLayer,
  className = "",
}: {
  mode: GlitchCardMode;
  scanDirection: GlitchScanDirection;
  imgLayer: ReactNode;
  rawLayer: ReactNode;
  className?: string;
}) {
  const isScanning = scanDirection !== null;
  const imgClass =
    scanDirection === "to-img"
      ? "is-incoming-up"
      : scanDirection === "to-raw"
        ? "is-underneath"
        : mode === "img"
          ? "is-active"
          : "is-inactive";

  const rawClass =
    scanDirection === "to-raw"
      ? "is-incoming-down"
      : scanDirection === "to-img"
        ? "is-underneath"
        : mode === "raw"
          ? "is-active"
          : "is-inactive";

  return (
    <div
      className={`glitcher-scan-viewport ${isScanning ? "is-scanning" : ""} ${className}`}
    >
      <div className={`glitcher-scan-layer ${imgClass}`}>{imgLayer}</div>
      <div className={`glitcher-scan-layer ${rawClass}`}>{rawLayer}</div>

      {scanDirection ? (
        <span
          className={`glitcher-scan-beam ${
            scanDirection === "to-raw" ? "is-down" : "is-up"
          }`}
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}
