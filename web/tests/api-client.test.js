import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from '../src/lib/api-client.js';

/** Replaces fetch with a double answering the given response. */
function mockFetch(status, body, contentType = 'application/json') {
  const fetchMock = vi.fn(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: body === undefined ? {} : { 'Content-Type': contentType },
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('apiRequest', () => {
  it('calls the API under /api and returns the JSON body', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api.test');
    const fetchMock = mockFetch(200, { data: { status: 'ok' } });

    const result = await apiRequest('/health');

    expect(result).toEqual({ data: { status: 'ok' } });
    expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/health', expect.objectContaining({ method: 'GET' }));
  });

  it('sends a body as JSON', async () => {
    const fetchMock = mockFetch(201, { data: { id: 1 } });

    await apiRequest('/me/comparisons', { method: 'POST', body: { name: 'Test' } });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(options.body).toBe('{"name":"Test"}');
  });

  it('returns null for a response without content', async () => {
    mockFetch(204);

    expect(await apiRequest('/auth/logout', { method: 'POST' })).toBeNull();
  });

  it('throws an ApiError with the Problem Details of the response', async () => {
    mockFetch(
      400,
      {
        type: 'about:blank',
        title: 'Validation failed',
        status: 400,
        code: 'VALIDATION_ERROR',
        detail: 'Some fields are invalid.',
        errors: [{ field: 'email', message: 'Must be a valid email address.' }],
      },
      'application/problem+json',
    );

    const error = await apiRequest('/auth/register', { method: 'POST', body: {} }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Some fields are invalid.' });
    expect(error.errors).toEqual([{ field: 'email', message: 'Must be a valid email address.' }]);
  });

  it('throws an ApiError when an error response is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Bad gateway', { status: 502 })),
    );

    await expect(apiRequest('/products')).rejects.toMatchObject({ status: 502, code: 'HTTP_ERROR' });
  });
});
