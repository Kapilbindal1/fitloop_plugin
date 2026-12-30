import type { Focus, ReminderRow } from './schedule';

import { describe, expect, mock, test, type Engine } from 'claude-code/testing';

import { ACTIVITIES, activityAt, HEADING, KEY_HINT, LINK } from './reminder';

const MIN = 60_000;
const BASE_NOW = 1_700_000_000_000;

const BAND = {
  plugin: 'fitloop',
  surface: 'terminal',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 20,
    bodyColumns: 75,
    scroll: { offset: 0, bodyRows: 19 },
    view: {},
  },
} as const;

interface FakeStoreController {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  snapshot(): Record<string, unknown>;
  setFail(fail: boolean): void;
  setLoseScheduleClaims(lose: boolean): void;
  setLoseExerciseWrites(lose: boolean): void;
  scheduleWrites(): number;
}

function cloneJson(value: unknown): unknown {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function attachFakeStore(
  on: Parameters<typeof mock.store>[0],
  initial: Record<string, unknown> = {},
): FakeStoreController {
  const data = new Map<string, unknown>();
  const versions = new Map<string, number>();
  let fail = false;
  let loseScheduleClaims = false;
  let loseExerciseWrites = false;
  let scheduleWrites = 0;

  for (const [k, v] of Object.entries(initial)) {
    data.set(k, cloneJson(v));
    versions.set(k, 1);
  }

  on('store.keys', () => {
    if (fail) {
      return { deny: 'store locked' };
    }
    return { value: [...data.keys()] };
  });

  on('store.get', (_, e) => {
    if (fail) {
      return { deny: 'store locked' };
    }
    const raw = data.get(e.key);
    const cloned = cloneJson(raw);
    if (e.isVersioned) {
      const version = versions.get(e.key) ?? 0;
      return { value: cloned, version } as unknown as { value: unknown };
    }
    return { value: cloned };
  });

  on('store.set', (_, e) => {
    if (fail) {
      return { deny: 'store locked' };
    }
    const currentVersion = versions.get(e.key) ?? 0;
    if (e.ifVersion !== undefined) {
      if (loseScheduleClaims && e.key === 'schedule') {
        return { value: { isSet: false, version: currentVersion + 1 } };
      }
      if (loseExerciseWrites && e.key === 'exercises') {
        return { value: { isSet: false, version: currentVersion + 1 } };
      }
      if (e.ifVersion !== currentVersion) {
        return { value: { isSet: false, version: currentVersion } };
      }
      const nextVersion = currentVersion + 1;
      if (e.key === 'schedule') {
        scheduleWrites += 1;
      }
      data.set(e.key, cloneJson(e.value));
      versions.set(e.key, nextVersion);
      return { value: { isSet: true, version: nextVersion } };
    }
    const nextVersion = currentVersion + 1;
    data.set(e.key, cloneJson(e.value));
    versions.set(e.key, nextVersion);
    return { value: undefined };
  });

  on('store.delete', (_, e) => {
    if (fail) {
      return { deny: 'store locked' };
    }
    const currentVersion = versions.get(e.key) ?? 0;
    if (e.ifVersion !== undefined) {
      if (e.ifVersion !== currentVersion) {
        return { value: { isDeleted: false, version: currentVersion } };
      }
      data.delete(e.key);
      versions.set(e.key, 0);
      return { value: { isDeleted: true, version: 0 } };
    }
    data.delete(e.key);
    versions.delete(e.key);
    return { value: undefined };
  });

  return {
    get(key: string) {
      return data.get(key);
    },
    set(key: string, value: unknown) {
      data.set(key, cloneJson(value));
      versions.set(key, (versions.get(key) ?? 0) + 1);
    },
    snapshot() {
      const out: Record<string, unknown> = {};
      for (const [k, v] of data.entries()) {
        out[k] = cloneJson(v);
      }
      return out;
    },
    setFail(nextFail: boolean) {
      fail = nextFail;
    },
    setLoseScheduleClaims(lose: boolean) {
      loseScheduleClaims = lose;
    },
    setLoseExerciseWrites(lose: boolean) {
      loseExerciseWrites = lose;
    },
    scheduleWrites() {
      return scheduleWrites;
    },
  };
}

interface RecordedFetch {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  redirect?: string;
  timeoutMs?: number;
}

type FetchReply =
  | { status: number; ok: boolean; text: string; headers?: Record<string, string> }
  | { deny: string };

interface HarnessOptions {
  now?: number;
  sessionId?: string;
  focus?: Focus;
  surfaces?: readonly ('terminal' | 'desktop' | 'vscode' | 'mobile')[];
  store?: Record<string, unknown>;
  useMockStore?: boolean;
  denyCommandRegister?: boolean;
  onFetch?: (req: RecordedFetch) => FetchReply;
}

function setupHarness(
  on: Parameters<typeof mock.clock>[0],
  opts: HarnessOptions = {},
) {
  let currentSessionId = opts.sessionId ?? 'sess-1';
  let currentFocus: Focus = opts.focus ?? 'focused';
  let currentSurfaces = opts.surfaces ?? (['terminal'] as const);
  let fetchResponder: ((req: RecordedFetch) => FetchReply) | undefined = opts.onFetch;
  // Every reminder the plugin put on screen, told apart by when it was claimed.
  const offers: { countFrom: number; next: number }[] = [];
  const toasts: { text: string | undefined; timeoutMs?: number }[] = [];
  const registeredCommands: { name: string; immediate?: true }[] = [];
  const fetches: RecordedFetch[] = [];
  let rowReads = 0;
  let clockBack = 0;

  // What the plugin reads from state until it next writes: a row left by an
  // earlier load, one of the wrong shape, or state that has been emptied.
  let stateOverride: { value: unknown } | undefined;

  // mock.clock only moves forwards, so its answer is shifted to move it back.
  const shiftedOn = ((event: string, hook: (...args: unknown[]) => unknown) => {
    const shifted =
      event === 'clock.now'
        ? async (...args: unknown[]) => {
            const answer = (await hook(...args)) as { value: number };
            return { value: answer.value - clockBack };
          }
        : hook;
    return (on as unknown as (e: string, h: unknown) => unknown)(event, shifted);
  }) as unknown as typeof on;
  const clock = mock.clock(shiftedOn, { now: opts.now ?? BASE_NOW });
  const session = mock.session(on);
  let storeController: FakeStoreController | undefined;

  if (opts.useMockStore) {
    mock.store(on, opts.store);
  } else {
    storeController = attachFakeStore(on, opts.store);
  }

  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('session.end', (_, e) => ({ sessionId: e.sessionId }));
  on('session.id', () => ({ value: currentSessionId }));
  on('session.surfaces', () => ({ value: currentSurfaces }));
  on('state.get', (_, e, next) => {
    // Typed from the plugin's own contract alone, which leaves out the engine's values.
    const address = e as { plugin: string; key: string };
    if (address.plugin === 'engine' && address.key === 'focus') {
      return { value: { value: currentFocus, version: 1 } };
    }
    if (address.plugin === 'fitloop') {
      rowReads += 1;
      if (stateOverride !== undefined) {
        return { value: { value: stateOverride.value, version: 0 } };
      }
    }
    return next(e);
  });
  on('state.set', (_, e, next) => {
    const value = e.value as ReminderRow | null;
    stateOverride = undefined;
    if (e.plugin === 'fitloop' && value?.kind === 'offer') {
      offers.push({ countFrom: value.countFrom, next: value.next });
    }
    return next(e);
  });
  on('prompt.submit', (_, e) => ({ text: e.text, origin: e.origin }));
  on('config.set', (_, e) => ({ value: e.value }));
  on('command.register', (_, e) => {
    if (opts.denyCommandRegister) {
      return { deny: 'command name already taken' };
    }
    registeredCommands.push({ name: e.name, immediate: e.immediate });
    return { value: { command: e.name } };
  });
  on('ui.toast', (_, e) => {
    toasts.push({ text: e.text, timeoutMs: e.timeoutMs });
    return { value: undefined };
  });
  on('http.fetch', (_, e) => {
    const req: RecordedFetch = {
      url: e.url,
      method: e.init?.method,
      headers: e.init?.headers ? { ...e.init.headers } : undefined,
      body: e.init?.body,
      redirect: e.init?.redirect,
      timeoutMs: e.init?.timeoutMs,
    };
    fetches.push(req);
    const reply = fetchResponder?.(req) ?? { deny: 'network disabled' };
    if ('deny' in reply) {
      return reply;
    }
    return {
      value: {
        status: reply.status,
        ok: reply.ok,
        headers: reply.headers ?? {},
        text: reply.text,
      },
    };
  });

  return {
    clock,
    session,
    offers,
    toasts,
    registeredCommands,
    fetches,
    setFetchResponder(responder: ((req: RecordedFetch) => FetchReply) | undefined) {
      fetchResponder = responder;
    },
    rowReads: () => rowReads,
    overrideRow(value: unknown) {
      stateOverride = { value };
    },
    moveClockBack(ms: number) {
      clockBack += ms;
    },
    store: storeController,
    setSessionId(id: string) {
      currentSessionId = id;
    },
    setFocus(focus: Focus) {
      currentFocus = focus;
    },
    setSurfaces(surfaces: readonly ('terminal' | 'desktop' | 'vscode' | 'mobile')[]) {
      currentSurfaces = surfaces;
    },
  };
}

type Band = Awaited<ReturnType<typeof mountBand>>;

function mountBand($: Engine) {
  return $.ui.mount(BAND);
}

/** The activity the band is offering, or undefined when there is no offer. */
async function offered(ui: Band): Promise<string | undefined> {
  if ((await ui.find({ key: 'fitloop-offer' })) === undefined) {
    return undefined;
  }
  return (await ui.find({ type: 'Text', text: / min\)$/ }))?.text;
}

