import React from 'react';
import { Download, Headphones, Mic } from 'lucide-react';
import { useI18n } from '../i18n';
import type { SidebarMode } from '../types';

interface SidebarProps {
  width: number;
  onStartResize: (e: React.MouseEvent) => void;
  activeMode: SidebarMode;
  onChangeMode: (mode: SidebarMode) => void;
  pendingCount: number;
  children: React.ReactNode;
}

export const Sidebar: React.FC<SidebarProps> = ({
  width,
  onStartResize,
  activeMode,
  onChangeMode,
  pendingCount,
  children,
}) => {
  const { tr } = useI18n();
  const tabs: { id: SidebarMode; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'listening', label: tr('리스닝', '听力'), icon: <Headphones className="w-4 h-4" /> },
    { id: 'dictation', label: tr('말하기', '跟读'), icon: <Mic className="w-4 h-4" /> },
    {
      id: 'anki',
      label: tr('추출', '导出'),
      icon: <Download className="w-4 h-4" />,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
  ];

  return (
    <aside
      data-testid="study-panel"
      style={{ '--sidebar-w': `${width}px` } as React.CSSProperties}
      className="relative flex flex-col bg-panel border-t lg:border-t-0 lg:border-l border-panel-line h-[52vh] min-h-[340px] lg:h-full lg:min-h-0 lg:w-[var(--sidebar-w)] shrink-0 overflow-hidden"
    >
      {/* Desktop resize handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        title={tr('사이드바 너비 조절', '调整侧边栏宽度')}
        onMouseDown={onStartResize}
        className="hidden lg:block absolute left-0 top-0 bottom-0 w-1.5 z-20 cursor-col-resize hover:bg-accent/35 transition-colors"
      />

      {/* Mode Selector */}
      <div className="border-b border-line px-3 py-2 shrink-0">
        <div className="grid grid-cols-3 rounded-xl bg-seg-panel border border-seg-panel-line p-1 gap-1.5">
          {tabs.map((tab) => {
            const active = activeMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeMode(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 h-7 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-seg-panel-active text-ink font-semibold'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="num px-1.5 py-0.5 rounded-full bg-warn/15 text-warn text-[10px] font-semibold leading-none">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {children}
    </aside>
  );
};
