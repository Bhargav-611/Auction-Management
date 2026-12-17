"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { formatCountdown } from "@/lib/format";

interface CountdownTimerProps {
  targetTime: string;
  label?: string;
  expiredLabel?: string;
  className?: string;
  showIcon?: boolean;
}

export default function CountdownTimer({
  targetTime,
  label,
  expiredLabel = "Closed",
  className = "",
  showIcon = true,
}: CountdownTimerProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { text, expired } = formatCountdown(targetTime, nowMs);

  return (
    <span className={`inline-flex items-center gap-1.5 tabular-nums ${className}`}>
      {showIcon && <Clock className="h-3.5 w-3.5 shrink-0 opacity-80" />}
      {label && !expired ? <span>{label}</span> : null}
      <span>{expired ? expiredLabel : text}</span>
    </span>
  );
}
