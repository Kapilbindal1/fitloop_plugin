import { describe, expect, test } from 'claude-code/testing';

import {
  buildCompletionRequest,
  classifyCompletionResponse,
  COMPLETIONS_PATH,
  parseToken,
  parseTokenId,
  REQUEST_TIMEOUT_MS,
  WEBSITE_API_ORIGIN,
} from './website';

const VALID_ID = '0123456789abcdef0123456789abcdef';
// 43 base64url chars containing both `_` and `-` to ensure parsing never splits on `_`.
const VALID_SECRET = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE';
const VALID_TOKEN = `flp_${VALID_ID}_${VALID_SECRET}`;

describe('website constants', () => {
  test('points only to the single FitLoop API origin with a 10-second timeout', () => {
    expect(WEBSITE_API_ORIGIN).toBe('https://fitloop-api.whitenapp.cloud');
    expect(COMPLETIONS_PATH).toBe('/v1/plugin-completions');
    expect(REQUEST_TIMEOUT_MS).toBe(10_000);
  });
});

describe('parseToken and parseTokenId', () => {
  test('parses a valid FitLoop token including underscores in the secret', () => {
    expect(parseToken(VALID_TOKEN)).toEqual({
      token: VALID_TOKEN,
      tokenId: VALID_ID,
    });
    expect(parseToken(`  ${VALID_TOKEN}\n`)).toEqual({
      token: VALID_TOKEN,
      tokenId: VALID_ID,
    });
    expect(parseTokenId(VALID_TOKEN)).toBe(VALID_ID);
  });

  test('normalizes uppercase hex token ids to lowercase', () => {
    const upperId = VALID_ID.toUpperCase();
    const token = `flp_${upperId}_${VALID_SECRET}`;
    expect(parseTokenId(token)).toBe(VALID_ID);
    expect(parseToken(token)).toEqual({ token, tokenId: VALID_ID });
  });

  test('treats missing or malformed values as no token', () => {
    const invalid: unknown[] = [
      undefined,
      null,
      42,
      {},
      '',
      '   ',
      'not-a-token',
      `flp_${VALID_ID.slice(0, 31)}_${VALID_SECRET}`, // short id
      `flp_${VALID_ID}a_${VALID_SECRET}`, // long id
      `flp_${'g'.repeat(32)}_${VALID_SECRET}`, // non-hex id
      `flp_${VALID_ID}_${VALID_SECRET.slice(0, 42)}`, // short secret
      `flp_${VALID_ID}_${VALID_SECRET}A`, // long secret
      `flp_${VALID_ID}_${'a'.repeat(42)}+`, // non-base64url char
      `xxx_${VALID_ID}_${VALID_SECRET}`, // wrong prefix
      `Bearer ${VALID_TOKEN}`,
    ];
    for (const value of invalid) {
      expect(parseToken(value)).toBeUndefined();
      expect(parseTokenId(value)).toBe(null);
    }
  });
});

describe('buildCompletionRequest', () => {
  test('builds a POST request to the fixed FitLoop endpoint with manual redirects and 10s timeout', () => {
    const finishedAt = Date.UTC(2026, 11, 30, 10, 15, 0);
    const req = buildCompletionRequest({
      token: VALID_TOKEN,
      id: 'ex-uuid-1',
      activityId: 'walk-hallway-loop-5',
      finishedAt,
    });

    expect(req.url).toBe('https://fitloop-api.whitenapp.cloud/v1/plugin-completions');
    expect(req.init).toEqual({
      method: 'POST',
      headers: {
        authorization: `Bearer ${VALID_TOKEN}`,
        'content-type': 'application/json',
        'idempotency-key': 'ex-uuid-1',
      },
      body: JSON.stringify({
        activityId: 'walk-hallway-loop-5',
        completedAt: '2026-12-30T10:15:00.000Z',
      }),
      redirect: 'manual',
      timeoutMs: 10_000,
    });
  });
});

describe('classifyCompletionResponse', () => {
  test('accepts only a 2xx response whose JSON body has recorded: true', () => {
    expect(classifyCompletionResponse({ status: 200, ok: true, text: '{"recorded":true}' })).toBe(
      'recorded',
    );
    expect(
      classifyCompletionResponse({ status: 201, ok: true, text: ' { "recorded": true } ' }),
    ).toBe('recorded');
  });

  test('treats captive portal HTML or non-confirming 2xx bodies as not confirmed (retry)', () => {
    const unconfirmed2xx = [
      '<html><body>Hotel Wi-Fi Sign In</body></html>',
      '',
      '{}',
      '{"recorded":false}',
      '{"recorded":"true"}',
      'null',
      '[]',
      'true',
    ];
    for (const text of unconfirmed2xx) {
      expect(classifyCompletionResponse({ status: 200, ok: true, text })).toBe('retry');
    }
  });

  test('treats 401 as unauthorized', () => {
    expect(classifyCompletionResponse({ status: 401, ok: false, text: '' })).toBe('unauthorized');
    expect(
      classifyCompletionResponse({
        status: 401,
        ok: false,
        text: '{"error":{"code":"unauthorized","message":"Authentication is required"}}',
      }),
    ).toBe('unauthorized');
  });

  test('treats 422 completion_too_old as expired (both enveloped and flat)', () => {
    expect(
      classifyCompletionResponse({
        status: 422,
        ok: false,
        text: '{"error":{"code":"completion_too_old","message":"Too old"}}',
      }),
    ).toBe('expired');
    expect(
      classifyCompletionResponse({
        status: 422,
        ok: false,
        text: '{"code":"completion_too_old"}',
      }),
    ).toBe('expired');
  });

  test('treats other 400 and 422 responses as not_accepted', () => {
    expect(
      classifyCompletionResponse({
        status: 400,
        ok: false,
        text: '{"error":{"code":"validation_failed","message":"Unknown activity"}}',
      }),
    ).toBe('not_accepted');
    expect(
      classifyCompletionResponse({
        status: 422,
        ok: false,
        text: '{"error":{"code":"idempotency_conflict","message":"Mismatch"}}',
      }),
    ).toBe('not_accepted');
    expect(classifyCompletionResponse({ status: 422, ok: false, text: 'not json' })).toBe(
      'not_accepted',
    );
    expect(classifyCompletionResponse({ status: 422, ok: false, text: 'null' })).toBe(
      'not_accepted',
    );
  });

  test('treats redirects, 403, 404, 429, 5xx, and network errors as retry', () => {
    for (const status of [301, 302, 307, 403, 404, 408, 429, 500, 502, 503, 504]) {
      expect(classifyCompletionResponse({ status, ok: false, text: '' })).toBe('retry');
    }
    expect(classifyCompletionResponse(undefined)).toBe('retry');
  });
});
