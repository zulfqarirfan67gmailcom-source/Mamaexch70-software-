import { FormEvent, useState } from 'react';
import { Pause, Pencil, Play, Plus, SkipForward, Trash2, X } from 'lucide-react';
import { FancyMarket, Language, MatchFixture } from '../types/exchange';
import { getTranslations } from '../i18n/translations';
import { formatCredits } from '../utils/calculations';
import { RateFlashMap } from './LiveTickerStrips';

interface LiveFancyDeskProps {
  match: MatchFixture;
  bookTeamA: number;
  bookTeamB: number;
  lang: Language;
  autoBall: boolean;
  rateFlashes?: RateFlashMap;
  onToggleAutoBall: () => void;
  onNextBall: () => void;
  onSelectOdds: (teamCode: string, side: 'LAGAI' | 'KHAI', rate: number) => void;
  onSelectFancy: (market: FancyMarket, side: 'YES' | 'NO', line: number, rate: number) => void;
  onAddFancyMarket: (payload: {
    kind: 'LAMBI' | 'FANCY';
    title: string;
    noLine: number;
    yesLine: number;
    noRate: number;
    yesRate: number;
  }) => void;
  onUpdateFancyMarket: (
    marketId: string,
    patch: Partial<Pick<FancyMarket, 'noLine' | 'yesLine' | 'noRate' | 'yesRate' | 'titleEn' | 'titleUr'>>
  ) => void;
  onDeleteFancyMarket: (marketId: string) => void;
  onSettleSingleFancy: (market: FancyMarket, result: 'YES' | 'NO' | null) => void;
  onUpdateOdds: (teamCode: string, backRate: number, layRate: number) => void;
}

function ballBadgeClasses(outcome: string): string {
  switch (outcome) {
    case '4':
      return 'bg-[#0B65B8] text-white';
    case '6':
      return 'bg-[#7C3AED] text-white';
    case 'W':
      return 'bg-[#DC2626] text-white';
    case 'Wd':
    case 'Nb':
      return 'bg-amber-500 text-[#0F172A]';
    case '0':
      return 'bg-slate-200 text-slate-800';
    default:
      return 'bg-emerald-600 text-white';
  }
}

