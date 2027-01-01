import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = resolve(import.meta.dirname, '../../../..');

function extractHosts(relPath: string, setName: string): string[] {
  const src = readFileSync(resolve(REPO_ROOT, relPath), 'utf8');
  const match = src.match(new RegExp(`const\\s+${setName}\\s*=\\s*new Set\\(\\[([\\s\\S]*?)\\]\\);`));
  if (!match) {
    throw new Error(`Could not find ${setName} in ${relPath}`);
  }
  return [...match[1]!.matchAll(/'([^']+)'/g)].map((m) => m[1]!).sort();
}

describe('proxy allowlist & config consistency', () => {
  it('keeps proxy host allowlists synchronized across Edge, Cloudflare Worker, Vite, and client', () => {
    const rootEdge = extractHosts('api/proxy.js', 'EXACT_HOSTS');
    const webEdge = extractHosts('web/api/proxy.js', 'EXACT_HOSTS');
    const cfWorker = extractHosts('web/ios-proxy/worker.js', 'EXACT_HOSTS');
    const viteDev = extractHosts('web/app/vite.config.ts', 'EXACT_PROXY_HOSTS');
    const client = extractHosts('web/app/src/lib/iosProxy.ts', 'PROXYABLE_HOSTS');

    expect(webEdge).toEqual(rootEdge);
    expect(cfWorker).toEqual(rootEdge);
    expect(viteDev).toEqual(rootEdge);
    expect(client).toEqual(rootEdge);
  });

  it('keeps api/feedback.js and web/api/feedback.js in sync with the canonical repo', () => {
    const rootFeedback = readFileSync(resolve(REPO_ROOT, 'api/feedback.js'), 'utf8');
    const webFeedback = readFileSync(resolve(REPO_ROOT, 'web/api/feedback.js'), 'utf8');
    const viteConfig = readFileSync(resolve(REPO_ROOT, 'web/app/vite.config.ts'), 'utf8');

    expect(webFeedback).toEqual(rootFeedback);
    expect(rootFeedback).toContain("theRedDragonEmperor/ISO-pod");
    expect(viteConfig).toContain("theRedDragonEmperor/ISO-pod");
  });

  it('forwards User-Agent properly in Cloudflare Worker proxy', () => {
    const worker = readFileSync(resolve(REPO_ROOT, 'web/ios-proxy/worker.js'), 'utf8');
    expect(worker).toContain("headers.set(\n    'User-Agent'");
    expect(worker).not.toContain("headers.set('x-user-agent'");
  });

  it('defines xl/2xl breakpoints, accent color, and radius scale in global.css', () => {
    const css = readFileSync(resolve(REPO_ROOT, 'web/app/src/styles/global.css'), 'utf8');
    expect(css).toContain('--breakpoint-xl: 1280px;');
    expect(css).toContain('--breakpoint-2xl: 1536px;');
    expect(css).toContain('--color-accent: var(--keyColor);');
    expect(css).toContain('--radius-xl: 14px;');
    expect(css).toContain('--radius-2xl: 18px;');
    expect(css).not.toContain('@custom-variant hover (&:hover);');
  });
});