function offerText(position: number): string {
  const activity = activityAt(position);
  return `${activity.name} (${activity.minutes} min)`;
}

async function isBandEmpty(ui: Band): Promise<boolean> {
  return (
    (await ui.find({ key: 'fitloop-offer' })) === undefined &&
    (await ui.find({ key: 'fitloop-countdown' })) === undefined
  );
}

/** The name heading a countdown: its first line. */
async function countingDown(ui: Band): Promise<string | undefined> {
  if ((await ui.find({ key: 'fitloop-countdown' })) === undefined) {
    return undefined;
  }
  return (await ui.findAll({ type: 'Text' }))[0]?.text;
}

async function timeLeft(ui: Band): Promise<string | undefined> {
  return (await ui.find({ type: 'Text', text: / left$/ }))?.text;
}

describe('FitLoop register adapter', () => {
  test(
    'offers one reminder at 45 minutes for one minute, none before, the next activity at 90 minutes, and adds no conversation row (using mock.store)',
    { timeoutMs: 25_000 },
    async ($, on) => {
      const h = setupHarness(on, { useMockStore: true });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();
      const ui = await $.ui.mount(BAND);

      await h.clock.advance(45 * MIN - 5_000);
      expect(h.offers.length).toBe(0);
      expect(await isBandEmpty(ui)).toBe(true);
      expect(await ui.keepsBeneath()).toBe(true);

      await h.clock.advance(5_000);
      expect(h.offers.length).toBe(1);
      expect(await offered(ui)).toBe(offerText(0));

      await h.clock.advance(59_000);
      expect(await offered(ui)).toBe(offerText(0));
      await h.clock.advance(1_000);
      expect(await isBandEmpty(ui)).toBe(true);

      await h.clock.advance(44 * MIN - 5_000);
      expect(h.offers.length).toBe(1);

      await h.clock.advance(5_000);
      expect(h.offers.length).toBe(2);
      expect(await offered(ui)).toBe(offerText(1));

      expect(h.session.appended().length).toBe(0);
    },
  );

  test(
    'continues rotation and countdown from stored values',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const h = setupHarness(on, {
        useMockStore: true,
        store: {
          schedule: { countFrom: BASE_NOW - 30 * MIN, next: 4 },
          'session:older': {
            focus: 'focused',
            lastUsedAt: BASE_NOW - 20_000,
            lastSeenAt: BASE_NOW - 20_000,
            isOpen: false,
          },
        },
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      const ui = await $.ui.mount(BAND);

      await h.clock.advance(15 * MIN - 5_000);
      expect(h.offers.length).toBe(0);

      await h.clock.advance(5_000);
      expect(h.offers.length).toBe(1);
      expect(await offered(ui)).toBe(offerText(4));
    },
  );

  test(
    'shows nothing while blurred, then offers one reminder after focus returns',
    { timeoutMs: 25_000 },
    async ($, on) => {
      const h = setupHarness(on, { useMockStore: true, focus: 'blurred' });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      const ui = await $.ui.mount(BAND);

      await h.clock.advance(95 * MIN);
      expect(h.offers.length).toBe(0);
      expect(await isBandEmpty(ui)).toBe(true);

      h.setFocus('focused');
      await h.clock.advance(5_000);
      expect(h.offers.length).toBe(1);
      expect(await offered(ui)).toBe(offerText(0));

      // No second reminder right away
      await h.clock.advance(10_000);
      expect(h.offers.length).toBe(1);
    },
  );

  test(
    'shows nothing when another session wins the conditional claim write',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          schedule: { countFrom: BASE_NOW - 44 * MIN, next: 2 },
          'session:other': {
            focus: 'blurred',
            lastUsedAt: BASE_NOW - 10_000,
            lastSeenAt: BASE_NOW - 10_000,
            isOpen: true,
          },
        },
      });
      h.store!.setLoseScheduleClaims(true);

      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      await h.clock.advance(2 * MIN);
      expect(h.offers.length).toBe(0);
    },
  );

  test(
    'shows nothing when the session has no screen',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const h = setupHarness(on, { useMockStore: true, surfaces: [] });
      await $.session.start({ cwd: '/', surface: null, isInteractive: false });
      await h.clock.settle();

      await h.clock.advance(50 * MIN);
      expect(h.offers.length).toBe(0);
    },
  );

  test(
    'carries on under the new session id after /clear and keeps lastUsedAt',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const h = setupHarness(on, {
        sessionId: 'sess-1',
        focus: 'unknown',
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      await h.clock.advance(10 * MIN);
      await $.prompt.submit({
        text: 'work on task',
        origin: { kind: 'composer' },
        wait: false,
      });

      await h.clock.advance(10 * MIN);
      expect(h.offers.length).toBe(0);

      await $.session.end({
        reason: 'clear',
        sessionId: 'sess-1',
        resume: { id: 'sess-1' },
      });
      h.setSessionId('sess-2');

      await h.clock.advance(25 * MIN);
      expect(h.offers.length).toBe(1);
      expect(await offered(await $.ui.mount(BAND))).toBe(offerText(0));

      const oldRec = h.store!.get('session:sess-1') as { isOpen?: boolean } | undefined;
      const newRec = h.store!.get('session:sess-2') as
        | { isOpen?: boolean; lastUsedAt?: number }
        | undefined;
      expect(oldRec?.isOpen).toBe(false);
      expect(newRec?.isOpen).toBe(true);
      expect(newRec?.lastUsedAt).toBe(BASE_NOW + 10 * MIN);
    },
  );

  test(
    'replaces a stored countFrom in the future and shows no reminder',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          schedule: { countFrom: BASE_NOW + 30 * MIN, next: 6 },
          'session:prev': {
            focus: 'focused',
            lastUsedAt: BASE_NOW - 5_000,
            lastSeenAt: BASE_NOW - 5_000,
            isOpen: false,
          },
        },
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      expect(h.offers.length).toBe(0);
      expect(h.store!.get('schedule')).toEqual({
        countFrom: BASE_NOW,
        next: 6,
      });
    },
  );

  test(
    'follows an interval saved by another session and saves a changed config setting',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const h = setupHarness(on);
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      // Another session updates the shared interval to 2 minutes
      h.store!.set('interval', 2);

      await h.clock.advance(2 * MIN);
      expect(h.offers.length).toBe(1);
      const ui = await $.ui.mount(BAND);
      expect(await offered(ui)).toBe(offerText(0));

      // User changes config setting to 1 minute
      const cfgResult = await $.config.set({
        key: 'fitloop.interval_minutes',
        value: '1',
        previous: '45',
        provider: { plugin: 'fitloop', tier: 'user' },
        origin: { kind: 'composer' },
      });
      expect(cfgResult).toEqual({ value: '1' });
      expect(h.store!.get('interval')).toBe(1);

      await h.clock.advance(1 * MIN);
      expect(h.offers.length).toBe(2);
      expect(await offered(ui)).toBe(offerText(1));
    },
  );

  test(
    'a failing store neither blocks a prompt nor stops later checks, and prompts pass through unchanged',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const h = setupHarness(on);
      h.store!.setFail(true);

      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      const promptResult = await $.prompt.submit({
        text: 'keep working',
        origin: { kind: 'composer' },
        wait: false,
      });
      expect(promptResult).toEqual({
        text: 'keep working',
        origin: { kind: 'composer' },
      });

      // Non-human prompt does not update lastUsedAt, still passes through unchanged
      const bgPromptResult = await $.prompt.submit({
        text: 'scheduled ping',
        origin: { kind: 'scheduled-trigger' },
        wait: false,
      });
      expect(bgPromptResult).toEqual({
        text: 'scheduled ping',
        origin: { kind: 'scheduled-trigger' },
      });

      // Advance while store is failing — must not throw or crash timer
      await h.clock.advance(15_000);
      expect(h.offers.length).toBe(0);

      // Store recovers
      h.store!.setFail(false);
      await h.clock.advance(5_000); // joins now (countFrom = BASE_NOW + 20_000)
      h.store!.set('interval', 1); // another session sets 1 min
      await h.clock.advance(1 * MIN);
      expect(h.offers.length).toBe(1);
      expect(h.session.appended().length).toBe(0);
    },
  );

  test(
    'respects initial userConfig interval_minutes option and cleans up expired other sessions on join',
    { timeoutMs: 10_000, options: { interval_minutes: '1' } },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          'session:expired-other': {
            focus: 'focused',
            lastUsedAt: BASE_NOW - 120_000,
            lastSeenAt: BASE_NOW - 120_000,
            isOpen: true,
          },
          'session:fresh-other': {
            focus: 'blurred',
            lastUsedAt: BASE_NOW - 5_000,
            lastSeenAt: BASE_NOW - 5_000,
            isOpen: true,
          },
        },
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      expect(h.store!.get('session:expired-other')).toBeUndefined();
      expect(h.store!.get('session:fresh-other')).toBeDefined();

      await h.clock.advance(55_000);
      expect(h.offers.length).toBe(0);

      await h.clock.advance(5_000);
      expect(h.offers.length).toBe(1);
      expect(await offered(await $.ui.mount(BAND))).toBe(offerText(0));
    },
  );
});

