import { useState } from 'react';
import { Heart, MessageSquare } from 'lucide-react';
import type { GameState, SocialContext } from '../types/game';
import { getCrestDataUri } from '../assets/offline/crests';
import { getFlagDataUri } from '../assets/offline/flags';
import { formatMoney } from '../engine/currency';

interface SocialFeedViewProps {
  state: GameState;
  onLikePost: (postId: string) => void;
  onOpenClub: (clubId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onOpenManager?: (coachId: string) => void;
}

const FILTERS: { id: 'all' | SocialContext[]; label: string }[] = [
  { id: 'all', label: 'All Feed' },
  { id: ['rivalry'], label: 'Rivals & Derbies' },
  { id: ['takeover'], label: 'Legend Takeovers' },
  { id: ['blockbusterTransfer', 'transfer', 'signing', 'release'], label: '$50M+ & Transfers' },
  { id: ['retirementAnnouncement', 'retirement'], label: 'Retirements' },
  { id: ['mvp', 'award'], label: 'MVPs & Awards' },
  { id: ['appointment', 'sacking'], label: 'Managers' },
  { id: ['legacyKidIntake', 'youthBreakthrough', 'academyUpgrade', 'stadiumUpgrade'], label: 'Youth & Stadiums' },
];

export function SocialFeedView({ state, onLikePost, onOpenClub, onOpenPlayer, onOpenManager }: SocialFeedViewProps) {
  const [filterIdx, setFilterIdx] = useState(0);
  const { currency, exchangeRates } = state.settings;
  const activeFilter = FILTERS[filterIdx].id;

  const posts = state.socialFeed.filter((p) =>
    activeFilter === 'all' ? true : activeFilter.includes(p.context)
  );

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f, idx) => (
          <button
            key={f.label}
            onClick={() => setFilterIdx(idx)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filterIdx === idx
                ? f.label === 'Rivals & Derbies'
                  ? 'bg-rose-600 text-white'
                  : 'bg-emerald-600 text-white'
                : 'border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-[#1f1015] text-slate-600 dark:text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {posts.map((post) => {
          const club = post.clubId ? state.clubs[post.clubId] : undefined;
          const authorPlayer = state.players[post.authorId];
          const authorCoach = state.coaches[post.authorId];
          const authorClub = state.clubs[post.authorId];
          const canClickAuthor = Boolean(
            (authorPlayer && onOpenPlayer) || (authorCoach && onOpenManager) || authorClub
          );
          const handleAuthorClick = () => {
            if (authorPlayer && onOpenPlayer) onOpenPlayer(authorPlayer.id);
            else if (authorCoach && onOpenManager) onOpenManager(authorCoach.id);
            else if (authorClub) onOpenClub(authorClub.id);
          };
          const isRivalry = post.context === 'rivalry';
          return (
            <article
              key={post.id}
              className={`rounded-xl border p-5 ${
                isRivalry
                  ? 'border-rose-400/60 dark:border-rose-700/60 bg-rose-50/75 dark:bg-rose-950/25'
                  : 'border-rose-200/80 dark:border-slate-800 bg-white dark:bg-[#1f1015]'
              }`}
            >
              {isRivalry && (
                <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  <span>TerraceTalk Rivals</span>
                  {post.rivalryType && (
                    <span className="rounded bg-rose-600/15 px-1.5 py-0.5">
                      {post.rivalryType === 'player91' ? '91+ Superstar Duel' : post.rivalryType === 'manager' ? 'Manager Rivalry' : 'Derby Clash'}
                    </span>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {club && (
                    <button onClick={() => onOpenClub(club.id)} title={club.name}>
                      <img src={getCrestDataUri(club)} alt={club.name} className="h-7 w-7 object-contain" />
                    </button>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                      {post.countryCode && (
                        <img src={getFlagDataUri(post.countryCode)} alt={post.countryCode} className="h-3 w-4 rounded-[1px]" />
                      )}
                      {canClickAuthor ? (
                        <button onClick={handleAuthorClick} className="hover:underline text-left">
                          {post.authorName}
                        </button>
                      ) : (
                        <span>{post.authorName}</span>
                      )}
                      <span className="font-normal text-slate-400">{post.authorHandle}</span>
                      {club && !authorClub && (
                        <button
                          onClick={() => onOpenClub(club.id)}
                          className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          · {club.shortName}
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">{post.date}</div>
                  </div>
                </div>
                {post.feeUsdEquiv && (
                  <div className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatMoney(post.feeUsdEquiv, currency, exchangeRates)}
                  </div>
                )}
              </div>

              <h3 className="mt-3 text-base font-bold leading-snug">{post.headline}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{post.body}</p>

              <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                <button
                  onClick={() => onLikePost(post.id)}
                  className={`flex items-center gap-1 hover:text-red-500 transition-colors ${
                    post.likedByUser ? 'text-red-500 font-semibold' : ''
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" fill={post.likedByUser ? 'currentColor' : 'none'} />
                  <span className="font-mono tabular-nums">{post.likes.toLocaleString()}</span>
                </button>
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span className="font-mono tabular-nums">{post.replies.length}</span>
                </span>
              </div>

              {post.replies.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                  {post.replies.map((rep, i) => (
                    <div key={i}>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 mr-1.5">{rep.author}</span>
                      <span className="text-slate-500 dark:text-slate-400">{rep.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
