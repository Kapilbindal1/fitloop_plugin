import { describe, expect, test } from 'claude-code/testing';

import {
  applySendOutcome,
  claimRetryAttempt,
  decideCommand,
  DONE_WINDOW_MS,
  EXPIRY_MS,
  maintainExercises,
  markWaiting,
  msgCouldNotSave,
  msgOlderToken,
  msgStillRunning,
  parseConnection,
  parseExercises,
  parseMissedExercise,
  pickNextToSend,
  reconcileSchedule,
  RETRY_INTERVAL_MS,
  takeNextNotification,
  updateConnection,
  type Connection,
  type Exercise,
  type MissedExercise,
} from './completion';
import { ACTIVITIES } from './reminder';
import { repairFutureStart, type Schedule } from './schedule';

const MIN = 60_000;
const HOUR = 60 * MIN;
const BASE = 1_700_000_000_000;
const TOKEN_A = '0123456789abcdef0123456789abcdef';
const TOKEN_B = 'fedcba9876543210fedcba9876543210';
const SECRET_FRAGMENT = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE';

function makeExercise(overrides: Partial<Exercise> = {}): Exercise {
  return {
    id: 'ex-1',
    activityId: 'walk-hallway-loop-5',
    finishedAt: BASE,
    state: 'finished',
    ...overrides,
  };
}

describe('constants', () => {
  test('uses 5 minutes, 24 hours, and 1 minute retry interval', () => {
    expect(DONE_WINDOW_MS).toBe(5 * MIN);
    expect(EXPIRY_MS).toBe(24 * HOUR);
    expect(RETRY_INTERVAL_MS).toBe(MIN);
  });
});

describe('parsers', () => {
  test('parseExercises keeps valid entries and drops invalid shapes', () => {
    const valid: Exercise[] = [
      { id: '1', activityId: 'walk-hallway-loop-5', finishedAt: BASE, state: 'finished' },
      {
        id: '2',
        activityId: 'desk-shoulder-rolls-2',
        finishedAt: BASE + 1000,
        state: 'waiting',
        tokenId: TOKEN_A,
        tries: 2,
        nextTryAt: BASE + MIN,
      },
      {
        id: '3',
        activityId: 'desk-calf-raises-5',
        finishedAt: BASE + 2000,
        state: 'recorded',
        told: false,
      },
      {
        id: '4',
        activityId: 'stretch-seated-side-2',
        finishedAt: BASE + 3000,
        state: 'dropped',
        reason: 'expired',
        told: true,
      },
    ];
    expect(parseExercises(valid)).toEqual(valid);
    expect(parseExercises(undefined)).toEqual([]);
    expect(parseExercises('bad')).toEqual([]);
    expect(
      parseExercises([
        null,
        {},
        { id: '', activityId: 'a', finishedAt: 1, state: 'finished' },
        { id: 'a', activityId: '', finishedAt: 1, state: 'finished' },
        { id: 'a', activityId: 'b', finishedAt: Number.NaN, state: 'finished' },
        { id: 'a', activityId: 'b', finishedAt: 1, state: 'unknown' },
        {
          id: 'ok',
          activityId: 'walk-hallway-loop-5',
          finishedAt: BASE,
          state: 'dropped',
          tokenId: 123,
          tries: -1,
          nextTryAt: 'x',
          reason: 'bogus',
          told: 'yes',
        },
      ]),
    ).toEqual([
      {
        id: 'ok',
        activityId: 'walk-hallway-loop-5',
        finishedAt: BASE,
        state: 'dropped',
      },
    ]);
  });

  test('parseConnection and updateConnection follow the most recently loaded session', () => {
    expect(parseConnection({ tokenId: TOKEN_A, loadedAt: BASE })).toEqual({
      tokenId: TOKEN_A,
      loadedAt: BASE,
    });
    expect(parseConnection({ tokenId: null, loadedAt: BASE })).toEqual({
      tokenId: null,
      loadedAt: BASE,
    });
    for (const bad of [
      undefined,
      null,
      [],
      { tokenId: 123, loadedAt: BASE },
      { tokenId: '', loadedAt: BASE },
      { tokenId: TOKEN_A, loadedAt: 'now' },
    ]) {
      expect(parseConnection(bad)).toBeUndefined();
    }

    const first: Connection = { tokenId: TOKEN_A, loadedAt: BASE };
    const newer: Connection = { tokenId: TOKEN_B, loadedAt: BASE + 1000 };
    const older: Connection = { tokenId: TOKEN_A, loadedAt: BASE - 1000 };

    expect(updateConnection(undefined, first)).toEqual(first);
    expect(updateConnection(first, first)).toBeUndefined();
    expect(updateConnection(first, newer)).toEqual(newer);
    expect(updateConnection(newer, older)).toBeUndefined();
    expect(updateConnection(newer, { tokenId: TOKEN_A, loadedAt: newer.loadedAt })).toEqual({
      tokenId: TOKEN_A,
      loadedAt: newer.loadedAt,
    });
  });

  test('parseMissedExercise validates shape', () => {
    const missed: MissedExercise = {
      id: 'ex-m',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE,
    };
    expect(parseMissedExercise(missed)).toEqual(missed);
    for (const bad of [
      undefined,
      null,
      [],
      { id: '', activityId: 'a', finishedAt: BASE },
      { id: 'x', activityId: '', finishedAt: BASE },
      { id: 'x', activityId: 'a', finishedAt: Number.NaN },
    ]) {
      expect(parseMissedExercise(bad)).toBeUndefined();
    }
  });
});

