import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { type Actor, companyOf, patch, postProject, signUpCompany, signUpStudent } from './fixtures.js';
import { createTestContext, ORIGIN, resetDb } from './helpers.js';

const ctx = createTestContext();
const UPLOADS_DIR = process.env.UPLOADS_DIR ?? '';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(64, 3)]);
const LOGO_URL = /^\/uploads\/logos\/[0-9a-f-]{36}\.(png|jpg|webp)$/;

function fileOf(publicUrl: string): string {
  return path.join(UPLOADS_DIR, publicUrl.replace(/^\/uploads\//, ''));
}

function uploadLogo(actor: Actor, image: Buffer, contentType = 'image/png') {
  return actor.agent.post('/api/company/logo').set('Origin', ORIGIN).set('Content-Type', contentType).send(image);
}

function removeLogo(actor: Actor) {
  return actor.agent.delete('/api/company/logo').set('Origin', ORIGIN);
}

async function storedLogo(companyId: string): Promise<string | null> {
  const { rows } = await ctx.db.query<{ logo_url: string | null }>('SELECT logo_url FROM companies WHERE id = $1', [
    companyId,
  ]);
  return rows[0]?.logo_url ?? null;
}

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('PATCH /api/company/profile brand fields', () => {
  it('stores a trimmed tagline, headquarters and team size, and keeps omitted ones', async () => {
    const company = await signUpCompany(ctx.app, 'Acme Labs');

    const res = await patch(company, '/api/company/profile', {
      tagline: '  Robots for everyone  ',
      headquarters: ' Almaty, Kazakhstan ',
      teamSize: '201-1000',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.company).toMatchObject({
      name: 'Acme Labs',
      tagline: 'Robots for everyone',
      headquarters: 'Almaty, Kazakhstan',
      teamSize: '201-1000',
    });
    const partial = await patch(company, '/api/company/profile', { name: 'Acme Robotics' });
    expect(partial.body.data.company).toMatchObject({
      name: 'Acme Robotics',
      tagline: 'Robots for everyone',
      headquarters: 'Almaty, Kazakhstan',
      teamSize: '201-1000',
    });
  });

  it('clears the brand fields with empty values', async () => {
    const company = await signUpCompany(ctx.app);
    await patch(company, '/api/company/profile', { tagline: 'Hello', headquarters: 'Remote', teamSize: '1-10' });

    const res = await patch(company, '/api/company/profile', { tagline: '', headquarters: '   ', teamSize: '' });

    expect(res.status).toBe(200);
    expect(res.body.data.company).toMatchObject({ tagline: '', headquarters: '', teamSize: '' });
  });

  it('accepts every team size and the maximum lengths', async () => {
    const company = await signUpCompany(ctx.app);
    for (const teamSize of ['1-10', '11-50', '51-200', '201-1000', '1000+']) {
      const res = await patch(company, '/api/company/profile', { teamSize });
      expect(res.body.data.company.teamSize).toBe(teamSize);
    }
    const max = await patch(company, '/api/company/profile', { tagline: 't'.repeat(140), headquarters: 'h'.repeat(80) });
    expect(max.status).toBe(200);
  });

  it.each([
    ['tagline', { tagline: 't'.repeat(141) }],
    ['headquarters', { headquarters: 'h'.repeat(81) }],
    ['teamSize', { teamSize: 'huge' }],
    ['teamSize', { teamSize: '1-5' }],
    ['tagline', { tagline: 42 }],
  ])('rejects an invalid %s', async (field, body) => {
    const company = await signUpCompany(ctx.app);
    const res = await patch(company, '/api/company/profile', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(field);
  });
});

describe('POST /api/company/logo', () => {
  it('stores the logo under uploads/logos, serves it and shows it on the listings and the public page', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const project = await postProject(company);

    const res = await uploadLogo(company, PNG);

    expect(res.status).toBe(200);
    const logoUrl: string = res.body.data.logoUrl;
    expect(logoUrl).toMatch(LOGO_URL);
    expect(logoUrl.endsWith('.png')).toBe(true);
    expect(existsSync(fileOf(logoUrl))).toBe(true);
    expect(await storedLogo(companyOf(company))).toBe(logoUrl);

    const served = await request(ctx.app).get(logoUrl);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toContain('image/png');
    expect(served.headers['x-content-type-options']).toBe('nosniff');

    const listing = await request(ctx.app).get(`/api/projects/${project.id}`);
    expect(listing.body.data.company.logoUrl).toBe(logoUrl);
    const publicPage = await request(ctx.app).get(`/api/companies/${companyOf(company)}`);
    expect(publicPage.body.data.company.logoUrl).toBe(logoUrl);
    const dashboard = await company.agent.get('/api/company/dashboard');
    expect(dashboard.body.data.company.logoUrl).toBe(logoUrl);
  });

  it('keeps the logo separate from the user photo', async () => {
    const company = await signUpCompany(ctx.app);
    await uploadLogo(company, WEBP, 'image/webp');

    const me = await company.agent.get('/api/auth/me');

    expect(me.body.data.user.avatarUrl).toBeNull();
  });

  it('replaces the previous uploaded logo and deletes its file', async () => {
    const company = await signUpCompany(ctx.app);
    const first = await uploadLogo(company, PNG);

    const second = await uploadLogo(company, JPEG, 'image/jpeg');

    expect(second.status).toBe(200);
    expect(second.body.data.logoUrl).toMatch(/\.jpg$/);
    expect(existsSync(fileOf(first.body.data.logoUrl))).toBe(false);
    expect(existsSync(fileOf(second.body.data.logoUrl))).toBe(true);
  });

  it('never deletes a seeded /images/logos file or a file outside uploads/logos', async () => {
    const company = await signUpCompany(ctx.app, 'TechFlow');
    const avatarsDir = path.join(UPLOADS_DIR, 'avatars');
    await mkdir(avatarsDir, { recursive: true });
    const avatarUrl = '/uploads/avatars/11111111-2222-4333-8444-555555555555.png';
    await writeFile(fileOf(avatarUrl), PNG);

    await ctx.db.query('UPDATE companies SET logo_url = $2 WHERE id = $1', [companyOf(company), '/images/logos/techflow.png']);
    expect((await uploadLogo(company, PNG)).status).toBe(200);

    await ctx.db.query('UPDATE companies SET logo_url = $2 WHERE id = $1', [companyOf(company), avatarUrl]);
    expect((await uploadLogo(company, PNG)).status).toBe(200);
    expect(existsSync(fileOf(avatarUrl))).toBe(true);

    await ctx.db.query('UPDATE companies SET logo_url = $2 WHERE id = $1', [companyOf(company), '/uploads/logos/../avatars/x.png']);
    expect((await removeLogo(company)).status).toBe(200);
    expect(existsSync(fileOf(avatarUrl))).toBe(true);
  });

  it('checks the file type by magic bytes and never accepts SVG', async () => {
    const company = await signUpCompany(ctx.app);
    const script = await uploadLogo(company, Buffer.from('<script>alert(1)</script>'));
    expect(script.status).toBe(400);
    expect(script.body.error.code).toBe('VALIDATION_ERROR');

    const svg = await uploadLogo(company, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml');
    expect(svg.status).toBe(400);
    const svgAsPng = await uploadLogo(company, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'));
    expect(svgAsPng.status).toBe(400);
    const empty = await uploadLogo(company, Buffer.alloc(0));
    expect(empty.status).toBe(400);
    expect(await storedLogo(companyOf(company))).toBeNull();
  });

  it('rejects files over 2 MB with 413', async () => {
    const company = await signUpCompany(ctx.app);
    const res = await uploadLogo(company, Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 + 1)]));
    expect(res.status).toBe(413);
  });

  it('is for company accounts only and needs an allowed origin', async () => {
    const anonymous = await request(ctx.app)
      .post('/api/company/logo')
      .set('Origin', ORIGIN)
      .set('Content-Type', 'image/png')
      .send(PNG);
    expect(anonymous.status).toBe(401);

    const student = await signUpStudent(ctx.app);
    expect((await uploadLogo(student, PNG)).status).toBe(403);
    expect((await removeLogo(student)).status).toBe(403);

    const company = await signUpCompany(ctx.app);
    const foreign = await company.agent
      .post('/api/company/logo')
      .set('Origin', 'https://evil.example')
      .set('Content-Type', 'image/png')
      .send(PNG);
    expect(foreign.status).toBe(403);
  });
});

describe('DELETE /api/company/logo', () => {
  it('clears the logo and deletes the uploaded file', async () => {
    const company = await signUpCompany(ctx.app);
    const up = await uploadLogo(company, PNG);

    const res = await removeLogo(company);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ logoUrl: null });
    expect(existsSync(fileOf(up.body.data.logoUrl))).toBe(false);
    expect(await storedLogo(companyOf(company))).toBeNull();
  });

  it('is idempotent and leaves a seeded logo file alone', async () => {
    const company = await signUpCompany(ctx.app);
    expect((await removeLogo(company)).status).toBe(200);

    await ctx.db.query('UPDATE companies SET logo_url = $2 WHERE id = $1', [companyOf(company), '/images/logos/datapulse.png']);
    const res = await removeLogo(company);

    expect(res.status).toBe(200);
    expect(await storedLogo(companyOf(company))).toBeNull();
  });
});
