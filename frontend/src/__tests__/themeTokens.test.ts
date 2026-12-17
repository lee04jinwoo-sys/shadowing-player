import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const indexCss = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

// 기준 변경됨 (2026-12-17): Daily English Essay 종이 팔레트(ink 액센트) →
// StyleSeed Toss 기본 설정(calm-consumer × quiet-mineral, #3182F6 블루 액센트).
describe('theme tokens in index.css', () => {
  const darkBlock = indexCss.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
  const lightBlock = indexCss.match(/:root\[data-theme="light"\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';

  it('imports StyleSeed generated palette.css and system.css outside @layer', () => {
    expect(indexCss).toContain('@import "../../.styleseed/palette.css";');
    expect(indexCss).toContain('@import "../../.styleseed/system.css";');
  });

  it('uses the Toss calm-consumer light palette with blue primary accent', () => {
    expect(lightBlock).toContain('--canvas: var(--ss-background);');
    expect(lightBlock).toContain('--surface: var(--ss-surface);');
    expect(lightBlock).toContain('--ink: var(--ss-foreground);');
    expect(lightBlock).toContain('--accent: var(--ss-primary);');
    expect(lightBlock).toContain('--accent-ink: var(--ss-primary-foreground);');
    expect(lightBlock).toContain('--good: var(--ss-success);');
    expect(lightBlock).toContain('--warn: var(--ss-warning);');
    expect(lightBlock).toContain('--danger: var(--ss-danger);');
  });

  it('uses the Toss dark companion palette with blue accent in the dark theme', () => {
    expect(darkBlock).toContain('--canvas: #14161a;');
    expect(darkBlock).toContain('--ink: #f2f4f6;');
    expect(darkBlock).toContain('--accent: #4f83d1;');
    expect(darkBlock).toContain('--accent-ink: #ffffff;');
    expect(darkBlock).toContain('--warn: #f0b95b;');
  });

  it('exposes a serif font token for English subtitle reading lines', () => {
    expect(indexCss).toMatch(/--font-serif:\s*"Lora"/);
    expect(indexHtml).toContain('family=Lora');
  });
});