describe('reconcileSchedule (finishing vs missed vs clock moved back)', () => {
  // Position 3 is Hallway loop (walk-hallway-loop-5, 5 min); schedule.next is 4.
  const startedSchedule: Schedule = {
    countFrom: BASE,
    next: 4,
    exerciseMs: 5 * MIN,
    exerciseId: 'ex-hallway',
  };
  const end = BASE + 5 * MIN;

  test('finishes the exercise when a session loaded before the end sees end pass', () => {
    expect(
      reconcileSchedule({
        schedule: startedSchedule,
        loadedAt: BASE,
        now: end - 1,
        exercises: [],
      }),
    ).toEqual({ kind: 'none' });

    expect(
      reconcileSchedule({
        schedule: startedSchedule,
        loadedAt: end,
        now: end,
        exercises: [],
      }),
    ).toEqual({
      kind: 'finished',
      exercise: {
        id: 'ex-hallway',
        activityId: 'walk-hallway-loop-5',
        finishedAt: end,
        state: 'finished',
      },
    });
  });

  test('does not finish an exercise when the session opened after its timer ended (marks missed)', () => {
    expect(
      reconcileSchedule({
        schedule: startedSchedule,
        loadedAt: end + 1,
        now: end + 1000,
        exercises: [],
      }),
    ).toEqual({
      kind: 'missed',
      missed: {
        id: 'ex-hallway',
        activityId: 'walk-hallway-loop-5',
        finishedAt: end,
      },
    });
  });

  test('does nothing if already in exercises, or if schedule has no exerciseId (0.2.0)', () => {
    expect(
      reconcileSchedule({
        schedule: startedSchedule,
        loadedAt: BASE,
        now: end + 1000,
        exercises: [makeExercise({ id: 'ex-hallway', finishedAt: end })],
      }),
    ).toEqual({ kind: 'none' });

    expect(
      reconcileSchedule({
        schedule: { countFrom: BASE, next: 4, exerciseMs: 5 * MIN },
        loadedAt: BASE,
        now: end + 1000,
        exercises: [],
      }),
    ).toEqual({ kind: 'none' });

    expect(
      reconcileSchedule({
        schedule: undefined,
        loadedAt: BASE,
        now: end,
        exercises: [],
      }),
    ).toEqual({ kind: 'none' });
  });

  test('a clock moved back cancels the running exercise instead of finishing it', () => {
    const repaired = repairFutureStart({ schedule: startedSchedule, now: BASE - 10_000 });
    expect(repaired).toEqual({ countFrom: BASE - 10_000, next: 4 });
    expect(
      reconcileSchedule({
        schedule: repaired,
        loadedAt: BASE - 10_000,
        now: end + 1000,
        exercises: [],
      }),
    ).toEqual({ kind: 'none' });
  });
});

