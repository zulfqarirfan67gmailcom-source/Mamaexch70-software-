import { useMemo } from 'react';
import { PartyKhataRow, Language } from '../types/exchange';
import { formatCredits } from '../utils/calculations';

interface SplitResultSheetProps {
  rows: PartyKhataRow[];
  title: string;
  subtitle?: string;
  lang: Language;
  scope: 'MATCH' | 'ALL';
  onChangeScope?: (scope: 'MATCH' | 'ALL') => void;
  onFilterByParty?: (partyName: string) => void;
}

export function SplitResultSheet({
  rows,
  title,
  subtitle,
  lang,
  scope,
  onChangeScope,
  onFilterByParty,
}: SplitResultSheetProps) {
  const isUr = lang === 'ur';

  const { lenaRows, denaRows, evenRows, totalLena, totalDena, netBalance } = useMemo(() => {
    const active = rows.filter((r) => r.entriesCount > 0);
    const lena = active
      .filter((r) => Math.round(r.netLenaDena) > 0)
      .sort((a, b) => b.netLenaDena - a.netLenaDena);
    const dena = active
      .filter((r) => Math.round(r.netLenaDena) < 0)
      .sort((a, b) => a.netLenaDena - b.netLenaDena);
    const even = active.filter((r) => Math.round(r.netLenaDena) === 0);

    const sumLena = lena.reduce((s, r) => s + r.netLenaDena, 0);
    const sumDena = dena.reduce((s, r) => s + Math.abs(r.netLenaDena), 0);

    return {
      lenaRows: lena,
      denaRows: dena,
      evenRows: even,
      totalLena: sumLena,
      totalDena: sumDena,
      netBalance: sumLena - sumDena,
    };
  }, [rows]);

  return (
    <div className="overflow-hidden rounded-lg border-2 border-slate-300 bg-white">
      {/* Banner Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-[#1E293B] px-4 py-3 text-white">
        <div>
          <h3 className="text-base font-extrabold sm:text-lg">{title}</h3>
          {subtitle && <p className="text-xs text-slate-300">{subtitle}</p>}
        </div>
        {onChangeScope && (
          <div className="flex items-center gap-1 rounded bg-slate-800 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => onChangeScope('MATCH')}
              className={`cursor-pointer whitespace-nowrap rounded px-3 py-1.5 transition-colors ${
                scope === 'MATCH'
                  ? 'bg-[#0B65B8] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isUr ? 'یہ میچ' : 'This Match'}
            </button>
            <button
              type="button"
              onClick={() => onChangeScope('ALL')}
              className={`cursor-pointer whitespace-nowrap rounded px-3 py-1.5 transition-colors ${
                scope === 'ALL'
                  ? 'bg-[#0B65B8] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isUr ? 'تمام میچز' : 'All Matches'}
            </button>
          </div>
        )}
      </div>

      {/* Two-Part Big Side-by-Side Split Tables */}
      <div className="grid grid-cols-1 divide-y-2 divide-slate-300 lg:grid-cols-2 lg:divide-x-2 lg:divide-y-0">
        {/* PART 1: WIN / LENA (Receivable / Parties who owe us) */}
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-700 px-4 py-2.5 text-white">
            <span className="text-sm font-extrabold sm:text-base">
              {isUr ? 'حصہ 1 — جیت / لینا (WIN · LENA)' : 'Part 1 — WIN / LENA (Receivable)'}
            </span>
            <span className="font-mono text-xs font-extrabold tabular-nums sm:text-sm" dir="ltr">
              {lenaRows.length} {isUr ? 'پارٹیاں' : 'parties'} · +{formatCredits(totalLena)}
            </span>
          </div>
          <div className="min-h-[360px] max-h-[75vh] flex-1 overflow-auto sheet-scroll">
            <table className="w-full border-collapse text-xs leading-snug">
              <thead className="sticky top-0 z-10">
                <tr className="border-b-2 border-emerald-200 bg-emerald-50 text-emerald-950 divide-x divide-emerald-100">
                  <th className="w-9 px-2 py-2 text-center font-bold">#</th>
                  <th className="px-2.5 py-2 text-start font-bold">{isUr ? 'نام' : 'Party'}</th>
                  <th className="px-2 py-2 text-right font-bold">{isUr ? 'انٹریز' : 'Qty'}</th>
                  <th className="px-2 py-2 text-right font-bold">{isUr ? 'والیوم' : 'Volume'}</th>
                  <th className="px-3 py-2 text-right font-bold">{isUr ? 'لینا رقم' : 'WIN / LENA'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {lenaRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-xs font-medium text-slate-400">
                      {isUr ? 'فی الحال کوئی جیت / لینا پارٹی نہیں۔' : 'No win / receivable parties yet.'}
                    </td>
                  </tr>
                ) : (
                  lenaRows.map((row, idx) => (
                    <tr key={row.partyId} className="divide-x divide-slate-100 even:bg-slate-50/70 hover:bg-emerald-50/60">
                      <td className="px-2 py-2 text-center font-mono text-[11px] text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-2.5 py-2 font-bold text-[#0F172A]">
                        {onFilterByParty ? (
                          <button
                            type="button"
                            onClick={() => onFilterByParty(row.partyName)}
                            className="cursor-pointer text-start hover:text-[#0B65B8] hover:underline"
                          >
                            {row.partyName}
                          </button>
                        ) : (
                          row.partyName
                        )}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600" dir="ltr">
                        {row.entriesCount}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600" dir="ltr">
                        {formatCredits(row.totalVolume)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-sm font-extrabold tabular-nums text-emerald-700" dir="ltr">
                        +{formatCredits(row.netLenaDena)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="sticky bottom-0">
                <tr className="border-t-2 border-emerald-400 bg-emerald-100 font-extrabold text-emerald-950">
                  <td colSpan={4} className="px-3 py-2.5 text-start text-xs sm:text-sm">
                    {isUr ? 'کل جیت / لینا (Total LENA)' : 'Total WIN / LENA'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums sm:text-base" dir="ltr">
                    +{formatCredits(totalLena)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* PART 2: LOSS / DENA (Payable / Parties we owe) */}
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#B91C1C] px-4 py-2.5 text-white">
            <span className="text-sm font-extrabold sm:text-base">
              {isUr ? 'حصہ 2 — ہار / دینا (LOSS · DENA)' : 'Part 2 — LOSS / DENA (Payable)'}
            </span>
            <span className="font-mono text-xs font-extrabold tabular-nums sm:text-sm" dir="ltr">
              {denaRows.length} {isUr ? 'پارٹیاں' : 'parties'} · -{formatCredits(totalDena)}
            </span>
          </div>
          <div className="min-h-[360px] max-h-[75vh] flex-1 overflow-auto sheet-scroll">
            <table className="w-full border-collapse text-xs leading-snug">
              <thead className="sticky top-0 z-10">
                <tr className="border-b-2 border-rose-200 bg-rose-50 text-rose-950 divide-x divide-rose-100">
                  <th className="w-9 px-2 py-2 text-center font-bold">#</th>
                  <th className="px-2.5 py-2 text-start font-bold">{isUr ? 'نام' : 'Party'}</th>
                  <th className="px-2 py-2 text-right font-bold">{isUr ? 'انٹریز' : 'Qty'}</th>
                  <th className="px-2 py-2 text-right font-bold">{isUr ? 'والیوم' : 'Volume'}</th>
                  <th className="px-3 py-2 text-right font-bold">{isUr ? 'دینا رقم' : 'LOSS / DENA'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {denaRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-xs font-medium text-slate-400">
                      {isUr ? 'فی الحال کوئی ہار / دینا پارٹی نہیں۔' : 'No loss / payable parties yet.'}
                    </td>
                  </tr>
                ) : (
                  denaRows.map((row, idx) => (
                    <tr key={row.partyId} className="divide-x divide-slate-100 even:bg-slate-50/70 hover:bg-rose-50/60">
                      <td className="px-2 py-2 text-center font-mono text-[11px] text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-2.5 py-2 font-bold text-[#0F172A]">
                        {onFilterByParty ? (
                          <button
                            type="button"
                            onClick={() => onFilterByParty(row.partyName)}
                            className="cursor-pointer text-start hover:text-[#0B65B8] hover:underline"
                          >
                            {row.partyName}
                          </button>
                        ) : (
                          row.partyName
                        )}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600" dir="ltr">
                        {row.entriesCount}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600" dir="ltr">
                        {formatCredits(row.totalVolume)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-sm font-extrabold tabular-nums text-[#B91C1C]" dir="ltr">
                        -{formatCredits(Math.abs(row.netLenaDena))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="sticky bottom-0">
                <tr className="border-t-2 border-rose-400 bg-rose-100 font-extrabold text-rose-950">
                  <td colSpan={4} className="px-3 py-2.5 text-start text-xs sm:text-sm">
                    {isUr ? 'کل ہار / دینا (Total DENA)' : 'Total LOSS / DENA'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums sm:text-base" dir="ltr">
                    -{formatCredits(totalDena)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Even / Settled Parties Line */}
      {evenRows.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-700">
          <span className="font-bold text-slate-900">
            {isUr ? 'برابر (0):' : 'Even / Settled (0):'}
          </span>{' '}
          {evenRows.map((r) => r.partyName).join(' · ')}
        </div>
      )}

      {/* Grand Summary Bar */}
      <div className="grid grid-cols-3 gap-px border-t-2 border-slate-300 bg-slate-300 text-center">
        <div className="bg-emerald-50 px-4 py-3">
          <div className="text-[11px] font-bold text-emerald-900">
            {isUr ? 'کل جیت / لینا' : 'Total WIN / LENA'}
          </div>
          <div className="font-mono text-base font-extrabold tabular-nums text-emerald-700 sm:text-lg" dir="ltr">
            +{formatCredits(totalLena)}
          </div>
        </div>
        <div className="bg-rose-50 px-4 py-3">
          <div className="text-[11px] font-bold text-rose-900">
            {isUr ? 'کل ہار / دینا' : 'Total LOSS / DENA'}
          </div>
          <div className="font-mono text-base font-extrabold tabular-nums text-[#B91C1C] sm:text-lg" dir="ltr">
            -{formatCredits(totalDena)}
          </div>
        </div>
        <div className="bg-white px-4 py-3">
          <div className="text-[11px] font-bold text-slate-600">
            {isUr ? 'خالص نتیجہ (Net)' : 'Net Result'}
          </div>
          <div
            className={`font-mono text-base font-extrabold tabular-nums sm:text-lg ${
              netBalance > 0
                ? 'text-emerald-700'
                : netBalance < 0
                ? 'text-[#B91C1C]'
                : 'text-[#0F172A]'
            }`}
            dir="ltr"
          >
            {formatCredits(netBalance, true)}
          </div>
        </div>
      </div>
    </div>
  );
}
