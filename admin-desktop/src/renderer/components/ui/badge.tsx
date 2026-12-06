import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'violet';

const tones: Record<BadgeTone, string> = {
  neutral: 'border-[var(--ch-border)] bg-[var(--ch-surface-subtle)] text-[var(--ch-text-secondary)]',
  brand: 'border-[#FFD8C3] bg-[var(--ch-brand-soft)] text-[var(--ch-brand)]',
  success: 'border-[#CDEFD9] bg-[#F0FBF4] text-[#178544]',
  warning: 'border-[#FDE4B0] bg-[#FFF9EC] text-[#B06B00]',
  danger: 'border-[#FDD3D3] bg-[#FFF5F5] text-[#C53030]',
  info: 'border-[#CFE0FF] bg-[#F2F7FF] text-[#2E65C5]',
  violet: 'border-[#DED7FF] bg-[#F7F5FF] text-[#6948DF]',
};

export interface BadgeProps {
  readonly children: ReactNode;
  readonly tone?: BadgeTone;
}

export function Badge({ children, tone = 'neutral' }: BadgeProps) {
  return (
    <span className={`inline-flex h-5 items-center rounded-[5px] border px-2 text-[10px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export interface StatusBadgeProps extends BadgeProps {
  readonly pulse?: boolean;
}

export function StatusBadge({ children, tone = 'success', pulse = false }: StatusBadgeProps) {
  return (
    <span className={`inline-flex h-5 items-center gap-1.5 rounded-full border px-2 text-[10px] font-medium ${tones[tone]}`}>
      <span className={`size-1.5 rounded-full bg-current ${pulse ? 'animate-pulse' : ''}`} />
      {children}
    </span>
  );
}

export type SafetyAlertLevel = 'GAS_DANGER' | 'WATER_ALERT' | 'HIGH_TEMP' | 'LOCKOUT_ALARM' | 'NORMAL';

export const SAFETY_ALERT_CONFIG: Record<
  SafetyAlertLevel,
  { readonly tone: BadgeTone; readonly label: string; readonly priority: number; readonly pulse: boolean }
> = {
  GAS_DANGER: { tone: 'danger', label: 'GAS_DANGER', priority: 1, pulse: true },
  LOCKOUT_ALARM: { tone: 'danger', label: 'LOCKOUT_ALARM', priority: 1, pulse: true },
  WATER_ALERT: { tone: 'warning', label: 'WATER_ALERT', priority: 2, pulse: true },
  HIGH_TEMP: { tone: 'info', label: 'HIGH_TEMP', priority: 3, pulse: false },
  NORMAL: { tone: 'success', label: 'NORMAL', priority: 4, pulse: false },
};

export interface SafetyAlertBadgeProps {
  readonly level: SafetyAlertLevel;
  readonly label?: string;
}

export function SafetyAlertBadge({ level, label }: SafetyAlertBadgeProps) {
  const config = SAFETY_ALERT_CONFIG[level];
  return (
    <StatusBadge pulse={config.pulse} tone={config.tone}>
      {label ?? config.label}
    </StatusBadge>
  );
}