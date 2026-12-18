import React from 'react';
import {
  Compass,
  Film,
  FolderOpen,
  Keyboard,
  Languages,
  Monitor,
  Moon,
  PlayCircle,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { AnkiStatus, SourceMode, ThemeMode, ThemePref } from '../types';

interface HeaderProps {
  sourceMode: SourceMode;
  onChangeSource: (mode: SourceMode) => void;
  activeTitle?: string;
  ankiStatus: AnkiStatus;
  ankiChecking: boolean;
  onRecheckAnki: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  theme: ThemeMode;
  themePref: ThemePref;
  onCycleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  sourceMode,
  onChangeSource,
  ankiStatus,
  ankiChecking,
  onRecheckAnki,
  onOpenShortcuts,
  onOpenSettings,
  theme,
  themePref,
  onCycleTheme,
}) => {
  const { isZh, toggleLocale, tr } = useI18n();

  const themeTitles: Record<ThemePref, string> = {
    system: tr('테마: 시스템 설정 따름 (클릭하면 라이트)', '主题：跟随系统（点击切换浅色）'),
    light: tr('테마: 라이트 (클릭하면 다크)', '主题：浅色（点击切换深色）'),
    dark: tr('테마: 다크 (클릭하면 시스템 설정)', '主题：深色（点击切换跟随系统）'),
  };

  const ankiStatusInfo: Record<string, { label: string; title: string }> = {
    ok: {
      label: tr('Anki 연결됨', 'Anki 已连接'),
      title: tr('오라클 서버의 Anki Manager에 연결되어 있습니다', '已连接到服务器上的 Anki Manager'),
    },
    gateway_unreachable: {
      label: tr('터널 끊김', '连接断开'),
      title: tr('오라클 서버로 가는 SSH 터널(localhost:8011)에 연결할 수 없습니다. infra/anki_tunnel을 확인하세요', '无法连接到 Anki Manager，请检查服务器状态'),
    },
    anki_down: {
      label: tr('서버 Anki 꺼짐', '服务器 Anki 未启动'),
      title: tr('Anki Manager는 응답하지만 서버의 Anki(AnkiConnect)가 응답하지 않습니다', 'Anki Manager 正常，但服务器上的 Anki (AnkiConnect) 无响应'),
    },
    player_down: {
      label: tr('Anki 확인 실패', 'Anki 检测失败'),
      title: tr('Shadowing Player 서버에 연결할 수 없습니다', '无法连接到 Shadowing Player 服务器'),
    },
  };

  const statusInfo = ankiStatusInfo[ankiStatus.reason] ?? ankiStatusInfo.gateway_unreachable;

  const dotClass = ankiStatus.connected
    ? 'bg-anki-dot'
    : ankiStatus.reason === 'anki_down'
      ? 'bg-warn'
      : 'bg-danger';

  const sourceTabs: { id: SourceMode; label: string; icon: React.ReactNode; title: string }[] = [
    { id: 'local', label: tr('로컬', '本地'), icon: <FolderOpen className="w-3.5 h-3.5" />, title: tr('로컬 영상', '本地视频') },
    { id: 'youtube', label: 'YouTube', icon: <PlayCircle className="w-3.5 h-3.5" />, title: tr('유튜브 섀도잉 플레이어', 'YouTube 跟读播放器') },
    { id: 'explore', label: tr('탐색', '探索'), icon: <Compass className="w-3.5 h-3.5" />, title: tr('유튜브 영상 탐색 및 추천', 'YouTube 视频搜索与推荐') },
  ];

  const pill =
    'inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full border border-line bg-card text-xs font-semibold text-list-ink hover:text-ink hover:border-line-strong transition-colors whitespace-nowrap cursor-pointer';

  const ankiConnectedPill =
    'inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors bg-anki-bg border-anki-line text-anki-ink hover:bg-anki-bg-hover';

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-header-bg/95 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6 py-2 md:h-[55px] md:py-0">
        {/* Left: Brand & source tabs */}
        <div className="flex items-center gap-4 sm:gap-6 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <Film aria-hidden="true" className="w-4 h-4 text-accent shrink-0" />
            <h1 className="text-base font-bold tracking-tight text-ink whitespace-nowrap">
              Shadowing Player
            </h1>
          </div>

          <nav
            aria-label={tr('영상 소스 전환', '切换视频来源')}
            className="inline-flex items-center rounded-full bg-seg-track p-1 shrink-0"
          >
            {sourceTabs.map((tab) => {
              const active = sourceMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  title={tab.title}
                  onClick={() => onChangeSource(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-seg-active text-ink font-semibold shadow-xs'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: status pills & utilities */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2">
          <button type="button" onClick={onRecheckAnki} title={statusInfo.title} className={ankiStatus.connected ? ankiConnectedPill : pill}>
            {ankiChecking ? (
              <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
            ) : (
              <span className={`w-2 h-2 rounded-full ${dotClass} shrink-0`} />
            )}
            <span>{ankiChecking ? tr('확인 중...', '检测中...') : statusInfo.label}</span>
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label={tr('언어 전환 (현재 한국어 → 中文)', '切换语言（当前中文 → 한국어）')}
            title={tr('UI 및 AI 해설 언어를 중국어(간체)로 전환', '切换界面与 AI 解析语言为韩语')}
            className={pill}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{isZh ? '中文' : '한국어'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            title={tr('단축키 안내 (?)', '快捷键说明 (?)')}
            className={pill}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr('단축키', '快捷键')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title={tr('API 키 및 저장 경로 설정', 'API 密钥与路径设置')}
            className={pill}
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr('설정', '设置')}</span>
          </button>

          <button
            type="button"
            onClick={onCycleTheme}
            aria-label={tr(`테마 전환 (${themeTitles[themePref]})`, `切换主题 (${themeTitles[themePref]})`)}
            title={themeTitles[themePref]}
            className="grid h-[30px] w-[30px] place-items-center rounded-lg border border-control-line bg-seg-track text-list-ink hover:text-ink hover:border-line-strong transition-colors cursor-pointer"
          >
            {themePref === 'system' ? <Monitor className="w-4 h-4" /> : theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
