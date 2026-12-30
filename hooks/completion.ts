import { activityAt, activityById, formatRemaining } from './reminder';
import type { Schedule } from './schedule';
import type { CompletionOutcome } from './website';

export const DONE_WINDOW_MS = 5 * 60_000;
export const EXPIRY_MS = 24 * 60 * 60_000;
export const RETRY_INTERVAL_MS = 60_000;

export type ExerciseState = 'finished' | 'waiting' | 'recorded' | 'dropped';
export type DropReason = 'expired' | 'token' | 'not_accepted';

export interface Exercise {
  id: string;
  activityId: string;
  finishedAt: number;
  state: ExerciseState;
  tokenId?: string;
  tries?: number;
  nextTryAt?: number;
  reason?: DropReason;
  /** False when a background transition still needs to be shown to the person once. */
  told?: boolean;
}

export interface MissedExercise {
  id: string;
  activityId: string;
  finishedAt: number;
}

export interface Connection {
  tokenId: string | null;
  loadedAt: number;
}

export type ReconcileResult =
  | { kind: 'none' }
  | { kind: 'finished'; exercise: Exercise }
  | { kind: 'missed'; missed: MissedExercise };

export type CommandDecision =
  | { kind: 'reply'; message: string }
  | {
      kind: 'send';
      exerciseId: string;
      activityId: string;
      tokenId: string;
      sessionMatchesToken: boolean;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isExerciseState(value: unknown): value is ExerciseState {
  return value === 'finished' || value === 'waiting' || value === 'recorded' || value === 'dropped';
}

function isDropReason(value: unknown): value is DropReason {
  return value === 'expired' || value === 'token' || value === 'not_accepted';
}

export function exerciseName(activityId: string): string {
  return activityById(activityId)?.name ?? activityId;
}

export function msgRecorded(name: string): string {
  return `Recorded: ${name}.`;
}

export function msgStillRunning(name: string, remaining: string): string {
  return `${name} is still running: ${remaining} left. Run /fitloop-done when it finishes.`;
}

export function msgTooLate(name: string): string {
  return `Not recorded: ${name} finished more than 5 minutes ago. /fitloop-done works for 5 minutes after the timer finishes.`;
}

export function msgClosedBeforeEnd(name: string): string {
  return `Not recorded: Claude Code was closed when the timer for ${name} ran out.`;
}

export function msgNothingStarted(): string {
  return 'Nothing to record yet. Press Start on a reminder, then run /fitloop-done when its timer finishes.';
}

export function msgAlreadyRecorded(name: string): string {
  return `${name} is already recorded.`;
}

export function msgAlreadySaved(name: string): string {
  return `${name} is already saved. It will be sent when FitLoop can be reached.`;
}

export function msgNotReachable(name: string): string {
  return `Saved, not yet recorded: ${name}. FitLoop can't be reached right now. It will be sent while Claude Code is open, within 24 hours.`;
}

export function msgOlderToken(name: string): string {
  return `Saved, not yet recorded: ${name}. This session has an older token. Restart Claude Code to send it.`;
}

export function msgNoToken(): string {
  return 'Not recorded. Open Today on fitloop.whitenapp.cloud, press Connect Claude Code, and give the new token to the plugin.';
}

export function msgCouldNotSave(): string {
  return "Not recorded: the plugin couldn't save it. Run /fitloop-done again.";
}

export function msgDropped(name: string, reason: DropReason | undefined): string {
  if (reason === 'expired') {
    return `Not recorded: ${name} couldn't be sent within 24 hours.`;
  }
  if (reason === 'not_accepted') {
    return `Not recorded: FitLoop doesn't know the exercise ${name}. Update the plugin.`;
  }
  return `Not recorded: ${name}. Its token was revoked or replaced.`;
}

export function parseExercises(value: unknown): Exercise[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: Exercise[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      continue;
    }
    const { id, activityId, finishedAt, state, tokenId, tries, nextTryAt, reason, told } = item;
    if (
      typeof id !== 'string' ||
      id.length === 0 ||
      typeof activityId !== 'string' ||
      activityId.length === 0 ||
      !isNumber(finishedAt) ||
      !isExerciseState(state)
    ) {
      continue;
    }
    const entry: Exercise = { id, activityId, finishedAt, state };
    if (typeof tokenId === 'string' && tokenId.length > 0) {
      entry.tokenId = tokenId;
    }
    if (isNumber(tries) && tries >= 0) {
      entry.tries = tries;
    }
    if (isNumber(nextTryAt)) {
      entry.nextTryAt = nextTryAt;
    }
    if (isDropReason(reason)) {
      entry.reason = reason;
    }
    if (typeof told === 'boolean') {
      entry.told = told;
    }
    result.push(entry);
  }
  return result;
}

