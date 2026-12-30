import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import {
  applySendOutcome,
  claimRetryAttempt,
  decideCommand,
  exerciseName,
  maintainExercises,
  markWaiting,
  msgCouldNotSave,
  msgOlderToken,
  parseConnection,
  parseExercises,
  parseMissedExercise,
  pickNextToSend,
  reconcileSchedule,
  takeNextNotification,
  updateConnection,
  type Exercise,
  type MissedExercise,
} from './completion';
import { activityAt, formatRemaining, HEADING, KEY_HINT, LINK } from './reminder';
import {
  asRow,
  claim,
  intervalMinutes,
  OFFER_MS,
  parseSchedule,
  repairFutureStart,
  scheduleOnJoin,
  SESSION_STALE_MS,
  snooze,
  start,
  tickRow,
  type Focus,
  type ReminderRow,
  type Schedule,
  type SessionRecord,
} from './schedule';
import {
  buildCompletionRequest,
  classifyCompletionResponse,
  parseToken,
  type HttpResponseLike,
} from './website';

type Offer = Extract<ReminderRow, { kind: 'offer' }>;

const CHECK_INTERVAL_MS = 5_000;
const HEARTBEAT_INTERVAL_MS = 15_000;
const ROW_TICK_MS = 1_000;
const MAX_CAS_ATTEMPTS = 4;

// What is on screen lives in session state, so a plugin reload keeps it.
const ROW = { plugin: 'fitloop', key: 'row' } as const;
const rowAtom = atom(ROW, null);

const SCHEDULE_KEY = 'schedule';
const INTERVAL_KEY = 'interval';
const SESSION_PREFIX = 'session:';
const EXERCISES_KEY = 'exercises';
const CONNECTION_KEY = 'connection';
const MISSED_KEY = 'missedExercise';
const LAST_REMINDER_KEY = 'lastReminderAt';

const HUMAN_PROMPT_ORIGINS = new Set<string>(['composer', 'bridge', 'sdk']);

interface RuntimeState {
  configuredIntervalMinutes: number;
  /** Validated token held only in memory, never written to store, state, logs, or messages. */
  token: string | undefined;
  tokenId: string | null;
  loadedAt: number | undefined;
  connectionSynced: boolean;
  joined: boolean;
  inFlight: boolean;
  sending: boolean;
  lastUsedAt: number | undefined;
  lastWrittenAt: number | undefined;
  lastWrittenSessionId: string | undefined;
  lastWrittenFocus: Focus | undefined;
  lastWrittenUsedAt: number | undefined;
  promptUsedPending: boolean;
  timerStarted: boolean;
  commandRegistered: boolean;
  rowTimer: Timer | undefined;
  rowShows: number;
  pressing: boolean;
}

interface StoredSessionPayload {
  focus: Focus;
  lastUsedAt: number;
  lastSeenAt: number;
  isOpen: boolean;
  loadedAt?: number;
}

interface ParsedSessionRecord extends SessionRecord {
  loadedAt?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseFocus(value: unknown): Focus {
  if (value === 'focused' || value === 'blurred' || value === 'unknown') {
    return value;
  }
  return 'unknown';
}

function parseStoredInterval(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    return value;
  }
  return undefined;
}

function parseTimestamp(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return undefined;
}

function parseSessionRecord(id: string, value: unknown): ParsedSessionRecord | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const lastUsedAt = value.lastUsedAt;
  const lastSeenAt = value.lastSeenAt;
  const isOpen = value.isOpen;
  if (
    typeof lastUsedAt !== 'number' ||
    !Number.isFinite(lastUsedAt) ||
    typeof lastSeenAt !== 'number' ||
    !Number.isFinite(lastSeenAt) ||
    typeof isOpen !== 'boolean'
  ) {
    return undefined;
  }
  const loadedAt = parseTimestamp(value.loadedAt);
  const record: ParsedSessionRecord = {
    id,
    focus: parseFocus(value.focus),
    lastUsedAt,
    lastSeenAt,
    isOpen,
  };
  if (loadedAt !== undefined) {
    record.loadedAt = loadedAt;
  }
  return record;
}

function showToast($: EngineInterface, message: string): void {
  try {
    $.ui.toast(message, { timeoutMs: OFFER_MS });
  } catch {
    // Toast delivery must never break reminders or commands.
  }
}

