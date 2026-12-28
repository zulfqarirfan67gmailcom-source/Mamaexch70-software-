import { FormEvent, useEffect, useState } from 'react';
import {
  AccountRole,
  Language,
  MatchFixture,
  MatchFormat,
  SheetEntry,
  Sport,
} from '../types/exchange';
import { calcMatchBook, formatCredits } from '../utils/calculations';
import { RealScheduleFixture } from '../types/schedule';
import { RealSchedulePanel } from './RealSchedulePanel';

export type DesktopDialogType =
  | 'NONE'
  | 'NEW_MATCH'
  | 'ADD_CLIENT'
  | 'DECLARE_SESSION'
  | 'DECLARE_MATCH'
  | 'PREVIOUS_MATCH';

interface DesktopModalsProps {
  dialog: DesktopDialogType;
  prefillSessionRuns?: number;
  activeMatch: MatchFixture;
  matches: MatchFixture[];
  entries: SheetEntry[];
  lang: Language;
  onClose: () => void;
  onCreateMatch: (match: MatchFixture) => void;
  onDeleteMatch: (matchId: string) => void;
  onSelectMatch: (matchId: string) => void;
  onOpenRealFixture: (fixture: RealScheduleFixture) => void;
  onAddClient: (payload: {
    name: string;
    role: AccountRole;
    commissionPct: number;
    partnershipPct: number;
  }) => void;
  onDeclareSession: (runs: number) => void;
  onDeclareMatch: (winner: 'A' | 'B') => void;
  onReopenMatch: () => void;
}

