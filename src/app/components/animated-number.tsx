"use client";

import { useEffect, useRef, useState } from "react";

/** Counts up to `value` (and between later values). Respects reduced motion. */
export default function AnimatedNumber({ value, render, delay = 0, duration = 1300 }: { value: number; render: (value: number) => string; delay?: number; duration?: number }) {
  const [display, setDisplay] = useState(0);
  const current = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = current.current;
    const startAt = performance.now() + (reduce ? 0 : delay);
    const span = reduce ? 0 : duration;
    let frame = 0;
    const tick = (now: number) => {
      const t = span === 0 ? 1 : Math.min(1, Math.max(0, (now - startAt) / span));
      const eased = 1 - Math.pow(1 - t, 4);
      current.current = from + (value - from) * eased;
      setDisplay(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Browsers pause requestAnimationFrame in hidden/background tabs; make sure the final value still lands.
    const settle = window.setTimeout(() => {
      current.current = value;
      setDisplay(value);
    }, (reduce ? 0 : delay) + span + 150);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [value, delay, duration]);
  return <>{render(display)}</>;
}