async function safeRegisterCommand($: EngineInterface, state: RuntimeState): Promise<void> {
  if (state.commandRegistered) {
    return;
  }
  state.commandRegistered = true;
  try {
    await $.command.register({
      name: 'fitloop-done',
      description: 'Record your most recently finished FitLoop exercise on the website.',
      immediate: true,
    });
  } catch {
    // If another command holds the name, reminders continue working normally.
  }
}

async function safeRecordPromptTime(
  $: EngineInterface,
  state: RuntimeState,
): Promise<void> {
  try {
    state.lastUsedAt = await $.clock.now();
    state.promptUsedPending = false;
  } catch {
    state.promptUsedPending = true;
  }
}

async function safeSaveInterval($: EngineInterface, minutes: number): Promise<void> {
  try {
    await $.store.set(INTERVAL_KEY, minutes);
  } catch {
    // Drop on store failure; subsequent checks continue.
  }
}

async function safeMarkSessionClosed(
  $: EngineInterface,
  state: RuntimeState,
  sessionId: string,
): Promise<void> {
  try {
    const now = await $.clock.now();
    const key = `${SESSION_PREFIX}${sessionId}`;
    const existing = parseSessionRecord(sessionId, await $.store.get(key));
    const payload: StoredSessionPayload = {
      focus: existing?.focus ?? state.lastWrittenFocus ?? 'unknown',
      lastUsedAt: state.lastUsedAt ?? existing?.lastUsedAt ?? now,
      lastSeenAt: now,
      isOpen: false,
    };
    const loadedAt = state.loadedAt ?? existing?.loadedAt;
    if (loadedAt !== undefined) {
      payload.loadedAt = loadedAt;
    }
    await $.store.set(key, payload);
    if (state.lastWrittenSessionId === sessionId) {
      state.lastWrittenSessionId = undefined;
    }
  } catch {
    // Drop on store failure; 15-second heartbeat timeout covers missed close writes.
  }
}

async function syncConnection(
  $: EngineInterface,
  state: RuntimeState,
  loadedAt: number,
): Promise<string | null> {
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
    const held = await $.store.get(CONNECTION_KEY, { isVersioned: true });
    const existing = parseConnection(held.value);
    if (state.connectionSynced && existing !== undefined) {
      return existing.tokenId;
    }
    const candidate = updateConnection(existing, { tokenId: state.tokenId, loadedAt });
    if (candidate === undefined) {
      state.connectionSynced = true;
      return existing?.tokenId ?? state.tokenId;
    }
    const written = await $.store.set(CONNECTION_KEY, candidate, { ifVersion: held.version });
    if (written.isSet) {
      state.connectionSynced = true;
      return candidate.tokenId;
    }
  }
  const fallback = parseConnection(await $.store.get(CONNECTION_KEY));
  return fallback?.tokenId ?? state.tokenId;
}

async function saveMissedIfNewer(
  $: EngineInterface,
  missed: MissedExercise,
): Promise<void> {
  try {
    const existing = parseMissedExercise(await $.store.get(MISSED_KEY));
    if (existing !== undefined && existing.id === missed.id) {
      return;
    }
    if (existing !== undefined && existing.finishedAt > missed.finishedAt) {
      return;
    }
    await $.store.set(MISSED_KEY, missed);
  } catch {
    // Non-fatal; schedule may still retain the ended exercise until the next write.
  }
}

async function maintainStoreExercises(
  $: EngineInterface,
  input: {
    schedule: Schedule | undefined;
    loadedAt: number;
    activeTokenId: string | null;
    now: number;
  },
): Promise<Exercise[]> {
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
    const held = await $.store.get(EXERCISES_KEY, { isVersioned: true });
    const current = parseExercises(held.value);
    const reconciled = reconcileSchedule({
      schedule: input.schedule,
      loadedAt: input.loadedAt,
      now: input.now,
      exercises: current,
    });
    if (reconciled.kind === 'missed') {
      await saveMissedIfNewer($, reconciled.missed);
    }
    const maintained = maintainExercises({
      exercises: current,
      newlyFinished: reconciled.kind === 'finished' ? reconciled.exercise : undefined,
      activeTokenId: input.activeTokenId,
      now: input.now,
    });
    if (!maintained.changed) {
      return maintained.exercises;
    }
    const written = await $.store.set(EXERCISES_KEY, maintained.exercises, {
      ifVersion: held.version,
    });
    if (written.isSet) {
      return maintained.exercises;
    }
  }
  return parseExercises(await $.store.get(EXERCISES_KEY));
}

