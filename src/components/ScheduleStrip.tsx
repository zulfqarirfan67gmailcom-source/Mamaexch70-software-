import { Calendar, MapPin, RefreshCw } from 'lucide-react';
import { Language, MatchFixture } from '../types/exchange';
import { getTranslations } from '../i18n/translations';

interface ScheduleStripProps {
  matches: MatchFixture[];
  selectedMatchId: string;
  onSelectMatch: (matchId: string) => void;
  onQuickRateClick: (match: MatchFixture, teamCode: string, side: 'LAGAI' | 'KHAI', rate: number) => void;
  onClearFilter: () => void;
  onSyncLiveFeeds: () => void;
  syncingFeeds: boolean;
  lang: Language;
}

export function ScheduleStrip({
  matches,
  selectedMatchId,
  onSelectMatch,
  onQuickRateClick,
  onClearFilter,
  onSyncLiveFeeds,
  syncingFeeds,
  lang,
}: ScheduleStripProps) {
  const t = getTranslations(lang);

  return (
    <section aria-label={t.scheduleTitle} className="no-print space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-bold text-[#0F172A] sm:text-base">{t.scheduleTitle}</h2>
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            {matches.length} {lang === 'ur' ? 'میچز' : matches.length === 1 ? 'fixture' : 'fixtures'}
          </span>
        </div>
        <button
          type="button"
          onClick={onSyncLiveFeeds}
          disabled={syncingFeeds}
          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0B65B8] hover:text-[#0B65B8] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncingFeeds ? 'animate-spin' : ''}`} />
          {lang === 'ur' ? 'لائیو ڈیٹا ریفریش' : 'Refresh Live Feed'}
        </button>
      </div>

      {matches.length === 0 ? (
        <div className="flex flex-col items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-6 text-center sm:flex-row sm:text-left">
          <p className="text-sm text-slate-600">{t.noMatchesFilter}</p>
          <button
            type="button"
            onClick={onClearFilter}
            className="cursor-pointer whitespace-nowrap shrink-0 rounded bg-[#0B65B8] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#095397]"
          >
            {t.showAll}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {matches.map((match) => {
            const selected = match.id === selectedMatchId;
            const title = lang === 'ur' ? match.titleUr : match.title;
            const series = lang === 'ur' ? match.seriesUr : match.series;
            const status = lang === 'ur' ? match.statusTextUr : match.statusText;
            const teamAOdds = match.odds[0];

            return (
              <div
                key={match.id}
                className={`flex flex-col justify-between rounded-lg border bg-white p-3.5 transition-colors ${
                  selected
                    ? 'border-[#0B65B8] ring-2 ring-[#0B65B8]/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectMatch(match.id)}
                  className="w-full cursor-pointer text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B65B8] rounded"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-slate-500">
                        <span className={match.inPlay ? 'text-[#B91C1C]' : 'text-slate-600'}>
                          {match.format}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{series}</span>
                      </div>
                      <h3 className="mt-0.5 truncate text-sm font-bold text-[#0F172A] sm:text-[15px]">
                        {title}
                      </h3>
                    </div>
                    <span
                      className={`whitespace-nowrap shrink-0 text-[11px] font-bold ${
                        match.settledWinner
                          ? 'text-emerald-700'
                          : match.inPlay
                          ? 'text-[#B91C1C]'
                          : 'text-slate-500'
                      }`}
                    >
                      {match.settledWinner
                        ? `${match.settledWinner === 'A' ? match.teamA.code : match.teamB.code} ${t.wonSuffix}`
                        : match.ballInPlay
                        ? t.filters['BALL IN PLAY']
                        : status}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Calendar className="h-3 w-3 shrink-0" />
                      {match.dateLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {match.venue}
                    </span>
                  </div>
                </button>

                {/* Bottom row: compact score + Sky-blue Back / Soft-pink Lay cells */}
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
                  <div className="min-w-0 font-mono text-xs font-semibold text-[#1E293B] tabular-nums" dir="ltr">
                    <div className="truncate">
                      {match.teamA.code}: {match.score.displayA}
                    </div>
                    <div className="truncate text-slate-500">
                      {match.teamB.code}: {match.score.displayB}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1" dir="ltr">
                    <button
                      type="button"
                      onClick={() =>
                        onQuickRateClick(match, teamAOdds.teamCode, 'LAGAI', teamAOdds.backRate)
                      }
                      title={`${t.lagai} ${teamAOdds.teamCode}`}
                      className="cursor-pointer rounded bg-[#72BBEF] px-3 py-1.5 text-center transition-colors hover:bg-[#53AAEC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B65B8]"
                    >
                      <div className="font-mono text-xs font-bold leading-none text-[#0F172A] tabular-nums">
                        {teamAOdds.backRate.toFixed(2)}
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold leading-none text-slate-800">
                        {t.back}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onQuickRateClick(match, teamAOdds.teamCode, 'KHAI', teamAOdds.layRate)
                      }
                      title={`${t.khai} ${teamAOdds.teamCode}`}
                      className="cursor-pointer rounded bg-[#FAA9BA] px-3 py-1.5 text-center transition-colors hover:bg-[#F58AA1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
                    >
                      <div className="font-mono text-xs font-bold leading-none text-[#0F172A] tabular-nums">
                        {teamAOdds.layRate.toFixed(2)}
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold leading-none text-slate-800">
                        {t.lay}
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
