import { describe, expect, test } from 'claude-code/testing';

import {
  claim,
  DEFAULT_INTERVAL_MINUTES,
  intervalMinutes,
  repairFutureStart,
  scheduleOnJoin,
  SESSION_STALE_MS,
  type SessionRecord,
} from './schedule';

const MIN = 60_000;
const DEFAULT_MS = 45 * MIN;

function makeSession(overrides: Partial<SessionRecord> & { id: string }): SessionRecord {
  return {
    focus: 'focused',
    lastUsedAt: 1_000_000,
    lastSeenAt: 1_000_000,
    isOpen: true,
    ...overrides,
  };
}

describe('intervalMinutes', () => {
  test('uses 45 by default and for invalid values', () => {
    expect(DEFAULT_INTERVAL_MINUTES).toBe(45);
    expect(intervalMinutes(undefined)).toBe(45);
    expect(intervalMinutes(null)).toBe(45);
    expect(intervalMinutes('')).toBe(45);
    expect(intervalMinutes('   ')).toBe(45);
    expect(intervalMinutes('abc')).toBe(45);
    expect(intervalMinutes('45abc')).toBe(45);
    expect(intervalMinutes(0)).toBe(45);
    expect(intervalMinutes('0')).toBe(45);
    expect(intervalMinutes(0.5)).toBe(45);
    expect(intervalMinutes('0.5')).toBe(45);
    expect(intervalMinutes(-3)).toBe(45);
    expect(intervalMinutes('-3')).toBe(45);
    expect(intervalMinutes(Number.NaN)).toBe(45);
    expect(intervalMinutes(Number.POSITIVE_INFINITY)).toBe(45);
    expect(intervalMinutes(true)).toBe(45);
    expect(intervalMinutes({})).toBe(45);
  });

  test('keeps valid finite numbers of 1 or more with no maximum', () => {
    expect(intervalMinutes('45')).toBe(45);
    expect(intervalMinutes(1)).toBe(1);
    expect(intervalMinutes('1')).toBe(1);
    expect(intervalMinutes(' 1.5 ')).toBe(1.5);
    expect(intervalMinutes(1.5)).toBe(1.5);
    expect(intervalMinutes(100000)).toBe(100000);
    expect(intervalMinutes('100000')).toBe(100000);
  });
});

describe('scheduleOnJoin', () => {
  test('starts a new schedule at position 0 when none exists', () => {
    const now = 10_000_000;
    expect(
      scheduleOnJoin({
        schedule: undefined,
        lastSeenAt: undefined,
        now,
        intervalMs: DEFAULT_MS,
      }),
    ).toEqual({ countFrom: now, next: 0 });
  });

  test('leaves due time unchanged when 30 of 45 minutes have elapsed', () => {
    const countFrom = 10_000_000;
    const now = countFrom + 30 * MIN;
    expect(
      scheduleOnJoin({
        schedule: { countFrom, next: 4 },
        lastSeenAt: now - 10_000,
        now,
        intervalMs: DEFAULT_MS,
      }),
    ).toBeUndefined();
  });

  test('leaves due time unchanged after a closure shorter than the interval, even when newest record is older than 45 seconds', () => {
    const countFrom = 10_000_000;
    const lastSeenAt = countFrom + 5 * MIN;
    const now = lastSeenAt + 10 * MIN; // closed for 10 min (> 45 s, < 45 min)
    expect(
      scheduleOnJoin({
        schedule: { countFrom, next: 3 },
        lastSeenAt,
        now,
        intervalMs: DEFAULT_MS,
      }),
    ).toBeUndefined();
  });

  test('restarts countdown and keeps rotation after closure longer than the interval', () => {
    const countFrom = 10_000_000;
    const lastSeenAt = countFrom + 5 * MIN;
    const now = lastSeenAt + DEFAULT_MS + 1;
    expect(
      scheduleOnJoin({
        schedule: { countFrom, next: 7 },
        lastSeenAt,
        now,
        intervalMs: DEFAULT_MS,
      }),
    ).toEqual({ countFrom: now, next: 7 });
  });

  test('restarts countdown and keeps rotation when no session record exists', () => {
    const now = 20_000_000;
    expect(
      scheduleOnJoin({
        schedule: { countFrom: now - 10 * MIN, next: 5 },
        lastSeenAt: undefined,
        now,
        intervalMs: DEFAULT_MS,
      }),
    ).toEqual({ countFrom: now, next: 5 });
  });
});