async function deliverPendingNotifications($: EngineInterface): Promise<void> {
  for (let guard = 0; guard < 16; guard += 1) {
    const held = await $.store.get(EXERCISES_KEY, { isVersioned: true });
    const current = parseExercises(held.value);
    const next = takeNextNotification(current);
    if (next === undefined) {
      return;
    }
    const written = await $.store.set(EXERCISES_KEY, next.exercises, {
      ifVersion: held.version,
    });
    if (written.isSet) {
      showToast($, next.message);
    }
  }
}

async function postCompletion(
  $: EngineInterface,
  token: string,
  exercise: { id: string; activityId: string; finishedAt: number },
): Promise<HttpResponseLike | undefined> {
  const { url, init } = buildCompletionRequest({
    token,
    id: exercise.id,
    activityId: exercise.activityId,
    finishedAt: exercise.finishedAt,
  });
  try {
    const response = await $.http.fetch(url, init);
    return { status: response.status, ok: response.ok, text: response.text };
  } catch {
    return undefined;
  }
}

async function applyOutcomeToStore(
  $: EngineInterface,
  exerciseId: string,
  outcome: ReturnType<typeof classifyCompletionResponse>,
  mode: 'command' | 'background',
): Promise<string | undefined> {
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
    const held = await $.store.get(EXERCISES_KEY, { isVersioned: true });
    const current = parseExercises(held.value);
    const applied = applySendOutcome(current, exerciseId, outcome, mode);
    if (outcome === 'retry') {
      return applied.message;
    }
    const written = await $.store.set(EXERCISES_KEY, applied.exercises, {
      ifVersion: held.version,
    });
    if (written.isSet) {
      return applied.message;
    }
  }
  const latest = parseExercises(await $.store.get(EXERCISES_KEY));
  return applySendOutcome(latest, exerciseId, outcome, mode).message;
}

async function runBackgroundSends($: EngineInterface, state: RuntimeState): Promise<void> {
  if (state.token === undefined || state.tokenId === null) {
    return;
  }
  for (let guard = 0; guard < 16; guard += 1) {
    const now = await $.clock.now();
    const connection = parseConnection(await $.store.get(CONNECTION_KEY));
    const activeTokenId: string | null = connection !== undefined ? connection.tokenId : state.tokenId;
    if (activeTokenId !== state.tokenId) {
      return;
    }

    const held = await $.store.get(EXERCISES_KEY, { isVersioned: true });
    const current = parseExercises(held.value);
    const due = pickNextToSend(current, state.tokenId, activeTokenId, now);
    if (due === undefined) {
      return;
    }

    const claimed = claimRetryAttempt(current, due.id, state.tokenId, now);
    if (claimed === undefined) {
      return;
    }
    const written = await $.store.set(EXERCISES_KEY, claimed, { ifVersion: held.version });
    if (!written.isSet) {
      continue;
    }

    const response = await postCompletion($, state.token, due);
    const outcome = classifyCompletionResponse(response);
    await applyOutcomeToStore($, due.id, outcome, 'background');

    if (outcome !== 'retry') {
      const focusRead = await $.state.get({ plugin: 'engine', key: 'focus' });
      if (parseFocus(focusRead?.value) !== 'blurred') {
        await deliverPendingNotifications($);
      }
    }
  }
}

async function safeBackgroundSends($: EngineInterface, state: RuntimeState): Promise<void> {
  if (state.sending) {
    return;
  }
  state.sending = true;
  try {
    await runBackgroundSends($, state);
  } catch {
    // Next tick retries.
  } finally {
    state.sending = false;
  }
}

