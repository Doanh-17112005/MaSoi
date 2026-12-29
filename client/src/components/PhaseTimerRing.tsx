import React from 'react';

interface PhaseTimerRingProps {
  secondsLeft: number;
  totalSeconds: number;
  fallbackLabel?: string;
  isUrgent?: boolean;
  isNight?: boolean;
  isPaused?: boolean;
  testId?: string;
  title?: string;
}

export const PhaseTimerRing: React.FC<PhaseTimerRingProps> = ({
  secondsLeft,
  totalSeconds,
  fallbackLabel,
  isUrgent = false,
  isNight = false,
  isPaused = false,
  testId,
  title,
}) => {
  const size = 46;
  const stroke = 3.2;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const hasCountdown = totalSeconds > 0;
  const pct = hasCountdown ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 1;
  const dashOffset = circumference * (1 - pct);

  const ringColor = isUrgent
    ? '#f43f5e'
    : isPaused
    ? '#94a3b8'
    : isNight
    ? '#a78bfa'
    : '#f5c451';

  const trackColor = isUrgent ? 'rgba(244, 63, 94, 0.22)' : 'rgba(148, 163, 184, 0.18)';

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center rounded-full bg-slate-950/85 ${
        isUrgent ? 'animate-timer-urgent ring-1 ring-rose-500/70' : ''
      }`}
      style={{ width: `${size}px`, height: `${size}px` }}
      title={title}
    >
      <svg
        width={size}
        height={size}
        className="-rotate-90 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset,stroke] duration-300 ease-linear"
        />
      </svg>
      <span
        data-testid={testId}
        className={`absolute font-retro font-bold text-[11px] tabular-nums leading-none ${
          isUrgent ? 'text-rose-300' : isPaused ? 'text-slate-300' : 'text-slate-50'
        }`}
      >
        {hasCountdown ? `${secondsLeft}s` : fallbackLabel || '—'}
      </span>
    </div>
  );
};
