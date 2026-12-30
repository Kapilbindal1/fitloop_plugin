import type { HttpInit } from 'claude-code';

/** Single constant holding the FitLoop API address (TRD D22). */
export const WEBSITE_API_ORIGIN = 'https://fitloop-api.whitenapp.cloud';
export const COMPLETIONS_PATH = '/v1/plugin-completions';
export const REQUEST_TIMEOUT_MS = 10_000;

const TOKEN_PATTERN = /^flp_([0-9a-fA-F]{32})_([A-Za-z0-9_-]{43})$/;

export interface ParsedToken {
  token: string;
  tokenId: string;
}

export type CompletionOutcome = 'recorded' | 'unauthorized' | 'expired' | 'not_accepted' | 'retry';

export interface HttpResponseLike {
  status: number;
  ok: boolean;
  text: string;
}

/** Parses a FitLoop token without splitting on `_` (base64url secrets may contain `_`). */
export function parseToken(raw: unknown): ParsedToken | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim();
  const match = TOKEN_PATTERN.exec(trimmed);
  if (match === null) {
    return undefined;
  }
  return {
    token: trimmed,
    tokenId: match[1]!.toLowerCase(),
  };
}

/** Returns the non-secret token id, or null when missing or malformed. */
export function parseTokenId(raw: unknown): string | null {
  return parseToken(raw)?.tokenId ?? null;
}

/** Builds the POST request to record one completed exercise on FitLoop. */
export function buildCompletionRequest(input: {
  token: string;
  id: string;
  activityId: string;
  finishedAt: number;
}): { url: string; init: HttpInit } {
  return {
    url: `${WEBSITE_API_ORIGIN}${COMPLETIONS_PATH}`,
    init: {
      method: 'POST',
      headers: {
        authorization: `Bearer ${input.token}`,
        'content-type': 'application/json',
        'idempotency-key': input.id,
      },
      body: JSON.stringify({
        activityId: input.activityId,
        completedAt: new Date(input.finishedAt).toISOString(),
      }),
      redirect: 'manual',
      timeoutMs: REQUEST_TIMEOUT_MS,
    },
  };
}

function parseJsonObject(text: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Non-JSON response body (for example a captive portal HTML page).
  }
  return undefined;
}

function errorCodeOf(text: string): string | undefined {
  const parsed = parseJsonObject(text);
  if (parsed === undefined) {
    return undefined;
  }
  if (typeof parsed.code === 'string') {
    return parsed.code;
  }
  const nested = parsed.error;
  if (typeof nested === 'object' && nested !== null && !Array.isArray(nested)) {
    const nestedCode = (nested as Record<string, unknown>).code;
    if (typeof nestedCode === 'string') {
      return nestedCode;
    }
  }
  return undefined;
}

/**
 * Classifies an HTTP response (or undefined on network failure/timeout)
 * according to TRD §3.6 and D21.
 */
export function classifyCompletionResponse(
  response: HttpResponseLike | undefined,
): CompletionOutcome {
  if (response === undefined) {
    return 'retry';
  }
  if (response.ok && response.status >= 200 && response.status < 300) {
    const parsed = parseJsonObject(response.text);
    return parsed !== undefined && parsed.recorded === true ? 'recorded' : 'retry';
  }
  if (response.status === 401) {
    return 'unauthorized';
  }
  if (response.status === 422) {
    return errorCodeOf(response.text) === 'completion_too_old' ? 'expired' : 'not_accepted';
  }
  if (response.status === 400) {
    return 'not_accepted';
  }
  return 'retry';
}