async function handleDoneCommand($: EngineInterface, state: RuntimeState): Promise<void> {
  let now: number;
  try {
    now = await $.clock.now();
  } catch {
    showToast($, msgCouldNotSave());
    return;
  }

  const loadedAt = state.loadedAt ?? now;
  state.loadedAt = loadedAt;

  let activeTokenId: string | null;
  let schedule: Schedule | undefined;
  let missed: MissedExercise | undefined;
  let lastReminderAt: number | undefined;
  let exercises: Exercise[];
  try {
    activeTokenId = await syncConnection($, state, loadedAt);
    schedule = parseSchedule(await $.store.get(SCHEDULE_KEY));
    exercises = await maintainStoreExercises($, {
      schedule,
      loadedAt,
      activeTokenId,
      now,
    });
    missed = parseMissedExercise(await $.store.get(MISSED_KEY));
    lastReminderAt = parseTimestamp(await $.store.get(LAST_REMINDER_KEY));
  } catch {
    showToast($, msgCouldNotSave());
    return;
  }

  const decision = decideCommand({
    exercises,
    schedule,
    missed,
    lastReminderAt,
    activeTokenId,
    sessionTokenId: state.tokenId,
    now,
  });

  if (decision.kind === 'reply') {
    showToast($, decision.message);
    return;
  }

  // Save as waiting before sending (D18); only one session can win the conditional write (AC-F5.3).
  let savedExercise: Exercise | undefined;
  let lostRace = false;
  try {
    for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
      const held = await $.store.get(EXERCISES_KEY, { isVersioned: true });
      const current = parseExercises(held.value);
      const target = current.find((e) => e.id === decision.exerciseId);
      if (target === undefined || target.state !== 'finished') {
        lostRace = true;
        exercises = current;
        break;
      }
      const immediateSend = decision.sessionMatchesToken && state.token !== undefined;
      const updated = markWaiting(
        current,
        decision.exerciseId,
        decision.tokenId,
        now,
        immediateSend,
      );
      if (updated === undefined) {
        lostRace = true;
        exercises = current;
        break;
      }
      const written = await $.store.set(EXERCISES_KEY, updated, { ifVersion: held.version });
      if (written.isSet) {
        savedExercise = target;
        break;
      }
    }
  } catch {
    showToast($, msgCouldNotSave());
    return;
  }

  if (lostRace) {
    const freshDecision = decideCommand({
      exercises,
      schedule,
      missed,
      lastReminderAt,
      activeTokenId,
      sessionTokenId: state.tokenId,
      now,
    });
    showToast(
      $,
      freshDecision.kind === 'reply' ? freshDecision.message : msgCouldNotSave(),
    );
    return;
  }

  if (savedExercise === undefined) {
    showToast($, msgCouldNotSave());
    return;
  }

  if (!decision.sessionMatchesToken || state.token === undefined) {
    showToast($, msgOlderToken(exerciseName(savedExercise.activityId)));
    return;
  }

  const response = await postCompletion($, state.token, savedExercise);
  const outcome = classifyCompletionResponse(response);
  let reply: string | undefined;
  try {
    reply = await applyOutcomeToStore($, savedExercise.id, outcome, 'command');
  } catch {
    reply = applySendOutcome([savedExercise], savedExercise.id, outcome, 'command').message;
  }
  if (reply !== undefined) {
    showToast($, reply);
  }
}

async function tickShownRow($: EngineInterface, state: RuntimeState): Promise<void> {
  const shows = state.rowShows;
  // Read the row before the clock: a write landing in between fails `ifVersion`,
  // so an older time is never applied to a newer row.
  const held = await $.state.get(ROW);
  const row = asRow(held.value);
  const nextRow = tickRow(row, await $.clock.now());
  if (nextRow !== row) {
    await $.state.set(ROW, nextRow, { ifVersion: held.version });
  }
  if (nextRow === null && shows === state.rowShows) {
    state.rowTimer?.cancel();
    state.rowTimer = undefined;
  }
}

async function safeTickRow($: EngineInterface, state: RuntimeState): Promise<void> {
  try {
    await tickShownRow($, state);
  } catch {
    // The next tick retries.
  }
}

/** Runs the per-second timer, which stops itself once no row is showing. */
function watchRow($: EngineInterface, state: RuntimeState): void {
  state.rowShows += 1;
  state.rowTimer ??= $.clock.every(ROW_TICK_MS, () => {
    void safeTickRow($, state);
  });
}

/** After a reload the row is still in state but its timer is gone. */
async function resumeRow($: EngineInterface, state: RuntimeState): Promise<void> {
  try {
    if (asRow(await read($, rowAtom)) !== null) {
      watchRow($, state);
      await tickShownRow($, state);
    }
  } catch {
    // The timer, if started, retries.
  }
}

function isSameOffer(row: ReminderRow | null, offer: Offer): boolean {
  return (
    row?.kind === 'offer' && row.countFrom === offer.countFrom && row.next === offer.next
  );
}

async function dismissOffer($: EngineInterface, offer: Offer): Promise<void> {
  await update($, rowAtom, (row) => (isSameOffer(asRow(row), offer) ? null : row));
}