/** Starts a session whose first reminder (activity 0, 2 minutes) has just appeared. */
async function reminded($: Engine, h: ReturnType<typeof setupHarness>) {
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
  await h.clock.settle();
  const ui = await $.ui.mount(BAND);
  await h.clock.advance(45 * MIN);
  expect(await offered(ui)).toBe(offerText(0));
  return ui;
}

const CLAIMED_AT = BASE_NOW + 45 * MIN;

describe('FitLoop reminder band', () => {
  test('shows the whole reminder with Start and Snooze, without taking the keyboard', async ($, on) => {
    const h = setupHarness(on);
    await reminded($, h);
    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ ...BAND, surface });
      const activity = ACTIVITIES[0]!;
      const lines = await ui.findAll({ type: 'Text' });
      expect(lines.slice(0, 3).map((line) => line.text)).toEqual([HEADING, offerText(0), activity.how]);
      // Text wraps unless told otherwise; nothing here may truncate.
      expect(lines.every((line) => line.props.wrap === undefined)).toBe(true);
      const link = await ui.find({ type: 'Link' });
      expect(link?.props.href).toBe(LINK);
      expect(link?.text).toBe(LINK);
      const buttons = await ui.findAll({ type: 'Button' });
      expect(buttons.map((b) => b.key)).toEqual(['start', 'snooze']);
      expect(buttons.map((b) => b.props.label)).toEqual(['Start', 'Snooze']);
      expect(buttons.map((b) => b.props.hotkey)).toEqual(['1', '2']);
      expect(buttons[0]?.props.variant).toBe('primary');
      expect(buttons.some((b) => b.props.autoFocus !== undefined)).toBe(false);
      expect(lines.at(-1)?.text).toBe(KEY_HINT);
      await ui.unmount();
    }
  });

  test('yields the band to a survey', async ($, on) => {
    const h = setupHarness(on);
    await reminded($, h);
    const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true } });
    expect(await isBandEmpty(ui)).toBe(true);
    expect(await ui.keepsBeneath()).toBe(true);
  });

  test('neither chosen: the schedule stays as the claim wrote it', async ($, on) => {
    const h = setupHarness(on);
    const ui = await reminded($, h);
    const writes = h.store!.scheduleWrites();
    await h.clock.advance(MIN);
    expect(await isBandEmpty(ui)).toBe(true);
    expect(h.store!.get('schedule')).toEqual({ countFrom: CLAIMED_AT, next: 1 });
    expect(h.store!.scheduleWrites()).toBe(writes);
  });

  test('Start counts the exercise down and the next interval begins when it ends', async ($, on) => {
    const h = setupHarness(on);
    const ui = await reminded($, h);
    await h.clock.advance(20_000);
    await ui.press({ key: 'start' });
    const startedAt = CLAIMED_AT + 20_000;
    const startedSchedule = h.store!.get('schedule') as Record<string, unknown>;
    expect(startedSchedule.countFrom).toBe(startedAt);
    expect(startedSchedule.next).toBe(1);
    expect(startedSchedule.exerciseMs).toBe(2 * MIN);
    expect(typeof startedSchedule.exerciseId).toBe('string');
    expect((startedSchedule.exerciseId as string).length).toBeGreaterThan(0);
    expect(h.fetches.length).toBe(0);
    expect(await countingDown(ui)).toBe(ACTIVITIES[0]!.name);
    expect(await ui.find({ type: 'Text', text: ACTIVITIES[0]!.how })).toBeDefined();
    expect((await ui.findAll({ type: 'Button' })).length).toBe(0);
    expect(await timeLeft(ui)).toContain('02:00');

    await h.clock.advance(1_000);
    expect(await timeLeft(ui)).toContain('01:59');
    // Past the offer's one minute the countdown is still there.
    await h.clock.advance(89_000);
    expect(await timeLeft(ui)).toContain('00:30');
    await h.clock.advance(29_000);
    expect(await timeLeft(ui)).toContain('00:01');
    await h.clock.advance(1_000);
    expect(await isBandEmpty(ui)).toBe(true);

    await h.clock.advance(45 * MIN - 5_000);
    expect(h.offers.length).toBe(1);
    await h.clock.advance(5_000);
    expect(h.offers.length).toBe(2);
    expect(await offered(ui)).toBe(offerText(1));
    expect(h.store!.get('schedule')).toEqual({ countFrom: startedAt + 47 * MIN, next: 2 });
    expect(h.session.appended().length).toBe(0);
  });

  test('Snooze removes the reminder and brings the same activity back one interval after the press', async ($, on) => {
    const h = setupHarness(on);
    const ui = await reminded($, h);
    await h.clock.advance(30_000);
    await ui.press({ key: 'snooze' });
    expect(await isBandEmpty(ui)).toBe(true);
    expect(h.store!.get('schedule')).toEqual({ countFrom: CLAIMED_AT + 30_000, next: 0 });

    await h.clock.advance(45 * MIN - 5_000);
    expect(h.offers.length).toBe(1);
    await h.clock.advance(5_000);
    expect(h.offers.length).toBe(2);
    expect(await offered(ui)).toBe(offerText(0));
    expect(h.session.appended().length).toBe(0);
  });

  for (const [key, moved] of [
    ['start', { countFrom: CLAIMED_AT + 1, next: 1 }],
    ['snooze', { countFrom: CLAIMED_AT, next: 2 }],
  ] as const) {
    test(`${key} after the schedule has moved on dismisses the row and changes nothing`, async ($, on) => {
      const h = setupHarness(on);
      const ui = await reminded($, h);
      h.store!.set('schedule', moved);
      const writes = h.store!.scheduleWrites();
      await ui.press({ key });
      expect(await isBandEmpty(ui)).toBe(true);
      expect(h.store!.get('schedule')).toEqual(moved);
      expect(h.store!.scheduleWrites()).toBe(writes);
    });
  }

  test('a store failure or lock keeps the row so the person can press again', async ($, on) => {
    const h = setupHarness(on);
    const ui = await reminded($, h);

    h.store!.setFail(true);
    await ui.press({ key: 'start' });
    expect(await offered(ui)).toBe(offerText(0));

    h.store!.setFail(false);
    h.store!.setLoseScheduleClaims(true);
    await ui.press({ key: 'snooze' });
    expect(await offered(ui)).toBe(offerText(0));
    expect(h.store!.get('schedule')).toEqual({ countFrom: CLAIMED_AT, next: 1 });

    h.store!.setLoseScheduleClaims(false);
    await ui.press({ key: 'start' });
    expect(await timeLeft(ui)).toContain('02:00');
  });

  test('a double press applies once', async ($, on) => {
    const h = setupHarness(on);
    const ui = await reminded($, h);
    const writes = h.store!.scheduleWrites();
    await Promise.all([ui.press({ key: 'start' }), ui.press({ key: 'start' })]);
    expect(h.store!.scheduleWrites()).toBe(writes + 1);
    expect(await timeLeft(ui)).toContain('02:00');
  });

  test('clears the countdown when the clock moves back', async ($, on) => {
    const h = setupHarness(on);
    const ui = await reminded($, h);
    await ui.press({ key: 'start' });
    h.moveClockBack(10 * MIN);
    await h.clock.advance(1_000);
    expect(await isBandEmpty(ui)).toBe(true);
  });

  test('runs the per-second timer only while a row is showing', async ($, on) => {
    const h = setupHarness(on);
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
    await h.clock.settle();
    let reads = h.rowReads();
    await h.clock.advance(MIN);
    expect(h.rowReads()).toBe(reads);

    await h.clock.advance(44 * MIN);
    await h.clock.advance(MIN);
    reads = h.rowReads();
    await h.clock.advance(MIN);
    expect(h.rowReads()).toBe(reads);
  });

  test('restarts the timer for a row left live by a reload', async ($, on) => {
    const h = setupHarness(on);
    h.overrideRow({
      kind: 'countdown',
      position: 1,
      endsAt: BASE_NOW + 90_000,
      totalMs: 5 * MIN,
      remainingMs: 4 * MIN,
    });
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
    await h.clock.settle();
    const ui = await $.ui.mount(BAND);
    expect(await countingDown(ui)).toBe(ACTIVITIES[1]!.name);
    expect(await timeLeft(ui)).toContain('01:30');
    await h.clock.advance(1_000);
    expect(await timeLeft(ui)).toContain('01:29');
    await h.clock.advance(89_000);
    expect(await isBandEmpty(ui)).toBe(true);
  });

  test('draws nothing from a stored value of the wrong shape, or once state is emptied', async ($, on) => {
    const h = setupHarness(on);
    const ui = await reminded($, h);
    h.overrideRow({ kind: 'offer' });
    await ui.redraw();
    expect(await isBandEmpty(ui)).toBe(true);
    h.overrideRow(undefined);
    await ui.redraw();
    expect(await isBandEmpty(ui)).toBe(true);
    await h.clock.advance(2_000);
    const reads = h.rowReads();
    await h.clock.advance(10_000);
    expect(h.rowReads()).toBe(reads);
  });

  test('waits out an exercise started in another session', async ($, on) => {
    const h = setupHarness(on, {
      store: {
        schedule: { countFrom: BASE_NOW, next: 2, exerciseMs: 5 * MIN },
        'session:other': { focus: 'blurred', lastUsedAt: BASE_NOW, lastSeenAt: BASE_NOW, isOpen: true },
      },
    });
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
    await h.clock.settle();
    await h.clock.advance(50 * MIN - 5_000);
    expect(h.offers.length).toBe(0);
    await h.clock.advance(5_000);
    expect(h.offers.length).toBe(1);
  });

  test('joining does not cut short a running exercise', { options: { interval_minutes: '1' } }, async ($, on) => {
    const schedule = { countFrom: BASE_NOW - 3 * MIN, next: 2, exerciseMs: 5 * MIN };
    const h = setupHarness(on, { store: { schedule } });
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
    await h.clock.settle();
    expect(h.store!.get('schedule')).toEqual(schedule);
  });
});

