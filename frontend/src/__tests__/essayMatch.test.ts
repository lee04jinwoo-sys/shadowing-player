import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

// 기준 변경됨 (2026-12-17): Daily English Essay 종이 팔레트 →
// StyleSeed Toss(calm-consumer × quiet-mineral, #3182F6) 디자인 기준.
// 기존 핵심 불변식(dark: 미사용, word-token 무여백, standby play 화이트 대비, mono 스택, 2차 텍스트 대비)은 유지한다.
const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const css = read('src/index.css');
const html = read('index.html');
const header = read('src/components/Header.tsx');
const sidebar = read('src/components/Sidebar.tsx');
const extraction = read('src/components/ExtractionPanel.tsx');
const toolbar = read('src/components/MediaToolbar.tsx');
const library = read('src/components/LibrarySidebar.tsx');
const stage = read('src/components/VideoStage.tsx');

const lightBlock = css.match(/:root\[data-theme="light"\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const darkBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';

describe('toss design match: typography & brand', () => {
  it('uses clean sans stack and no decorative emoji in the header brand', () => {
    expect(css).toMatch(/--font-sans:.*sans-serif;/);
    expect(header).not.toContain('🎬');
    expect(header).not.toContain('font-serif');
  });
});

describe('toss design match: segmented tabs', () => {
  it('defines cool tonal segment tokens for light and dark themes', () => {
    expect(lightBlock).toContain('--seg-track: #e6ecf4;');
    expect(lightBlock).toContain('--seg-active: #ffffff;');
    expect(darkBlock).toContain('--seg-track: #242830;');
    expect(darkBlock).toContain('--seg-active: #343a47;');
  });

  it('header tabs use the pill segment tokens', () => {
    expect(header).toContain('bg-seg-track');
    expect(header).toContain('bg-seg-active');
    expect(header).toContain('rounded-full bg-seg-track');
  });

  it.each([
    ['Header', header],
    ['Sidebar', sidebar],
    ['ExtractionPanel', extraction],
  ])('%s tabs use ink-2 for inactive', (_name, src) => {
    expect(src).not.toMatch(/: 'text-ink-3 hover:text-ink'/);
  });
});

describe('toss design match: controls & invariants', () => {
  it('header pills stay compact and consistent', () => {
    expect(header).toContain('h-[26px] px-2.5 rounded-full');
  });

  it('connected Anki pill is blue-tinted without Tailwind dark: prefix', () => {
    expect(lightBlock).toContain('--anki-bg: #e8f1ff;');
    expect(lightBlock).toContain('--anki-ink: #1b4b99;');
    expect(darkBlock).toContain('--anki-ink: #95c0ff;');
    expect(header).toContain('bg-anki-bg border-anki-line text-anki-ink');
    expect(header).toContain("'bg-anki-dot'");
    expect(header).not.toMatch(/\bdark:[a-z]/);
  });

  it('theme button is 30px on the segment track colour', () => {
    expect(header).toContain('h-[30px] w-[30px]');
  });

  it('standby play button stays white on the always-dark overlay', () => {
    const overlay = stage.slice(stage.indexOf('Quiet Standby Launch Cue'), stage.indexOf('Quiet Standby Launch Cue') + 1800);
    expect(overlay).not.toContain('bg-accent');
    expect(overlay).not.toContain('text-accent');
  });

  it('word tokens add no horizontal padding (no gap before punctuation)', () => {
    const rule = css.match(/\.word-token\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    expect(rule).not.toMatch(/padding:\s*0 2px/);
  });

  it('cards use restrained Toss elevation in light mode', () => {
    const rule = css.match(/:root\[data-theme="light"\] \.card-surface\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    expect(rule).toContain('box-shadow: 0 2px 10px rgba(10, 11, 13, 0.04)');
  });
});

describe('toss design match: surfaces & contrast invariants', () => {
  const listening = read('src/components/ListeningPanel.tsx');

  it('defines Toss surface and panel tokens', () => {
    expect(lightBlock).toContain('--panel: var(--ss-surface);');
    expect(darkBlock).toContain('--panel: #1a1d23;');
    expect(lightBlock).toContain('--seg-panel: #edf2f8;');
    expect(darkBlock).toContain('--seg-panel: #242830;');
    expect(lightBlock).toContain('--header-bg: var(--ss-surface);');
    expect(darkBlock).toContain('--header-bg: #1a1d23;');
  });

  it('study panel sits on the panel surface with border', () => {
    expect(sidebar).toContain('bg-panel');
    expect(sidebar).toContain('border-panel-line');
  });

  it('header uses the header-bg tint', () => {
    expect(header).toContain('bg-header-bg/95');
    expect(header).not.toContain('bg-canvas/95');
  });

  it('player control groups share one track colour', () => {
    const groups = stage.match(/inline-flex items-center rounded-lg bg-[a-z0-9-/]+ p-0\.5/g) ?? [];
    expect(groups.length).toBeGreaterThan(0);
    expect(groups.every((g) => g.includes('bg-seg-track'))).toBe(true);
    expect(stage).toContain('rounded-lg bg-seg-track px-2.5 h-7');
  });

  it('section labels, mono stack, episode code, and toolbar secondary ink invariants hold', () => {
    expect(library).toContain('px-1 text-xs font-medium text-ink-2');
    expect(listening).toContain('num text-xs font-semibold text-ink');
    expect(css).toMatch(/--font-mono:\s*ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;/);
    expect(html).not.toContain('JetBrains');
    expect(library).not.toContain('num font-mono font-semibold text-ink');
    expect(toolbar).toContain('rounded-full border text-xs font-semibold');
    expect(toolbar).not.toMatch(/'[^']*text-ink-2[^']*'/);
    expect(header).toContain('border-control-line bg-seg-track text-list-ink');
  });
});