async function applyChoice(
  $: EngineInterface,
  state: RuntimeState,
  offer: Offer,
  choice: 'start' | 'snooze',
): Promise<void> {
  if (!isSameOffer(asRow(await read($, rowAtom)), offer)) {
    return;
  }
  const now = await $.clock.now();
  const held = await $.store.get(SCHEDULE_KEY, { isVersioned: true });
  const position = offer.next - 1;
  const exerciseMs = activityAt(position).minutes * 60_000;
  const input = { schedule: parseSchedule(held.value), claimed: offer, now };
  const chosen =
    choice === 'start'
      ? start({ ...input, exerciseMs, exerciseId: crypto.randomUUID() })
      : snooze(input);
  if (chosen === undefined) {
    await dismissOffer($, offer);
    return;
  }
  const written = await $.store.set(SCHEDULE_KEY, chosen, { ifVersion: held.version });
  if (!written.isSet) {
    // Keep the row for another press, which finds out if the schedule has moved on.
    return;
  }
  if (choice === 'snooze') {
    await dismissOffer($, offer);
    return;
  }
  await update($, rowAtom, () => ({
    kind: 'countdown' as const,
    position,
    endsAt: now + exerciseMs,
    totalMs: exerciseMs,
    remainingMs: exerciseMs,
  }));
  watchRow($, state);
}

async function pressOption(
  $: EngineInterface,
  state: RuntimeState,
  offer: Offer,
  choice: 'start' | 'snooze',
): Promise<void> {
  // Set before the first await, so a second press cannot get in behind this one.
  if (state.pressing) {
    return;
  }
  state.pressing = true;
  try {
    await applyChoice($, state, offer, choice);
  } catch {
    // Store failure or lock: the row stays, so the person can press again.
  } finally {
    state.pressing = false;
  }
}

