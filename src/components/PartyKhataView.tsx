import { FormEvent, useState } from 'react';
import { Filter, UserPlus } from 'lucide-react';
import { Language, PartyKhataRow, PartyProfile } from '../types/exchange';
import { getTranslations } from '../i18n/translations';
import { formatCredits } from '../utils/calculations';

interface PartyKhataViewProps {
  rows: PartyKhataRow[];
  parties: PartyProfile[];
  lang: Language;
  activePartyFilter: string;
  onUpdateParty: (partyId: string, name: string, field: 'commissionPct' | 'partnershipPct', value: number) => void;
  onAddParty: (name: string, commissionPct: number, partnershipPct: number) => void;
  onFilterByParty: (partyName: string) => void;
}

export function PartyKhataView({
  rows,
  lang,
  activePartyFilter,
  onUpdateParty,
  onAddParty,
  onFilterByParty,
}: PartyKhataViewProps) {
  const t = getTranslations(lang);
  const [newName, setNewName] = useState('');
  const [newComm, setNewComm] = useState('2');
  const [newPartner, setNewPartner] = useState('0');

  const totals = rows.reduce(
    (acc, r) => ({
      volume: acc.volume + r.totalVolume,
      grossBook: acc.grossBook + r.grossBookPnL,
      comm: acc.comm + r.commissionCredit,
      partner: acc.partner + r.partnershipShare,
      net: acc.net + r.netLenaDena,
    }),
    { volume: 0, grossBook: 0, comm: 0, partner: 0, net: 0 }
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddParty(
      trimmed,
      Math.max(0, Math.min(25, Number(newComm) || 0)),
      Math.max(0, Math.min(100, Number(newPartner) || 0))
    );
    setNewName('');
    setNewComm('2');
    setNewPartner('0');
  };

  return (
    <div className="space-y-4">
      {/* Add New Party Inline Bar */}
      <form
        onSubmit={handleSubmit}
        className="no-print flex flex-wrap items-end gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3"
      >
        <div className="min-w-[170px] flex-1">
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            {t.partyName}
          </label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t.newPartyPlaceholder}
            className="w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0F172A] focus:border-[#0B65B8] focus:outline-none focus:ring-2 focus:ring-[#0B65B8]/20"
          />
        </div>
        <div className="w-24">
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            {t.commissionPct}
          </label>
          <input
            type="number"
            step="0.25"
            min="0"
            max="25"
            value={newComm}
            onChange={(e) => setNewComm(e.target.value)}
            dir="ltr"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0B65B8] focus:outline-none focus:ring-2 focus:ring-[#0B65B8]/20"
          />
        </div>
        <div className="w-28">
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            {t.partnershipPct}
          </label>
          <input
            type="number"
            step="1"
            min="0"
            max="100"
            value={newPartner}
            onChange={(e) => setNewPartner(e.target.value)}
            dir="ltr"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0B65B8] focus:outline-none focus:ring-2 focus:ring-[#0B65B8]/20"
          />
        </div>
        <button
          type="submit"
          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-[#0B65B8] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#095397]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          {t.addParty}
        </button>
      </form>

      {/* Party Khata Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white sheet-scroll">
        <table className="w-full min-w-[820px] border-collapse text-left text-xs sm:text-[13px]">
          <thead>
            <tr className="bg-[#1E293B] text-white">
              <th className="px-3 py-2.5 font-semibold text-start">{t.cols.party}</th>
              <th className="px-3 py-2.5 font-semibold text-right">{t.entriesCount}</th>
              <th className="px-3 py-2.5 font-semibold text-right">{t.totalVolume}</th>
              <th className="px-3 py-2.5 font-semibold text-center">{t.commissionPct}</th>
              <th className="px-3 py-2.5 font-semibold text-center">{t.partnershipPct}</th>
              <th className="px-3 py-2.5 font-semibold text-right">{t.grossBook}</th>
              <th className="px-3 py-2.5 font-semibold text-right">{t.commEarned}</th>
              <th className="px-3 py-2.5 font-semibold text-right">{t.partnerShare}</th>
              <th className="px-3 py-2.5 font-semibold text-right">{t.netBalance}</th>
              <th className="no-print px-3 py-2.5 font-semibold text-center">{t.cols.action}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((row) => {
              const isLena = row.netLenaDena > 0.5;
              const isDena = row.netLenaDena < -0.5;
              const isActiveFilter = activePartyFilter.toLowerCase() === row.partyName.toLowerCase();

              return (
                <tr
                  key={row.partyId}
                  className={`transition-colors hover:bg-sky-50/50 ${
                    isActiveFilter ? 'bg-sky-50' : 'bg-white'
                  }`}
                >
                  <td className="px-3 py-2.5 font-bold text-[#0F172A]">
                    <div>{row.partyName}</div>
                    {row.openCount > 0 && (
                      <div className="text-[11px] font-medium text-slate-500">
                        {row.openCount} {t.open}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700" dir="ltr">
                    {row.entriesCount}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F172A]" dir="ltr">
                    {formatCredits(row.totalVolume)}
                  </td>
                  <td className="px-3 py-2.5 text-center" dir="ltr">
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      max="25"
                      aria-label={`${row.partyName} Commission %`}
                      value={row.commissionPct}
                      onChange={(e) =>
                        onUpdateParty(
                          row.partyId,
                          row.partyName,
                          'commissionPct',
                          Math.max(0, Math.min(25, Number(e.target.value) || 0))
                        )
                      }
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs font-semibold text-[#0F172A] tabular-nums focus:border-[#0B65B8] focus:outline-none"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-center" dir="ltr">
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="100"
                      aria-label={`${row.partyName} Partnership %`}
                      value={row.partnershipPct}
                      onChange={(e) =>
                        onUpdateParty(
                          row.partyId,
                          row.partyName,
                          'partnershipPct',
                          Math.max(0, Math.min(100, Number(e.target.value) || 0))
                        )
                      }
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs font-semibold text-[#0F172A] tabular-nums focus:border-[#0B65B8] focus:outline-none"
                    />
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${
                      row.grossBookPnL > 0
                        ? 'text-emerald-700'
                        : row.grossBookPnL < 0
                        ? 'text-[#B91C1C]'
                        : 'text-slate-600'
                    }`}
                    dir="ltr"
                  >
                    {formatCredits(row.grossBookPnL, true)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700" dir="ltr">
                    {formatCredits(row.commissionCredit)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700" dir="ltr">
                    {formatCredits(row.partnershipShare, true)}
                  </td>
                  <td className="px-3 py-2.5 text-right" dir="ltr">
                    <div
                      className={`font-mono text-sm font-extrabold tabular-nums ${
                        isLena ? 'text-emerald-700' : isDena ? 'text-[#B91C1C]' : 'text-slate-500'
                      }`}
                    >
                      {formatCredits(Math.abs(row.netLenaDena))}
                    </div>
                    <div
                      className={`text-[10px] font-bold ${
                        isLena ? 'text-emerald-700' : isDena ? 'text-[#B91C1C]' : 'text-slate-500'
                      }`}
                    >
                      {isLena ? t.lena : isDena ? t.dena : t.settled}
                    </div>
                  </td>
                  <td className="no-print px-3 py-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => onFilterByParty(row.partyName)}
                      className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#0B65B8] hover:text-[#0B65B8]"
                    >
                      <Filter className="h-3 w-3" />
                      {t.viewEntries}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold text-[#0F172A]">
              <td className="px-3 py-2.5">{lang === 'ur' ? 'کل مجموعہ' : 'Total'}</td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums" dir="ltr">
                {rows.reduce((s, r) => s + r.entriesCount, 0)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums" dir="ltr">
                {formatCredits(totals.volume)}
              </td>
              <td className="px-3 py-2.5 text-center text-slate-500">—</td>
              <td className="px-3 py-2.5 text-center text-slate-500">—</td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums" dir="ltr">
                {formatCredits(totals.grossBook, true)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums" dir="ltr">
                {formatCredits(totals.comm)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums" dir="ltr">
                {formatCredits(totals.partner, true)}
              </td>
              <td
                className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                  totals.net > 0 ? 'text-emerald-700' : totals.net < 0 ? 'text-[#B91C1C]' : 'text-slate-700'
                }`}
                dir="ltr"
              >
                {formatCredits(Math.abs(totals.net))} {totals.net > 0 ? t.lena : totals.net < 0 ? t.dena : ''}
              </td>
              <td className="no-print px-3 py-2.5" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