export function parseConnection(value: unknown): Connection | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { tokenId, loadedAt } = value;
  if (!isNumber(loadedAt)) {
    return undefined;
  }
  if (tokenId === null) {
    return { tokenId: null, loadedAt };
  }
  if (typeof tokenId === 'string' && tokenId.length > 0) {
    return { tokenId, loadedAt };
  }
  return undefined;
}

export function parseMissedExercise(value: unknown): MissedExercise | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { id, activityId, finishedAt } = value;
  if (
    typeof id !== 'string' ||
    id.length === 0 ||
    typeof activityId !== 'string' ||
    activityId.length === 0 ||
    !isNumber(finishedAt)
  ) {
    return undefined;
  }
  return { id, activityId, finishedAt };
}

/** Returns the updated connection when this session is at least as new as the stored one. */
export function updateConnection(
  existing: Connection | undefined,
  next: Connection,
): Connection | undefined {
  if (existing === undefined) {
    return next;
  }
  if (next.loadedAt < existing.loadedAt) {
    return undefined;
  }
  if (next.loadedAt === existing.loadedAt && next.tokenId === existing.tokenId) {
    return undefined;
  }
  return next;
}

/**
 * Checks whether a started exercise in `schedule` has reached its end:
 * - If this session loaded at or before the end, it finishes the exercise.
 * - If this session loaded after the end, no session is known to have seen it finish (missed).
 */
export function reconcileSchedule(input: {
  schedule: Schedule | undefined;
  loadedAt: number;
  now: number;
  exercises: readonly Exercise[];
}): ReconcileResult {
  const { schedule, loadedAt, now, exercises } = input;
  if (
    schedule === undefined ||
    schedule.exerciseMs === undefined ||
    schedule.exerciseId === undefined
  ) {
    return { kind: 'none' };
  }
  const finishedAt = schedule.countFrom + schedule.exerciseMs;
  if (finishedAt > now) {
    return { kind: 'none' };
  }
  if (exercises.some((e) => e.id === schedule.exerciseId)) {
    return { kind: 'none' };
  }
  const activityId = activityAt(schedule.next - 1).id;
  if (loadedAt <= finishedAt) {
    return {
      kind: 'finished',
      exercise: {
        id: schedule.exerciseId,
        activityId,
        finishedAt,
        state: 'finished',
      },
    };
  }
  return {
    kind: 'missed',
    missed: {
      id: schedule.exerciseId,
      activityId,
      finishedAt,
    },
  };
}

/**
 * Appends a newly finished exercise, drops waiting exercises that expired (> 24h)
 * or whose token is no longer active, and prunes entries past 24h once nothing
 * remains to send or tell.
 */
export function maintainExercises(input: {
  exercises: readonly Exercise[];
  newlyFinished?: Exercise;
  activeTokenId: string | null;
  now: number;
}): { exercises: Exercise[]; changed: boolean } {
  const { exercises, newlyFinished, activeTokenId, now } = input;
  let changed = false;
  const next: Exercise[] = [];

  for (const entry of exercises) {
    let current = entry;
    if (current.state === 'waiting') {
      if (now - current.finishedAt > EXPIRY_MS) {
        current = {
          id: current.id,
          activityId: current.activityId,
          finishedAt: current.finishedAt,
          state: 'dropped',
          reason: 'expired',
          told: false,
        };
        changed = true;
      } else if (activeTokenId !== current.tokenId) {
        current = {
          id: current.id,
          activityId: current.activityId,
          finishedAt: current.finishedAt,
          state: 'dropped',
          reason: 'token',
          told: false,
        };
        changed = true;
      }
    }
    const pastExpiry = now - current.finishedAt > EXPIRY_MS;
    if (pastExpiry && current.state !== 'waiting' && current.told !== false) {
      changed = true;
      continue;
    }
    next.push(current);
  }

  if (newlyFinished !== undefined && !next.some((e) => e.id === newlyFinished.id)) {
    next.push(newlyFinished);
    changed = true;
  }

  return { exercises: next, changed };
}

function latestExercise(exercises: readonly Exercise[]): Exercise | undefined {
  let latest: Exercise | undefined;
  for (const entry of exercises) {
    if (latest === undefined || entry.finishedAt >= latest.finishedAt) {
      latest = entry;
    }
  }
  return latest;
}