describe('maintainExercises (24-hour boundary, token changes, pruning)', () => {
  test('keeps a waiting exercise at exactly 24 hours and drops it 1ms past 24 hours', () => {
    const waiting = makeExercise({
      state: 'waiting',
      tokenId: TOKEN_A,
      tries: 1,
      nextTryAt: BASE + MIN,
    });

    const atLimit = maintainExercises({
      exercises: [waiting],
      activeTokenId: TOKEN_A,
      now: BASE + EXPIRY_MS,
    });
    expect(atLimit.changed).toBe(false);
    expect(atLimit.exercises).toEqual([waiting]);

    const pastLimit = maintainExercises({
      exercises: [waiting],
      activeTokenId: TOKEN_A,
      now: BASE + EXPIRY_MS + 1,
    });
    expect(pastLimit.changed).toBe(true);
    expect(pastLimit.exercises).toEqual([
      {
        id: 'ex-1',
        activityId: 'walk-hallway-loop-5',
        finishedAt: BASE,
        state: 'dropped',
        reason: 'expired',
        told: false,
      },
    ]);
  });

  test('drops a waiting exercise when the active token changes or is removed', () => {
    const waiting = makeExercise({ state: 'waiting', tokenId: TOKEN_A, tries: 1 });
    const replaced = maintainExercises({
      exercises: [waiting],
      activeTokenId: TOKEN_B,
      now: BASE + 2 * MIN,
    });
    expect(replaced.changed).toBe(true);
    expect(replaced.exercises[0]).toEqual({
      id: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE,
      state: 'dropped',
      reason: 'token',
      told: false,
    });

    const removed = maintainExercises({
      exercises: [waiting],
      activeTokenId: null,
      now: BASE + 2 * MIN,
    });
    expect(removed.exercises[0]?.reason).toBe('token');
    expect(removed.exercises[0]?.told).toBe(false);
  });

  test('appends a newly finished exercise once and prunes entries past 24h only once nothing is left to tell', () => {
    const finished = makeExercise({ id: 'ex-new', finishedAt: BASE + 5 * MIN });
    const oldRecordedTold = makeExercise({
      id: 'ex-old-told',
      finishedAt: BASE,
      state: 'recorded',
      told: true,
    });
    const oldRecordedUntold = makeExercise({
      id: 'ex-old-untold',
      finishedAt: BASE,
      state: 'recorded',
      told: false,
    });
    const oldFinished = makeExercise({
      id: 'ex-old-finished',
      finishedAt: BASE,
      state: 'finished',
    });

    const result = maintainExercises({
      exercises: [oldRecordedTold, oldRecordedUntold, oldFinished],
      newlyFinished: finished,
      activeTokenId: TOKEN_A,
      now: BASE + EXPIRY_MS + 1,
    });
    expect(result.changed).toBe(true);
    expect(result.exercises).toEqual([oldRecordedUntold, finished]);

    // Adding the same newlyFinished id again does not duplicate it.
    const dup = maintainExercises({
      exercises: [finished],
      newlyFinished: finished,
      activeTokenId: TOKEN_A,
      now: BASE + 6 * MIN,
    });
    expect(dup.changed).toBe(false);
    expect(dup.exercises).toEqual([finished]);
  });
});

