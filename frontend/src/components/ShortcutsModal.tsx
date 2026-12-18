import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const KEY_CAP_CLASS =
  'inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded-md bg-surface-2 border border-line-strong font-mono text-[11px] font-semibold text-ink shadow-2xs';

interface ShortcutRow {
  keys: string[];
  descriptionKo: string;
  descriptionZh: string;
}

const PLAYBACK_SHORTCUTS: ShortcutRow[] = [
  { keys: ['Space'], descriptionKo: '영상 재생 / 일시정지', descriptionZh: '播放 / 暂停视频' },
  { keys: ['←'], descriptionKo: '현재 문장 처음 / 이전 자막으로 이동', descriptionZh: '回到当前句开头 / 上一句字幕' },
  { keys: ['→'], descriptionKo: '다음 자막으로 이동 (말하기 모드: 짧은 추임새 건너뜀)', descriptionZh: '下一句字幕（跟读模式：跳过简短语气词）' },
  { keys: ['R'], descriptionKo: '현재 자막 구간 반복 (A-B Loop) 켜기 / 끄기', descriptionZh: '开启 / 关闭单句循环 (A-B Loop)' },
  { keys: ['F', 'ㄹ'], descriptionKo: '극장 모드 (전체 화면 집중 뷰) 전환', descriptionZh: '切换剧场模式（全屏专注视图）' },
  { keys: ['[', '-'], descriptionKo: '재생 속도 0.1배속 느리게', descriptionZh: '播放速度减慢 0.1x' },
  { keys: [']', '+'], descriptionKo: '재생 속도 0.1배속 빠르게', descriptionZh: '播放速度加快 0.1x' },
];

const STUDY_SHORTCUTS: ShortcutRow[] = [
  { keys: ['A', 'ㅁ'], descriptionKo: '사전 팝오버 열림: Anki 보관 / 닫힘: 현재 문장 별표 토글', descriptionZh: '词典打开时：保存到 Anki / 关闭时：收藏当前句' },
  { keys: ['V'], descriptionKo: '리스닝 자막 블러 (가림 / 보임) 전환', descriptionZh: '切换听力字幕模糊（隐藏 / 显示）' },
  { keys: ['Enter'], descriptionKo: '말하기(받아쓰기) 정답 채점 또는 다음 문장 이동', descriptionZh: '跟读/听写核对答案或切换下一句' },
  { keys: ['?'], descriptionKo: '단축키 안내 창 열기 / 닫기', descriptionZh: '打开 / 关闭快捷键说明' },
  { keys: ['Esc'], descriptionKo: '사전 팝오버 / 설정 모달 / 극장 모드 닫기', descriptionZh: '关闭词典弹窗 / 设置 / 剧场模式' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  const { tr } = useI18n();
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('단축키 및 사용법 안내', '快捷键与使用说明')}
      className="fixed inset-0 z-[9000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl bg-surface border border-line-strong shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line bg-surface-2/60">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Keyboard className="w-4 h-4 text-accent" />
            <span>{tr('단축키 및 사용법 안내', '快捷键与使用说明')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('안내 닫기', '关闭说明')}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
          {/* Category 1 */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              {tr('재생 및 구간 제어', '播放与区间控制')}
            </h3>
            <div className="rounded-xl bg-canvas border border-line divide-y divide-line">
              {PLAYBACK_SHORTCUTS.map((row) => (
                <div
                  key={row.descriptionKo}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <span className="text-ink-2">{tr(row.descriptionKo, row.descriptionZh)}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {row.keys.map((k, idx) => (
                      <React.Fragment key={k}>
                        {idx > 0 && <span className="text-ink-3 text-[10px]">/</span>}
                        <kbd className={KEY_CAP_CLASS}>{k}</kbd>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Category 2 */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              {tr('학습 및 Anki 보관', '学习与 Anki 收藏')}
            </h3>
            <div className="rounded-xl bg-canvas border border-line divide-y divide-line">
              {STUDY_SHORTCUTS.map((row) => (
                <div
                  key={row.descriptionKo}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <span className="text-ink-2">{tr(row.descriptionKo, row.descriptionZh)}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {row.keys.map((k, idx) => (
                      <React.Fragment key={k}>
                        {idx > 0 && <span className="text-ink-3 text-[10px]">/</span>}
                        <kbd className={KEY_CAP_CLASS}>{k}</kbd>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Category 3 */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              {tr('단어 & 숙어 사전 활용 팁', '单词与短语词典使用提示')}
            </h3>
            <div className="rounded-xl bg-canvas border border-line px-3.5 py-3 space-y-2 text-ink-2 leading-relaxed">
              <p>
                <strong className="text-ink font-medium">{tr('단일 단어 조회:', '查询单个单词：')}</strong>{' '}
                {tr('자막이나 영상 하단 영어 단어를 클릭하면 AI 문맥 뜻과 발음기호를 즉시 조회합니다.', '点击字幕或视频中的英文单词，即可即时查询 AI 语境释义与音标。')}
              </p>
              <p>
                <strong className="text-ink font-medium">{tr('연속 숙어 / 구문 선택:', '选择连续短语/词组：')}</strong>{' '}
                {tr('시작 단어를 클릭한 뒤 ', '点击起始单词后按住 ')}
                <kbd className={KEY_CAP_CLASS}>Shift</kbd>
                {tr('를 누른 채 끝 단어를 클릭하거나, 마우스로 구문을 드래그하세요.', ' 再点击结尾单词，或直接用鼠标拖动选中短语。')}
              </p>
              <p>
                <strong className="text-ink font-medium">{tr('인라인 편집 & 원클릭 보관:', '行内编辑与一键收藏：')}</strong>{' '}
                {tr('팝오버 안의 뜻/예문을 직접 수정하고 ', '可在弹窗内直接编辑释义或例句，按 ')}
                <kbd className={KEY_CAP_CLASS}>A</kbd>
                {tr('를 누르면 Anki 카드 생성과 동시에 로컬에 보관됩니다.', ' 即可生成 Anki 卡片并同步保存到本地。')}
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
