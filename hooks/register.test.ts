import type { Focus } from './schedule';

import { describe, expect, mock, test } from 'claude-code/testing';

import { reminderText } from './reminder';

const MIN = 60_000;
const BASE_NOW = 1_700_000_000_000;

interface ToastCall {
  text: string;
  timeoutMs: number | undefined;
}

interface FakeStoreController {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  setFail(fail: boolean): void;
  setLoseScheduleClaims(lose: boolean): void;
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
      if (e.ifVersion !== currentVersion) {
        return { value: { isSet: false, version: currentVersion } };
      }
      const nextVersion = currentVersion + 1;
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
    setFail(nextFail: boolean) {
      fail = nextFail;
    },
    setLoseScheduleClaims(lose: boolean) {
      loseScheduleClaims = lose;
    },
  };
}

interface HarnessOptions {
  now?: number;
  sessionId?: string;
  focus?: Focus;
  surfaces?: readonly ('terminal' | 'desktop' | 'vscode' | 'mobile')[];
  store?: Record<string, unknown>;
  useMockStore?: boolean;
}

function setupHarness(
  on: Parameters<typeof mock.clock>[0],
  opts: HarnessOptions = {},
) {
  let currentSessionId = opts.sessionId ?? 'sess-1';
  let currentFocus: Focus = opts.focus ?? 'focused';
  let currentSurfaces = opts.surfaces ?? (['terminal'] as const);
  const toasts: ToastCall[] = [];

  const clock = mock.clock(on, { now: opts.now ?? BASE_NOW });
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
  on('state.get', (_, e) => {
    if (e.plugin === 'engine' && e.key === 'focus') {
      return { value: { value: currentFocus, version: 1 } };
    }
    return { value: { value: undefined, version: 0 } };
  });
  on('ui.toast', (_, e) => {
    toasts.push({ text: e.text, timeoutMs: e.timeoutMs });
    return { value: undefined };
  });
  on('prompt.submit', (_, e) => ({ text: e.text, origin: e.origin }));
  on('config.set', (_, e) => ({ value: e.value }));

  return {
    clock,
    session,
    toasts,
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

describe('FitLoop register adapter', () => {
  test(
    'shows one toast at 45 minutes with timeoutMs 60000, none before, next activity at 90 minutes, and adds no conversation row (using mock.store)',
    { timeoutMs: 25_000 },
    async ($, on) => {
      const h = setupHarness(on, { useMockStore: true });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      await h.clock.advance(45 * MIN - 5_000);
      expect(h.toasts.length).toBe(0);

      await h.clock.advance(5_000);
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]).toEqual({
        text: reminderText(0),
        timeoutMs: 60_000,
      });

      await h.clock.advance(45 * MIN - 5_000);
      expect(h.toasts.length).toBe(1);

      await h.clock.advance(5_000);
      expect(h.toasts.length).toBe(2);
      expect(h.toasts[1]).toEqual({
        text: reminderText(1),
        timeoutMs: 60_000,
      });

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

      await h.clock.advance(15 * MIN - 5_000);
      expect(h.toasts.length).toBe(0);

      await h.clock.advance(5_000);
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]?.text).toBe(reminderText(4));
    },
  );

  test(
    'shows nothing while blurred, then shows one toast after focus returns',
    { timeoutMs: 25_000 },
    async ($, on) => {
      const h = setupHarness(on, { useMockStore: true, focus: 'blurred' });
      await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
      await h.clock.settle();

      await h.clock.advance(95 * MIN);
      expect(h.toasts.length).toBe(0);

      h.setFocus('focused');
      await h.clock.advance(5_000);
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]?.text).toBe(reminderText(0));

      // No second reminder right away
      await h.clock.advance(10_000);
      expect(h.toasts.length).toBe(1);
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
      expect(h.toasts.length).toBe(0);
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
      expect(h.toasts.length).toBe(0);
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
      expect(h.toasts.length).toBe(0);

      await $.session.end({
        reason: 'clear',
        sessionId: 'sess-1',
        resume: { id: 'sess-1' },
      });
      h.setSessionId('sess-2');

      await h.clock.advance(25 * MIN);
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]?.text).toBe(reminderText(0));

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
    'replaces a stored countFrom in the future and shows no toast',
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

      expect(h.toasts.length).toBe(0);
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
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]?.text).toBe(reminderText(0));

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
      expect(h.toasts.length).toBe(2);
      expect(h.toasts[1]?.text).toBe(reminderText(1));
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
      expect(h.toasts.length).toBe(0);

      // Store recovers
      h.store!.setFail(false);
      await h.clock.advance(5_000); // joins now (countFrom = BASE_NOW + 20_000)
      h.store!.set('interval', 1); // another session sets 1 min
      await h.clock.advance(1 * MIN);
      expect(h.toasts.length).toBe(1);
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
      expect(h.toasts.length).toBe(0);

      await h.clock.advance(5_000);
      expect(h.toasts.length).toBe(1);
      expect(h.toasts[0]?.text).toBe(reminderText(0));
    },
  );
});
