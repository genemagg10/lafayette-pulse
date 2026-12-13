"use client";

import { useEffect, useState } from "react";

const FIRST_DELAY_MS = 6000;
const GAP_MS = 60000;
const TRAVEL_MS = 2200;

/**
 * A single gold point crosses the home ridge, then waits.
 * Transform and opacity only. It does not accept pointer events.
 */
export default function RidgeSpark() {
  const [alive, setAlive] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;

    let cancelled = false;
    let gapTimer = 0;
    let hideTimer = 0;

    const travel = () => {
      if (cancelled || motion.matches) return;
      setAlive(true);
      hideTimer = window.setTimeout(() => {
        if (!cancelled) setAlive(false);
      }, TRAVEL_MS);
      gapTimer = window.setTimeout(travel, GAP_MS);
    };

    const first = window.setTimeout(travel, FIRST_DELAY_MS);
    const onChange = () => {
      if (motion.matches) setAlive(false);
    };
    motion.addEventListener("change", onChange);

    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearTimeout(gapTimer);
      window.clearTimeout(hideTimer);
      motion.removeEventListener("change", onChange);
    };
  }, []);

  if (!alive) return null;
  return <span className="ridge-spark" aria-hidden="true" />;
}
