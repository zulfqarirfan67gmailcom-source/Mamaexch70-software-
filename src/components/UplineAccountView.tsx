import { Trash2, ArrowUpRight } from 'lucide-react';
import {
  Language,
  MatchFixture,
  UplineSettings,
  UplineSummary,
} from '../types/exchange';
import { calcEntryImpacts, formatCredits, formatRate } from '../utils/calculations';

interface UplineAccountViewProps {
  upline: UplineSettings;
  summary: UplineSummary;
  activeMatch: MatchFixture;
  matches: MatchFixture[];
  lang: Language;
  onUpdateUpline: (patch: Partial<UplineSettings>) => void;
  onStartUplineEntry: () => void;
  onRequestDeleteEntry: (entryId: string) => void;
}

export function UplineAccountView({
  upline,
  summary,
  activeMatch,
  matches,
  lang,
  onUpdateUpline,
  onStartUplineEntry,
  onRequestDeleteEntry,
}: UplineAccountViewProps) {
  const matchMap = new Map(matches.map((m) => [m.id, m]));
  const isLena = summary.netLenaDena > 0.5;
  const isDena = summary.netLenaDena < -0.5;

  const sideBreakdown = {
    LAGAI: { count: 0, volume: 0 },
    KHAI: { count: 0, volume: 0 },
    YES: { count: 0, volume: 0 },
    NO: { count: 0, volume: 0 },
  };
  for (const e of summary.entries) {
    sideBreakdown[e.side].count += 1;
    sideBreakdown[e.side].volume += e.amount;
  }

  return (
    <div className="space-y-4">
      {/* Editable Upline Profile Strip */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
        <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-amber-900">
              {lang === 'ur' ? 'اوپر والے (اپ لائن) کا نام' : 'Upline / Master Name'}
            </label>
            <input
              type="text"
              value={upline.name}
              onChange={(e) => onUpdateUpline({ name: e.target.value })}
              placeholder={lang === 'ur' ? 'مثلاً ماسٹر باس' : 'e.g. Master Boss'}
              className="w-full rounded border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-amber-900">
              {lang === 'ur' ? 'اپ لائن کمیشن %' : 'Upline Comm %'}
            </label>
            <input
              type="number"
              step="0.25"
              min="0"
              max="25"
              value={upline.commissionPct}
              onChange={(e) =>
                onUpdateUpline({ commissionPct: Math.max(0, Math.min(25, Number(e.target.value) || 0)) })
              }
              dir="ltr"
              className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-sm font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-amber-900">
              {lang === 'ur' ? 'اپ لائن پارٹنرشپ / شیئر %' : 'Upline Share / Partnership %'}
            </label>
            <input
              type="number"
              step="1"
              min="0"
              max="100"
              value={upline.partnershipPct}
              onChange={(e) =>
                onUpdateUpline({ partnershipPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
              }
              dir="ltr"
              className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-sm font-semibold tabular-nums"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onStartUplineEntry}
          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-[#B45309] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#92400E]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
          {lang === 'ur' ? 'اپ لائن کے ساتھ انٹری لکھیں' : 'Record Trade With Upline'}
        </button>
      </div>

      {/* 3-Column Comparison: Customer Book | Played With Upline | Net Self Position */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3" dir="ltr">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5">
          <div className="text-xs font-bold text-slate-600">
            {lang === 'ur' ? 'کسٹمرز کی بک (Customer Book)' : 'Customer Book (vs Clients)'}
          </div>
          <div className="mt-2 space-y-1 font-mono text-sm font-bold tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500">{activeMatch.teamA.code}:</span>
              <span className={summary.customerBookTeamA >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'}>
                {formatCredits(summary.customerBookTeamA, true)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{activeMatch.teamB.code}:</span>
              <span className={summary.customerBookTeamB >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'}>
                {formatCredits(summary.customerBookTeamB, true)}
              </span>
            </div>
          </div>
          <div className="mt-2 border-t border-slate-100 pt-1.5 font-mono text-xs text-slate-600">
            Settled: <strong>{formatCredits(summary.customerSettledGross, true)}</strong>
          </div>
        </div>

        <div className="rounded-lg border border-amber-300 bg-amber-50/40 p-3.5">
          <div className="text-xs font-bold text-amber-900">
            {lang === 'ur'
              ? `اوپر والے کے ساتھ (${upline.name})`
              : `Played With Upline (${upline.name})`}
          </div>
          <div className="mt-2 space-y-1 font-mono text-sm font-bold tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-600">{activeMatch.teamA.code}:</span>
              <span className={summary.uplineBookTeamA >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'}>
                {formatCredits(summary.uplineBookTeamA, true)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{activeMatch.teamB.code}:</span>
              <span className={summary.uplineBookTeamB >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'}>
                {formatCredits(summary.uplineBookTeamB, true)}
              </span>
            </div>
          </div>
          <div className="mt-2 border-t border-amber-200 pt-1.5 font-mono text-xs text-amber-900">
            Vol: <strong>{formatCredits(summary.totalVolume)}</strong> · Comm:{' '}
            <strong>{formatCredits(summary.commissionAmount)}</strong>
          </div>
        </div>

        <div className="rounded-lg border border-sky-300 bg-sky-50/60 p-3.5">
          <div className="text-xs font-bold text-[#0B5EA8]">
            {lang === 'ur' ? 'آپ کا اپنا خالص بچاؤ (Self Net)' : 'Your Net Self Position'}
          </div>
          <div className="mt-2 space-y-1 font-mono text-sm font-bold tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-600">{activeMatch.teamA.code}:</span>
              <span className={summary.selfNetTeamA >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'}>
                {formatCredits(summary.selfNetTeamA, true)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{activeMatch.teamB.code}:</span>
              <span className={summary.selfNetTeamB >= 0 ? 'text-emerald-700' : 'text-[#B91C1C]'}>
                {formatCredits(summary.selfNetTeamB, true)}
              </span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-sky-200 pt-1.5 text-xs">
            <span className="font-semibold text-slate-600">
              {lang === 'ur' ? 'اپ لائن لینا/دینا:' : 'Upline Net:'}
            </span>
            <span
              className={`font-mono font-extrabold tabular-nums ${
                isLena ? 'text-emerald-700' : isDena ? 'text-[#B91C1C]' : 'text-slate-600'
              }`}
            >
              {formatCredits(Math.abs(summary.netLenaDena))}{' '}
              {isLena ? (lang === 'ur' ? 'لینا' : 'LENA') : isDena ? (lang === 'ur' ? 'دینا' : 'DENA') : 'SETTLED'}
            </span>
          </div>
        </div>
      </div>

      {/* Explicit Boss Lagai / Khai / Yes / No Breakdown Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-amber-300 bg-amber-300 sm:grid-cols-4" dir="ltr">
        <div className="bg-[#E0F2FE] px-3 py-2">
          <div className="text-[10px] font-bold text-[#0C4A6E]">
            {lang === 'ur' ? 'بوس پر لگائی (LAGAI)' : 'Boss LAGAI (Back)'}
          </div>
          <div className="mt-0.5 flex items-baseline justify-between font-mono tabular-nums">
            <span className="text-sm font-extrabold text-[#0C4A6E]">
              {formatCredits(sideBreakdown.LAGAI.volume)}
            </span>
            <span className="text-[10px] font-bold text-slate-600">
              {sideBreakdown.LAGAI.count}x
            </span>
          </div>
        </div>
        <div className="bg-[#FFE4E6] px-3 py-2">
          <div className="text-[10px] font-bold text-[#881337]">
            {lang === 'ur' ? 'بوس پر کھائی (KHAI)' : 'Boss KHAI (Lay)'}
          </div>
          <div className="mt-0.5 flex items-baseline justify-between font-mono tabular-nums">
            <span className="text-sm font-extrabold text-[#881337]">
              {formatCredits(sideBreakdown.KHAI.volume)}
            </span>
            <span className="text-[10px] font-bold text-slate-600">
              {sideBreakdown.KHAI.count}x
            </span>
          </div>
        </div>
        <div className="bg-[#E0F2FE] px-3 py-2">
          <div className="text-[10px] font-bold text-[#0C4A6E]">
            {lang === 'ur' ? 'بوس پر یس (YES)' : 'Boss YES (Session)'}
          </div>
          <div className="mt-0.5 flex items-baseline justify-between font-mono tabular-nums">
            <span className="text-sm font-extrabold text-[#0C4A6E]">
              {formatCredits(sideBreakdown.YES.volume)}
            </span>
            <span className="text-[10px] font-bold text-slate-600">
              {sideBreakdown.YES.count}x
            </span>
          </div>
        </div>
        <div className="bg-[#FFE4E6] px-3 py-2">
          <div className="text-[10px] font-bold text-[#881337]">
            {lang === 'ur' ? 'بوس پر نو (NO)' : 'Boss NO (Session)'}
          </div>
          <div className="mt-0.5 flex items-baseline justify-between font-mono tabular-nums">
            <span className="text-sm font-extrabold text-[#881337]">
              {formatCredits(sideBreakdown.NO.volume)}
            </span>
            <span className="text-[10px] font-bold text-slate-600">
              {sideBreakdown.NO.count}x
            </span>
          </div>
        </div>
      </div>

      {/* Trades Played With Upline Table (Compact Live Software Grid) */}
      <div className="max-h-[55vh] overflow-auto rounded-lg border border-amber-300 bg-white sheet-scroll">
        <table className="w-full min-w-[760px] border-collapse text-[11px] leading-tight">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[#92400E] text-white divide-x divide-amber-800">
              <th className="px-3 py-2.5 text-start font-semibold">
                {lang === 'ur' ? 'وقت' : 'Time'}
              </th>
              <th className="px-3 py-2.5 text-start font-semibold">
                {lang === 'ur' ? 'میچ' : 'Match'}
              </th>
              <th className="px-3 py-2.5 text-start font-semibold">
                {lang === 'ur' ? 'مارکیٹ / ٹیم' : 'Market / Team'}
              </th>
              <th className="px-3 py-2.5 text-center font-semibold">
                {lang === 'ur' ? 'سائیڈ' : 'Side'}
              </th>
              <th className="px-3 py-2.5 text-right font-semibold">
                {lang === 'ur' ? 'بھاؤ / لائن' : 'Bhav / Line'}
              </th>
              <th className="px-3 py-2.5 text-right font-semibold">
                {lang === 'ur' ? 'رقم' : 'Amount'}
              </th>
              <th className="px-3 py-2.5 text-right font-semibold">
                {lang === 'ur' ? 'جیتنے پر (ہمیں)' : 'If Win (Us)'}
              </th>
              <th className="px-3 py-2.5 text-right font-semibold">
                {lang === 'ur' ? 'ہارنے پر (ہمیں)' : 'If Loss (Us)'}
              </th>
              <th className="px-3 py-2.5 text-center font-semibold">
                {lang === 'ur' ? 'اسٹیٹس' : 'Status'}
              </th>
              <th className="px-3 py-2.5 text-center font-semibold">
                {lang === 'ur' ? 'حذف' : 'Action'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {summary.entries.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                  {lang === 'ur'
                    ? 'ابھی اوپر والے (اپ لائن) کے ساتھ کوئی انٹری نہیں لکھی گئی۔ اوپر "اپ لائن کے ساتھ انٹری لکھیں" بٹن دبائیں۔'
                    : 'No trades recorded with your Upline yet. Click "Record Trade With Upline" to log your cutting/hedging entries separately.'}
                </td>
              </tr>
            ) : (
              summary.entries.map((entry) => {
                const m = matchMap.get(entry.matchId);
                const impact = calcEntryImpacts(entry, m);
                const isBack = entry.side === 'LAGAI' || entry.side === 'YES';

                return (
                  <tr key={entry.id} className="divide-x divide-slate-100 even:bg-amber-50/30 hover:bg-amber-50/70">
                    <td className="px-2 py-1 font-mono text-[10px] text-slate-500 tabular-nums" dir="ltr">
                      {entry.createdAt}
                    </td>
                    <td className="px-2 py-1 font-semibold text-slate-800 whitespace-nowrap">
                      {m ? `${m.teamA.code} vs ${m.teamB.code}` : entry.matchId}
                    </td>
                    <td className="px-2 py-1 whitespace-nowrap">
                      <span className="font-bold text-[#0F172A]">{entry.teamCode}</span>
                      <span className="mx-1 text-slate-400">·</span>
                      <span className="text-[10px] text-slate-600">{entry.marketLabel}</span>
                    </td>
                    <td
                      className={`px-2 py-1 text-center text-[10px] font-extrabold ${
                        isBack ? 'bg-[#A7D8FD]/80 text-[#0C4A6E]' : 'bg-[#FBC5D0]/85 text-[#881337]'
                      }`}
                    >
                      {entry.side}
                    </td>
                    <td className="px-2 py-1 text-right font-mono font-bold tabular-nums" dir="ltr">
                      {formatRate(entry.bhav, entry.side)}
                    </td>
                    <td className="px-2 py-1 text-right font-mono font-extrabold tabular-nums" dir="ltr">
                      {formatCredits(entry.amount)}
                    </td>
                    <td className="px-2 py-1 text-right font-mono font-bold text-emerald-700 tabular-nums" dir="ltr">
                      {formatCredits(impact.partyIfWin, true)}
                    </td>
                    <td className="px-2 py-1 text-right font-mono font-bold text-[#B91C1C] tabular-nums" dir="ltr">
                      {formatCredits(impact.partyIfLoss, true)}
                    </td>
                    <td className="px-2 py-1 text-center text-[10px] font-bold">
                      {entry.status}
                    </td>
                    <td className="px-1.5 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => onRequestDeleteEntry(entry.id)}
                        className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-[#DC2626]"
                        aria-label="Delete upline entry"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