/** Implements the 6-row decision table in TRD §3.5 for `/fitloop-done`. */
export function decideCommand(input: {
  exercises: readonly Exercise[];
  schedule: Schedule | undefined;
  missed: MissedExercise | undefined;
  lastReminderAt: number | undefined;
  activeTokenId: string | null;
  sessionTokenId: string | null;
  now: number;
}): CommandDecision {
  const { exercises, schedule, missed, lastReminderAt, activeTokenId, sessionTokenId, now } = input;

  // Row 1: No token in place.
  if (activeTokenId === null) {
    return { kind: 'reply', message: msgNoToken() };
  }

  const latest = latestExercise(exercises);

  // Row 2: The latest finished exercise ended 0 to 5 minutes ago and was not sent.
  if (
    latest !== undefined &&
    latest.state === 'finished' &&
    now >= latest.finishedAt &&
    now - latest.finishedAt <= DONE_WINDOW_MS
  ) {
    return {
      kind: 'send',
      exerciseId: latest.id,
      activityId: latest.activityId,
      tokenId: activeTokenId,
      sessionMatchesToken: sessionTokenId === activeTokenId,
    };
  }

  // Row 3: A timer is running.
  if (
    schedule !== undefined &&
    schedule.exerciseMs !== undefined &&
    now >= schedule.countFrom &&
    now < schedule.countFrom + schedule.exerciseMs
  ) {
    const activity = activityAt(schedule.next - 1);
    const remaining = formatRemaining(schedule.countFrom + schedule.exerciseMs - now);
    return { kind: 'reply', message: msgStillRunning(activity.name, remaining) };
  }

  // Candidate for Row 5: a started exercise that ended with no session open.
  let missedCandidate: MissedExercise | undefined;
  if (
    schedule !== undefined &&
    schedule.exerciseMs !== undefined &&
    schedule.exerciseId !== undefined &&
    schedule.countFrom + schedule.exerciseMs <= now
  ) {
    missedCandidate = {
      id: schedule.exerciseId,
      activityId: activityAt(schedule.next - 1).id,
      finishedAt: schedule.countFrom + schedule.exerciseMs,
    };
  } else if (missed !== undefined) {
    missedCandidate = missed;
  }
  const hasActiveMissed =
    missedCandidate !== undefined &&
    !exercises.some((e) => e.id === missedCandidate.id) &&
    (lastReminderAt === undefined || lastReminderAt <= missedCandidate.finishedAt);

  // If a newer exercise was started and closed before ending after `latest`, report it (Row 5).
  if (
    hasActiveMissed &&
    missedCandidate !== undefined &&
    (latest === undefined || missedCandidate.finishedAt > latest.finishedAt)
  ) {
    return { kind: 'reply', message: msgClosedBeforeEnd(exerciseName(missedCandidate.activityId)) };
  }

  // Row 4: Latest finished exercise ended up to 5 minutes ago, or no reminder has come since.
  if (
    latest !== undefined &&
    ((now >= latest.finishedAt && now - latest.finishedAt <= DONE_WINDOW_MS) ||
      lastReminderAt === undefined ||
      lastReminderAt <= latest.finishedAt)
  ) {
    const name = exerciseName(latest.activityId);
    if (latest.state === 'recorded') {
      return { kind: 'reply', message: msgAlreadyRecorded(name) };
    }
    if (latest.state === 'waiting') {
      return { kind: 'reply', message: msgAlreadySaved(name) };
    }
    if (latest.state === 'dropped') {
      return { kind: 'reply', message: msgDropped(name, latest.reason) };
    }
    return { kind: 'reply', message: msgTooLate(name) };
  }

  // Row 5 (fallback when missed is present and Row 4 did not apply).
  if (hasActiveMissed && missedCandidate !== undefined) {
    return { kind: 'reply', message: msgClosedBeforeEnd(exerciseName(missedCandidate.activityId)) };
  }

  // Row 6: Anything else.
  return { kind: 'reply', message: msgNothingStarted() };
}

/** Transitions one `finished` exercise to `waiting`. Returns undefined if not `finished`. */
export function markWaiting(
  exercises: readonly Exercise[],
  exerciseId: string,
  tokenId: string,
  now: number,
  immediateSend: boolean,
): Exercise[] | undefined {
  let matched = false;
  const next = exercises.map((entry) => {
    if (entry.id !== exerciseId || entry.state !== 'finished') {
      return entry;
    }
    matched = true;
    return {
      id: entry.id,
      activityId: entry.activityId,
      finishedAt: entry.finishedAt,
      state: 'waiting' as const,
      tokenId,
      tries: immediateSend ? 1 : 0,
      nextTryAt: immediateSend ? now + RETRY_INTERVAL_MS : now,
    };
  });
  return matched ? next : undefined;
}

