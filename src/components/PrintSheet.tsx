import { Language, MatchBookSummary, MatchFixture, PartyKhataRow, SheetEntry } from '../types/exchange';
import { getTranslations } from '../i18n/translations';
import { calcEntryImpacts, formatCredits, formatRate } from '../utils/calculations';

interface PrintSheetProps {
  activeMatch: MatchFixture;
  matches: MatchFixture[];
  entries: SheetEntry[];
  khataRows: PartyKhataRow[];
  matchBook: MatchBookSummary;
  lang: Language;
}

export function PrintSheet({
  activeMatch,
  matches,
  entries,
  khataRows,
  matchBook,
  lang,
}: PrintSheetProps) {
  const t = getTranslations(lang);
  const matchMap = new Map(matches.map((m) => [m.id, m]));
  const printDate = new Date().toLocaleString();

  return (
    <div className="print-only hidden bg-white p-2 text-black">
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-2 mb-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">MAMAEXCH70 — {t.autoSheetTitle}</h1>
          <p className="text-xs text-slate-700">
            {activeMatch.title} · {activeMatch.venue} · {activeMatch.dateLabel}
          </p>
        </div>
        <div className="text-right text-[11px] text-slate-700">
          <div>{t.demoCreditsTag}</div>
          <div>Printed: {printDate}</div>
        </div>
      </div>

      {/* Book KPI strip */}
      <div className="mb-3 grid grid-cols-5 gap-2 border border-slate-400 p-2 text-xs">
        <div>
          <div className="text-[10px] text-slate-600">{activeMatch.teamA.code} Book</div>
          <div className="font-mono font-bold">{formatCredits(matchBook.bookTeamA, true)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-600">{activeMatch.teamB.code} Book</div>
          <div className="font-mono font-bold">{formatCredits(matchBook.bookTeamB, true)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-600">{t.totalVolume}</div>
          <div className="font-mono font-bold">{formatCredits(matchBook.totalVolume)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-600">{t.totalCommission}</div>
          <div className="font-mono font-bold">{formatCredits(matchBook.totalCommission)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-600">{t.settledPnL}</div>
          <div className="font-mono font-bold">{formatCredits(matchBook.settledBookNet, true)}</div>
        </div>
      </div>

      {/* Full Entries Table */}
      <h2 className="mb-1 text-sm font-bold">{t.tabs.ALL_SHEET}</h2>
      <table className="mb-4 w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-slate-200">
            <th className="text-left">{t.cols.time}</th>
            <th className="text-left">{t.cols.match}</th>
            <th className="text-left">{t.cols.party}</th>
            <th className="text-left">{t.cols.market}</th>
            <th className="text-center">{t.cols.side}</th>
            <th className="text-right">{t.cols.bhav}</th>
            <th className="text-right">{t.cols.amount}</th>
            <th className="text-right">{t.cols.comm}</th>
            <th className="text-right">{t.cols.ifWin}</th>
            <th className="text-right">{t.cols.ifLoss}</th>
            <th className="text-center">{t.cols.status}</th>
            <th className="text-right">{t.cols.netPnL}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const m = matchMap.get(entry.matchId);
            const impact = calcEntryImpacts(entry, m);
            return (
              <tr key={entry.id}>
                <td>{entry.createdAt}</td>
                <td>{m ? `${m.teamA.code} vs ${m.teamB.code}` : entry.matchId}</td>
                <td className="font-semibold">{entry.partyName}</td>
                <td>
                  {entry.teamCode} · {entry.marketLabel}
                </td>
                <td className="text-center font-bold">{entry.side}</td>
                <td className="text-right font-mono">{formatRate(entry.bhav, entry.side)}</td>
                <td className="text-right font-mono">{formatCredits(entry.amount)}</td>
                <td className="text-right font-mono">{entry.commissionPct}%</td>
                <td className="text-right font-mono">{formatCredits(impact.partyIfWin, true)}</td>
                <td className="text-right font-mono">{formatCredits(impact.partyIfLoss, true)}</td>
                <td className="text-center">{entry.status}</td>
                <td className="text-right font-mono">
                  {impact.settledBookGross === null ? '—' : formatCredits(impact.settledBookGross, true)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* 2-Part Split Entries Sheet (WIN | LOSS) */}
      {(entries.some((e) => e.status === 'WON') || entries.some((e) => e.status === 'LOST')) && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="border border-slate-600">
            <div className="bg-emerald-800 px-2 py-1 text-[11px] font-bold text-white">
              {lang === 'ur' ? 'حصہ 1 — جیت شیٹ (WIN)' : 'Part 1 — WIN ENTRIES'}
            </div>
            <table className="w-full border-collapse text-[10px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="text-left">#</th>
                  <th className="text-left">{t.cols.party}</th>
                  <th className="text-left">{t.cols.market}</th>
                  <th className="text-right">{t.cols.amount}</th>
                  <th className="text-right">{lang === 'ur' ? 'جیت (+)' : 'WIN'}</th>
                </tr>
              </thead>
              <tbody>
                {entries
                  .filter((e) => e.status === 'WON')
                  .map((entry, idx) => {
                    const m = matchMap.get(entry.matchId);
                    const impact = calcEntryImpacts(entry, m);
                    return (
                      <tr key={entry.id}>
                        <td>{idx + 1}</td>
                        <td className="font-semibold">{entry.partyName}</td>
                        <td>{entry.teamCode}</td>
                        <td className="text-right font-mono">{formatCredits(entry.amount)}</td>
                        <td className="text-right font-mono font-bold">
                          +{formatCredits(impact.partyIfWin)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          <div className="border border-slate-600">
            <div className="bg-rose-800 px-2 py-1 text-[11px] font-bold text-white">
              {lang === 'ur' ? 'حصہ 2 — ہار شیٹ (LOSS)' : 'Part 2 — LOSS ENTRIES'}
            </div>
            <table className="w-full border-collapse text-[10px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="text-left">#</th>
                  <th className="text-left">{t.cols.party}</th>
                  <th className="text-left">{t.cols.market}</th>
                  <th className="text-right">{t.cols.amount}</th>
                  <th className="text-right">{lang === 'ur' ? 'ہار (-)' : 'LOSS'}</th>
                </tr>
              </thead>
              <tbody>
                {entries
                  .filter((e) => e.status === 'LOST')
                  .map((entry, idx) => {
                    const m = matchMap.get(entry.matchId);
                    const impact = calcEntryImpacts(entry, m);
                    return (
                      <tr key={entry.id}>
                        <td>{idx + 1}</td>
                        <td className="font-semibold">{entry.partyName}</td>
                        <td>{entry.teamCode}</td>
                        <td className="text-right font-mono">{formatCredits(entry.amount)}</td>
                        <td className="text-right font-mono font-bold">
                          -{formatCredits(Math.abs(impact.partyIfLoss))}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2-Part Split Result Sheet (WIN / LENA | LOSS / DENA) for Easy Reading with Many Parties */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="border border-slate-500">
          <div className="bg-slate-800 px-2 py-1 text-[11px] font-bold text-white">
            {lang === 'ur' ? 'حصہ 1 — جیت / لینا (WIN · LENA)' : 'Part 1 — WIN / LENA (Receivable)'}
          </div>
          <table className="w-full border-collapse text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="text-left">#</th>
                <th className="text-left">{t.cols.party}</th>
                <th className="text-right">{t.entriesCount}</th>
                <th className="text-right">{t.lena}</th>
              </tr>
            </thead>
            <tbody>
              {khataRows
                .filter((r) => Math.round(r.netLenaDena) > 0)
                .sort((a, b) => b.netLenaDena - a.netLenaDena)
                .map((row, idx) => (
                  <tr key={row.partyId}>
                    <td>{idx + 1}</td>
                    <td className="font-semibold">{row.partyName}</td>
                    <td className="text-right font-mono">{row.entriesCount}</td>
                    <td className="text-right font-mono font-bold">
                      +{formatCredits(row.netLenaDena)}
                    </td>
                  </tr>
                ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-200 font-bold">
                <td colSpan={3}>{lang === 'ur' ? 'کل جیت / لینا' : 'Total WIN / LENA'}</td>
                <td className="text-right font-mono">
                  +
                  {formatCredits(
                    khataRows
                      .filter((r) => Math.round(r.netLenaDena) > 0)
                      .reduce((s, r) => s + r.netLenaDena, 0)
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="border border-slate-500">
          <div className="bg-slate-800 px-2 py-1 text-[11px] font-bold text-white">
            {lang === 'ur' ? 'حصہ 2 — ہار / دینا (LOSS · DENA)' : 'Part 2 — LOSS / DENA (Payable)'}
          </div>
          <table className="w-full border-collapse text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="text-left">#</th>
                <th className="text-left">{t.cols.party}</th>
                <th className="text-right">{t.entriesCount}</th>
                <th className="text-right">{t.dena}</th>
              </tr>
            </thead>
            <tbody>
              {khataRows
                .filter((r) => Math.round(r.netLenaDena) < 0)
                .sort((a, b) => a.netLenaDena - b.netLenaDena)
                .map((row, idx) => (
                  <tr key={row.partyId}>
                    <td>{idx + 1}</td>
                    <td className="font-semibold">{row.partyName}</td>
                    <td className="text-right font-mono">{row.entriesCount}</td>
                    <td className="text-right font-mono font-bold">
                      -{formatCredits(Math.abs(row.netLenaDena))}
                    </td>
                  </tr>
                ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-200 font-bold">
                <td colSpan={3}>{lang === 'ur' ? 'کل ہار / دینا' : 'Total LOSS / DENA'}</td>
                <td className="text-right font-mono">
                  -
                  {formatCredits(
                    khataRows
                      .filter((r) => Math.round(r.netLenaDena) < 0)
                      .reduce((s, r) => s + Math.abs(r.netLenaDena), 0)
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Party Khata Summary */}
      <h2 className="mb-1 text-sm font-bold">{t.khataTitle}</h2>
      <table className="mb-3 w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-slate-200">
            <th className="text-left">{t.cols.party}</th>
            <th className="text-right">{t.entriesCount}</th>
            <th className="text-right">{t.totalVolume}</th>
            <th className="text-right">{t.commissionPct}</th>
            <th className="text-right">{t.partnershipPct}</th>
            <th className="text-right">{t.grossBook}</th>
            <th className="text-right">{t.commEarned}</th>
            <th className="text-right">{t.netBalance}</th>
          </tr>
        </thead>
        <tbody>
          {khataRows.map((row) => (
            <tr key={row.partyId}>
              <td className="font-semibold">{row.partyName}</td>
              <td className="text-right font-mono">{row.entriesCount}</td>
              <td className="text-right font-mono">{formatCredits(row.totalVolume)}</td>
              <td className="text-right font-mono">{row.commissionPct}%</td>
              <td className="text-right font-mono">{row.partnershipPct}%</td>
              <td className="text-right font-mono">{formatCredits(row.grossBookPnL, true)}</td>
              <td className="text-right font-mono">{formatCredits(row.commissionCredit)}</td>
              <td className="text-right font-mono font-bold">
                {formatCredits(Math.abs(row.netLenaDena))}{' '}
                {row.netLenaDena > 0 ? t.lena : row.netLenaDena < 0 ? t.dena : t.settled}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="border-t border-slate-300 pt-2 text-[9px] text-slate-600">
        {t.footerDisclaimer}
      </p>
    </div>
  );
}