async function performCheck($: EngineInterface, state: RuntimeState): Promise<void> {
  const surfaces = await $.session.surfaces();
  if (surfaces.length === 0) {
    return;
  }

  const now = await $.clock.now();
  const sessionId = await $.session.id();
  const focusRead = await $.state.get({ plugin: 'engine', key: 'focus' });
  const focus = parseFocus(focusRead?.value);

  if (state.promptUsedPending) {
    state.lastUsedAt = now;
    state.promptUsedPending = false;
  }

  const selfKey = `${SESSION_PREFIX}${sessionId}`;
  const keys = await $.store.keys();
  const allSessions: SessionRecord[] = [];
  const expiredOtherKeys: string[] = [];
  let existingSelf: ParsedSessionRecord | undefined;
  let newestLastSeenAt: number | undefined;

  for (const key of keys) {
    if (!key.startsWith(SESSION_PREFIX)) {
      continue;
    }
    const id = key.slice(SESSION_PREFIX.length);
    const parsed = parseSessionRecord(id, await $.store.get(key));
    if (parsed === undefined) {
      if (key !== selfKey) {
        expiredOtherKeys.push(key);
      }
      continue;
    }
    allSessions.push(parsed);
    if (newestLastSeenAt === undefined || parsed.lastSeenAt > newestLastSeenAt) {
      newestLastSeenAt = parsed.lastSeenAt;
    }
    if (key === selfKey) {
      existingSelf = parsed;
    } else if (!parsed.isOpen || now - parsed.lastSeenAt > SESSION_STALE_MS) {
      expiredOtherKeys.push(key);
    }
  }

  const freshSelf =
    existingSelf !== undefined &&
    existingSelf.isOpen &&
    now - existingSelf.lastSeenAt <= SESSION_STALE_MS
      ? existingSelf
      : undefined;

  if (state.lastUsedAt === undefined) {
    state.lastUsedAt = freshSelf !== undefined ? freshSelf.lastUsedAt : now;
  }
  if (state.loadedAt === undefined) {
    state.loadedAt =
      freshSelf !== undefined && freshSelf.loadedAt !== undefined ? freshSelf.loadedAt : now;
  }

  // Reconcile finished exercises, maintain waiting entries, and notify BEFORE
  // any schedule rewrite (join, future repair, or claim) or early return.
  const activeTokenId = await syncConnection($, state, state.loadedAt);
  const preSchedule = parseSchedule(await $.store.get(SCHEDULE_KEY));
  const maintainedExercises = await maintainStoreExercises($, {
    schedule: preSchedule,
    loadedAt: state.loadedAt,
    activeTokenId,
    now,
  });

  if (focus !== 'blurred') {
    await deliverPendingNotifications($);
  }

  if (
    !state.sending &&
    state.token !== undefined &&
    pickNextToSend(maintainedExercises, state.tokenId, activeTokenId, now) !== undefined
  ) {
    void safeBackgroundSends($, state);
  }

  if (!state.joined) {
    await $.store.set(INTERVAL_KEY, state.configuredIntervalMinutes);
    const joinIntervalMs = state.configuredIntervalMinutes * 60_000;
    const rawSchedule = parseSchedule(await $.store.get(SCHEDULE_KEY));
    const joinCandidate = scheduleOnJoin({
      schedule: rawSchedule,
      lastSeenAt: newestLastSeenAt,
      now,
      intervalMs: joinIntervalMs,
    });
    if (joinCandidate !== undefined) {
      const held = await $.store.get(SCHEDULE_KEY, { isVersioned: true });
      const freshJoin = scheduleOnJoin({
        schedule: parseSchedule(held.value),
        lastSeenAt: newestLastSeenAt,
        now,
        intervalMs: joinIntervalMs,
      });
      if (freshJoin !== undefined) {
        await $.store.set(SCHEDULE_KEY, freshJoin, { ifVersion: held.version });
      }
    }
    for (const expiredKey of expiredOtherKeys) {
      await $.store.delete(expiredKey);
    }
    state.joined = true;
  }

  const needsSessionWrite =
    state.lastWrittenAt === undefined ||
    state.lastWrittenSessionId !== sessionId ||
    state.lastWrittenFocus !== focus ||
    state.lastWrittenUsedAt !== state.lastUsedAt ||
    now - state.lastWrittenAt >= HEARTBEAT_INTERVAL_MS;

  if (needsSessionWrite) {
    const payload: StoredSessionPayload = {
      focus,
      lastUsedAt: state.lastUsedAt,
      lastSeenAt: now,
      isOpen: true,
      loadedAt: state.loadedAt,
    };
    await $.store.set(selfKey, payload);
    state.lastWrittenAt = now;
    state.lastWrittenSessionId = sessionId;
    state.lastWrittenFocus = focus;
    state.lastWrittenUsedAt = state.lastUsedAt;
  }

  const storedInterval = parseStoredInterval(await $.store.get(INTERVAL_KEY));
  const activeIntervalMs = (storedInterval ?? state.configuredIntervalMinutes) * 60_000;
  const currentSchedule = parseSchedule(await $.store.get(SCHEDULE_KEY));

  if (currentSchedule === undefined) {
    const held = await $.store.get(SCHEDULE_KEY, { isVersioned: true });
    if (parseSchedule(held.value) === undefined) {
      await $.store.set(
        SCHEDULE_KEY,
        { countFrom: now, next: 0 } satisfies Schedule,
        { ifVersion: held.version },
      );
    }
    return;
  }

  if (repairFutureStart({ schedule: currentSchedule, now }) !== undefined) {
    const held = await $.store.get(SCHEDULE_KEY, { isVersioned: true });
    const freshSchedule = parseSchedule(held.value);
    if (freshSchedule !== undefined) {
      const repaired = repairFutureStart({ schedule: freshSchedule, now });
      if (repaired !== undefined) {
        await $.store.set(SCHEDULE_KEY, repaired, { ifVersion: held.version });
      }
    }
    return;
  }

  const selfRecord: SessionRecord = {
    id: sessionId,
    focus,
    lastUsedAt: state.lastUsedAt,
    lastSeenAt: now,
    isOpen: true,
  };
  const others = allSessions.filter((record) => record.id !== sessionId);

  const candidate = claim({
    schedule: currentSchedule,
    now,
    intervalMs: activeIntervalMs,
    self: selfRecord,
    others,
  });
  if (candidate === undefined) {
    return;
  }

  const held = await $.store.get(SCHEDULE_KEY, { isVersioned: true });
  const freshSchedule = parseSchedule(held.value);
  if (freshSchedule === undefined) {
    return;
  }

  const repaired = repairFutureStart({ schedule: freshSchedule, now });
  if (repaired !== undefined) {
    await $.store.set(SCHEDULE_KEY, repaired, { ifVersion: held.version });
    return;
  }

  const freshClaim = claim({
    schedule: freshSchedule,
    now,
    intervalMs: activeIntervalMs,
    self: selfRecord,
    others,
  });
  if (freshClaim === undefined) {
    return;
  }

  const written = await $.store.set(SCHEDULE_KEY, freshClaim, {
    ifVersion: held.version,
  });
  if (written.isSet) {
    try {
      await $.store.set(LAST_REMINDER_KEY, freshClaim.countFrom);
    } catch {
      // Non-fatal; reminder still shows.
    }
    const offer: Offer = {
      kind: 'offer',
      countFrom: freshClaim.countFrom,
      next: freshClaim.next,
    };
    await update($, rowAtom, () => offer);
    watchRow($, state);
  }
}

