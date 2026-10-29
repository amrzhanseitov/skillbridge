import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createDbImageStorage } from '../src/modules/avatars/db-image-storage.js';
import { createTestContext, ORIGIN, registerAgent, resetDb } from './helpers.js';

// UPLOADS_STORAGE=database (the Vercel default): images are rows in uploaded_images, served at the same /uploads URLs.
const ctx = createTestContext({ UPLOADS_STORAGE: 'database' });

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(64, 3)]);

async function storedCount(): Promise<number> {
  const { rows } = await ctx.db.query<{ count: string }>('SELECT count(*) FROM uploaded_images');
  return Number(rows[0]?.count);
}

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('database image storage', () => {
  it('stores each folder separately; remove only touches its own images', async () => {
    const avatars = createDbImageStorage(ctx.db, 'avatars');
    const logos = createDbImageStorage(ctx.db, 'logos');
    const avatar = await avatars.save(PNG, 'png');
    const logo = await logos.save(WEBP, 'webp');
    expect(avatar).toMatch(/^\/uploads\/avatars\/[0-9a-f-]{36}\.png$/);
    expect(logo).toMatch(/^\/uploads\/logos\/[0-9a-f-]{36}\.webp$/);

    await logos.remove(avatar);
    await avatars.remove(logo);
    await avatars.remove('/images/avatars/amir.png');
    await avatars.remove('/uploads/avatars/not-a-uuid.png');
    await avatars.remove(null);
    expect(await storedCount()).toBe(2);

    await avatars.remove(avatar);
    await logos.remove(logo);
    expect(await storedCount()).toBe(0);
  });
});

describe('uploads kept in the database', () => {
  it('serves an uploaded photo with its type, nosniff and a long-lived cache', async () => {
    const { agent } = await registerAgent(ctx.app);
    const res = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(PNG);
    expect(res.status).toBe(200);
    const avatarUrl: string = res.body.data.avatarUrl;
    expect(avatarUrl).toMatch(/^\/uploads\/avatars\/[0-9a-f-]{36}\.png$/);

    const served = await request(ctx.app).get(avatarUrl);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe('image/png');
    expect(served.headers['x-content-type-options']).toBe('nosniff');
    expect(served.headers['cache-control']).toContain('immutable');
    expect(Buffer.compare(served.body as Buffer, PNG)).toBe(0);
  });

  it('replacing or deleting a photo deletes the old row', async () => {
    const { agent } = await registerAgent(ctx.app);
    const first = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(PNG);
    const second = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/jpeg').send(JPEG);
    expect(second.body.data.avatarUrl).toMatch(/\.jpg$/);
    expect(await storedCount()).toBe(1);
    expect((await request(ctx.app).get(first.body.data.avatarUrl)).status).toBe(404);

    await agent.delete('/api/me/avatar').set('Origin', ORIGIN);
    expect(await storedCount()).toBe(0);
    expect((await request(ctx.app).get(second.body.data.avatarUrl)).status).toBe(404);
  });

  it('keeps company logos in the database too', async () => {
    const { agent } = await registerAgent(ctx.app, { role: 'company', companyName: 'Acme Labs' });
    const res = await agent.post('/api/company/logo').set('Origin', ORIGIN).set('Content-Type', 'image/webp').send(WEBP);
    expect(res.status).toBe(200);
    expect(res.body.data.logoUrl).toMatch(/^\/uploads\/logos\/[0-9a-f-]{36}\.webp$/);
    const served = await request(ctx.app).get(res.body.data.logoUrl);
    expect(served.headers['content-type']).toBe('image/webp');
  });

  it('answers 404 for unknown, malformed, mismatched or foreign-folder URLs', async () => {
    const { agent } = await registerAgent(ctx.app);
    const res = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(PNG);
    const avatarUrl: string = res.body.data.avatarUrl;

    expect((await request(ctx.app).get(avatarUrl.replace('.png', '.jpg'))).status).toBe(404);
    expect((await request(ctx.app).get(avatarUrl.replace('/avatars/', '/logos/'))).status).toBe(404);
    expect((await request(ctx.app).get('/uploads/avatars/00000000-0000-4000-8000-000000000000.png')).status).toBe(404);
    expect((await request(ctx.app).get('/uploads/avatars/nope.png')).status).toBe(404);
    expect((await request(ctx.app).get('/uploads/avatars/')).status).toBe(404);
    expect((await request(ctx.app).get('/uploads/secrets/x.png')).status).toBe(404);
  });
});
