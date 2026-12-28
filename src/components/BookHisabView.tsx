import { useMemo } from 'react';
import { Language, MatchFixture, SheetEntry } from '../types/exchange';
import { calcEntryImpacts, formatCredits } from '../utils/calculations';

interface BookHisabViewProps {
  matches: MatchFixture[];
  entries: SheetEntry[];
  lang: Language;
}

export function BookHisabView({ matches, entries, lang }: BookHisabViewProps) {
  const isUr = lang === 'ur';
  const matchMap = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);

  const stats = useMemo(() => {
    let smallVol = 0;
    let bigVol = 0;
    let bossVol = 0;
    let totalComm = 0;
    let oddsVol = 0;
    let sessionVol = 0;
    let settledOddsNet = 0;
    let settledSessionNet = 0;
    let lagaiCount = 0;
    let khaiCount = 0;
    let yesCount = 0;
    let noCount = 0;

    for (const e of entries) {
      const m = matchMap.get(e.matchId);
      const imp = calcEntryImpacts(e, m);
      const role = e.role ?? 'CUSTOMER';
      if (role === 'BIG_CLIENT') bigVol += e.amount;
      else if (role === 'UPLINE') bossVol += e.amount;
      else smallVol += e.amount;

      totalComm += imp.commissionAmount;

      if (e.side === 'LAGAI') lagaiCount += 1;
      else if (e.side === 'KHAI') khaiCount += 1;
      else if (e.side === 'YES') yesCount += 1;
      else noCount += 1;

      if (e.side === 'YES' || e.side === 'NO') {
        sessionVol += e.amount;
        if (imp.settledBookGross !== null) settledSessionNet += imp.settledBookGross;
      } else {
        oddsVol += e.amount;
        if (imp.settledBookGross !== null) settledOddsNet += imp.settledBookGross;
      }
    }

    return {
      smallVol,
      bigVol,
      bossVol,
      totalComm,
      oddsVol,
      sessionVol,
      settledOddsNet,
      settledSessionNet,
      totalSettledNet: settledOddsNet + settledSessionNet + totalComm,
      lagaiCount,
      khaiCount,
      yesCount,
      noCount,
    };
  }, [entries, matchMap]);

  return (
    <section className="win-window w-full p-2 space-y-2">
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-white"
        style={{ background: 'linear-gradient(90deg, #5c194f 0%, #9d347e 100%)' }}
      >
        <h2 className="text-sm font-black">
          {isUr ? 'بک حساب (Bookie / House Hisab)' : 'Book Hisab (House Summary)'}
        </h2>
        <span className="font-mono text-xs text-yellow-200">
          {entries.length} {isUr ? 'کل انٹریز' : 'total entries'}
        </span>
      </div>

      {/* Classic KPI Grid */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5" dir="ltr">
        <div className="win-kpi-box bg-white p-2 text-center">
          <div className="text-[10px] font-bold text-[#5c194f]">Small Clients Vol</div>
          <div className="font-mono text-base font-black text-black">{formatCredits(stats.smallVol)}</div>
        </div>
        <div className="win-kpi-box bg-emerald-50 p-2 text-center">
          <div className="text-[10px] font-bold text-emerald-900">Big Comm Vol</div>
          <div className="font-mono text-base font-black text-[#006600]">{formatCredits(stats.bigVol)}</div>
        </div>
        <div className="win-kpi-box bg-amber-50 p-2 text-center">
          <div className="text-[10px] font-bold text-amber-900">Boss / Upline Vol</div>
          <div className="font-mono text-base font-black text-amber-900">{formatCredits(stats.bossVol)}</div>
        </div>
        <div className="win-kpi-box bg-pink-50 p-2 text-center">
          <div className="text-[10px] font-bold text-[#5c194f]">Total Commission</div>
          <div className="font-mono text-base font-black text-[#5c194f]">{formatCredits(stats.totalComm)}</div>
        </div>
        <div className="win-kpi-box bg-yellow-100 p-2 text-center">
          <div className="text-[10px] font-bold text-black">Settled Book + Comm</div>
          <div
            className={`font-mono text-base font-black ${
              stats.totalSettledNet >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
            }`}
          >
            {formatCredits(stats.totalSettledNet, true)}
          </div>
        </div>
      </div>

      {/* Breakdown Tables */}
      <div className="win-window overflow-hidden">
        <table className="win-table">
          <thead>
            <tr>
              <th className="text-start">Category</th>
              <th className="text-right">Entries / Volume</th>
              <th className="text-right">Settled Book P&L</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="font-bold">Match Odds (LAGAI: {stats.lagaiCount} · KHAI: {stats.khaiCount})</td>
              <td className="text-right font-mono font-bold" dir="ltr">{formatCredits(stats.oddsVol)}</td>
              <td
                className={`text-right font-mono font-black ${
                  stats.settledOddsNet >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                }`}
                dir="ltr"
              >
                {formatCredits(stats.settledOddsNet, true)}
              </td>
            </tr>
            <tr className="bg-[#fdf2f8]">
              <td className="font-bold">Session / Lambi / Fancy (YES: {stats.yesCount} · NO: {stats.noCount})</td>
              <td className="text-right font-mono font-bold" dir="ltr">{formatCredits(stats.sessionVol)}</td>
              <td
                className={`text-right font-mono font-black ${
                  stats.settledSessionNet >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                }`}
                dir="ltr"
              >
                {formatCredits(stats.settledSessionNet, true)}
              </td>
            </tr>
            <tr className="bg-yellow-100 font-black">
              <td>Total Bookie Commission Earned</td>
              <td className="text-right font-mono" dir="ltr">—</td>
              <td className="text-right font-mono text-[#006600]" dir="ltr">
                +{formatCredits(stats.totalComm)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