/** Picks the oldest due waiting exercise that this session's token is allowed to send. */
export function pickNextToSend(
  exercises: readonly Exercise[],
  sessionTokenId: string | null,
  activeTokenId: string | null,
  now: number,
): Exercise | undefined {
  if (sessionTokenId === null || sessionTokenId !== activeTokenId) {
    return undefined;
  }
  let oldest: Exercise | undefined;
  for (const entry of exercises) {
    if (
      entry.state !== 'waiting' ||
      entry.tokenId !== sessionTokenId ||
      now - entry.finishedAt > EXPIRY_MS ||
      (entry.nextTryAt ?? 0) > now
    ) {
      continue;
    }
    if (oldest === undefined || entry.finishedAt < oldest.finishedAt) {
      oldest = entry;
    }
  }
  return oldest;
}

/** Claims a background retry attempt by advancing `tries` and `nextTryAt` before sending. */
export function claimRetryAttempt(
  exercises: readonly Exercise[],
  exerciseId: string,
  sessionTokenId: string,
  now: number,
): Exercise[] | undefined {
  let matched = false;
  const next = exercises.map((entry) => {
    if (
      entry.id !== exerciseId ||
      entry.state !== 'waiting' ||
      entry.tokenId !== sessionTokenId ||
      now - entry.finishedAt > EXPIRY_MS ||
      (entry.nextTryAt ?? 0) > now
    ) {
      return entry;
    }
    matched = true;
    return {
      ...entry,
      tries: (entry.tries ?? 0) + 1,
      nextTryAt: now + RETRY_INTERVAL_MS,
    };
  });
  return matched ? next : undefined;
}

/** Applies the classified HTTP outcome to a waiting exercise per TRD §3.6. */
export function applySendOutcome(
  exercises: readonly Exercise[],
  exerciseId: string,
  outcome: CompletionOutcome,
  mode: 'command' | 'background',
): { exercises: Exercise[]; message: string | undefined } {
  let message: string | undefined;
  const next = exercises.map((entry) => {
    if (entry.id !== exerciseId || entry.state !== 'waiting') {
      return entry;
    }
    const name = exerciseName(entry.activityId);
    if (outcome === 'recorded') {
      message = msgRecorded(name);
      return {
        id: entry.id,
        activityId: entry.activityId,
        finishedAt: entry.finishedAt,
        state: 'recorded' as const,
        told: mode === 'command',
      };
    }
    if (outcome === 'unauthorized') {
      if (mode === 'command' && (entry.tries ?? 0) <= 1) {
        message = msgNoToken();
        return {
          id: entry.id,
          activityId: entry.activityId,
          finishedAt: entry.finishedAt,
          state: 'finished' as const,
        };
      }
      message = msgDropped(name, 'token');
      return {
        id: entry.id,
        activityId: entry.activityId,
        finishedAt: entry.finishedAt,
        state: 'dropped' as const,
        reason: 'token' as const,
        told: mode === 'command',
      };
    }
    if (outcome === 'expired') {
      message = msgDropped(name, 'expired');
      return {
        id: entry.id,
        activityId: entry.activityId,
        finishedAt: entry.finishedAt,
        state: 'dropped' as const,
        reason: 'expired' as const,
        told: mode === 'command',
      };
    }
    if (outcome === 'not_accepted') {
      message = msgDropped(name, 'not_accepted');
      return {
        id: entry.id,
        activityId: entry.activityId,
        finishedAt: entry.finishedAt,
        state: 'dropped' as const,
        reason: 'not_accepted' as const,
        told: mode === 'command',
      };
    }
    message = msgNotReachable(name);
    return entry;
  });
  return { exercises: next, message };
}

/** Marks the oldest untold background outcome as told and returns its pop-up text. */
export function takeNextNotification(
  exercises: readonly Exercise[],
): { exercises: Exercise[]; message: string } | undefined {
  let oldest: Exercise | undefined;
  for (const entry of exercises) {
    if (entry.told !== false || (entry.state !== 'recorded' && entry.state !== 'dropped')) {
      continue;
    }
    if (oldest === undefined || entry.finishedAt < oldest.finishedAt) {
      oldest = entry;
    }
  }
  if (oldest === undefined) {
    return undefined;
  }
  const name = exerciseName(oldest.activityId);
  const message =
    oldest.state === 'recorded' ? msgRecorded(name) : msgDropped(name, oldest.reason);
  const updated = exercises.map((entry) =>
    entry.id === oldest.id ? { ...entry, told: true } : entry,
  );
  return { exercises: updated, message };
}
