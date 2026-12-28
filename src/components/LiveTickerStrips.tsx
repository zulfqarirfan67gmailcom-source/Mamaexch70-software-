import { Pause, Play } from 'lucide-react';
import { FancyMarket, Language, MatchFixture, SheetEntry } from '../types/exchange';
import { formatCredits, formatRate } from '../utils/calculations';

export type RateFlashMap = Record<string, 'up' | 'down'>;

interface LiveTickerStripsProps {
  matches: MatchFixture[];
  entries: SheetEntry[];
  lang: Language;
  liveClock: string;
  liveRunning: boolean;
  totalVolume: number;
  totalExposure: number;
  rateFlashes: RateFlashMap;
  onToggleLive: () => void;
  onSelectMatch: (matchId: string) => void;
  onSelectOdds: (match: MatchFixture, teamCode: string, side: 'LAGAI' | 'KHAI', rate: number) => void;
  onSelectFancy: (
    match: MatchFixture,
    market: FancyMarket,
    side: 'YES' | 'NO',
    line: number
  ) => void;
}

export function LiveTickerStrips({
  matches,
  entries,
  lang,
  liveClock,
  liveRunning,
  totalVolume,
  totalExposure,
  rateFlashes,
  onToggleLive,
  onSelectMatch,
  onSelectOdds,
  onSelectFancy,
}: LiveTickerStripsProps) {
  const pausedClass = liveRunning ? '' : 'ticker-paused';

  const scoreItems = matches.map((m) => ({
    id: m.id,
    code: `${m.teamA.code} vs ${m.teamB.code}`,
    format: m.format,
    score:
      m.sport === 'Cricket'
        ? `${m.score.runs}/${m.score.wickets} (${m.score.overs}.${m.score.balls})`
        : `${m.score.displayA} - ${m.score.displayB}`,
    rr: m.score.runRateLabel,
    inPlay: m.inPlay,
  }));

  const oddsItems = matches.flatMap((m) =>
    m.odds.map((o) => ({
      key: `${m.id}-${o.teamCode}`,
      match: m,
      odds: o,
      flash: rateFlashes[`odds:${m.id}:${o.teamCode}`],
    }))
  );

  const fancyItems = matches.flatMap((m) =>
    m.fancyMarkets.map((fm) => ({
      key: `${m.id}-${fm.id}`,
      match: m,
      market: fm,
      flash: rateFlashes[`fancy:${m.id}:${fm.id}`],
    }))
  );

  const entryItems =
    entries.length > 0
      ? entries.slice(0, 12).map((e) => ({
          id: e.id,
          text: `${e.partyName} · ${e.teamCode} ${e.side} ${formatRate(e.bhav, e.side)} · ${formatCredits(e.amount)}`,
          isBack: e.side === 'LAGAI' || e.side === 'YES',
        }))
      : [
          {
            id: 'empty-1',
            text: lang === 'ur' ? 'شیٹ میں نئی انٹری درج کریں' : 'Ready for new live entries',
            isBack: true,
          },
        ];

  return (
    <div
      className="no-print w-full overflow-hidden border-b border-slate-300 bg-[#0F172A] text-white"
      dir="ltr"
    >
      {/* Strip 1: LIVE SCORES & CLOCK */}
      <div className="ticker-wrapper flex h-8 items-center border-b border-slate-700/80 bg-[#0B1220]">
        <div className="z-10 flex h-full shrink-0 items-center gap-1.5 bg-[#DC2626] px-2.5 text-[10px] font-extrabold tracking-wide text-white sm:px-3">
          <span>{lang === 'ur' ? 'لائیو اسکور' : 'LIVE SCORES'}</span>
        </div>

        <div className="flex-1 overflow-hidden">
          <div className={`ticker-track-slow items-center gap-6 px-4 ${pausedClass}`}>
            {[...scoreItems, ...scoreItems].map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => onSelectMatch(item.id)}
                className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-[11px] hover:text-[#E5FF29]"
              >
                <span className="font-bold text-[#E5FF29]">{item.code}</span>
                <span className="font-mono font-bold text-white tabular-nums">{item.score}</span>
                <span className="font-mono text-[10px] text-sky-300 tabular-nums">{item.rr}</span>
                <span className={item.inPlay ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                  {item.inPlay ? 'LIVE' : item.format}
                </span>
                <span className="text-slate-600">|</span>
              </button>
            ))}
          </div>
        </div>

        <div className="z-10 flex h-full shrink-0 items-center gap-2 border-l border-slate-700 bg-[#0F172A] px-2.5">
          <span className="hidden font-mono text-[10px] font-bold text-[#E5FF29] tabular-nums sm:inline">
            {liveClock}
          </span>
          <button
            type="button"
            onClick={onToggleLive}
            className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-bold transition-colors ${
              liveRunning
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-slate-600 text-white hover:bg-slate-500'
            }`}
            title={liveRunning ? 'Pause live ticker' : 'Resume live ticker'}
          >
            {liveRunning ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
            {liveRunning ? 'LIVE' : 'PAUSED'}
          </button>
        </div>
      </div>

      {/* Strip 2: LIVE MATCH ODDS (LAGAI / KHAI) */}
      <div className="ticker-wrapper flex h-9 items-center border-b border-sky-800/70 bg-[#0F2740]">
        <div className="z-10 flex h-full shrink-0 items-center bg-[#0B65B8] px-2.5 text-[10px] font-extrabold tracking-wide text-white sm:px-3">
          {lang === 'ur' ? 'لگائی / کھائی' : 'LAGAI / KHAI'}
        </div>

        <div className="flex-1 overflow-hidden">
          <div className={`ticker-track items-center gap-3 px-3 ${pausedClass}`}>
            {[...oddsItems, ...oddsItems].map((item, idx) => {
              const flashClass =
                item.flash === 'up' ? 'flash-up' : item.flash === 'down' ? 'flash-down' : '';
              return (
                <div
                  key={`${item.key}-${idx}`}
                  className={`flex shrink-0 items-center gap-1.5 rounded bg-[#163656] px-2 py-1 text-[11px] ${flashClass}`}
                >
                  <span className="font-bold text-slate-100 whitespace-nowrap">
                    {item.odds.teamCode}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectOdds(item.match, item.odds.teamCode, 'LAGAI', item.odds.backRate)
                    }
                    className="cursor-pointer rounded bg-[#72BBEF] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#0F172A] tabular-nums hover:bg-[#4FA6EA]"
                  >
                    L {item.odds.backRate.toFixed(2)}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectOdds(item.match, item.odds.teamCode, 'KHAI', item.odds.layRate)
                    }
                    className="cursor-pointer rounded bg-[#FAA9BA] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#0F172A] tabular-nums hover:bg-[#F58AA1]"
                  >
                    K {item.odds.layRate.toFixed(2)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Strip 3: LIVE LAMBI & FANCY (NO / YES) */}
      <div className="ticker-wrapper flex h-9 items-center border-b border-slate-700/80 bg-[#132A2E]">
        <div className="z-10 flex h-full shrink-0 items-center bg-[#0F766E] px-2.5 text-[10px] font-extrabold tracking-wide text-white sm:px-3">
          {lang === 'ur' ? 'لمبی / فینسی' : 'LAMBI / FANCY'}
        </div>

        <div className="flex-1 overflow-hidden">
          <div className={`ticker-track-reverse items-center gap-3 px-3 ${pausedClass}`}>
            {[...fancyItems, ...fancyItems].map((item, idx) => {
              const flashClass =
                item.flash === 'up' ? 'flash-up' : item.flash === 'down' ? 'flash-down' : '';
              return (
                <div
                  key={`${item.key}-${idx}`}
                  className={`flex shrink-0 items-center gap-1.5 rounded bg-[#1B3A40] px-2 py-1 text-[11px] ${flashClass}`}
                >
                  <span className="max-w-[140px] truncate font-semibold text-teal-100 whitespace-nowrap">
                    {item.match.teamA.code}: {lang === 'ur' ? item.market.titleUr : item.market.titleEn}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectFancy(item.match, item.market, 'NO', item.market.noLine)
                    }
                    className="cursor-pointer rounded bg-[#FAA9BA] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#0F172A] tabular-nums hover:bg-[#F58AA1]"
                  >
                    N {item.market.noLine}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectFancy(item.match, item.market, 'YES', item.market.yesLine)
                    }
                    className="cursor-pointer rounded bg-[#72BBEF] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#0F172A] tabular-nums hover:bg-[#4FA6EA]"
                  >
                    Y {item.market.yesLine}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Strip 4: LIVE SHEET & BOOK STREAM */}
      <div className="ticker-wrapper flex h-7 items-center bg-[#1E293B]">
        <div className="z-10 flex h-full shrink-0 items-center bg-[#E5FF29] px-2.5 text-[10px] font-extrabold tracking-wide text-[#0F172A] sm:px-3">
          {lang === 'ur' ? 'آٹو شیٹ' : 'LIVE SHEET'}
        </div>

        <div className="flex-1 overflow-hidden">
          <div className={`ticker-track-fast items-center gap-6 px-4 text-[11px] ${pausedClass}`}>
            {[...entryItems, ...entryItems].map((item, idx) => (
              <span
                key={`${item.id}-${idx}`}
                className="flex items-center gap-2 whitespace-nowrap font-mono tabular-nums"
              >
                <span className={item.isBack ? 'text-[#72BBEF]' : 'text-[#FAA9BA]'}>
                  {item.text}
                </span>
                <span className="text-slate-600">•</span>
              </span>
            ))}
          </div>
        </div>

        <div className="z-10 hidden h-full shrink-0 items-center gap-3 border-l border-slate-700 bg-[#0F172A] px-3 font-mono text-[10px] tabular-nums md:flex">
          <span className="text-slate-300">
            VOL: <strong className="text-white">{formatCredits(totalVolume)}</strong>
          </span>
          <span className="text-slate-300">
            EXP: <strong className="text-[#FFE082]">{formatCredits(totalExposure)}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
