import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { bootstrapApi, createServerlessHandler } from '../src/serverless.js';

const servers: ReturnType<typeof createServer>[] = [];

/** Serves `handler` on 127.0.0.1 and returns its base URL. */
async function serve(handler: RequestListener): Promise<string> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterAll(async () => {
  await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

describe('createServerlessHandler', () => {
  it('builds the API once from the environment: migrations, then requests go to Express', async () => {
    const handler = createServerlessHandler(() => bootstrapApi({ ...process.env, DATABASE_POOL_MAX: '2' }));
    const base = await serve(handler);

    const health = await fetch(`${base}/api/health`);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ success: true, data: { status: 'ok' }, error: null });
    expect((await fetch(`${base}/api/nope`)).status).toBe(404);
  });

  it('answers the JSON 503 when the database refuses connections', async () => {
    const handler = createServerlessHandler(() =>
      bootstrapApi({ ...process.env, DATABASE_URL: 'postgres://nobody@127.0.0.1:1/skillbridge_test' }),
    );
    const base = await serve(handler);

    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('answers 503 while startup fails, and retries on the next request', async () => {
    let attempts = 0;
    const handler = createServerlessHandler(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('database is unreachable');
      return (_req, res) => {
        res.statusCode = 204;
        res.end();
      };
    });
    const base = await serve(handler);

    const failed = await fetch(`${base}/api/health`);
    expect(failed.status).toBe(503);
    expect(failed.headers.get('cache-control')).toBe('no-store');
    expect(await failed.json()).toEqual({
      success: false,
      data: null,
      error: { code: 'SERVICE_UNAVAILABLE', message: 'The service is starting up, please try again in a moment' },
    });

    expect((await fetch(`${base}/api/health`)).status).toBe(204);
    expect((await fetch(`${base}/api/health`)).status).toBe(204);
    expect(attempts).toBe(2);
  });

  it('starts once even when the first requests arrive together', async () => {
    let attempts = 0;
    const handler = createServerlessHandler(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return (_req, res) => {
        res.end('ok');
      };
    });
    const base = await serve(handler);

    const statuses = await Promise.all([1, 2, 3].map(async () => (await fetch(base)).status));
    expect(statuses).toEqual([200, 200, 200]);
    expect(attempts).toBe(1);
  });
});
