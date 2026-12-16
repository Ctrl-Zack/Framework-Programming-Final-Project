import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { closeTestApp, createTestApp, Ctx } from './utils/app';

const PUBLIC = join(__dirname, '..', 'public');
const files = (ext: string) =>
  readdirSync(PUBLIC).filter((f) => f.endsWith(ext));

describe('Developer console (B11)', () => {
  let ctx: Ctx;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('serves the console at / with a CSP that only allows scripts from the same origin', async () => {
    const res = await http().get('/').expect(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('<script src="/console.js" defer></script>');
    const csp = res.headers['content-security-policy'];
    const directives = Object.fromEntries(
      csp.split(';').map((d) => [d.split(' ')[0], d] as [string, string]),
    );
    expect(directives['script-src']).toBe("script-src 'self'"); // no 'unsafe-inline' for scripts
    expect(directives['script-src-attr']).toBe("script-src-attr 'none'"); // blocks onclick= etc.
    expect(csp).not.toContain('upgrade-insecure-requests');
  });

  it('serves the scripts, the stylesheet and the email-link pages (without .html)', async () => {
    expect(
      (await http().get('/console.js').expect(200)).headers['content-type'],
    ).toMatch(/javascript/);
    expect(
      (await http().get('/email-links.js').expect(200)).headers['content-type'],
    ).toMatch(/javascript/);
    expect(
      (await http().get('/console.css').expect(200)).headers['content-type'],
    ).toMatch(/text\/css/);
    expect(
      (await http().get('/verify-email?token=abc').expect(200)).text,
    ).toContain('Verify your email');
    expect(
      (await http().get('/reset-password?token=abc').expect(200)).text,
    ).toContain('Choose a new password');
  });

  it('HTML files have no inline scripts and no inline event handlers (CSP)', () => {
    for (const file of files('.html')) {
      const html = readFileSync(join(PUBLIC, file), 'utf8');
      const scripts = html.match(/<script\b[^>]*>/g) ?? [];
      expect(scripts.every((tag) => /\ssrc="\/[\w-]+\.js"/.test(tag))).toBe(
        true,
      );
      expect(html).not.toMatch(/<script\b[^>]*>[^<\s]/); // no script body
      expect(html).not.toMatch(/\son[a-z]+\s*=/i); // no onclick= etc.
      expect(html).not.toMatch(/javascript:/i);
    }
  });

  it('scripts never write HTML from strings (textContent only)', () => {
    for (const file of files('.js')) {
      const js = readFileSync(join(PUBLIC, file), 'utf8');
      expect(js).not.toMatch(
        /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/,
      );
      expect(js).not.toMatch(/localStorage|sessionStorage/); // tokens stay in memory
    }
  });

  it('API routes still win over static files; unknown API paths are JSON 404', async () => {
    await http().get('/api/health').expect(200);
    const res = await http().get('/api/nope').expect(404);
    expect(res.headers['content-type']).toMatch(/json/);
  });
});
