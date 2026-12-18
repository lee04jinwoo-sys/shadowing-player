import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Link2,
  Play,
  RefreshCw,
  Search,
  Tv,
  UserCheck,
} from 'lucide-react';
import {
  fetchChannelVideos,
  fetchUserSubscriptions,
  searchYouTube,
} from '../api';
import { useI18n } from '../i18n';
import type {
  ToastTone,
  YouTubeChannel,
  YouTubeVideoCard,
} from '../types';

interface ExploreViewProps {
  pendingSearchQuery?: string | null;
  onConsumePendingQuery?: () => void;
  onSelectVideo: (videoUrl: string) => void;
  onOpenSettings: () => void;
  subscriptionsVersion: number;
  onToast: (msg: string, tone?: ToastTone) => void;
}

const CURATION_TAGS: { labelKo: string; labelZh: string; query: string }[] = [
  { labelKo: 'TED-Ed 지식', labelZh: 'TED-Ed 科普', query: 'TED-Ed english' },
  { labelKo: '미드 모던패밀리', labelZh: '摩登家庭', query: 'Modern Family english clip' },
  { labelKo: '미드 프렌즈', labelZh: '老友记', query: 'Friends english clip' },
  { labelKo: '코난 쇼', labelZh: '柯南脱口秀', query: 'Conan OBrien english talk show' },
  { labelKo: '일상 회화', labelZh: '日常口语', query: 'Daily english conversation speaking' },
  { labelKo: 'BBC 6분 영어', labelZh: 'BBC 6分钟英语', query: 'BBC 6 Minute English' },
  { labelKo: '영화 명장면', labelZh: '电影经典片段', query: 'Movie english clip shadowing' },
  { labelKo: '명연설', labelZh: '经典演讲', query: 'Steve Jobs speech english' },
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  pendingSearchQuery,
  onConsumePendingQuery,
  onSelectVideo,
  onOpenSettings,
  subscriptionsVersion,
  onToast,
}) => {
  const { tr } = useI18n();
  const [searchInput, setSearchInput] = useState('');
  const [activeTag, setActiveTag] = useState<string>(CURATION_TAGS[0].query);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [resultLabel, setResultLabel] = useState<string>(() => tr('TED-Ed 지식 추천', 'TED-Ed 科普推荐'));

  const [videos, setVideos] = useState<YouTubeVideoCard[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  const [subsAuthenticated, setSubsAuthenticated] = useState(false);
  const [channels, setChannels] = useState<YouTubeChannel[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const hasInitialLoadedRef = useRef(false);

  const runSearch = useCallback(
    async (rawQuery: string, label?: string) => {
      const q = rawQuery.trim();
      if (!q) return;

      if (q.includes('youtube.com') || q.includes('youtu.be')) {
        onSelectVideo(q);
        return;
      }

      setActiveChannelId(null);
      setLoadingVideos(true);
      setVideoError(null);
      setResultLabel(label || tr(`'${q}' 검색 결과`, `'${q}' 搜索结果`));

      try {
        const list = await searchYouTube(q, 16);
        setVideos(list);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : tr('YouTube 검색에 실패했습니다.', 'YouTube 搜索失败。');
        setVideoError(msg);
        onToast(msg, 'error');
      } finally {
        setLoadingVideos(false);
      }
    },
    [onSelectVideo, onToast, tr],
  );

  const loadSubscriptions = useCallback(async () => {
    setLoadingSubs(true);
    try {
      const res = await fetchUserSubscriptions();
      setSubsAuthenticated(Boolean(res.authenticated));
      setChannels(res.channels || []);
    } catch {
      setSubsAuthenticated(false);
      setChannels([]);
    } finally {
      setLoadingSubs(false);
    }
  }, []);

  useEffect(() => {
    void loadSubscriptions();
  }, [subscriptionsVersion, loadSubscriptions]);

  useEffect(() => {
    if (pendingSearchQuery && pendingSearchQuery.trim()) {
      const query = pendingSearchQuery.trim();
      setSearchInput(query);
      setActiveTag('');
      hasInitialLoadedRef.current = true;
      onConsumePendingQuery?.();
      void runSearch(query, `'${query}' 추천 검색`);
      return;
    }

    if (!hasInitialLoadedRef.current) {
      hasInitialLoadedRef.current = true;
      void runSearch(CURATION_TAGS[0].query, tr(`${CURATION_TAGS[0].labelKo} 추천`, `${CURATION_TAGS[0].labelZh}推荐`));
    }
  }, [pendingSearchQuery, onConsumePendingQuery, runSearch, tr]);

  const handleSelectChannel = async (channel: YouTubeChannel) => {
    setActiveTag('');
    setActiveChannelId(channel.channel_id);
    setLoadingVideos(true);
    setVideoError(null);
    setResultLabel(tr(`${channel.title} 채널 최신 영상`, `${channel.title} 频道最新视频`));

    try {
      const list = await fetchChannelVideos(channel.channel_id, channel.title, 16);
      setVideos(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '채널 영상 목록 조회 실패';
      setVideoError(msg);
      onToast(msg, 'error');
    } finally {
      setLoadingVideos(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    setActiveTag('');
    void runSearch(q);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-canvas">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Search Header */}
        <section className="card-surface rounded-2xl bg-surface border border-line p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-accent/12 border-accent/25 text-accent shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-ink">{tr('YouTube 쉐도잉 탐색', 'YouTube 跟读探索')}</h2>
                <p className="text-xs text-ink-3 mt-0.5">
                  {tr('영어 자막이 포함된 영상을 검색하거나 URL을 붙여넣어 바로 학습을 시작하세요.', '搜索带英文字幕的视频，或直接粘贴链接开始跟读。')}
                </p>
              </div>
            </div>
            <span className="num text-[11px] font-mono text-ink-3">
              {loadingVideos ? tr('불러오는 중...', '加载中...') : tr(`${videos.length}개 영상`, `${videos.length} 个视频`)}
            </span>
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={tr('유튜브 영상 검색 (예: TED-Ed, Modern Family) 또는 URL 붙여넣기...', '搜索 YouTube 视频（如 TED-Ed、Modern Family）或粘贴链接...')}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-canvas border border-line text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loadingVideos}
              className="h-10 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-60"
            >
              {tr('검색', '搜索')}
            </button>
          </form>

          {/* Curation Tag Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CURATION_TAGS.map((tag) => {
              const selected = activeTag === tag.query && !activeChannelId;
              const tagLabel = tr(tag.labelKo, tag.labelZh);
              return (
                <button
                  key={tag.query}
                  type="button"
                  onClick={() => {
                    setActiveTag(tag.query);
                    setSearchInput(tag.query);
                    void runSearch(tag.query, tr(`${tag.labelKo} 추천`, `${tag.labelZh}推荐`));
                  }}
                  className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                    selected
                      ? 'bg-accent/15 text-accent border-accent/40'
                      : 'bg-canvas text-ink-2 border-line hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {tagLabel}
                </button>
              );
            })}
          </div>
        </section>

        {/* Subscriptions Strip */}
        <section className="card-surface rounded-2xl bg-surface border border-line px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
              <Tv className="w-3.5 h-3.5 text-accent" />
              <span>{subsAuthenticated ? tr('내 YouTube 구독 채널', '我的 YouTube 订阅频道') : tr('추천 영어 채널', '推荐英语频道')}</span>
              {subsAuthenticated ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-good/12 text-good text-[10px] font-medium">
                  <UserCheck className="w-3 h-3" />
                  {tr(`연동됨 (${channels.length})`, `已绑定 (${channels.length})`)}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded-md bg-surface-2 border border-line text-ink-3 text-[10px] font-medium">
                  {tr(`기본 추천 (${channels.length})`, `默认推荐 (${channels.length})`)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!subsAuthenticated && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-line text-ink text-[11px] font-medium border border-line transition-colors cursor-pointer"
                >
                  <Link2 className="w-3 h-3 text-accent" />
                  <span>{tr('Google 계정 연동하기', '绑定 Google 账号')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadSubscriptions()}
                disabled={loadingSubs}
                className="inline-flex items-center gap-1 text-[11px] text-ink-3 hover:text-ink transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingSubs ? 'animate-spin' : ''}`} />
                <span>{tr('새로고침', '刷新')}</span>
              </button>
            </div>
          </div>

          {channels.length === 0 ? (
            <p className="text-xs text-ink-3 py-1">{tr('표시할 채널이 없습니다.', '暂无可显示的频道。')}</p>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {channels.map((ch) => {
                const selected = activeChannelId === ch.channel_id;
                return (
                  <button
                    key={ch.channel_id}
                    type="button"
                    onClick={() => void handleSelectChannel(ch)}
                    className={`inline-flex items-center gap-2 h-8 pl-1.5 pr-3 rounded-full border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      selected
                        ? 'bg-accent/15 text-accent border-accent/40'
                        : 'bg-canvas text-ink-2 border-line hover:text-ink hover:border-line-strong'
                    }`}
                  >
                    {ch.thumbnail ? (
                      <img
                        src={ch.thumbnail}
                        alt=""
                        className="w-5 h-5 rounded-full object-cover bg-surface-2"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-5 h-5 rounded-full bg-surface-2 inline-flex items-center justify-center text-[10px] text-ink-3"
                      >
                        {ch.title.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-[160px] truncate">{ch.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Results Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
              {resultLabel}
            </h2>
          </div>

          {loadingVideos ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-6">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-surface border border-line overflow-hidden"
                >
                  <div className="skeleton aspect-video w-full" />
                  <div className="p-3.5 space-y-2">
                    <div className="skeleton h-4 w-5/6 rounded" />
                    <div className="skeleton h-3 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : videoError ? (
            <div className="rounded-2xl bg-danger/10 border border-danger/25 px-4 py-6 text-center space-y-3">
              <p className="text-xs text-danger">{videoError}</p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-surface border border-line text-xs font-medium text-ink hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <span>{tr('설정 열기 (API 키 확인)', '打开设置（检查 API 密钥）')}</span>
              </button>
            </div>
          ) : videos.length === 0 ? (
            <div className="rounded-2xl bg-surface border border-line px-4 py-16 text-center text-xs text-ink-3">
              {tr('검색 결과가 없습니다. 다른 키워드나 큐레이션 태그를 선택해 보세요.', '未找到相关视频，请尝试其他关键词或推荐标签。')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-6">
              {videos.map((card) => (
                <button
                  key={card.video_id}
                  type="button"
                  onClick={() =>
                    onSelectVideo(`https://www.youtube.com/watch?v=${card.video_id}`)
                  }
                  className="card-surface group flex flex-col text-left rounded-2xl bg-surface border border-line hover:border-accent/50 overflow-hidden transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="relative aspect-video w-full bg-surface-2 overflow-hidden">
                    <img
                      src={card.thumbnail}
                      alt={card.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent text-accent-ink text-xs font-semibold shadow-lg">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{tr('학습 시작', '开始学习')}</span>
                      </span>
                    </div>
                    {card.duration_str && (
                      <span className="num absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 text-white font-mono text-[10.5px] font-medium">
                        {card.duration_str}
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                    <h3 className="text-[13px] font-medium text-ink leading-snug line-clamp-2 group-hover:text-accent transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-[11px] text-ink-3 truncate pt-1">
                      {card.channel}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
