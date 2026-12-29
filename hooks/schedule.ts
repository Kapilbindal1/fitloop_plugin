export type Focus = 'focused' | 'blurred' | 'unknown';

export interface Schedule {
  countFrom: number;
  next: number;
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
  if (!self.isOpen || now < schedule.countFrom + intervalMs) {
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
