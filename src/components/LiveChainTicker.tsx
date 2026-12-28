import { FancyMarket, Language, MatchFixture, PartyKhataRow } from '../types/exchange';
import { formatCredits } from '../utils/calculations';
import { RateFlashMap } from './LiveTickerStrips';

interface LiveChainTickerProps {
  matches: MatchFixture[];
  activeMatch: MatchFixture;
  khataRows: PartyKhataRow[];
  lang: Language;
  liveClock: string;
  liveRunning: boolean;
  syncingFeeds: boolean;
  rateFlashes: RateFlashMap;
  onToggleLive: () => void;
  onSyncLiveFeeds: () => void;
  onSelectMatch: (matchId: string) => void;
  onSelectOdds: (match: MatchFixture, teamCode: string, side: 'LAGAI' | 'KHAI', rate: number) => void;
  onSelectFancy: (match: MatchFixture, market: FancyMarket, side: 'YES' | 'NO', line: number) => void;
  onSelectParty: (partyName: string) => void;
}

export function LiveChainTicker({
  matches,
  activeMatch,
  khataRows,
  lang,
  liveClock,
  liveRunning,
  syncingFeeds,
  rateFlashes,
  onToggleLive,
  onSyncLiveFeeds,
  onSelectMatch,
  onSelectOdds,
  onSelectFancy,
  onSelectParty,
}: LiveChainTickerProps) {
  const isUr = lang === 'ur';
  const liveMatches = matches.filter((m) => m.inPlay || m.id === activeMatch.id);
  const tickerMatches = liveMatches.length > 0 ? liveMatches : matches.slice(0, 4);

  // Strip 1: Match Odds
  const renderMatchOddsItems = (prefix: string) => (
    <div className="flex items-center gap-2.5 pr-6" dir="ltr">
      {tickerMatches.map((m) => {
        const o0 = m.odds[0];
        const o1 = m.odds[1];
        const flA =
          rateFlashes[`odds:${m.id}:${o0.teamCode}`] === 'up'
            ? 'flash-up'
            : rateFlashes[`odds:${m.id}:${o0.teamCode}`] === 'down'
            ? 'flash-down'
            : '';
        const flB =
          rateFlashes[`odds:${m.id}:${o1.teamCode}`] === 'up'
            ? 'flash-up'
            : rateFlashes[`odds:${m.id}:${o1.teamCode}`] === 'down'
            ? 'flash-down'
            : '';
        return (
          <div key={`${prefix}-${m.id}`} className="flex items-center gap-1 whitespace-nowrap">
            <button
              type="button"
              onClick={() => onSelectMatch(m.id)}
              className="cursor-pointer border border-pink-300 bg-[#5c194f] px-1.5 py-0.5 text-[10px] font-bold text-[#fde047] hover:bg-[#742264]"
            >
              {m.teamA.code} v {m.teamB.code}
              <span className="ml-1 font-mono text-white">{m.score.displayA}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectOdds(m, o0.teamCode, 'LAGAI', o0.backRate)}
              className={`cursor-pointer border border-sky-700 bg-[#72BBEF] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-black ${flA}`}
            >
              {o0.teamCode} {o0.backRate.toFixed(2)}
            </button>
            <button
              type="button"
              onClick={() => onSelectOdds(m, o0.teamCode, 'KHAI', o0.layRate)}
              className={`cursor-pointer border border-rose-600 bg-[#FAA9BA] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-black ${flA}`}
            >
              {o0.layRate.toFixed(2)}
            </button>
            <button
              type="button"
              onClick={() => onSelectOdds(m, o1.teamCode, 'LAGAI', o1.backRate)}
              className={`cursor-pointer border border-sky-700 bg-[#bae6fd] px-1 py-0.5 font-mono text-[10px] font-bold text-black ${flB}`}
            >
              {o1.teamCode} {o1.backRate.toFixed(2)}
            </button>
            <span className="px-0.5 text-[#fde047]">★</span>
          </div>
        );
      })}
    </div>
  );

  // Strip 2: Session / Fancy
  const renderFancyItems = (prefix: string) => (
    <div className="flex items-center gap-2.5 pr-6" dir="ltr">
      {tickerMatches.flatMap((m) =>
        m.fancyMarkets.slice(0, 3).map((fm) => {
          const fmFlash =
            rateFlashes[`fancy:${m.id}:${fm.id}`] === 'up'
              ? 'flash-up'
              : rateFlashes[`fancy:${m.id}:${fm.id}`] === 'down'
              ? 'flash-down'
              : '';
          return (
            <div
              key={`${prefix}-${m.id}-${fm.id}`}
              className={`flex items-center gap-0.5 whitespace-nowrap ${fmFlash}`}
            >
              <span className="border border-pink-300 bg-[#6b215f] px-1.5 py-0.5 text-[10px] font-bold text-pink-100">
                {m.teamA.code} {fm.kind === 'LAMBI' ? 'L' : 'S'}: {fm.titleEn.slice(0, 14)}
              </span>
              <button
                type="button"
                onClick={() => onSelectFancy(m, fm, 'NO', fm.noLine)}
                className="cursor-pointer border border-rose-600 bg-[#FAA9BA] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-black"
                title={`${fm.titleEn} NO`}
              >
                N {fm.noLine}
              </button>
              <button
                type="button"
                onClick={() => onSelectFancy(m, fm, 'YES', fm.yesLine)}
                className="cursor-pointer border border-sky-700 bg-[#72BBEF] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-black"
                title={`${fm.titleEn} YES`}
              >
                Y {fm.yesLine}
              </button>
              <span className="px-0.5 text-pink-300">•</span>
            </div>
          );
        })
      )}
    </div>
  );

  // Strip 3: Party Khata Lena / Dena
  const renderKhataItems = (prefix: string) => {
    const activeRows = khataRows.filter((r) => r.entriesCount > 0 || Math.round(r.netLenaDena) !== 0);
    const displayRows = activeRows.length > 0 ? activeRows : khataRows.slice(0, 6);
    return (
      <div className="flex items-center gap-2.5 pr-6" dir="ltr">
        {displayRows.length === 0 ? (
          <span className="text-[10px] font-bold text-pink-100">
            No party balances yet — add entries to track Lena / Dena live.
          </span>
        ) : (
          displayRows.map((row) => {
            const net = Math.round(row.netLenaDena);
            const isLena = net > 0;
            const isDena = net < 0;
            return (
              <button
                key={`${prefix}-${row.partyId}`}
                type="button"
                onClick={() => onSelectParty(row.partyName)}
                className={`flex cursor-pointer items-center gap-1 border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                  isLena
                    ? 'border-emerald-700 bg-emerald-100 text-[#065f46]'
                    : isDena
                    ? 'border-rose-700 bg-rose-100 text-[#9f1239]'
                    : 'border-pink-300 bg-white text-black'
                }`}
              >
                <span className="font-extrabold">{row.partyName}</span>
                <span className="font-mono font-black">
                  {isLena
                    ? `LENA +${formatCredits(net)}`
                    : isDena
                    ? `DENA -${formatCredits(Math.abs(net))}`
                    : 'EVEN 0'}
                </span>
              </button>
            );
          })
        )}
      </div>
    );
  };

  return (
    <div className="no-print sticky top-[60px] z-20 flex w-full items-stretch border-b-2 border-[#360c30] bg-[#43113b] text-white sm:top-[58px]">
      {/* 3 Stacked Live Ticker Strips */}
      <div className="min-w-0 flex-1 divide-y divide-[#6b215f]">
        {/* Strip 1: Match Odds */}
        <div className="flex items-stretch bg-[#46103d]">
          <div className="flex w-[98px] shrink-0 items-center gap-1 border-r border-pink-300/70 bg-[#9b347e] px-2 py-0.5 text-[9.5px] font-black tracking-wide whitespace-nowrap">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                liveRunning ? 'bg-[#fde047] animate-pulse' : 'bg-slate-300'
              }`}
            />
            <span>{isUr ? 'میچ بھاؤ' : 'MATCH ODDS'}</span>
          </div>
          <div className="ticker-wrapper relative flex-1 overflow-hidden py-0.5">
            <div className={`ticker-track-fast items-center ${!liveRunning ? 'ticker-paused' : ''}`}>
              {renderMatchOddsItems('o1')}
              {renderMatchOddsItems('o2')}
            </div>
          </div>
        </div>

        {/* Strip 2: Session / Fancy */}
        <div className="flex items-stretch bg-[#521547]">
          <div className="flex w-[98px] shrink-0 items-center gap-1 border-r border-pink-300/70 bg-[#7c2467] px-2 py-0.5 text-[9.5px] font-black tracking-wide whitespace-nowrap">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                liveRunning ? 'bg-emerald-300 animate-pulse' : 'bg-slate-300'
              }`}
            />
            <span>{isUr ? 'سیشن فینسی' : 'FANCY / 75-76'}</span>
          </div>
          <div className="ticker-wrapper relative flex-1 overflow-hidden py-0.5">
            <div className={`ticker-track-reverse items-center ${!liveRunning ? 'ticker-paused' : ''}`}>
              {renderFancyItems('f1')}
              {renderFancyItems('f2')}
            </div>
          </div>
        </div>

        {/* Strip 3: Party Khata Lena / Dena */}
        <div className="flex items-stretch bg-[#3d0f36]">
          <div className="flex w-[98px] shrink-0 items-center gap-1 border-r border-pink-300/70 bg-[#5c194f] px-2 py-0.5 text-[9.5px] font-black tracking-wide whitespace-nowrap text-[#fde047]">
            <span>{isUr ? 'پارٹی کھاتہ' : 'KHATA L/D'}</span>
          </div>
          <div className="ticker-wrapper relative flex-1 overflow-hidden py-0.5">
            <div className={`ticker-track-slow items-center ${!liveRunning ? 'ticker-paused' : ''}`}>
              {renderKhataItems('k1')}
              {renderKhataItems('k2')}
            </div>
          </div>
        </div>
      </div>

      {/* Fixed Right Controls */}
      <div
        className="flex shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-pink-300/80 bg-[#5c194f] px-2 py-1"
        dir="ltr"
      >
        <span className="font-mono text-[10px] font-bold text-[#fde047]">{liveClock}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSyncLiveFeeds}
            disabled={syncingFeeds}
            className="win-btn-classic px-1.5 py-0.5 text-[9.5px]"
            title="Sync Real Live API Feeds"
          >
            {syncingFeeds ? '...' : 'Sync'}
          </button>
          <button
            type="button"
            onClick={onToggleLive}
            className="win-btn-yellow px-1.5 py-0.5 text-[9.5px]"
          >
            {liveRunning ? 'LIVE' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
}