function formatTodayDateLabel(): string {
  const d = new Date();
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${String(d.getDate()).padStart(2, '0')}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

export function DesktopModals({
  dialog,
  prefillSessionRuns,
  activeMatch,
  matches,
  entries,
  lang,
  onClose,
  onCreateMatch,
  onDeleteMatch,
  onSelectMatch,
  onOpenRealFixture,
  onAddClient,
  onDeclareSession,
  onDeclareMatch,
  onReopenMatch,
}: DesktopModalsProps) {
  const isUr = lang === 'ur';

  // New Match state
  const [teamAName, setTeamAName] = useState('PAKISTAN');
  const [teamBName, setTeamBName] = useState('ENGLAND');
  const [sport, setSport] = useState<Sport>('Cricket');
  const [format, setFormat] = useState<MatchFormat>('ODI');
  const [venue, setVenue] = useState('Gaddafi Stadium, Lahore');
  const [dateLabel, setDateLabel] = useState(() => formatTodayDateLabel());
  const [openBackA, setOpenBackA] = useState('0.80');
  const [openLayA, setOpenLayA] = useState('0.82');
  const [openSessionNo, setOpenSessionNo] = useState('75');

  // Add Client state
  const [clientName, setClientName] = useState('');
  const [clientRole, setClientRole] = useState<AccountRole>('CUSTOMER');
  const [clientComm, setClientComm] = useState('2');
  const [clientPartner, setClientPartner] = useState('0');

  // Declare Session state
  const [sessionRuns, setSessionRuns] = useState<string>(
    String(prefillSessionRuns ?? activeMatch.fancyMarkets[0]?.noLine ?? 76)
  );

  useEffect(() => {
    if (dialog === 'DECLARE_SESSION') {
      setSessionRuns(String(prefillSessionRuns ?? activeMatch.fancyMarkets[0]?.noLine ?? 76));
    }
  }, [dialog, prefillSessionRuns, activeMatch.fancyMarkets]);

  // Previous Matches filter & tab
  const [prevTab, setPrevTab] = useState<'REAL_SCHEDULE' | 'SAVED_BOOKS'>('REAL_SCHEDULE');
  const [prevSearch, setPrevSearch] = useState('');
  const [prevSport, setPrevSport] = useState<'ALL' | Sport>('ALL');

  if (dialog === 'NONE') return null;

  const handleNewMatchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const a = teamAName.trim().toUpperCase();
    const b = teamBName.trim().toUpperCase();
    if (!a || !b) return;
    const codeA = a.replace(/[^A-Z]/g, '').slice(0, 3) || 'TMA';
    const codeB = b.replace(/[^A-Z]/g, '').slice(0, 3) || 'TMB';
    const backA = Math.max(0.05, Number(openBackA) || 0.8);
    const layA = Math.max(backA + 0.01, Number(openLayA) || backA + 0.02);
    const backB = Math.max(0.15, Number((1 / Math.max(0.2, backA)).toFixed(2)));
    const layB = Number((backB + 0.03).toFixed(2));
    const sessNo = Math.max(1, Math.round(Number(openSessionNo) || 75));

    const newMatch: MatchFixture = {
      id: `custom-${Date.now()}`,
      sport,
      format,
      title: `${a} VS ${b}`,
      titleUr: `${a} بمقابلہ ${b}`,
      series: `${format} Match · Custom Book`,
      seriesUr: `${format} میچ · کسٹم بک`,
      venue: venue.trim() || 'Main Stadium',
      dateLabel: dateLabel.trim() || formatTodayDateLabel(),
      inPlay: true,
      ballInPlay: sport === 'Cricket',
      teamA: { code: codeA, name: a, nameUr: a },
      teamB: { code: codeB, name: b, nameUr: b },
      statusText: 'In-Play · Live Book',
      statusTextUr: 'لائیو · اوپن بک',
      score: {
        runs: Math.max(0, sessNo - 12),
        wickets: 1,
        overs: 10,
        balls: 0,
        battingTeam: 'A',
        runRateLabel: 'CRR 6.00',
        partnership: '24 (18)',
        displayA: sport === 'Cricket' ? `${Math.max(0, sessNo - 12)}/1 (10.0)` : '0 - 0',
        displayB: sport === 'Cricket' ? 'Yet to bat' : 'Live',
      },
      odds: [
        {
          teamCode: codeA,
          teamName: a,
          teamNameUr: a,
          backRate: backA,
          backSize: 100000,
          layRate: layA,
          laySize: 80000,
        },
        {
          teamCode: codeB,
          teamName: b,
          teamNameUr: b,
          backRate: backB,
          backSize: 80000,
          layRate: layB,
          laySize: 60000,
        },
      ],
      fancyMarkets: [
        {
          id: `fm-15-${Date.now()}`,
          kind: 'FANCY',
          titleEn: `15 Over Session (${codeA})`,
          titleUr: `15 اوور سیشن (${codeA})`,
          noLine: sessNo,
          noRate: 100,
          yesLine: sessNo + 1,
          yesRate: 100,
          settledResult: null,
        },
        {
          id: `fm-lambi-${Date.now()}`,
          kind: 'LAMBI',
          titleEn: `${format === 'T20' ? '20' : '50'} Over Lambi (${codeA})`,
          titleUr: `${format === 'T20' ? '20' : '50'} اوور لمبی (${codeA})`,
          noLine: format === 'T20' ? 172 : 285,
          noRate: 100,
          yesLine: format === 'T20' ? 174 : 287,
          yesRate: 100,
          settledResult: null,
        },
      ],
      ballFeed: [],
      settledWinner: null,
    };

    onCreateMatch(newMatch);
    onClose();
  };

  const handleAddClientSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nm = clientName.trim();
    if (!nm) return;
    onAddClient({
      name: nm,
      role: clientRole,
      commissionPct: Number(clientComm) || 0,
      partnershipPct: Number(clientPartner) || 0,
    });
    setClientName('');
    onClose();
  };

  const handleDeclareSessionSubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = Number(sessionRuns);
    if (!Number.isFinite(num) || num < 0) return;
    onDeclareSession(num);
    onClose();
  };

  const openSessions = entries.filter(
    (e) => e.matchId === activeMatch.id && (e.side === 'YES' || e.side === 'NO')
  );

  const previewRunNum = Number(sessionRuns);
  const previewBookNet =
    Number.isFinite(previewRunNum) && previewRunNum >= 0
      ? openSessions.reduce((sum, e) => {
          const hitYes = previewRunNum >= e.bhav;
          const won = e.side === 'YES' ? hitYes : !hitYes;
          return sum + (won ? -e.amount : e.amount);
        }, 0)
      : 0;

  const filteredMatches = matches.filter((m) => {
    if (prevSport !== 'ALL' && m.sport !== prevSport) return false;
    const q = prevSearch.trim().toLowerCase();
    if (!q) return true;
    return `${m.title} ${m.series} ${m.venue} ${m.dateLabel} ${m.format}`.toLowerCase().includes(q);
  });

  const dialogTitle =
    dialog === 'NEW_MATCH'
      ? isUr
        ? 'نیا میچ بنائیں (New Match)'
        : 'New Match'
      : dialog === 'ADD_CLIENT'
      ? isUr
        ? 'نیا کلائنٹ شامل کریں (ADD Client)'
        : 'ADD Client / Party'
      : dialog === 'DECLARE_SESSION'
      ? isUr
        ? 'سیشن ڈکلیئر کریں (Declare Session)'
        : 'Declare Session'
      : dialog === 'DECLARE_MATCH'
      ? isUr
        ? 'میچ ڈکلیئر کریں (Declare Match)'
        : 'Declare Match'
      : isUr
      ? 'پچھلے اور تمام میچز کی فہرست (Previous Match)'
      : 'Previous & Created Matches List';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3"
    >
      <div
        className={`win-window w-full overflow-hidden shadow-2xl ${
          dialog === 'PREVIOUS_MATCH' ? 'max-w-5xl' : 'max-w-lg'
        }`}
      >
        {/* Classic Windows Title Bar */}
        <div
          className="flex items-center justify-between px-3 py-1.5 text-white"
          style={{ background: 'linear-gradient(90deg, #5c194f 0%, #9b347e 100%)' }}
        >
          <span className="text-xs font-black tracking-wide sm:text-sm">{dialogTitle}</span>
          <button
            type="button"
            onClick={onClose}
            className="win-btn-classic px-2 py-0.5 text-xs font-black text-black"
          >
            X
          </button>
        </div>

        {/* Body */}
        <div className="p-3">
          {dialog === 'NEW_MATCH' && (
            <form onSubmit={handleNewMatchSubmit} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold">Team A</label>
                  <input
                    required
                    value={teamAName}
                    onChange={(e) => setTeamAName(e.target.value)}
                    className="win-input w-full font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold">Team B</label>
                  <input
                    required
                    value={teamBName}
                    onChange={(e) => setTeamBName(e.target.value)}
                    className="win-input w-full font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold">Sport</label>
                  <select
                    value={sport}
                    onChange={(e) => setSport(e.target.value as Sport)}
                    className="win-input w-full font-bold"
                  >
                    <option value="Cricket">Cricket</option>
                    <option value="Football">Football</option>
                    <option value="Tennis">Tennis</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold">Format</label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as MatchFormat)}
                    className="win-input w-full font-bold"
                  >
                    <option value="ODI">ODI</option>
                    <option value="T20">T20</option>
                    <option value="TEST">TEST</option>
                    <option value="Football">Football</option>
                    <option value="Tennis">Tennis</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold">Date</label>
                  <input
                    value={dateLabel}
                    onChange={(e) => setDateLabel(e.target.value)}
                    className="win-input w-full font-mono"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block font-bold">Venue</label>
                  <input
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="win-input w-full"
                  />
                </div>
              </div>

              <div className="win-bevel grid grid-cols-3 gap-2 p-2">
                <div>
                  <label className="block text-[10px] font-bold">Open Back (Team A)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={openBackA}
                    onChange={(e) => setOpenBackA(e.target.value)}
                    className="win-input w-full font-mono font-bold"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold">Open Lay (Team A)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={openLayA}
                    onChange={(e) => setOpenLayA(e.target.value)}
                    className="win-input w-full font-mono font-bold"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold">Opening Session</label>
                  <input
                    type="number"
                    value={openSessionNo}
                    onChange={(e) => setOpenSessionNo(e.target.value)}
                    className="win-input w-full font-mono font-bold"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={onClose} className="win-btn-classic px-4 py-1.5">
                  {isUr ? 'منسوخ' : 'Cancel'}
                </button>
                <button type="submit" className="win-btn-yellow px-5 py-1.5">
                  {isUr ? 'سیو میچ (Save)' : 'Save New Match'}
                </button>
              </div>
            </form>
          )}

          {dialog === 'ADD_CLIENT' && (
            <form onSubmit={handleAddClientSubmit} className="space-y-2.5 text-xs">
              <div>
                <label className="block font-bold">Client / Party Name</label>
                <input
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Nadeem Bhai"
                  className="win-input w-full font-bold"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold">Account Type</label>
                  <select
                    value={clientRole}
                    onChange={(e) => setClientRole(e.target.value as AccountRole)}
                    className="win-input w-full font-bold"
                  >
                    <option value="CUSTOMER">Small Client</option>
                    <option value="BIG_CLIENT">Big Comm Client</option>
                    <option value="UPLINE">Boss (Upline)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold">Comm %</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    max="25"
                    value={clientComm}
                    onChange={(e) => setClientComm(e.target.value)}
                    className="win-input w-full font-mono font-bold"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block font-bold">Partnership %</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={clientPartner}
                    onChange={(e) => setClientPartner(e.target.value)}
                    className="win-input w-full font-mono font-bold"
                    dir="ltr"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={onClose} className="win-btn-classic px-4 py-1.5">
                  Cancel
                </button>
                <button type="submit" className="win-btn-yellow px-5 py-1.5">
                  Save Client
                </button>
              </div>
            </form>
          )}

          {dialog === 'DECLARE_SESSION' && (
            <form onSubmit={handleDeclareSessionSubmit} className="space-y-3 text-xs">
              <div className="win-bevel p-2 font-bold">
                {activeMatch.title} · {openSessions.length} {isUr ? 'سیشن انٹریز' : 'session entries'}
              </div>
              <div>
                <label className="block font-bold">
                  {isUr ? 'فائنل سیشن رنز درج کریں:' : 'Enter Final Declared Runs:'}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={sessionRuns}
                  onChange={(e) => setSessionRuns(e.target.value)}
                  dir="ltr"
                  className="win-input mt-1 w-full font-mono text-lg font-black"
                />
              </div>
              <div className="win-kpi-box flex items-center justify-between px-3 py-2">
                <span className="font-bold">
                  {isUr ? 'متوقع بک نتیجہ (Book P&L):' : 'Preview Book Result:'}
                </span>
                <span
                  className={`font-mono text-base font-black ${
                    previewBookNet >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                  }`}
                  dir="ltr"
                >
                  {formatCredits(previewBookNet, true)}
                </span>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="win-btn-classic px-4 py-1.5">
                  Cancel
                </button>
                <button type="submit" className="win-btn-yellow px-5 py-1.5">
                  Declare & Settle Session
                </button>
              </div>
            </form>
          )}

          {dialog === 'DECLARE_MATCH' && (
            <div className="space-y-3 text-xs">
              <div className="win-bevel p-2 font-bold">
                {activeMatch.title} · Date: {activeMatch.dateLabel}
              </div>
              <p className="font-bold text-black">
                {isUr
                  ? 'جیتنے والی ٹیم منتخب کریں تاکہ تمام میچ انٹریز خودکار سیٹل ہو جائیں:'
                  : 'Select the winning team to settle all Match Odds entries automatically:'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeclareMatch('A');
                    onClose();
                  }}
                  className="win-btn-yellow py-3 text-sm"
                >
                  {activeMatch.teamA.name} WON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeclareMatch('B');
                    onClose();
                  }}
                  className="win-btn-yellow py-3 text-sm"
                >
                  {activeMatch.teamB.name} WON
                </button>
              </div>
              <div className="flex items-center justify-between border-t border-[#d9a7c7] pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onReopenMatch();
                    onClose();
                  }}
                  className="win-btn-classic px-3 py-1.5"
                >
                  Reopen Match (Undo)
                </button>
                <button type="button" onClick={onClose} className="win-btn-classic px-4 py-1.5">
                  Close
                </button>
              </div>
            </div>
          )}

          {dialog === 'PREVIOUS_MATCH' && (
            <div className="space-y-2 text-xs">
              {/* Tab toggle: Real 2026–2029 Schedule vs Saved / Custom Books */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9a7c7] pb-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPrevTab('REAL_SCHEDULE')}
                    className={`win-menu-btn ${prevTab === 'REAL_SCHEDULE' ? 'win-menu-btn-active' : ''}`}
                  >
                    {isUr ? 'اصلی کرکٹ شیڈیول (2026–2029)' : 'Real Cricket Schedule (2026–2029)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrevTab('SAVED_BOOKS')}
                    className={`win-menu-btn ${prevTab === 'SAVED_BOOKS' ? 'win-menu-btn-active' : ''}`}
                  >
                    {isUr
                      ? `محفوظ / بنائے گئے میچز (${matches.length})`
                      : `Saved / Created Books (${matches.length})`}
                  </button>
                </div>
                <span className="text-[10px] font-bold text-[#5c194f]">
                  {isUr
                    ? 'کسی بھی میچ پر کلک کر کے Match Book کھولیں'
                    : 'Click Open Book to load any real match into Match Book'}
                </span>
              </div>

              {prevTab === 'REAL_SCHEDULE' ? (
                <RealSchedulePanel
                  lang={lang}
                  activeMatchId={activeMatch.id}
                  maxHeightClass="max-h-[58vh]"
                  onOpenRealFixture={(fixture) => {
                    onOpenRealFixture(fixture);
                    onClose();
                  }}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={prevSearch}
                        onChange={(e) => setPrevSearch(e.target.value)}
                        placeholder={isUr ? 'میچ تلاش کریں...' : 'Search matches...'}
                        className="win-input w-48"
                      />
                      <select
                        value={prevSport}
                        onChange={(e) => setPrevSport(e.target.value as 'ALL' | Sport)}
                        className="win-input font-bold"
                      >
                        <option value="ALL">All Sports</option>
                        <option value="Cricket">Cricket</option>
                        <option value="Football">Football</option>
                        <option value="Tennis">Tennis</option>
                      </select>
                    </div>
                    <span className="font-mono font-bold text-[#5c194f]">
                      Total Matches: {filteredMatches.length}
                    </span>
                  </div>

                  <div className="max-h-[55vh] overflow-auto sheet-scroll bg-white win-inset">
                    <table className="win-table min-w-[720px]">
                      <thead className="sticky top-0 z-10">
                        <tr>
                          <th className="w-8 text-center">#</th>
                          <th className="text-start">Match</th>
                          <th className="text-center">Format / Venue</th>
                          <th className="text-center">Date</th>
                          <th className="text-center">Score / Status</th>
                          <th className="text-right">Entries</th>
                          <th className="text-right">Team A Book</th>
                          <th className="text-right">Team B Book</th>
                          <th className="text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMatches.map((m, idx) => {
                          const mb = calcMatchBook(entries, m);
                          const count = entries.filter((e) => e.matchId === m.id).length;
                          const isActive = m.id === activeMatch.id;
                          const isCustom = m.id.startsWith('custom-');
                          return (
                            <tr
                              key={m.id}
                              className={
                                isActive
                                  ? 'bg-yellow-200 font-bold'
                                  : idx % 2 === 1
                                  ? 'bg-[#fdf2f8]'
                                  : 'bg-white'
                              }
                            >
                              <td className="text-center font-mono">{idx + 1}</td>
                              <td className="font-bold text-black">{m.title}</td>
                              <td className="text-center text-[10px]">
                                <div className="font-bold">{m.sport} · {m.format}</div>
                                <div className="text-slate-600">{m.venue}</div>
                              </td>
                              <td className="text-center font-mono" dir="ltr">
                                {m.dateLabel}
                              </td>
                              <td className="text-center font-mono" dir="ltr">
                                {m.settledWinner
                                  ? `WON: ${m.settledWinner === 'A' ? m.teamA.code : m.teamB.code}`
                                  : m.score.displayA}
                              </td>
                              <td className="text-right font-mono">{count}</td>
                              <td
                                className={`text-right font-mono font-bold ${
                                  mb.bookTeamA >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                                }`}
                                dir="ltr"
                              >
                                {formatCredits(mb.bookTeamA, true)}
                              </td>
                              <td
                                className={`text-right font-mono font-bold ${
                                  mb.bookTeamB >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                                }`}
                                dir="ltr"
                              >
                                {formatCredits(mb.bookTeamB, true)}
                              </td>
                              <td className="text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectMatch(m.id);
                                    onClose();
                                  }}
                                  className="win-btn-yellow px-2 py-0.5 text-[10px]"
                                >
                                  Open
                                </button>
                                {isCustom && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteMatch(m.id)}
                                    className="ms-1 win-btn-classic px-1.5 py-0.5 text-[10px] text-red-700"
                                  >
                                    Del
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
