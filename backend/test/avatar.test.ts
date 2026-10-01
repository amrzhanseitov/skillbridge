import { existsSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createAvatarStorage } from '../src/modules/avatars/avatar-storage.js';
import { detectImageType } from '../src/modules/avatars/image-type.js';
import { createTestContext, ORIGIN, registerAgent, resetDb } from './helpers.js';

const ctx = createTestContext();
const UPLOADS_DIR = process.env.UPLOADS_DIR ?? '';

// Smallest valid-looking headers for each format (the server only sniffs magic bytes).
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(64, 3)]);

function fileOf(avatarUrl: string): string {
  return path.join(UPLOADS_DIR, avatarUrl.replace(/^\/uploads\//, ''));
}

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('detectImageType', () => {
  it('recognises png, jpeg and webp by magic bytes and rejects everything else', () => {
    expect(detectImageType(PNG)).toBe('png');
    expect(detectImageType(JPEG)).toBe('jpeg');
    expect(detectImageType(WEBP)).toBe('webp');
    expect(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectImageType(Buffer.alloc(2))).toBeNull();
  });
});

describe('upload storage', () => {
  it('keeps profile photos and company logos in their own folders; each only deletes its own files', async () => {
    const storage = createAvatarStorage(UPLOADS_DIR);
    const avatar = await storage.avatars.save(PNG, 'png');
    const logo = await storage.logos.save(WEBP, 'webp');
    expect(avatar).toMatch(/^\/uploads\/avatars\/[0-9a-f-]{36}\.png$/);
    expect(logo).toMatch(/^\/uploads\/logos\/[0-9a-f-]{36}\.webp$/);

    await storage.logos.remove(avatar);
    await storage.avatars.remove(logo);
    await storage.avatars.remove('/images/avatars/amir.png');
    await storage.logos.remove(null);
    expect(existsSync(fileOf(avatar))).toBe(true);
    expect(existsSync(fileOf(logo))).toBe(true);

    await storage.avatars.remove(avatar);
    await storage.logos.remove(logo);
    expect(existsSync(fileOf(avatar))).toBe(false);
    expect(existsSync(fileOf(logo))).toBe(false);
  });
});

describe('POST /api/me/avatar', () => {
  it('stores a student photo, exposes it on /me and serves the file', async () => {
    const { agent } = await registerAgent(ctx.app);
    const res = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(PNG);

    expect(res.status).toBe(200);
    const avatarUrl: string = res.body.data.avatarUrl;
    expect(avatarUrl).toMatch(/^\/uploads\/avatars\/[0-9a-f-]+\.png$/);
    expect(existsSync(fileOf(avatarUrl))).toBe(true);

    const me = await agent.get('/api/auth/me');
    expect(me.body.data.user.avatarUrl).toBe(avatarUrl);
    const profile = await agent.get('/api/me/profile');
    expect(profile.body.data.profile.avatarUrl).toBe(avatarUrl);

    const served = await request(ctx.app).get(avatarUrl);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toContain('image/png');
    expect(served.headers['x-content-type-options']).toBe('nosniff');
  });

  it('replaces the previous upload and deletes the old file', async () => {
    const { agent } = await registerAgent(ctx.app);
    const first = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(PNG);
    const second = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/jpeg').send(JPEG);

    expect(second.status).toBe(200);
    expect(second.body.data.avatarUrl).toMatch(/\.jpg$/);
    expect(existsSync(fileOf(first.body.data.avatarUrl))).toBe(false);
    expect(existsSync(fileOf(second.body.data.avatarUrl))).toBe(true);
  });

  it('works for company users too', async () => {
    const { agent } = await registerAgent(ctx.app, { role: 'company', companyName: 'Acme Labs' });
    const res = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/webp').send(WEBP);
    expect(res.status).toBe(200);
    const me = await agent.get('/api/auth/me');
    expect(me.body.data.user.avatarUrl).toBe(res.body.data.avatarUrl);
  });

  it('rejects bytes that are not an image even when the content type claims so', async () => {
    const { agent } = await registerAgent(ctx.app);
    const res = await agent
      .post('/api/me/avatar')
      .set('Origin', ORIGIN)
      .set('Content-Type', 'image/png')
      .send(Buffer.from('<script>alert(1)</script>'));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unsupported content types and empty bodies', async () => {
    const { agent } = await registerAgent(ctx.app);
    const svg = await agent
      .post('/api/me/avatar')
      .set('Origin', ORIGIN)
      .set('Content-Type', 'image/svg+xml')
      .send(Buffer.from('<svg/>'));
    expect(svg.status).toBe(400);
    const empty = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(Buffer.alloc(0));
    expect(empty.status).toBe(400);
  });

  it('rejects files over 2 MB', async () => {
    const { agent } = await registerAgent(ctx.app);
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 + 1)]);
    const res = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(big);
    expect(res.status).toBe(413);
  });

  it('requires a session and an allowed origin', async () => {
    const anonymous = await request(ctx.app).post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(PNG);
    expect(anonymous.status).toBe(401);
    const { agent } = await registerAgent(ctx.app);
    const foreign = await agent
      .post('/api/me/avatar')
      .set('Origin', 'https://evil.example')
      .set('Content-Type', 'image/png')
      .send(PNG);
    expect(foreign.status).toBe(403);
  });
});

describe('DELETE /api/me/avatar', () => {
  it('removes the photo and the stored file', async () => {
    const { agent } = await registerAgent(ctx.app);
    const up = await agent.post('/api/me/avatar').set('Origin', ORIGIN).set('Content-Type', 'image/png').send(PNG);
    const res = await agent.delete('/api/me/avatar').set('Origin', ORIGIN);
    expect(res.status).toBe(200);
    expect(res.body.data.avatarUrl).toBeNull();
    expect(existsSync(fileOf(up.body.data.avatarUrl))).toBe(false);
    const me = await agent.get('/api/auth/me');
    expect(me.body.data.user.avatarUrl).toBeNull();
  });
});

describe('GET /uploads/*', () => {
  it('returns 404 for unknown files and never lists directories', async () => {
    expect((await request(ctx.app).get('/uploads/avatars/nope.png')).status).toBe(404);
    expect((await request(ctx.app).get('/uploads/avatars/')).status).toBe(404);
    expect((await request(ctx.app).get('/uploads/../package.json')).status).toBe(404);
  });
});
