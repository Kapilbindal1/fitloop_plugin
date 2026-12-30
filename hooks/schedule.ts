import type { FitloopCountdown, FitloopOffer, FitloopRow } from '../types';

export type ReminderRow = FitloopRow;

export type Focus = 'focused' | 'blurred' | 'unknown';

export interface Schedule {
  countFrom: number;
  next: number;
  /** Length of an exercise started at `countFrom`; absent when none was. */
  exerciseMs?: number;
  /** Unique id of the started exercise; absent when started by an older version or none started. */
  exerciseId?: string;
}

export interface SessionRecord {
  id: string;
  focus: Focus;
  lastUsedAt: number;
  lastSeenAt: number;
  isOpen: boolean;
}

export const DEFAULT_INTERVAL_MINUTES = 45;
export const SESSION_STALE_MS = 45_000;
export const OFFER_MS = 60_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** The stored schedule, or undefined when its shape is wrong. */
export function parseSchedule(value: unknown): Schedule | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { countFrom, next, exerciseMs, exerciseId } = value;
  if (!isNumber(countFrom) || !isNumber(next)) {
    return undefined;
  }
  if (isNumber(exerciseMs) && exerciseMs > 0) {
    return typeof exerciseId === 'string' && exerciseId.length > 0
      ? { countFrom, next, exerciseMs, exerciseId }
      : { countFrom, next, exerciseMs };
  }
  return { countFrom, next };
}

/** When the next reminder falls due: one interval after any started exercise ends. */
export function dueAt(schedule: Schedule, intervalMs: number): number {
  return schedule.countFrom + (schedule.exerciseMs ?? 0) + intervalMs;
}

export function intervalMinutes(setting: unknown): number {
  if (typeof setting === 'number') {
    return Number.isFinite(setting) && setting >= 1 ? setting : DEFAULT_INTERVAL_MINUTES;
  }
  if (typeof setting === 'string') {
    const trimmed = setting.trim();
    if (trimmed === '') {
      return DEFAULT_INTERVAL_MINUTES;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : DEFAULT_INTERVAL_MINUTES;
  }
  return DEFAULT_INTERVAL_MINUTES;
}

/** The schedule to write when a session joins, or undefined to leave it alone. */
export function scheduleOnJoin(input: {
  schedule: Schedule | undefined;
  lastSeenAt: number | undefined;
  now: number;
  intervalMs: number;
}): Schedule | undefined {
  const { schedule, lastSeenAt, now, intervalMs } = input;
  if (schedule === undefined) {
    return { countFrom: now, next: 0 };
  }
  // A restart would bring the next reminder earlier than a running exercise allows.
  if (now >= schedule.countFrom && now < schedule.countFrom + (schedule.exerciseMs ?? 0)) {
    return undefined;
  }
  if (lastSeenAt === undefined || now - lastSeenAt > intervalMs) {
    return { countFrom: now, next: schedule.next };
  }
  return undefined;
}

/** The schedule to claim with, or undefined to wait. */
export function claim(input: {
  schedule: Schedule;
  now: number;
  intervalMs: number;
  self: SessionRecord;
  others: readonly SessionRecord[];
}): Schedule | undefined {
  const { schedule, now, intervalMs, self, others } = input;
  if (!self.isOpen || now < dueAt(schedule, intervalMs)) {
    return undefined;
  }
  if (self.focus === 'blurred') {
    return undefined;
  }
  if (self.focus === 'unknown') {
    for (const other of others) {
      if (other.id === self.id || !other.isOpen) {
        continue;
      }
      if (now - other.lastSeenAt > SESSION_STALE_MS) {
        continue;
      }
      if (other.focus === 'focused') {
        return undefined;
      }
      if (other.focus === 'unknown' && other.lastUsedAt > self.lastUsedAt) {
        return undefined;
      }
    }
  }
  return { countFrom: now, next: schedule.next + 1 };
}

/** The schedule to write when the clock was moved back, or undefined to leave it alone. */
export function repairFutureStart(input: {
  schedule: Schedule;
  now: number;
}): Schedule | undefined {
  const { schedule, now } = input;
  if (schedule.countFrom > now) {
    return { countFrom: now, next: schedule.next };
  }
  return undefined;
}

/** True while the stored schedule is still the one this claim wrote. */
function isStillClaimed(
  schedule: Schedule | undefined,
  claimed: Schedule,
): schedule is Schedule {
  return (
    schedule !== undefined &&
    schedule.countFrom === claimed.countFrom &&
    schedule.next === claimed.next
  );
}

/** The schedule to write when Start is chosen, or undefined when it has moved on. */
export function start(input: {
  schedule: Schedule | undefined;
  claimed: Schedule;
  now: number;
  exerciseMs: number;
  exerciseId?: string;
}): Schedule | undefined {
  const { schedule, claimed, now, exerciseMs, exerciseId } = input;
  if (!isStillClaimed(schedule, claimed)) {
    return undefined;
  }
  return exerciseId !== undefined && exerciseId.length > 0
    ? { countFrom: now, next: schedule.next, exerciseMs, exerciseId }
    : { countFrom: now, next: schedule.next, exerciseMs };
}

/**
 * The schedule to write when Snooze is chosen, or undefined when it has moved on.
 * The claim already stepped past the activity on screen, so this steps back to it.
 */
export function snooze(input: {
  schedule: Schedule | undefined;
  claimed: Schedule;
  now: number;
}): Schedule | undefined {
  const { schedule, claimed, now } = input;
  return isStillClaimed(schedule, claimed)
    ? { countFrom: now, next: schedule.next - 1 }
    : undefined;
}

function isOffer(value: Record<string, unknown>): value is FitloopOffer {
  return value.kind === 'offer' && isNumber(value.countFrom) && isNumber(value.next);
}

function isCountdown(value: Record<string, unknown>): value is FitloopCountdown {
  return (
    value.kind === 'countdown' &&
    isNumber(value.position) &&
    isNumber(value.endsAt) &&
    isNumber(value.totalMs) &&
    isNumber(value.remainingMs)
  );
}

/** The stored row, or null when there is none or its shape is wrong. */
export function asRow(value: unknown): ReminderRow | null {
  if (!isRecord(value)) {
    return null;
  }
  return isOffer(value) || isCountdown(value) ? value : null;
}

/** What the row should be at `now`: the same object when nothing changed. */
export function tickRow(row: ReminderRow | null, now: number): ReminderRow | null {
  if (row === null) {
    return null;
  }
  if (row.kind === 'offer') {
    const age = now - row.countFrom;
    return age >= 0 && age < OFFER_MS ? row : null;
  }
  // More left than the whole exercise means the clock was moved back.
  const remainingMs = row.endsAt - now;
  if (remainingMs <= 0 || remainingMs > row.totalMs) {
    return null;
  }
  return remainingMs === row.remainingMs ? row : { ...row, remainingMs };
}
