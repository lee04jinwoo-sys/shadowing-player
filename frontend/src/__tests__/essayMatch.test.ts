import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

// Daily English Essay 디자인 맞추기 (docs/design/essay-match-criteria.md).
// 기준값은 daily-english-diary/frontend/src/components/layout/{Header,Sidebar}.tsx 에서 왔다.
const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const css = read('src/index.css');
const html = read('index.html');
const header = read('src/components/Header.tsx');
const sidebar = read('src/components/Sidebar.tsx');
const extraction = read('src/components/ExtractionPanel.tsx');
const toolbar = read('src/components/MediaToolbar.tsx');
const stage = read('src/components/VideoStage.tsx');

const lightBlock = css.match(/:root\[data-theme="light"\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const darkBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';

describe('essay design match: typography', () => {
  it('uses the essay system sans stack without Pretendard or negative tracking', () => {
    expect(css).toMatch(/--font-sans:\s*-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;/);
    expect(html).not.toMatch(/pretendard/i);
    expect(css).not.toContain('letter-spacing: -0.01em');
  });

  // 콘텐츠 제목 serif는 적용하지 않는다: 사용자 결정(b3bba7e, 2026-11-21)으로 UI sans 유지.
  // LibrarySidebar/MediaToolbar 기존 테스트가 그 결정을 고정한다.
});

describe('essay design match: segmented tabs', () => {
  it('defines segment tokens: track #efeee9/#282828, active #ffffff/#383838', () => {
    expect(lightBlock).toContain('--seg-track: #efeee9;');
    expect(lightBlock).toContain('--seg-active: #ffffff;');
    expect(darkBlock).toContain('--seg-track: #282828;');
    expect(darkBlock).toContain('--seg-active: #383838;');
  });

  it.each([
    ['Header', header],
    ['Sidebar', sidebar],
    ['ExtractionPanel', extraction],
  ])('%s tabs use the segment tokens and ink-2 for inactive', (_name, src) => {
    expect(src).toContain('bg-seg-track');
    expect(src).toContain('bg-seg-active');
    expect(src).not.toMatch(/: 'text-ink-3 hover:text-ink'/);
    expect(src).not.toContain("'bg-card text-ink font-semibold card-surface'");
  });
});

describe('essay design match: controls', () => {
  it('header pills are 26px tall like essay px-2.5 py-1 pills', () => {
    expect(header).not.toMatch(/h-8 px-3 rounded-full/);
    expect(toolbar).not.toMatch(/h-8 px-3 rounded-full/);
    expect(header).toContain('h-[26px] px-2.5 rounded-full');
  });

  it('connected Anki pill is blue-tinted', () => {
    expect(lightBlock).toContain('--anki-bg: #eff6ff;');
    expect(lightBlock).toContain('--anki-ink: #1e40af;');
    expect(darkBlock).toContain('--anki-ink: #93c5fd;');
    expect(header).toContain('bg-anki-bg border-anki-line text-anki-ink');
    expect(header).toContain("'bg-anki-dot'");
    // dark: 변형은 data-theme 수동 전환을 따르지 않으므로 쓰지 않는다
    expect(header).not.toMatch(/\bdark:[a-z]/);
  });

  it('theme button is 30px on the segment track colour', () => {
    expect(header).toContain('h-[30px] w-[30px]');
  });
});

describe('essay design match: misc', () => {
  it('standby play button stays white on the always-dark overlay', () => {
    const overlay = stage.slice(stage.indexOf('Quiet Standby Launch Cue'), stage.indexOf('Quiet Standby Launch Cue') + 1800);
    expect(overlay).not.toContain('bg-accent');
    expect(overlay).not.toContain('text-accent');
  });

  it('word tokens add no horizontal padding (no gap before punctuation)', () => {
    const rule = css.match(/\.word-token\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    expect(rule).not.toMatch(/padding:\s*0 2px/);
  });

  it('cards have no drop shadow (essay renders none)', () => {
    const rule = css.match(/:root\[data-theme="light"\] \.card-surface\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    expect(rule).not.toContain('rgba(15, 15, 15');
  });
});
