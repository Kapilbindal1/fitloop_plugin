import { describe, expect, test } from 'claude-code/testing';

import {
  asRow,
  claim,
  DEFAULT_INTERVAL_MINUTES,
  dueAt,
  intervalMinutes,
  OFFER_MS,
  parseSchedule,
  repairFutureStart,
  scheduleOnJoin,
  SESSION_STALE_MS,
  snooze,
  start,
  tickRow,
  type ReminderRow,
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

describe('parseSchedule', () => {
  test('keeps a valid exercise length and id, and reads an older value without them', () => {
    expect(parseSchedule({ countFrom: 5, next: 1 })).toEqual({ countFrom: 5, next: 1 });
    expect(parseSchedule({ countFrom: 5, next: 1, exerciseMs: 120_000 })).toEqual({
      countFrom: 5,
      next: 1,
      exerciseMs: 120_000,
    });
    expect(
      parseSchedule({ countFrom: 5, next: 1, exerciseMs: 120_000, exerciseId: 'ex-1' }),
    ).toEqual({
      countFrom: 5,
      next: 1,
      exerciseMs: 120_000,
      exerciseId: 'ex-1',
    });
  });

  test('treats an invalid exercise length or id as absent and an invalid schedule as missing', () => {
    for (const exerciseMs of ['120000', -1, 0, Number.NaN, Number.POSITIVE_INFINITY, null, {}]) {
      expect(parseSchedule({ countFrom: 5, next: 1, exerciseMs, exerciseId: 'ex-1' })).toEqual({
        countFrom: 5,
        next: 1,
      });
    }
    for (const exerciseId of ['', 42, null, {}]) {
      expect(parseSchedule({ countFrom: 5, next: 1, exerciseMs: 120_000, exerciseId })).toEqual({
        countFrom: 5,
        next: 1,
        exerciseMs: 120_000,
      });
    }
    expect(parseSchedule(undefined)).toBeUndefined();
    expect(parseSchedule([])).toBeUndefined();
    expect(parseSchedule({ countFrom: 'x', next: 1 })).toBeUndefined();
    expect(parseSchedule({ countFrom: 1, next: Number.NaN })).toBeUndefined();
  });
});

describe('dueAt', () => {
  test('is one interval after the start, plus the exercise when one was started', () => {
    expect(dueAt({ countFrom: 1_000, next: 0 }, DEFAULT_MS)).toBe(1_000 + DEFAULT_MS);
    expect(dueAt({ countFrom: 1_000, next: 0, exerciseMs: 2 * MIN }, DEFAULT_MS)).toBe(
      1_000 + 2 * MIN + DEFAULT_MS,
    );
  });

  test('makes claim wait for the exercise, and a claim drops its length', () => {
    const schedule = { countFrom: 10_000_000, next: 2, exerciseMs: 5 * MIN };
    const due = 10_000_000 + 5 * MIN + DEFAULT_MS;
    const self = makeSession({ id: 's1', lastSeenAt: due });
    expect(
      claim({ schedule, now: due - 1, intervalMs: DEFAULT_MS, self, others: [] }),
    ).toBeUndefined();
    expect(claim({ schedule, now: due, intervalMs: DEFAULT_MS, self, others: [] })).toEqual({
      countFrom: due,
      next: 3,
    });
  });
});

describe('start and snooze', () => {
  const claimed = { countFrom: 10_000_000, next: 5 };
  const now = 10_000_000 + 20_000;

  test('start counts the exercise from now, keeps the position, and includes exerciseId when given', () => {
    expect(start({ schedule: claimed, claimed, now, exerciseMs: 2 * MIN })).toEqual({
      countFrom: now,
      next: 5,
      exerciseMs: 2 * MIN,
    });
    expect(
      start({ schedule: claimed, claimed, now, exerciseMs: 2 * MIN, exerciseId: 'uuid-1' }),
    ).toEqual({
      countFrom: now,
      next: 5,
      exerciseMs: 2 * MIN,
      exerciseId: 'uuid-1',
    });
    expect(
      start({ schedule: claimed, claimed, now, exerciseMs: 2 * MIN, exerciseId: '' }),
    ).toEqual({
      countFrom: now,
      next: 5,
      exerciseMs: 2 * MIN,
    });
  });

  test('snooze counts from now and goes back to the activity just shown', () => {
    expect(snooze({ schedule: claimed, claimed, now })).toEqual({ countFrom: now, next: 4 });
  });

  test('both do nothing once the stored schedule has moved on or is gone', () => {
    const moved = [
      undefined,
      { countFrom: claimed.countFrom + 1, next: claimed.next },
      { countFrom: claimed.countFrom, next: claimed.next + 1 },
    ];
    for (const schedule of moved) {
      expect(start({ schedule, claimed, now, exerciseMs: MIN })).toBeUndefined();
      expect(snooze({ schedule, claimed, now })).toBeUndefined();
    }
  });
});

describe('scheduleOnJoin with a started exercise', () => {
  const countFrom = 10_000_000;
  const schedule = { countFrom, next: 3, exerciseMs: 5 * MIN };

  test('leaves a running exercise alone even after a closure longer than the interval', () => {
    expect(
      scheduleOnJoin({ schedule, lastSeenAt: countFrom, now: countFrom + 3 * MIN, intervalMs: MIN }),
    ).toBeUndefined();
  });

  test('restarts, without the length, once the exercise is over', () => {
    const now = countFrom + 5 * MIN;
    expect(scheduleOnJoin({ schedule, lastSeenAt: countFrom, now, intervalMs: MIN })).toEqual({
      countFrom: now,
      next: 3,
    });
  });

  test('a clock moved back drops the length', () => {
    expect(repairFutureStart({ schedule, now: countFrom - 1 })).toEqual({
      countFrom: countFrom - 1,
      next: 3,
    });
  });
});

describe('the row on screen', () => {
  const offer: ReminderRow = { kind: 'offer', countFrom: 1_000_000, next: 1 };
  const countdown: ReminderRow = {
    kind: 'countdown',
    position: 0,
    endsAt: 1_000_000 + 2 * MIN,
    totalMs: 2 * MIN,
    remainingMs: 2 * MIN,
  };

  test('asRow accepts the two shapes and nothing else', () => {
    expect(asRow(offer)).toBe(offer);
    expect(asRow(countdown)).toBe(countdown);
    for (const bad of [
      undefined,
      null,
      7,
      {},
      { kind: 'other' },
      { kind: 'offer', countFrom: '1', next: 1 },
      { kind: 'offer', countFrom: 1 },
      { ...countdown, endsAt: Number.NaN },
      { ...countdown, totalMs: undefined },
      { ...countdown, remainingMs: 'soon' },
      { ...countdown, position: null },
    ]) {
      expect(asRow(bad)).toBe(null);
    }
  });

  test('an offer lasts one minute, and goes if the clock moves back', () => {
    expect(OFFER_MS).toBe(MIN);
    expect(tickRow(offer, 1_000_000 + MIN - 1)).toBe(offer);
    expect(tickRow(offer, 1_000_000 + MIN)).toBe(null);
    expect(tickRow(offer, 999_999)).toBe(null);
    expect(tickRow(null, 5)).toBe(null);
  });

  test('a countdown takes its remaining time from the clock and ends at zero', () => {
    expect(tickRow(countdown, 1_000_000)).toBe(countdown);
    expect(tickRow(countdown, 1_000_000 + 90_000)).toEqual({ ...countdown, remainingMs: 30_000 });
    expect(tickRow(countdown, 1_000_000 + 2 * MIN)).toBe(null);
    expect(tickRow(countdown, 1_000_000 + 9 * MIN)).toBe(null);
    expect(tickRow(countdown, 999_999)).toBe(null);
  });
});
