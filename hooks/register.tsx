import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import { activityAt, formatRemaining, HEADING, KEY_HINT, LINK } from './reminder';
import {
  asRow,
  claim,
  intervalMinutes,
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

type Offer = Extract<ReminderRow, { kind: 'offer' }>;

const CHECK_INTERVAL_MS = 5_000;
const HEARTBEAT_INTERVAL_MS = 15_000;
const ROW_TICK_MS = 1_000;

// What is on screen lives in session state, so a plugin reload keeps it.
const ROW = { plugin: 'fitloop', key: 'row' } as const;
const rowAtom = atom(ROW, null);

const SCHEDULE_KEY = 'schedule';
const INTERVAL_KEY = 'interval';
const SESSION_PREFIX = 'session:';

const HUMAN_PROMPT_ORIGINS = new Set<string>(['composer', 'bridge', 'sdk']);

interface RuntimeState {
  configuredIntervalMinutes: number;
  joined: boolean;
  inFlight: boolean;
  lastUsedAt: number | undefined;
  lastWrittenAt: number | undefined;
  lastWrittenSessionId: string | undefined;
  lastWrittenFocus: Focus | undefined;
  lastWrittenUsedAt: number | undefined;
  promptUsedPending: boolean;
  timerStarted: boolean;
  rowTimer: Timer | undefined;
  rowShows: number;
  pressing: boolean;
}

interface StoredSessionPayload {
  focus: Focus;
  lastUsedAt: number;
  lastSeenAt: number;
  isOpen: boolean;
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

function parseSessionRecord(id: string, value: unknown): SessionRecord | undefined {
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
  return {
    id,
    focus: parseFocus(value.focus),
    lastUsedAt,
    lastSeenAt,
    isOpen,
  };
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
    await $.store.set(key, payload);
    if (state.lastWrittenSessionId === sessionId) {
      state.lastWrittenSessionId = undefined;
    }
  } catch {
    // Drop on store failure; 15-second heartbeat timeout covers missed close writes.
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
  const chosen = choice === 'start' ? start({ ...input, exerciseMs }) : snooze(input);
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
  let existingSelf: SessionRecord | undefined;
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

  if (state.lastUsedAt === undefined) {
    if (
      existingSelf !== undefined &&
      existingSelf.isOpen &&
      now - existingSelf.lastSeenAt <= SESSION_STALE_MS
    ) {
      state.lastUsedAt = existingSelf.lastUsedAt;
    } else {
      state.lastUsedAt = now;
    }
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
  const state: RuntimeState = {
    configuredIntervalMinutes: intervalMinutes(options.interval_minutes),
    joined: false,
    inFlight: false,
    lastUsedAt: undefined,
    lastWrittenAt: undefined,
    lastWrittenSessionId: undefined,
    lastWrittenFocus: undefined,
    lastWrittenUsedAt: undefined,
    promptUsedPending: false,
    timerStarted: false,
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
    void safeCheck($, state);
    void resumeRow($, state);
    return next(e);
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