const TOKEN_A_ID = '0123456789abcdef0123456789abcdef';
const TOKEN_A_SECRET = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE';
const TOKEN_A = `flp_${TOKEN_A_ID}_${TOKEN_A_SECRET}`;

const TOKEN_B_ID = 'fedcba9876543210fedcba9876543210';
const TOKEN_B_SECRET = 'ZyXwVuTsRqPoNmLkJiHgFeDcBa9876543210_-ZyXwV';
const TOKEN_B = `flp_${TOKEN_B_ID}_${TOKEN_B_SECRET}`;

const HOUR = 60 * MIN;

async function runDone($: Engine) {
  return $.command.run({
    command: 'fitloop-done',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 80 },
  });
}

describe('FitLoop website connection and /fitloop-done', () => {
  test(
    'reminder, Start, Snooze, and a finished timer send nothing; /fitloop-done records once with exact finish time and keeps schedule and conversation untouched',
    { timeoutMs: 25_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      const h = setupHarness(on, {
        onFetch: () => ({ status: 201, ok: true, text: '{"recorded":true}' }),
      });
      const ui = await reminded($, h);
      expect(h.registeredCommands).toEqual([{ name: 'fitloop-done', immediate: true }]);
      expect(h.fetches.length).toBe(0);

      // Press Start and wait out the 2-minute countdown; nothing is sent automatically.
      await h.clock.advance(20_000);
      await ui.press({ key: 'start' });
      const startedAt = CLAIMED_AT + 20_000;
      const finishedAt = startedAt + 2 * MIN;
      expect(h.fetches.length).toBe(0);

      await h.clock.advance(1 * MIN);
      // Mid-countdown /fitloop-done reports time left and sends nothing.
      const midResult = await runDone($);
      expect(midResult).toEqual({});
      expect(h.toasts.at(-1)?.text).toBe(
        'Seated shoulder rolls is still running: 01:00 left. Run /fitloop-done when it finishes.',
      );
      expect(h.fetches.length).toBe(0);

      // Reach zero and pass a 5-second tick: still nothing sent automatically!
      await h.clock.advance(1 * MIN + 5_000);
      expect(h.fetches.length).toBe(0);

      const scheduleBefore = h.store!.get('schedule');
      const result = await runDone($);
      expect(result).toEqual({});
      expect(h.fetches.length).toBe(1);
      expect(h.fetches[0]?.url).toBe('https://fitloop-api.whitenapp.cloud/v1/plugin-completions');
      expect(h.fetches[0]?.method).toBe('POST');
      expect(h.fetches[0]?.headers?.authorization).toBe(`Bearer ${TOKEN_A}`);
      expect(h.fetches[0]?.redirect).toBe('manual');
      expect(h.fetches[0]?.timeoutMs).toBe(10_000);
      expect(JSON.parse(h.fetches[0]?.body as string)).toEqual({
        activityId: 'desk-shoulder-rolls-2',
        completedAt: new Date(finishedAt).toISOString(),
      });
      expect(h.toasts.at(-1)).toEqual({
        text: 'Recorded: Seated shoulder rolls.',
        timeoutMs: 60_000,
      });
      // Schedule and conversation are untouched.
      expect(h.store!.get('schedule')).toEqual(scheduleBefore);
      expect(h.session.appended().length).toBe(0);

      // Running /fitloop-done a second time sends nothing and says it is already recorded.
      await runDone($);
      expect(h.fetches.length).toBe(1);
      expect(h.toasts.at(-1)?.text).toBe('Seated shoulder rolls is already recorded.');

      // Secret never appears in store or toasts.
      const storeJson = JSON.stringify(h.store!.snapshot());
      expect(storeJson.includes(TOKEN_A_SECRET)).toBe(false);
      expect(storeJson.includes(TOKEN_A)).toBe(false);
      for (const toast of h.toasts) {
        expect((toast.text ?? '').includes(TOKEN_A_SECRET)).toBe(false);
      }
    },
  );

  test(
    'without a token nothing is sent and /fitloop-done points to Connect Claude Code',
    { timeoutMs: 20_000 },
    async ($, on) => {
      const h = setupHarness(on);
      const ui = await reminded($, h);
      await ui.press({ key: 'start' });
      await h.clock.advance(2 * MIN + 5_000);
      expect(h.fetches.length).toBe(0);

      await runDone($);
      expect(h.fetches.length).toBe(0);
      expect(h.toasts.at(-1)?.text).toBe(
        'Not recorded. Open Today on fitloop.whitenapp.cloud, press Connect Claude Code, and give the new token to the plugin.',
      );
    },
  );

  test(
    'snooze sends nothing and the returned reminder is a new exercise that can be recorded',
    { timeoutMs: 25_000, options: { website_token: TOKEN_A, interval_minutes: '1' } },
    async ($, on) => {
      const h = setupHarness(on, {
        onFetch: () => ({ status: 201, ok: true, text: '{"recorded":true}' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();
      const ui = await $.ui.mount(BAND);

      await h.clock.advance(1 * MIN);
      await ui.press({ key: 'snooze' });
      expect(h.fetches.length).toBe(0);

      await runDone($);
      expect(h.toasts.at(-1)?.text).toBe(
        'Nothing to record yet. Press Start on a reminder, then run /fitloop-done when its timer finishes.',
      );

      // Snoozed exercise returns 1 minute later; Start and finish it.
      await h.clock.advance(1 * MIN);
      expect(await offered(ui)).toBe(offerText(0));
      await ui.press({ key: 'start' });
      await h.clock.advance(2 * MIN + 5_000);
      await runDone($);
      expect(h.fetches.length).toBe(1);
      expect(h.toasts.at(-1)?.text).toBe('Recorded: Seated shoulder rolls.');
    },
  );

  test(
    'two concurrent /fitloop-done calls send only one request',
    { timeoutMs: 15_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          exercises: [
            {
              id: 'ex-race-1',
              activityId: 'walk-hallway-loop-5',
              finishedAt: BASE_NOW - 10_000,
              state: 'finished',
            },
          ],
        },
        onFetch: () => ({ status: 201, ok: true, text: '{"recorded":true}' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      await Promise.all([runDone($), runDone($)]);
      expect(h.fetches.length).toBe(1);
      const texts = h.toasts.map((t) => t.text);
      expect(texts).toContain('Recorded: Hallway loop.');
      expect(
        texts.some(
          (t) =>
            t === 'Hallway loop is already saved. It will be sent when FitLoop can be reached.' ||
            t === 'Hallway loop is already recorded.',
        ),
      ).toBe(true);
    },
  );

  test(
    'unreachable website saves and retries once a minute with original time and key, also after restart with two waiting exercises',
    { timeoutMs: 25_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      const finished1 = BASE_NOW - 20 * MIN;
      const finished2 = BASE_NOW - 10_000;
      const h = setupHarness(on, {
        store: {
          connection: { tokenId: TOKEN_A_ID, loadedAt: BASE_NOW - 30 * MIN },
          exercises: [
            {
              id: 'ex-saved-1',
              activityId: 'desk-shoulder-rolls-2',
              finishedAt: finished1,
              state: 'waiting',
              tokenId: TOKEN_A_ID,
              tries: 1,
              nextTryAt: BASE_NOW + 60_000,
            },
            {
              id: 'ex-saved-2',
              activityId: 'walk-hallway-loop-5',
              finishedAt: finished2,
              state: 'finished',
            },
          ],
        },
        // Website unreachable initially (simulating network failure / lost reply)
        onFetch: () => ({ deny: 'ECONNREFUSED' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      // Run /fitloop-done for ex-saved-2 while website is down -> saved, not yet recorded.
      await runDone($);
      expect(h.fetches.length).toBe(1);
      expect(h.fetches[0]?.headers?.['idempotency-key']).toBe('ex-saved-2');
      expect(h.toasts.at(-1)?.text).toBe(
        "Saved, not yet recorded: Hallway loop. FitLoop can't be reached right now. It will be sent while Claude Code is open, within 24 hours.",
      );

      // Before 1 minute passes, no retry fires.
      await h.clock.advance(55_000);
      expect(h.fetches.length).toBe(1);

      // Website comes back! At 1 minute, BOTH waiting exercises are sent oldest first with their own times & keys.
      h.setFetchResponder(() => ({ status: 201, ok: true, text: '{"recorded":true}' }));
      await h.clock.advance(5_000);
      expect(h.fetches.length).toBe(3);
      expect(h.fetches[1]?.headers?.['idempotency-key']).toBe('ex-saved-1');
      expect(JSON.parse(h.fetches[1]?.body as string)).toEqual({
        activityId: 'desk-shoulder-rolls-2',
        completedAt: new Date(finished1).toISOString(),
      });
      expect(h.fetches[2]?.headers?.['idempotency-key']).toBe('ex-saved-2');
      expect(JSON.parse(h.fetches[2]?.body as string)).toEqual({
        activityId: 'walk-hallway-loop-5',
        completedAt: new Date(finished2).toISOString(),
      });

      const texts = h.toasts.map((t) => t.text);
      expect(texts).toContain('Recorded: Seated shoulder rolls.');
      expect(texts).toContain('Recorded: Hallway loop.');

      // Once confirmed, no further requests are sent.
      await h.clock.advance(2 * MIN);
      expect(h.fetches.length).toBe(3);
    },
  );

  test(
    'drops a waiting exercise after 24 hours without sending and shows one message when not blurred',
    { timeoutMs: 20_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      const h = setupHarness(on, {
        focus: 'blurred',
        store: {
          connection: { tokenId: TOKEN_A_ID, loadedAt: BASE_NOW - 24 * HOUR },
          exercises: [
            {
              id: 'ex-exp',
              activityId: 'walk-hallway-loop-5',
              finishedAt: BASE_NOW - 24 * HOUR + 5_000,
              state: 'waiting',
              tokenId: TOKEN_A_ID,
              tries: 1,
              nextTryAt: BASE_NOW + 60_000,
            },
          ],
        },
        onFetch: () => ({ status: 201, ok: true, text: '{"recorded":true}' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      // Advance past 24 hours while blurred: dropped, zero fetches, no toast while blurred.
      await h.clock.advance(10_000);
      expect(h.fetches.length).toBe(0);
      expect(h.toasts.length).toBe(0);

      // Focus returns: shows the dropped message exactly once!
      h.setFocus('focused');
      await h.clock.advance(5_000);
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]?.text).toBe(
        "Not recorded: Hallway loop couldn't be sent within 24 hours.",
      );
      await h.clock.advance(10_000);
      expect(h.toasts.length).toBe(1);
    },
  );

  test(
    'drops a waiting exercise when a newer session replaces the token, and an older session neither sends nor drops a newer-token exercise',
    { timeoutMs: 20_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      // Case 1: This session holds TOKEN_A (older), while a newer session already wrote connection = TOKEN_B!
      const h = setupHarness(on, {
        store: {
          connection: { tokenId: TOKEN_B_ID, loadedAt: BASE_NOW + 5_000 },
          exercises: [
            {
              id: 'ex-for-b',
              activityId: 'desk-shoulder-rolls-2',
              finishedAt: BASE_NOW - 30_000,
              state: 'waiting',
              tokenId: TOKEN_B_ID,
              tries: 0,
              nextTryAt: BASE_NOW - 10_000,
            },
            {
              id: 'ex-new-fin',
              activityId: 'walk-hallway-loop-5',
              finishedAt: BASE_NOW - 5_000,
              state: 'finished',
            },
          ],
        },
        onFetch: () => ({ status: 201, ok: true, text: '{"recorded":true}' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      // Older session did NOT send ex-for-b and did NOT drop it!
      await h.clock.advance(10_000);
      expect(h.fetches.length).toBe(0);
      const exList = h.store!.get('exercises') as Array<{ id: string; state: string; tokenId?: string }>;
      expect(exList.find((e) => e.id === 'ex-for-b')?.state).toBe('waiting');

      // Running /fitloop-done in the older session saves ex-new-fin for TOKEN_B, sends nothing, and tells the user to restart.
      await runDone($);
      expect(h.fetches.length).toBe(0);
      expect(h.toasts.at(-1)?.text).toBe(
        'Saved, not yet recorded: Hallway loop. This session has an older token. Restart Claude Code to send it.',
      );
      const afterList = h.store!.get('exercises') as Array<{
        id: string;
        state: string;
        tokenId?: string;
      }>;
      expect(afterList.find((e) => e.id === 'ex-new-fin')?.state).toBe('waiting');
      expect(afterList.find((e) => e.id === 'ex-new-fin')?.tokenId).toBe(TOKEN_B_ID);
    },
  );

  test(
    'a newer session with a replacement token drops waiting exercises from the previous token and notifies once',
    { timeoutMs: 15_000, options: { website_token: TOKEN_B } },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          connection: { tokenId: TOKEN_A_ID, loadedAt: BASE_NOW - 60_000 },
          exercises: [
            {
              id: 'ex-from-a',
              activityId: 'walk-hallway-loop-5',
              finishedAt: BASE_NOW - 30_000,
              state: 'waiting',
              tokenId: TOKEN_A_ID,
              tries: 1,
              nextTryAt: BASE_NOW - 10_000,
            },
          ],
        },
        onFetch: () => ({ status: 201, ok: true, text: '{"recorded":true}' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      expect(h.fetches.length).toBe(0);
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]?.text).toBe(
        'Not recorded: Hallway loop. Its token was revoked or replaced.',
      );
    },
  );

  test(
    '401 during background retry drops the waiting exercise and never reverts to finished',
    { timeoutMs: 15_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          connection: { tokenId: TOKEN_A_ID, loadedAt: BASE_NOW - 60_000 },
          exercises: [
            {
              id: 'ex-revoked',
              activityId: 'walk-hallway-loop-5',
              finishedAt: BASE_NOW - 30_000,
              state: 'waiting',
              tokenId: TOKEN_A_ID,
              tries: 1,
              nextTryAt: BASE_NOW,
            },
          ],
        },
        onFetch: () => ({ status: 401, ok: false, text: '' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      expect(h.fetches.length).toBe(1);
      expect(h.toasts.at(-1)?.text).toBe(
        'Not recorded: Hallway loop. Its token was revoked or replaced.',
      );
      const after = h.store!.get('exercises') as Array<{ id: string; state: string; reason?: string }>;
      expect(after[0]?.state).toBe('dropped');
      expect(after[0]?.reason).toBe('token');
    },
  );

  test(
    '401 on the very first /fitloop-done try reverts to finished and points to Connect Claude Code',
    { timeoutMs: 15_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          exercises: [
            {
              id: 'ex-401-first',
              activityId: 'walk-hallway-loop-5',
              finishedAt: BASE_NOW - 10_000,
              state: 'finished',
            },
          ],
        },
        onFetch: () => ({ status: 401, ok: false, text: '' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      await runDone($);
      expect(h.fetches.length).toBe(1);
      expect(h.toasts.at(-1)?.text).toBe(
        'Not recorded. Open Today on fitloop.whitenapp.cloud, press Connect Claude Code, and give the new token to the plugin.',
      );
      const after = h.store!.get('exercises') as Array<{ id: string; state: string }>;
      expect(after[0]?.state).toBe('finished');
    },
  );

  test(
    'a failed store save during /fitloop-done sends nothing and tells the person to try again',
    { timeoutMs: 15_000, options: { website_token: TOKEN_A } },
    async ($, on) => {
      const h = setupHarness(on, {
        store: {
          exercises: [
            {
              id: 'ex-fail-save',
              activityId: 'walk-hallway-loop-5',
              finishedAt: BASE_NOW - 10_000,
              state: 'finished',
            },
          ],
        },
        onFetch: () => ({ status: 201, ok: true, text: '{"recorded":true}' }),
      });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      h.store!.setLoseExerciseWrites(true);
      await runDone($);
      expect(h.fetches.length).toBe(0);
      expect(h.toasts.at(-1)?.text).toBe(
        "Not recorded: the plugin couldn't save it. Run /fitloop-done again.",
      );
    },
  );

  test(
    'if /fitloop-done command name is already taken, reminders still work',
    { timeoutMs: 15_000, options: { interval_minutes: '1' } },
    async ($, on) => {
      const h = setupHarness(on, { denyCommandRegister: true });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();
      const ui = await $.ui.mount(BAND);

      await h.clock.advance(1 * MIN);
      expect(h.offers.length).toBe(1);
      expect(await offered(ui)).toBe(offerText(0));
    },
  );
});