describe('decideCommand (every row of TRD §3.5 and messages of §3.7)', () => {
  test('Row 1: no token in place', () => {
    expect(
      decideCommand({
        exercises: [makeExercise({ finishedAt: BASE })],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: undefined,
        activeTokenId: null,
        sessionTokenId: null,
        now: BASE + MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message:
        'Not recorded. Open Today on fitloop.whitenapp.cloud, press Connect Claude Code, and give the new token to the plugin.',
    });
  });

  test('Row 2: latest finished exercise 0 to 5 minutes inclusive sends (even if another timer started)', () => {
    const runningNext: Schedule = {
      countFrom: BASE + 2 * MIN,
      next: 1,
      exerciseMs: 2 * MIN,
      exerciseId: 'ex-next',
    };
    const finished = makeExercise({ id: 'ex-1', finishedAt: BASE });

    // Exactly at 0ms
    expect(
      decideCommand({
        exercises: [finished],
        schedule: runningNext,
        missed: undefined,
        lastReminderAt: BASE + 2 * MIN,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE,
      }),
    ).toEqual({
      kind: 'send',
      exerciseId: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      tokenId: TOKEN_A,
      sessionMatchesToken: true,
    });

    // Exactly at 5 minutes inclusive, even with a newer timer running (OQ-1)
    expect(
      decideCommand({
        exercises: [finished],
        schedule: runningNext,
        missed: undefined,
        lastReminderAt: BASE + 2 * MIN,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_B,
        now: BASE + DONE_WINDOW_MS,
      }),
    ).toEqual({
      kind: 'send',
      exerciseId: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      tokenId: TOKEN_A,
      sessionMatchesToken: false,
    });
  });

  test('Row 3: timer is running (with exact mm:ss time left)', () => {
    const schedule: Schedule = {
      countFrom: BASE,
      next: 4, // Hallway loop (5 min)
      exerciseMs: 5 * MIN,
      exerciseId: 'ex-run',
    };
    // 1 minute 24 seconds left = 84_000ms
    const now = BASE + 5 * MIN - 84_000;
    expect(
      decideCommand({
        exercises: [],
        schedule,
        missed: undefined,
        lastReminderAt: BASE - 10_000,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now,
      }),
    ).toEqual({
      kind: 'reply',
      message: 'Hallway loop is still running: 01:24 left. Run /fitloop-done when it finishes.',
    });
    expect(msgStillRunning('Hallway loop', '01:24')).toBe(
      'Hallway loop is still running: 01:24 left. Run /fitloop-done when it finishes.',
    );
  });

  test('Row 4: latest finished exercise by state (too late, already recorded, already saved, dropped)', () => {
    const finished = makeExercise({ finishedAt: BASE, state: 'finished' });

    // Just outside 5 minutes (5m + 1ms), no reminder since
    expect(
      decideCommand({
        exercises: [finished],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: BASE - 6 * MIN,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + DONE_WINDOW_MS + 1,
      }),
    ).toEqual({
      kind: 'reply',
      message:
        'Not recorded: Hallway loop finished more than 5 minutes ago. /fitloop-done works for 5 minutes after the timer finishes.',
    });

    // Already recorded (within 5 min, even if a newer reminder arrived)
    expect(
      decideCommand({
        exercises: [makeExercise({ finishedAt: BASE, state: 'recorded' })],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: BASE + 2 * MIN,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 3 * MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message: 'Hallway loop is already recorded.',
    });

    // Already saved
    expect(
      decideCommand({
        exercises: [makeExercise({ finishedAt: BASE, state: 'waiting', tokenId: TOKEN_A })],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: undefined,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 10 * MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message: 'Hallway loop is already saved. It will be sent when FitLoop can be reached.',
    });

    // Dropped: expired
    expect(
      decideCommand({
        exercises: [makeExercise({ finishedAt: BASE, state: 'dropped', reason: 'expired' })],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: undefined,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 10 * MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message: "Not recorded: Hallway loop couldn't be sent within 24 hours.",
    });

    // Dropped: token
    expect(
      decideCommand({
        exercises: [makeExercise({ finishedAt: BASE, state: 'dropped', reason: 'token' })],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: undefined,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 10 * MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message: 'Not recorded: Hallway loop. Its token was revoked or replaced.',
    });

    // Dropped: not_accepted
    expect(
      decideCommand({
        exercises: [makeExercise({ finishedAt: BASE, state: 'dropped', reason: 'not_accepted' })],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: undefined,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 10 * MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message: "Not recorded: FitLoop doesn't know the exercise Hallway loop. Update the plugin.",
    });
  });

  test('Row 4 falls through to Row 6 when past 5 minutes and a reminder has come since', () => {
    expect(
      decideCommand({
        exercises: [makeExercise({ finishedAt: BASE, state: 'recorded' })],
        schedule: { countFrom: BASE + 45 * MIN, next: 5 },
        missed: undefined,
        lastReminderAt: BASE + 45 * MIN,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 46 * MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message:
        'Nothing to record yet. Press Start on a reminder, then run /fitloop-done when its timer finishes.',
    });
  });

  test('Row 5: last started exercise ended with no session open (from schedule or preserved missed)', () => {
    const endedSchedule: Schedule = {
      countFrom: BASE,
      next: 4,
      exerciseMs: 5 * MIN,
      exerciseId: 'ex-missed-1',
    };
    expect(
      decideCommand({
        exercises: [],
        schedule: endedSchedule,
        missed: undefined,
        lastReminderAt: BASE - MIN,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 6 * MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message: 'Not recorded: Claude Code was closed when the timer for Hallway loop ran out.',
    });

    // Even after scheduleOnJoin cleared schedule after > 45 min closure, preserved `missed` still answers Row 5!
    expect(
      decideCommand({
        exercises: [makeExercise({ id: 'ex-earlier', finishedAt: BASE - HOUR, state: 'recorded' })],
        schedule: { countFrom: BASE + 2 * HOUR, next: 4 },
        missed: { id: 'ex-missed-1', activityId: 'walk-hallway-loop-5', finishedAt: BASE + 5 * MIN },
        lastReminderAt: BASE - MIN,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 2 * HOUR + MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message: 'Not recorded: Claude Code was closed when the timer for Hallway loop ran out.',
    });

    // Once a new reminder arrives after missed, Row 6 applies instead of Row 5
    expect(
      decideCommand({
        exercises: [],
        schedule: { countFrom: BASE + 2 * HOUR, next: 5 },
        missed: { id: 'ex-missed-1', activityId: 'walk-hallway-loop-5', finishedAt: BASE + 5 * MIN },
        lastReminderAt: BASE + 2 * HOUR,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 2 * HOUR + MIN,
      }),
    ).toEqual({
      kind: 'reply',
      message:
        'Nothing to record yet. Press Start on a reminder, then run /fitloop-done when its timer finishes.',
    });
  });

  test('Row 6: nothing started yet, and picks latest finished when multiple exercises exist', () => {
    expect(
      decideCommand({
        exercises: [],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: undefined,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE,
      }),
    ).toEqual({
      kind: 'reply',
      message:
        'Nothing to record yet. Press Start on a reminder, then run /fitloop-done when its timer finishes.',
    });

    // Latest of two finished exercises wins
    const older = makeExercise({
      id: 'ex-old',
      activityId: 'desk-shoulder-rolls-2',
      finishedAt: BASE,
      state: 'recorded',
    });
    const newer = makeExercise({
      id: 'ex-new',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE + 4 * MIN,
      state: 'finished',
    });
    expect(
      decideCommand({
        exercises: [older, newer],
        schedule: undefined,
        missed: undefined,
        lastReminderAt: undefined,
        activeTokenId: TOKEN_A,
        sessionTokenId: TOKEN_A,
        now: BASE + 5 * MIN,
      }),
    ).toEqual({
      kind: 'send',
      exerciseId: 'ex-new',
      activityId: 'walk-hallway-loop-5',
      tokenId: TOKEN_A,
      sessionMatchesToken: true,
    });
  });
});

describe('waiting, retries, outcomes, and notifications', () => {
  test('markWaiting transitions finished -> waiting once and rejects non-finished entries', () => {
    const ex = makeExercise({ id: 'ex-1', finishedAt: BASE });
    const immediate = markWaiting([ex], 'ex-1', TOKEN_A, BASE + 1000, true);
    expect(immediate).toEqual([
      {
        id: 'ex-1',
        activityId: 'walk-hallway-loop-5',
        finishedAt: BASE,
        state: 'waiting',
        tokenId: TOKEN_A,
        tries: 1,
        nextTryAt: BASE + 1000 + RETRY_INTERVAL_MS,
      },
    ]);
    // Already waiting: second call returns undefined
    expect(markWaiting(immediate!, 'ex-1', TOKEN_A, BASE + 2000, true)).toBeUndefined();

    // Deferred save from an older-token session: tries=0, nextTryAt=now so newer session picks it up promptly
    const deferred = markWaiting([ex], 'ex-1', TOKEN_B, BASE + 1000, false);
    expect(deferred).toEqual([
      {
        id: 'ex-1',
        activityId: 'walk-hallway-loop-5',
        finishedAt: BASE,
        state: 'waiting',
        tokenId: TOKEN_B,
        tries: 0,
        nextTryAt: BASE + 1000,
      },
    ]);
  });

  test('pickNextToSend picks oldest due waiting exercise only for a session holding the active token', () => {
    const e1 = makeExercise({
      id: 'ex-1',
      finishedAt: BASE + 10 * MIN,
      state: 'waiting',
      tokenId: TOKEN_A,
      tries: 1,
      nextTryAt: BASE + 11 * MIN,
    });
    const e2 = makeExercise({
      id: 'ex-2',
      finishedAt: BASE,
      state: 'waiting',
      tokenId: TOKEN_A,
      tries: 1,
      nextTryAt: BASE + MIN,
    });

    // Session holds wrong or no token
    expect(pickNextToSend([e1, e2], null, TOKEN_A, BASE + 15 * MIN)).toBeUndefined();
    expect(pickNextToSend([e1, e2], TOKEN_B, TOKEN_A, BASE + 15 * MIN)).toBeUndefined();
    // Not due yet
    expect(pickNextToSend([e1, e2], TOKEN_A, TOKEN_A, BASE + MIN - 1)).toBeUndefined();
    // Picks oldest (e2)
    expect(pickNextToSend([e1, e2], TOKEN_A, TOKEN_A, BASE + 15 * MIN)).toEqual(e2);
    // Expired past 24h is never picked
    expect(pickNextToSend([e2], TOKEN_A, TOKEN_A, BASE + EXPIRY_MS + 1)).toBeUndefined();
  });

  test('claimRetryAttempt bumps tries and pushes nextTryAt by 1 minute', () => {
    const waiting = makeExercise({
      id: 'ex-1',
      finishedAt: BASE,
      state: 'waiting',
      tokenId: TOKEN_A,
      tries: 1,
      nextTryAt: BASE + MIN,
    });
    expect(claimRetryAttempt([waiting], 'ex-1', TOKEN_A, BASE + MIN - 1)).toBeUndefined();
    expect(claimRetryAttempt([waiting], 'ex-1', TOKEN_B, BASE + MIN)).toBeUndefined();
    expect(claimRetryAttempt([waiting], 'ex-1', TOKEN_A, BASE + EXPIRY_MS + 1)).toBeUndefined();

    const claimed = claimRetryAttempt([waiting], 'ex-1', TOKEN_A, BASE + MIN);
    expect(claimed).toEqual([
      {
        ...waiting,
        tries: 2,
        nextTryAt: BASE + 2 * MIN,
      },
    ]);
  });

  test('applySendOutcome handles every outcome during command vs background', () => {
    const firstTry = makeExercise({
      id: 'ex-1',
      finishedAt: BASE,
      state: 'waiting',
      tokenId: TOKEN_A,
      tries: 1,
      nextTryAt: BASE + MIN,
    });
    const secondTry = { ...firstTry, tries: 2 };

    // Command: recorded -> told=true
    const cmdRecorded = applySendOutcome([firstTry], 'ex-1', 'recorded', 'command');
    expect(cmdRecorded.exercises[0]).toEqual({
      id: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE,
      state: 'recorded',
      told: true,
    });
    expect(cmdRecorded.message).toBe('Recorded: Hallway loop.');

    // Command: 401 on first try -> reverts to finished!
    const cmdUnauthFirst = applySendOutcome([firstTry], 'ex-1', 'unauthorized', 'command');
    expect(cmdUnauthFirst.exercises[0]).toEqual({
      id: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE,
      state: 'finished',
    });
    expect(cmdUnauthFirst.message).toBe(
      'Not recorded. Open Today on fitloop.whitenapp.cloud, press Connect Claude Code, and give the new token to the plugin.',
    );

    // Command: 401 on later try -> dropped (token), told=true
    const cmdUnauthLater = applySendOutcome([secondTry], 'ex-1', 'unauthorized', 'command');
    expect(cmdUnauthLater.exercises[0]).toEqual({
      id: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE,
      state: 'dropped',
      reason: 'token',
      told: true,
    });
    expect(cmdUnauthLater.message).toBe(
      'Not recorded: Hallway loop. Its token was revoked or replaced.',
    );

    // Command: expired -> dropped (expired), told=true
    const cmdExpired = applySendOutcome([firstTry], 'ex-1', 'expired', 'command');
    expect(cmdExpired.exercises[0]?.reason).toBe('expired');
    expect(cmdExpired.exercises[0]?.told).toBe(true);
    expect(cmdExpired.message).toBe("Not recorded: Hallway loop couldn't be sent within 24 hours.");

    // Command: not_accepted -> dropped (not_accepted), told=true
    const cmdNotAccepted = applySendOutcome([firstTry], 'ex-1', 'not_accepted', 'command');
    expect(cmdNotAccepted.exercises[0]?.reason).toBe('not_accepted');
    expect(cmdNotAccepted.exercises[0]?.told).toBe(true);
    expect(cmdNotAccepted.message).toBe(
      "Not recorded: FitLoop doesn't know the exercise Hallway loop. Update the plugin.",
    );

    // Command: retry -> stays waiting
    const cmdRetry = applySendOutcome([firstTry], 'ex-1', 'retry', 'command');
    expect(cmdRetry.exercises).toEqual([firstTry]);
    expect(cmdRetry.message).toBe(
      "Saved, not yet recorded: Hallway loop. FitLoop can't be reached right now. It will be sent while Claude Code is open, within 24 hours.",
    );

    // Background: recorded -> told=false
    const bgRecorded = applySendOutcome([secondTry], 'ex-1', 'recorded', 'background');
    expect(bgRecorded.exercises[0]).toEqual({
      id: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE,
      state: 'recorded',
      told: false,
    });

    // Background: 401 -> dropped (token), told=false (never reverts to finished!)
    const bgUnauth = applySendOutcome([firstTry], 'ex-1', 'unauthorized', 'background');
    expect(bgUnauth.exercises[0]).toEqual({
      id: 'ex-1',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE,
      state: 'dropped',
      reason: 'token',
      told: false,
    });

    // Background: expired / not_accepted / retry
    expect(applySendOutcome([secondTry], 'ex-1', 'expired', 'background').exercises[0]?.told).toBe(
      false,
    );
    expect(
      applySendOutcome([secondTry], 'ex-1', 'not_accepted', 'background').exercises[0]?.told,
    ).toBe(false);
    expect(applySendOutcome([secondTry], 'ex-1', 'retry', 'background').exercises).toEqual([
      secondTry,
    ]);
  });

  test('takeNextNotification marks oldest untold entry told=true and formats its message', () => {
    const e1 = makeExercise({
      id: 'ex-1',
      activityId: 'desk-shoulder-rolls-2',
      finishedAt: BASE,
      state: 'recorded',
      told: false,
    });
    const e2 = makeExercise({
      id: 'ex-2',
      activityId: 'walk-hallway-loop-5',
      finishedAt: BASE + MIN,
      state: 'dropped',
      reason: 'expired',
      told: false,
    });
    const first = takeNextNotification([e2, e1]);
    expect(first?.message).toBe('Recorded: Seated shoulder rolls.');
    expect(first?.exercises.find((e) => e.id === 'ex-1')?.told).toBe(true);
    expect(first?.exercises.find((e) => e.id === 'ex-2')?.told).toBe(false);

    const second = takeNextNotification(first!.exercises);
    expect(second?.message).toBe("Not recorded: Hallway loop couldn't be sent within 24 hours.");
    expect(second?.exercises.find((e) => e.id === 'ex-2')?.told).toBe(true);

    expect(takeNextNotification(second!.exercises)).toBeUndefined();
  });

  test('all messages avoid medical/weight-loss/shaming wording and never include any token', () => {
    const forbidden =
      /\b(burn|calories|weight|fat|skinny|lazy|guilt|shame|cure|treat|diagnos|prescrib|medical|disease|pain)\b/i;
    const sampleName = ACTIVITIES[3]!.name;
    const messages = [
      msgOlderToken(sampleName),
      msgCouldNotSave(),
      msgStillRunning(sampleName, '01:24'),
      applySendOutcome([makeExercise({ state: 'waiting', tries: 1 })], 'ex-1', 'recorded', 'command')
        .message,
      applySendOutcome(
        [makeExercise({ state: 'waiting', tries: 1 })],
        'ex-1',
        'unauthorized',
        'command',
      ).message,
      applySendOutcome([makeExercise({ state: 'waiting', tries: 1 })], 'ex-1', 'expired', 'command')
        .message,
      applySendOutcome(
        [makeExercise({ state: 'waiting', tries: 1 })],
        'ex-1',
        'not_accepted',
        'command',
      ).message,
      applySendOutcome([makeExercise({ state: 'waiting', tries: 1 })], 'ex-1', 'retry', 'command')
        .message,
    ];
    expect(msgOlderToken(sampleName)).toBe(
      'Saved, not yet recorded: Hallway loop. This session has an older token. Restart Claude Code to send it.',
    );
    expect(msgCouldNotSave()).toBe(
      "Not recorded: the plugin couldn't save it. Run /fitloop-done again.",
    );
    for (const msg of messages) {
      expect(msg).toBeDefined();
      expect(forbidden.test(msg!)).toBe(false);
      expect(msg!.includes(TOKEN_A)).toBe(false);
      expect(msg!.includes(SECRET_FRAGMENT)).toBe(false);
    }
  });
});