async function safeCheck($: EngineInterface, state: RuntimeState): Promise<void> {
  if (state.inFlight) {
    return;
  }
  state.inFlight = true;
  try {
    await performCheck($, state);
  } catch {
    // Drop this check; the next tick retries.
  } finally {
    state.inFlight = false;
  }
}

export const register: Register = (on, options) => {
  const parsedToken = parseToken(options.website_token);
  const state: RuntimeState = {
    configuredIntervalMinutes: intervalMinutes(options.interval_minutes),
    token: parsedToken?.token,
    tokenId: parsedToken?.tokenId ?? null,
    loadedAt: undefined,
    connectionSynced: false,
    joined: false,
    inFlight: false,
    sending: false,
    lastUsedAt: undefined,
    lastWrittenAt: undefined,
    lastWrittenSessionId: undefined,
    lastWrittenFocus: undefined,
    lastWrittenUsedAt: undefined,
    promptUsedPending: false,
    timerStarted: false,
    commandRegistered: false,
    rowTimer: undefined,
    rowShows: 0,
    pressing: false,
  };

  on('session.start', ($, e, next) => {
    if (!state.timerStarted) {
      state.timerStarted = true;
      $.clock.every(CHECK_INTERVAL_MS, () => {
        void safeCheck($, state);
      });
    }
    void safeRegisterCommand($, state);
    void safeCheck($, state);
    void resumeRow($, state);
    return next(e);
  });

  on('command.run', { command: 'fitloop-done' }, async ($) => {
    await handleDoneCommand($, state);
    return {};
  });

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const row = asRow(await read($, rowAtom));
    if (row === null || e.props.hasSurvey) {
      return next(e);
    }
    const { Box, Button, Link, Text } = $.ui.resolve(e);

    if (row.kind === 'countdown') {
      const activity = activityAt(row.position);
      return (
        <Box key="fitloop-countdown" flexDirection="column">
          <Text bold>
            {activity.name}
          </Text>
          <Text>{`${formatRemaining(row.remainingMs)} left`}</Text>
          <Text>{activity.how}</Text>
        </Box>
      );
    }

    const activity = activityAt(row.next - 1);
    return (
      <Box key="fitloop-offer" flexDirection="column">
        <Text bold>
          {HEADING}
        </Text>
        <Text>{`${activity.name} (${activity.minutes} min)`}</Text>
        <Text>{activity.how}</Text>
        <Link href={LINK} />
        <Box flexDirection="row" flexWrap="wrap" gap={2}>
          <Button
            key="start"
            label="Start"
            hotkey="1"
            variant="primary"
            onPress={() => pressOption($, state, row, 'start')}
          />
          <Button
            key="snooze"
            label="Snooze"
            hotkey="2"
            onPress={() => pressOption($, state, row, 'snooze')}
          />
          <Text dimColor>
            {KEY_HINT}
          </Text>
        </Box>
      </Box>
    );
  });

  on('state.set', { plugin: 'engine', key: 'focus' }, async ($, e, next) => {
    const result = await next(e);
    void safeCheck($, state);
    return result;
  });

  on('prompt.submit', async ($, e, next) => {
    if (e.origin === undefined || HUMAN_PROMPT_ORIGINS.has(e.origin.kind)) {
      await safeRecordPromptTime($, state);
    }
    return next(e);
  });

  on('config.set', { key: 'fitloop.interval_minutes' }, async ($, e, next) => {
    const result = await next(e);
    if (result.deny === undefined) {
      const minutes = intervalMinutes(result.value);
      state.configuredIntervalMinutes = minutes;
      await safeSaveInterval($, minutes);
    }
    return result;
  });

  on('session.end', async ($, e, next) => {
    const result = await next(e);
    await safeMarkSessionClosed($, state, e.sessionId);
    return result;
  });
};
