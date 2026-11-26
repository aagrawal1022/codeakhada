"use client";

import { useEffect, useSyncExternalStore } from "react";
import { formatDuration } from "@/lib/utils/format";

interface CountdownProps {
  /** ISO timestamp to count down to. */
  target: string;
  /** Called once when the countdown reaches zero. Keep it referentially stable. */
  onElapsed?: () => void;
  className?: string;
}

function subscribe(onTick: () => void): () => void {
  const id = window.setInterval(onTick, 1000);
  return () => window.clearInterval(id);
}

const getNow = (): number => Math.floor(Date.now() / 1000);
// The server can't know the viewer's clock; render a placeholder until hydrated.
const getServerNow = (): null => null;

export function Countdown({ target, onElapsed, className }: CountdownProps) {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);
  const targetSeconds = Math.floor(new Date(target).getTime() / 1000);
  const remaining = now === null ? null : Math.max(0, targetSeconds - now);
  const elapsed = remaining === 0;

  useEffect(() => {
    if (elapsed) onElapsed?.();
  }, [elapsed, onElapsed]);

  return (
    <time dateTime={target} className={`font-mono tabular-nums ${className ?? ""}`} suppressHydrationWarning>
      {remaining === null ? "--:--:--" : formatDuration(remaining * 1000)}
    </time>
  );
}