export function LiveFancyDesk({
  match,
  bookTeamA,
  bookTeamB,
  lang,
  autoBall,
  rateFlashes = {},
  onToggleAutoBall,
  onNextBall,
  onSelectOdds,
  onSelectFancy,
  onAddFancyMarket,
  onUpdateFancyMarket,
  onDeleteFancyMarket,
  onSettleSingleFancy,
  onUpdateOdds,
}: LiveFancyDeskProps) {
  const t = getTranslations(lang);
  const lambiMarkets = match.fancyMarkets.filter((m) => m.kind === 'LAMBI');
  const fancyMarkets = match.fancyMarkets.filter((m) => m.kind === 'FANCY');
  const matchTitle = lang === 'ur' ? match.titleUr : match.title;
  const recentBalls = match.ballFeed.slice(0, 6);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newKind, setNewKind] = useState<'LAMBI' | 'FANCY'>('FANCY');
  const [newTitle, setNewTitle] = useState('');
  const [newNoLine, setNewNoLine] = useState('48');
  const [newYesLine, setNewYesLine] = useState('49');
  const [newNoRate, setNewNoRate] = useState('100');
  const [newYesRate, setNewYesRate] = useState('100');

  const [editingMarketId, setEditingMarketId] = useState<string | null>(null);
  const [editModeOdds, setEditModeOdds] = useState(false);

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const noLine = Number(newNoLine);
    const yesLine = Number(newYesLine);
    const noRate = Number(newNoRate) || 100;
    const yesRate = Number(newYesRate) || 100;
    if (!title || !Number.isFinite(noLine) || !Number.isFinite(yesLine)) return;

    onAddFancyMarket({
      kind: newKind,
      title,
      noLine,
      yesLine,
      noRate,
      yesRate,
    });
    setNewTitle('');
    setNewNoLine(String(noLine + 10));
    setNewYesLine(String(yesLine + 10));
    setShowAddForm(false);
  };

  const renderMarketList = (list: FancyMarket[], emptyText: string) => {
    if (list.length === 0) {
      return (
        <div className="rounded border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
          {emptyText}
        </div>
      );
    }

    return (
      <div className="divide-y divide-slate-200 rounded border border-slate-200 bg-white">
        {list.map((mkt) => {
          const flash = rateFlashes[`fancy:${match.id}:${mkt.id}`];
          const flashClass = flash === 'up' ? 'flash-up' : flash === 'down' ? 'flash-down' : '';
          const isEditing = editingMarketId === mkt.id;

          return (
            <div key={mkt.id} className="px-3 py-2 hover:bg-slate-50/80">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-[#0F172A] sm:text-[13px]">
                    {lang === 'ur' ? mkt.titleUr : mkt.titleEn}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                    {mkt.settledResult && (
                      <span className="font-bold text-emerald-700">
                        Settled: {mkt.settledResult}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingMarketId(isEditing ? null : mkt.id)}
                      className="inline-flex cursor-pointer items-center gap-0.5 text-[10px] font-semibold text-[#0B5EA8] hover:underline"
                    >
                      <Pencil className="h-2.5 w-2.5" />
                      {isEditing
                        ? lang === 'ur'
                          ? 'بند کریں'
                          : 'Done'
                        : lang === 'ur'
                        ? 'ترمیم'
                        : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFancyMarket(mkt.id)}
                      className="inline-flex cursor-pointer items-center gap-0.5 text-[10px] font-semibold text-[#B91C1C] hover:underline"
                      title={lang === 'ur' ? 'حذف کریں' : 'Delete market'}
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5" dir="ltr">
                  <button
                    type="button"
                    onClick={() => onSelectFancy(mkt, 'NO', mkt.noLine, mkt.noRate)}
                    className={`w-[70px] cursor-pointer rounded bg-[#FAA9BA] px-2 py-1.5 text-center transition-colors hover:bg-[#F68CA3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] ${flashClass}`}
                  >
                    <div className="font-mono text-sm font-extrabold leading-none text-[#0F172A] tabular-nums">
                      {mkt.noLine}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] font-semibold leading-none text-slate-800 tabular-nums">
                      {mkt.noRate}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectFancy(mkt, 'YES', mkt.yesLine, mkt.yesRate)}
                    className={`w-[70px] cursor-pointer rounded bg-[#72BBEF] px-2 py-1.5 text-center transition-colors hover:bg-[#4FA6EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B65B8] ${flashClass}`}
                  >
                    <div className="font-mono text-sm font-extrabold leading-none text-[#0F172A] tabular-nums">
                      {mkt.yesLine}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] font-semibold leading-none text-slate-800 tabular-nums">
                      {mkt.yesRate}
                    </div>
                  </button>
                </div>
              </div>

              {/* Inline manual editor for lines, rates, and settlement */}
              {isEditing && (
                <div
                  className="mt-2 space-y-2 rounded border border-sky-200 bg-sky-50/70 p-2.5 text-[11px]"
                  dir="ltr"
                >
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <label className="block">
                      <span className="font-semibold text-slate-600">NO Line</span>
                      <input
                        type="number"
                        step="any"
                        value={mkt.noLine}
                        onChange={(e) =>
                          onUpdateFancyMarket(mkt.id, { noLine: Number(e.target.value) || 0 })
                        }
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-bold tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-600">YES Line</span>
                      <input
                        type="number"
                        step="any"
                        value={mkt.yesLine}
                        onChange={(e) =>
                          onUpdateFancyMarket(mkt.id, { yesLine: Number(e.target.value) || 0 })
                        }
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-bold tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-600">NO Rate</span>
                      <input
                        type="number"
                        step="any"
                        value={mkt.noRate}
                        onChange={(e) =>
                          onUpdateFancyMarket(mkt.id, { noRate: Number(e.target.value) || 100 })
                        }
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-600">YES Rate</span>
                      <input
                        type="number"
                        step="any"
                        value={mkt.yesRate}
                        onChange={(e) =>
                          onUpdateFancyMarket(mkt.id, { yesRate: Number(e.target.value) || 100 })
                        }
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateFancyMarket(mkt.id, {
                            noLine: Math.max(0, mkt.noLine - 1),
                            yesLine: Math.max(1, mkt.yesLine - 1),
                          })
                        }
                        className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 font-mono font-bold hover:bg-slate-100"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateFancyMarket(mkt.id, {
                            noLine: mkt.noLine + 1,
                            yesLine: mkt.yesLine + 1,
                          })
                        }
                        className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 font-mono font-bold hover:bg-slate-100"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateFancyMarket(mkt.id, {
                            noLine: mkt.noLine + 5,
                            yesLine: mkt.yesLine + 5,
                          })
                        }
                        className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 font-mono font-bold hover:bg-slate-100"
                      >
                        +5
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSettleSingleFancy(mkt, 'NO')}
                        className="cursor-pointer rounded bg-[#E15375] px-2 py-0.5 font-bold text-white hover:bg-[#BE123C]"
                      >
                        NO Won
                      </button>
                      <button
                        type="button"
                        onClick={() => onSettleSingleFancy(mkt, 'YES')}
                        className="cursor-pointer rounded bg-[#0B65B8] px-2 py-0.5 font-bold text-white hover:bg-[#095397]"
                      >
                        YES Won
                      </button>
                      {mkt.settledResult && (
                        <button
                          type="button"
                          onClick={() => onSettleSingleFancy(mkt, null)}
                          className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Open
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section aria-label={t.liveDeskTitle} className="no-print space-y-4">
      {/* Live Scoreboard Header Card */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1E293B] px-4 py-3 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-sky-200">
              <span>{t.liveDeskTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{match.venue}</span>
            </div>
            <h2 className="mt-0.5 text-base font-extrabold tracking-tight text-white sm:text-lg">
              {matchTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3" dir="ltr">
            <div className="text-right">
              <div className="font-mono text-lg font-extrabold leading-none text-[#E5FF29] tabular-nums sm:text-xl">
                {match.sport === 'Cricket'
                  ? `${match.score.runs}/${match.score.wickets} (${match.score.overs}.${match.score.balls})`
                  : `${match.score.displayA}  -  ${match.score.displayB}`}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">
                {match.score.runRateLabel} · P&apos;ship {match.score.partnership}
              </div>
            </div>
          </div>
        </div>

        {/* Match Odds Ladder */}
        <div className="p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-[#0F172A] sm:text-sm">{t.matchOdds}</h3>
              <button
                type="button"
                onClick={() => setEditModeOdds((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-[#0B65B8] hover:text-[#0B5EA8]"
              >
                <Pencil className="h-2.5 w-2.5" />
                {editModeOdds
                  ? lang === 'ur'
                    ? 'ترمیم بند کریں'
                    : 'Done'
                  : lang === 'ur'
                  ? 'ریٹ خود سیٹ کریں'
                  : 'Edit Rates'}
              </button>
            </div>
            <div className="flex items-center gap-6 pr-2 text-[11px] font-bold text-slate-600" dir="ltr">
              <span className="w-[78px] text-center">{t.lagai}</span>
              <span className="w-[78px] text-center">{t.khai}</span>
            </div>
          </div>

          <div className="overflow-x-auto sheet-scroll">
            <div className="min-w-[340px] divide-y divide-slate-200 rounded border border-slate-200">
              {match.odds.map((row, idx) => {
                const netBook = idx === 0 ? bookTeamA : bookTeamB;
                const displayName = lang === 'ur' ? row.teamNameUr : row.teamName;
                const flash = rateFlashes[`odds:${match.id}:${row.teamCode}`];
                const flashClass =
                  flash === 'up' ? 'flash-up' : flash === 'down' ? 'flash-down' : '';
                return (
                  <div
                    key={row.teamCode}
                    className="flex flex-wrap items-center justify-between gap-3 bg-white px-3 py-2.5 hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-sm font-bold text-[#0F172A]">{displayName}</span>
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          ({row.teamCode})
                        </span>
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-xs font-bold tabular-nums ${
                          netBook > 0
                            ? 'text-emerald-700'
                            : netBook < 0
                            ? 'text-[#B91C1C]'
                            : 'text-slate-500'
                        }`}
                        dir="ltr"
                      >
                        {row.teamCode} {t.bookSuffix}: {formatCredits(netBook, true)}
                      </div>
                    </div>

                    {editModeOdds ? (
                      <div className="flex shrink-0 items-center gap-2" dir="ltr">
                        <label className="text-[10px] font-semibold text-slate-600">
                          Back
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={row.backRate}
                            onChange={(e) =>
                              onUpdateOdds(
                                row.teamCode,
                                Math.max(0.01, Number(e.target.value) || 0.01),
                                row.layRate
                              )
                            }
                            className="ml-1 w-[64px] rounded border border-sky-400 bg-sky-50 px-1.5 py-1 font-mono text-xs font-bold tabular-nums"
                          />
                        </label>
                        <label className="text-[10px] font-semibold text-slate-600">
                          Lay
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={row.layRate}
                            onChange={(e) =>
                              onUpdateOdds(
                                row.teamCode,
                                row.backRate,
                                Math.max(0.01, Number(e.target.value) || 0.01)
                              )
                            }
                            className="ml-1 w-[64px] rounded border border-rose-400 bg-rose-50 px-1.5 py-1 font-mono text-xs font-bold tabular-nums"
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="flex shrink-0 items-center gap-1.5" dir="ltr">
                        <button
                          type="button"
                          onClick={() => onSelectOdds(row.teamCode, 'LAGAI', row.backRate)}
                          className={`w-[78px] cursor-pointer rounded bg-[#72BBEF] px-2 py-2 text-center transition-colors hover:bg-[#4FA6EA] active:bg-[#3A95E0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B65B8] ${flashClass}`}
                        >
                          <div className="font-mono text-sm font-extrabold leading-none text-[#0F172A] tabular-nums">
                            {row.backRate.toFixed(2)}
                          </div>
                          <div className="mt-1 font-mono text-[10px] font-medium leading-none text-slate-800 tabular-nums">
                            {Math.round(row.backSize / 1000)}k
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectOdds(row.teamCode, 'KHAI', row.layRate)}
                          className={`w-[78px] cursor-pointer rounded bg-[#FAA9BA] px-2 py-2 text-center transition-colors hover:bg-[#F68CA3] active:bg-[#F1738E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] ${flashClass}`}
                        >
                          <div className="font-mono text-sm font-extrabold leading-none text-[#0F172A] tabular-nums">
                            {row.layRate.toFixed(2)}
                          </div>
                          <div className="mt-1 font-mono text-[10px] font-medium leading-none text-slate-800 tabular-nums">
                            {Math.round(row.laySize / 1000)}k
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add Custom Lambi / Fancy Market Toolbar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs font-bold text-[#0F172A]">
              {lang === 'ur'
                ? 'اپنی مرضی کی لمبی یا فینسی مارکیٹ خود بنائیں اور ریٹ کنٹرول کریں'
                : 'Add & control unlimited custom Lambi & Fancy markets'}
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded bg-[#0F766E] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#0D625B]"
            >
              {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showAddForm
                ? lang === 'ur'
                  ? 'بند کریں'
                  : 'Close'
                : lang === 'ur'
                ? '+ نئی لمبی / فینسی شامل کریں'
                : '+ Add Lambi / Fancy'}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddSubmit}
              className="mt-2.5 grid grid-cols-2 gap-2.5 rounded-lg border border-teal-200 bg-teal-50/70 p-3 md:grid-cols-7"
            >
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  {lang === 'ur' ? 'قسم' : 'Type'}
                </label>
                <select
                  value={newKind}
                  onChange={(e) => setNewKind(e.target.value as 'LAMBI' | 'FANCY')}
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-[#0F172A]"
                >
                  <option value="FANCY">{t.fancy}</option>
                  <option value="LAMBI">{t.lambi}</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  {lang === 'ur' ? 'لمبی / فینسی کا نام' : 'Market Name'}
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={lang === 'ur' ? 'مثلاً 6 اوور سیشن یا بابر رنز' : 'e.g. 6 Over Session / Babar Runs'}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  NO Line
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={newNoLine}
                  onChange={(e) => setNewNoLine(e.target.value)}
                  dir="ltr"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  YES Line
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={newYesLine}
                  onChange={(e) => setNewYesLine(e.target.value)}
                  dir="ltr"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Rate (N/Y)
                </label>
                <div className="flex gap-1" dir="ltr">
                  <input
                    type="number"
                    step="any"
                    value={newNoRate}
                    onChange={(e) => setNewNoRate(e.target.value)}
                    className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1.5 font-mono text-xs tabular-nums"
                    title="NO Rate"
                  />
                  <input
                    type="number"
                    step="any"
                    value={newYesRate}
                    onChange={(e) => setNewYesRate(e.target.value)}
                    className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1.5 font-mono text-xs tabular-nums"
                    title="YES Rate"
                  />
                </div>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full cursor-pointer whitespace-nowrap rounded bg-[#0F766E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0D625B]"
                >
                  {lang === 'ur' ? 'شامل کریں' : 'Save Market'}
                </button>
              </div>
            </form>
          )}

          {/* Lambi & Fancy Boxes */}
          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0F172A] sm:text-sm">
                  {t.lambi} ({lambiMarkets.length})
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600" dir="ltr">
                  <span className="w-[70px] text-center">{t.lay} {t.no}</span>
                  <span className="w-[70px] text-center">{t.back} {t.yes}</span>
                </div>
              </div>
              {renderMarketList(
                lambiMarkets,
                lang === 'ur' ? 'کوئی لمبی مارکیٹ نہیں۔ اوپر سے شامل کریں۔' : 'No Lambi markets yet. Add one above.'
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0F172A] sm:text-sm">
                  {t.fancy} ({fancyMarkets.length})
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600" dir="ltr">
                  <span className="w-[70px] text-center">{t.lay} {t.no}</span>
                  <span className="w-[70px] text-center">{t.back} {t.yes}</span>
                </div>
              </div>
              {renderMarketList(
                fancyMarkets,
                lang === 'ur' ? 'کوئی فینسی مارکیٹ نہیں۔ اوپر سے شامل کریں۔' : 'No Fancy markets yet. Add one above.'
              )}
            </div>
          </div>

          {/* Ball-by-Ball Feed & Next Ball controls */}
          <div className="mt-4 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-bold text-[#0F172A] sm:text-sm">{t.ballByBall}</h3>
                <div className="flex items-center gap-1" dir="ltr">
                  {recentBalls.map((ball) => (
                    <span
                      key={ball.id}
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded px-1 font-mono text-[11px] font-bold tabular-nums ${ballBadgeClasses(
                        ball.outcome
                      )}`}
                      title={`${ball.overLabel}: ${ball.outcome}`}
                    >
                      {ball.outcome}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleAutoBall}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    autoBall
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {autoBall ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {autoBall ? t.autoBallOn : t.autoBallOff}
                </button>
                <button
                  type="button"
                  onClick={onNextBall}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-[#0B65B8] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#095397] active:bg-[#084478]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {t.nextBall}
                </button>
              </div>
            </div>

            <div className="mt-2.5 max-h-44 divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200 bg-slate-50/60 sheet-scroll">
              {match.ballFeed.slice(0, 12).map((ball) => (
                <div key={ball.id} className="flex items-start gap-2.5 px-3 py-2 text-xs">
                  <span
                    className="mt-0.5 shrink-0 font-mono text-[11px] font-bold text-slate-600 tabular-nums"
                    dir="ltr"
                  >
                    {ball.overLabel}
                  </span>
                  <span
                    className={`mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded px-1 font-mono text-[10px] font-bold tabular-nums ${ballBadgeClasses(
                      ball.outcome
                    )}`}
                    dir="ltr"
                  >
                    {ball.outcome}
                  </span>
                  <p className="flex-1 text-slate-700">
                    {lang === 'ur' ? ball.commentaryUr : ball.commentaryEn}
                  </p>
                  <span className="hidden shrink-0 font-mono text-[10px] text-slate-400 tabular-nums sm:inline" dir="ltr">
                    {ball.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
