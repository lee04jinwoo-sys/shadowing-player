import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { I18nProvider, UI_LANG_STORAGE_KEY } from '../../i18n';
import { Header } from '../Header';
import { Sidebar } from '../Sidebar';
import { getAIExplanation, lookupWord } from '../../api';

describe('KO/ZH UI i18n and API lang forwarding', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    document.documentElement.lang = 'ko';
    vi.restoreAllMocks();
  });

  it('toggles Header and Sidebar UI between Korean and Simplified Chinese and persists to localStorage', () => {
    render(
      <I18nProvider>
        <Header
          sourceMode="local"
          onChangeSource={vi.fn()}
          ankiStatus={{ connected: true, reason: 'ok' }}
          ankiChecking={false}
          onRecheckAnki={vi.fn()}
          onOpenShortcuts={vi.fn()}
          onOpenSettings={vi.fn()}
          theme="light"
          themePref="light"
          onCycleTheme={vi.fn()}
        />
        <Sidebar
          width={400}
          onStartResize={vi.fn()}
          activeMode="listening"
          onChangeMode={vi.fn()}
          pendingCount={2}
        >
          <div />
        </Sidebar>
      </I18nProvider>,
    );

    expect(screen.getByText('로컬')).toBeInTheDocument();
    expect(screen.getByText('리스닝')).toBeInTheDocument();

    const langToggle = screen.getByRole('button', { name: /언어 전환|切换语言/ });
    fireEvent.click(langToggle);

    expect(screen.getByText('本地')).toBeInTheDocument();
    expect(screen.getByText('探索')).toBeInTheDocument();
    expect(screen.getByText('快捷键')).toBeInTheDocument();
    expect(screen.getByText('设置')).toBeInTheDocument();
    expect(screen.getByText('听力')).toBeInTheDocument();
    expect(screen.getByText('跟读')).toBeInTheDocument();
    expect(screen.getByText('导出')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(window.localStorage.getItem(UI_LANG_STORAGE_KEY)).toBe('zh');
  });

  it('forwards lang=zh to /api/ai/explain and /api/dict/lookup', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, explanation: 'ok', word: 'test', meaning: '测试' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await getAIExplanation('Hello world', 'zh');
    await lookupWord('hello', 'Hello world', 'zh');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const aiBody = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    const dictBody = JSON.parse(String(fetchMock.mock.calls[1][1].body));
    expect(aiBody).toEqual({ sentence: 'Hello world', lang: 'zh' });
    expect(dictBody).toEqual({ word: 'hello', context: 'Hello world', lang: 'zh' });
  });
});
