import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, setAuthAccessToken, setOnUnauthorizedHandler } from './apiClient';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('apiRequest authentication refresh', () => {
  afterEach(() => {
    setAuthAccessToken(null);
    setOnUnauthorizedHandler(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('retries an unauthenticated request with a token from the backend ok envelope', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const onUnauthorized = vi.fn();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, init });

        if (url.endsWith('/api/v1/auth/refresh')) {
          return jsonResponse({ ok: true, data: { accessToken: 'refreshed-token' } });
        }

        const headers = init?.headers as Record<string, string> | undefined;
        if (!headers?.Authorization) {
          return jsonResponse(
            { ok: false, code: 'UNAUTHORIZED', message: 'Authentication token is missing.' },
            401
          );
        }

        return jsonResponse({ ok: true, data: { authenticated: true } });
      })
    );
    setOnUnauthorizedHandler(onUnauthorized);

    const result = await apiRequest<{ authenticated: boolean }>('/protected');

    expect(result.data.authenticated).toBe(true);
    expect(calls).toHaveLength(3);
    expect(calls[2].init?.headers).toMatchObject({
      Authorization: 'Bearer refreshed-token',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