describe('claim', () => {
  test('waits before due time and claims right at due time when focused', () => {
    const countFrom = 10_000_000;
    const schedule = { countFrom, next: 2 };
    const self = makeSession({ id: 's1', focus: 'focused', lastSeenAt: countFrom + DEFAULT_MS });

    expect(
      claim({
        schedule,
        now: countFrom + DEFAULT_MS - 1,
        intervalMs: DEFAULT_MS,
        self,
        others: [],
      }),
    ).toBeUndefined();

    expect(
      claim({
        schedule,
        now: countFrom + DEFAULT_MS,
        intervalMs: DEFAULT_MS,
        self,
        others: [],
      }),
    ).toEqual({ countFrom: countFrom + DEFAULT_MS, next: 3 });
  });

  test('waits while blurred, then claims once after several missed intervals with full interval next', () => {
    const countFrom = 10_000_000;
    const schedule = { countFrom, next: 5 };
    const lateNow = countFrom + 3 * DEFAULT_MS + 12_000;

    expect(
      claim({
        schedule,
        now: lateNow,
        intervalMs: DEFAULT_MS,
        self: makeSession({ id: 's1', focus: 'blurred', lastSeenAt: lateNow }),
        others: [],
      }),
    ).toBeUndefined();

    const claimed = claim({
      schedule,
      now: lateNow,
      intervalMs: DEFAULT_MS,
      self: makeSession({ id: 's1', focus: 'focused', lastSeenAt: lateNow }),
      others: [],
    });
    expect(claimed).toEqual({ countFrom: lateNow, next: 6 });

    // Next reminder is a full interval after the late claim
    expect(
      claim({
        schedule: claimed!,
        now: lateNow + DEFAULT_MS - 1,
        intervalMs: DEFAULT_MS,
        self: makeSession({ id: 's1', focus: 'focused', lastSeenAt: lateNow + DEFAULT_MS - 1 }),
        others: [],
      }),
    ).toBeUndefined();
  });

  test('unknown focus gives way to an open focused session', () => {
    const countFrom = 10_000_000;
    const now = countFrom + DEFAULT_MS;
    const self = makeSession({ id: 's1', focus: 'unknown', lastUsedAt: now, lastSeenAt: now });
    const focusedOther = makeSession({
      id: 's2',
      focus: 'focused',
      lastUsedAt: now - 10_000,
      lastSeenAt: now - 5_000,
    });

    expect(
      claim({
        schedule: { countFrom, next: 0 },
        now,
        intervalMs: DEFAULT_MS,
        self,
        others: [focusedOther],
      }),
    ).toBeUndefined();
  });

  test('unknown focus picks the most recently used open unknown session and ignores closed or stale ones', () => {
    const countFrom = 10_000_000;
    const now = countFrom + DEFAULT_MS;
    expect(SESSION_STALE_MS).toBe(45_000);

    const self = makeSession({ id: 's1', focus: 'unknown', lastUsedAt: now - 20_000, lastSeenAt: now });
    const newerActiveUnknown = makeSession({
      id: 's2',
      focus: 'unknown',
      lastUsedAt: now - 5_000,
      lastSeenAt: now - 10_000,
    });
    expect(
      claim({
        schedule: { countFrom, next: 1 },
        now,
        intervalMs: DEFAULT_MS,
        self,
        others: [newerActiveUnknown],
      }),
    ).toBeUndefined();

    // Closed or stale (> 45s) newer sessions, plus blurred sessions and self in others, are ignored
    const closedNewer = makeSession({
      id: 's3',
      focus: 'focused',
      lastUsedAt: now,
      lastSeenAt: now,
      isOpen: false,
    });
    const staleNewer = makeSession({
      id: 's4',
      focus: 'unknown',
      lastUsedAt: now,
      lastSeenAt: now - SESSION_STALE_MS - 1,
      isOpen: true,
    });
    const blurredNewer = makeSession({
      id: 's5',
      focus: 'blurred',
      lastUsedAt: now,
      lastSeenAt: now,
      isOpen: true,
    });
    const equalTimeUnknown = makeSession({
      id: 's6',
      focus: 'unknown',
      lastUsedAt: self.lastUsedAt,
      lastSeenAt: now,
      isOpen: true,
    });
    expect(
      claim({
        schedule: { countFrom, next: 1 },
        now,
        intervalMs: DEFAULT_MS,
        self,
        others: [self, closedNewer, staleNewer, blurredNewer, equalTimeUnknown],
      }),
    ).toEqual({ countFrom: now, next: 2 });
  });

  test('closed self never claims, and future countFrom waits', () => {
    const now = 10_000_000;
    expect(
      claim({
        schedule: { countFrom: now - DEFAULT_MS, next: 0 },
        now,
        intervalMs: DEFAULT_MS,
        self: makeSession({ id: 's1', focus: 'focused', isOpen: false, lastSeenAt: now }),
        others: [],
      }),
    ).toBeUndefined();

    expect(
      claim({
        schedule: { countFrom: now + 60_000, next: 0 },
        now,
        intervalMs: DEFAULT_MS,
        self: makeSession({ id: 's1', focus: 'focused', lastSeenAt: now }),
        others: [],
      }),
    ).toBeUndefined();
  });
});

describe('repairFutureStart', () => {
  test('restarts countdown from now and keeps rotation when countFrom is in the future', () => {
    const now = 10_000_000;
    expect(
      repairFutureStart({
        schedule: { countFrom: now + 1, next: 9 },
        now,
      }),
    ).toEqual({ countFrom: now, next: 9 });
  });

  test('leaves schedule alone when countFrom is now or in the past', () => {
    const now = 10_000_000;
    expect(
      repairFutureStart({
        schedule: { countFrom: now, next: 9 },
        now,
      }),
    ).toBeUndefined();
    expect(
      repairFutureStart({
        schedule: { countFrom: now - 5_000, next: 9 },
        now,
      }),
    ).toBeUndefined();
  });
});
