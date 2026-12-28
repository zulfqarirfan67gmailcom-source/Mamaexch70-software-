import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Search } from 'lucide-react';
import {
  AccountRole,
  BetSide,
  Language,
  MatchBookSummary,
  MatchFixture,
  PartyProfile,
  SheetEntry,
  UplineSettings,
} from '../types/exchange';
import {
  calcEntryImpacts,
  formatCredits,
  formatRate,
  parseQuickEntry,
} from '../utils/calculations';
import { SheetFormState } from './BigAutoSheet';
import { RateFlashMap } from './LiveTickerStrips';

interface MatchBookDesktopProps {
  match: MatchFixture;
  matches: MatchFixture[];
  entries: SheetEntry[];
  parties: PartyProfile[];
  upline: UplineSettings;
  matchBook: MatchBookSummary;
  form: SheetFormState;
  setForm: React.Dispatch<React.SetStateAction<SheetFormState>>;
  lang: Language;
  rateFlashes: RateFlashMap;
  partyFilterOverride?: string;
  onClearPartyFilterOverride?: () => void;
  quickInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectMatch: (matchId: string) => void;
  onAddEntry: (entry: Omit<SheetEntry, 'id' | 'status' | 'createdAt'>) => void;
  onUpdateEntry: (entryId: string, patch: Partial<Omit<SheetEntry, 'id' | 'createdAt'>>) => void;
  onRequestDeleteEntry: (entryId: string) => void;
  onEnsureFancyMarket: (payload: {
    kind: 'LAMBI' | 'FANCY';
    title: string;
    noLine: number;
    yesLine: number;
  }) => void;
  onOpenNewMatch: () => void;
  onOpenPreviousMatches: () => void;
  onOpenDeclareSession: (prefillRuns?: number) => void;
  onOpenDeclareMatch: () => void;
  onInvalidQuick: () => void;
  onNotify: (msg: string) => void;
}

type SplitMode = 'ODDS_SESSION' | 'BALANCED' | 'WIN_LOSS';
type VoiceLangCode = 'ur-PK' | 'hi-IN' | 'en-IN';

type SpeechRecognitionResultItem = {
  transcript: string;
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<{
    isFinal: boolean;
    0: SpeechRecognitionResultItem;
  }>;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function sideToKI(side: BetSide): string {
  if (side === 'LAGAI') return 'I';
  if (side === 'KHAI') return 'K';
  if (side === 'YES') return 'Y';
  return 'N';
}

function kiToSide(ki: string): BetSide {
  if (ki === 'K') return 'KHAI';
  if (ki === 'Y') return 'YES';
  if (ki === 'N') return 'NO';
  return 'LAGAI';
}

function formatPlainSigned(val: number): string {
  const r = Math.round(val);
  if (r > 0) return `${r.toLocaleString('en-US')}`;
  if (r < 0) return `-${Math.abs(r).toLocaleString('en-US')}`;
  return '0';
}

export function MatchBookDesktop({
  match,
  matches,
  entries,
  parties,
  upline,
  matchBook,
  form,
  setForm,
  lang,
  rateFlashes,
  partyFilterOverride,
  onClearPartyFilterOverride,
  quickInputRef,
  onSelectMatch,
  onAddEntry,
  onUpdateEntry,
  onRequestDeleteEntry,
  onEnsureFancyMarket,
  onOpenNewMatch,
  onOpenPreviousMatches,
  onOpenDeclareSession,
  onOpenDeclareMatch,
  onInvalidQuick,
  onNotify,
}: MatchBookDesktopProps) {
  const isUr = lang === 'ur';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [splitMode, setSplitMode] = useState<SplitMode>('ODDS_SESSION');
  const [searchText, setSearchText] = useState('');
  const [matchSearch, setMatchSearch] = useState('');
  const [quickSentence, setQuickSentence] = useState('');
  const [autoParsing, setAutoParsing] = useState(false);

  // Ladder auto-update state (75-93 default, follows active live session line when AUTO ON)
  const [ladderStart, setLadderStart] = useState(75);
  const [autoLadder, setAutoLadder] = useState(true);

  // Voice Entry state (Urdu / Hindi / English)
  const [voiceLang, setVoiceLang] = useState<VoiceLangCode>('ur-PK');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Apply party filter clicked from Ticker Strip 3 (Party Khata Lena/Dena)
  useEffect(() => {
    if (partyFilterOverride !== undefined) {
      setSearchText(partyFilterOverride);
      onClearPartyFilterOverride?.();
    }
  }, [partyFilterOverride, onClearPartyFilterOverride]);

  // Live session line for ladder auto-update
  const activeFancy = match.fancyMarkets[0];
  const liveSessionNo = activeFancy?.noLine ?? 75;
  const liveSessionYes = activeFancy?.yesLine ?? liveSessionNo + 1;
  const activeFancyFlash = activeFancy
    ? rateFlashes[`fancy:${match.id}:${activeFancy.id}`]
    : undefined;

  useEffect(() => {
    if (!autoLadder) return;
    // Keep live line centered inside the 19-row ladder (75-93 default)
    if (liveSessionNo >= 60 && liveSessionNo <= 120) {
      const targetStart = Math.max(0, liveSessionNo - 4);
      if (Math.abs(targetStart - ladderStart) >= 6) {
        setLadderStart(targetStart);
      }
    }
  }, [autoLadder, liveSessionNo, ladderStart]);

  // Clean up speech recognition on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors
      }
    };
  }, []);

  // Fast match search filtering for the Match Book header switcher
  const searchableMatches = useMemo(() => {
    const q = matchSearch.trim().toLowerCase();
    if (!q) return matches;
    const hit = matches.filter((m) =>
      `${m.title} ${m.series} ${m.venue} ${m.dateLabel} ${m.format}`.toLowerCase().includes(q)
    );
    return hit.length > 0 ? hit : matches;
  }, [matches, matchSearch]);

  const matchEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return entries.filter((e) => {
      if (e.matchId !== match.id) return false;
      if (!q) return true;
      return `${e.partyName} ${e.teamCode} ${e.marketLabel} ${e.side} ${e.role ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [entries, match.id, searchText]);

  // Session entries for ladder & KPI boxes (computed purely from real entries)
  const sessionStats = useMemo(() => {
    const openSessions = entries.filter(
      (e) => e.matchId === match.id && e.status === 'OPEN' && (e.side === 'YES' || e.side === 'NO')
    );

    const calcBookAtRun = (runs: number): number => {
      let total = 0;
      for (const e of openSessions) {
        const hitYes = runs >= e.bhav;
        const partyWon = e.side === 'YES' ? hitYes : !hitYes;
        const rateMult = (e.sessionRate ?? 100) / 100;
        total += partyWon ? -(e.amount * rateMult) : e.amount;
      }
      return total;
    };

    const ladderRows: Array<{ run: number; book: number }> = [];
    let minAll = 0;
    let maxAll = 0;

    const checkPoints = new Set<number>([0, ladderStart - 5, ladderStart, ladderStart + 18, ladderStart + 30]);
    for (const e of openSessions) {
      checkPoints.add(Math.max(0, Math.floor(e.bhav) - 1));
      checkPoints.add(Math.floor(e.bhav));
      checkPoints.add(Math.floor(e.bhav) + 1);
    }
    const pts = Array.from(checkPoints).sort((a, b) => a - b);
    pts.forEach((p, i) => {
      const val = calcBookAtRun(p);
      if (i === 0) {
        minAll = val;
        maxAll = val;
      } else {
        if (val < minAll) minAll = val;
        if (val > maxAll) maxAll = val;
      }
    });

    for (let r = ladderStart; r <= ladderStart + 18; r++) {
      ladderRows.push({ run: r, book: calcBookAtRun(r) });
    }

    const firstSessionAmount = openSessions.length > 0 ? -Math.abs(openSessions[0].amount) : 0;

    return {
      openSessions,
      ladderRows,
      worstCase: openSessions.length > 0 ? minAll : 0,
      bestCase: openSessions.length > 0 ? maxAll : 0,
      firstSessionLiability: firstSessionAmount,
    };
  }, [entries, match.id, ladderStart]);

  // Split entries into Left Table and Right Table
  const { leftEntries, rightEntries, leftTitle, rightTitle } = useMemo(() => {
    if (splitMode === 'ODDS_SESSION') {
      const oddsRows = matchEntries.filter((e) => e.side === 'LAGAI' || e.side === 'KHAI');
      const sessRows = matchEntries.filter((e) => e.side === 'YES' || e.side === 'NO');
      return {
        leftEntries: oddsRows,
        rightEntries: sessRows,
        leftTitle: isUr ? 'میچ بھاؤ / لگائی-کھائی (Left Table)' : 'Match Odds / K-I (Left Table)',
        rightTitle: isUr ? 'سیشن / فینسی (Right Table)' : 'Session / Fancy (Right Table)',
      };
    }

    if (splitMode === 'WIN_LOSS') {
      const wonOrOpenWin = matchEntries.filter((e) => {
        if (e.status === 'WON') return true;
        if (e.status === 'LOST') return false;
        const imp = calcEntryImpacts(e, match);
        return imp.bookTeamA >= 0;
      });
      const lostOrRisk = matchEntries.filter((e) => !wonOrOpenWin.includes(e));
      return {
        leftEntries: wonOrOpenWin,
        rightEntries: lostOrRisk,
        leftTitle: isUr ? 'جیت / پلس بک (WIN)' : 'WIN / Plus Book (Left)',
        rightTitle: isUr ? 'ہار / مائنس بک (LOSS)' : 'LOSS / Risk Book (Right)',
      };
    }

    const mid = Math.ceil(matchEntries.length / 2);
    return {
      leftEntries: matchEntries.slice(0, mid),
      rightEntries: matchEntries.slice(mid),
      leftTitle: isUr ? 'شیٹ حصہ 1 (Left)' : 'Sheet Part 1 (Left)',
      rightTitle: isUr ? 'شیٹ حصہ 2 (Right)' : 'Sheet Part 2 (Right)',
    };
  }, [matchEntries, splitMode, match, isUr]);

  // Pre-fill Quick Entry for editing when user clicks a row
  const handleRowClick = (entry: SheetEntry) => {
    setEditingId(entry.id);
    setForm({
      partyName: entry.partyName,
      role: entry.role ?? 'CUSTOMER',
      teamCode: entry.side === 'YES' || entry.side === 'NO' ? 'SESSION' : entry.teamCode,
      marketKind: entry.marketKind,
      marketLabel: entry.marketLabel,
      side: entry.side,
      bhav: String(entry.bhav),
      amount: String(entry.amount),
      commissionPct: String(entry.commissionPct),
      note: entry.note ?? '',
    });
  };

  const handleClearForm = () => {
    setEditingId(null);
    setForm((prev) => ({
      ...prev,
      amount: '',
      note: '',
    }));
  };

  const buildEntryPayload = (): Omit<SheetEntry, 'id' | 'status' | 'createdAt'> | null => {
    const rate = Number(form.bhav);
    const amount = Number(form.amount);
    const comm = Number(form.commissionPct) || 0;
    const party = (form.role === 'UPLINE' ? upline.name : form.partyName).trim();
    if (!party || !Number.isFinite(rate) || rate <= 0 || !Number.isFinite(amount) || amount <= 0) {
      return null;
    }
    const isSession = form.side === 'YES' || form.side === 'NO';
    return {
      matchId: match.id,
      partyName: party,
      role: form.role,
      marketKind: isSession ? (form.marketKind === 'LAMBI' ? 'LAMBI' : 'FANCY') : 'MATCH_ODDS',
      marketLabel: isSession
        ? form.marketLabel === 'Match Odds'
          ? `${match.fancyMarkets[0]?.titleEn ?? 'Session'}`
          : form.marketLabel
        : 'Match Odds',
      teamCode: isSession ? 'SESSION' : form.teamCode === 'SESSION' ? match.teamA.code : form.teamCode,
      side: form.side,
      bhav: rate,
      sessionRate: isSession ? 100 : undefined,
      amount,
      commissionPct: comm,
      note: form.note.trim() || undefined,
    };
  };

  const handleSaveNew = (e: FormEvent) => {
    e.preventDefault();
    const payload = buildEntryPayload();
    if (!payload) {
      onInvalidQuick();
      return;
    }
    onAddEntry(payload);
    setEditingId(null);
    setForm((prev) => ({ ...prev, amount: '', note: '' }));
  };

  const handleUpdateSelected = () => {
    if (!editingId) return;
    const payload = buildEntryPayload();
    if (!payload) {
      onInvalidQuick();
      return;
    }
    onUpdateEntry(editingId, payload);
    setEditingId(null);
    setForm((prev) => ({ ...prev, amount: '', note: '' }));
  };

  // Shared Smart Auto-Write Parser (works for both typed & Voice Entry transcripts)
  const executeSmartParse = async (rawInput: string) => {
    const raw = rawInput.trim();
    if (!raw) return;

    const local = parseQuickEntry(
      raw,
      match,
      form.teamCode === 'SESSION' ? match.teamA.code : form.teamCode
    );
    if (local.valid) {
      const effectiveRole: AccountRole = local.role ?? form.role;
      const partyName = effectiveRole === 'UPLINE' ? upline.name : local.partyName;
      const existing = parties.find((p) => p.name.toLowerCase() === partyName.toLowerCase());
      const isSession = local.side === 'YES' || local.side === 'NO';
      if (isSession && local.pairNoLine !== undefined && local.pairYesLine !== undefined) {
        onEnsureFancyMarket({
          kind: local.marketKind === 'LAMBI' ? 'LAMBI' : 'FANCY',
          title: local.marketLabel,
          noLine: local.pairNoLine,
          yesLine: local.pairYesLine,
        });
      }
      onAddEntry({
        matchId: match.id,
        partyName,
        role: effectiveRole,
        marketKind: local.marketKind,
        marketLabel: local.marketLabel,
        teamCode: isSession ? 'SESSION' : local.teamCode,
        side: local.side,
        bhav: local.bhav,
        sessionRate: isSession ? 100 : undefined,
        amount: local.amount,
        commissionPct: existing ? existing.commissionPct : Number(form.commissionPct) || 2,
        note: raw,
      });
      setQuickSentence('');
      return;
    }

    setAutoParsing(true);
    try {
      const res = await fetch('/api/parse-entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: raw,
          teamACode: match.teamA.code,
          teamAName: match.teamA.name,
          teamBCode: match.teamB.code,
          teamBName: match.teamB.name,
          defaultBackA: match.odds[0]?.backRate ?? 0.75,
          defaultLayA: match.odds[0]?.layRate ?? 0.77,
          uplineName: upline.name,
          commissionPct: Number(form.commissionPct) || 2,
          activeFancies: match.fancyMarkets.slice(0, 8).map((fm) => ({
            title: fm.titleEn,
            kind: fm.kind,
            noLine: fm.noLine,
            yesLine: fm.yesLine,
          })),
        }),
      });
      const data = await res.json();
      if (data?.valid && Number(data.amount) > 0) {
        const isSession = data.side === 'YES' || data.side === 'NO';
        if (isSession && data.pairNoLine !== undefined && data.pairYesLine !== undefined) {
          onEnsureFancyMarket({
            kind: data.marketKind === 'LAMBI' ? 'LAMBI' : 'FANCY',
            title: String(data.marketLabel || 'Fancy'),
            noLine: Number(data.pairNoLine),
            yesLine: Number(data.pairYesLine),
          });
        }
        onAddEntry({
          matchId: match.id,
          partyName: String(data.partyName || 'Party'),
          role: data.role === 'UPLINE' ? 'UPLINE' : form.role,
          marketKind:
            data.marketKind === 'LAMBI' || data.marketKind === 'FANCY'
              ? data.marketKind
              : isSession
              ? 'FANCY'
              : 'MATCH_ODDS',
          marketLabel: String(data.marketLabel || (isSession ? 'Session' : 'Match Odds')),
          teamCode: isSession ? 'SESSION' : String(data.teamCode || match.teamA.code),
          side: data.side,
          bhav: Number(data.bhav) || match.odds[0]?.backRate || 0.8,
          sessionRate: isSession ? 100 : undefined,
          amount: Number(data.amount),
          commissionPct: Number(form.commissionPct) || 2,
          note: raw,
        });
        setQuickSentence('');
      } else {
        onInvalidQuick();
      }
    } catch {
      onInvalidQuick();
    } finally {
      setAutoParsing(false);
    }
  };

  const handleQuickAutoSubmit = (e: FormEvent) => {
    e.preventDefault();
    executeSmartParse(quickSentence);
  };

  // Voice Entry (Web Speech API — Urdu / Hindi / English)
  const handleToggleVoice = () => {
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Recognition) {
      onNotify(
        isUr
          ? 'اس براؤزر میں وائس انٹری دستیاب نہیں ہے (Chrome / Edge استعمال کریں)۔'
          : 'Voice entry is not supported in this browser. Please use Chrome or Edge.'
      );
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = voiceLang;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setListening(true);

      let finalCaptured = '';
      rec.onresult = (event) => {
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            finalCaptured += ` ${item[0].transcript}`;
          } else {
            interim += ` ${item[0].transcript}`;
          }
        }
        const combined = (finalCaptured || interim).trim();
        setQuickSentence(combined);
      };

      rec.onerror = () => {
        setListening(false);
        onNotify(isUr ? 'آواز سمجھ نہیں آئی، دوبارہ بولیں۔' : 'Could not capture voice. Please try again.');
      };

      rec.onend = () => {
        setListening(false);
        const text = finalCaptured.trim();
        if (text) {
          onNotify(
            isUr ? `وائس موصول: "${text}" — آٹو شامل کیا جا رہا ہے۔` : `Voice captured: "${text}" — auto-writing...`
          );
          executeSmartParse(text);
        }
      };

      rec.start();
      onNotify(
        voiceLang === 'ur-PK'
          ? 'سن رہا ہے (اردو)... جیسے: علی 75 76 50 ہزار YES'
          : voiceLang === 'hi-IN'
          ? 'सुन रहा है (हिन्दी)... जैसे: अली 75 76 50 हजार YES'
          : 'Listening (English)... e.g. Ali 75 76 50k YES'
      );
    } catch {
      setListening(false);
      onNotify(isUr ? 'مائک شروع نہیں ہو سکا۔' : 'Microphone could not start.');
    }
  };

  // Render classic white Excel-style desktop book table
  const renderBookTable = (rows: SheetEntry[], title: string, srOffset: number) => {
    const sumAmt = rows.reduce((s, r) => s + r.amount, 0);
    const sumA = rows.reduce((s, r) => s + calcEntryImpacts(r, match).bookTeamA, 0);
    const sumB = rows.reduce((s, r) => s + calcEntryImpacts(r, match).bookTeamB, 0);

    return (
      <div className="win-window flex flex-col overflow-hidden">
        <div
          className="flex items-center justify-between px-2 py-1 text-[11px] font-extrabold text-white"
          style={{ background: 'linear-gradient(90deg, #5c194f 0%, #9b347e 100%)' }}
        >
          <span>{title}</span>
          <span className="font-mono text-[10px] text-[#fde047]" dir="ltr">
            {rows.length} {isUr ? 'انٹریز' : 'rows'}
          </span>
        </div>

        <div className="min-h-[340px] max-h-[62vh] flex-1 overflow-auto sheet-scroll bg-white">
          <table className="win-table min-w-[460px]">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-8 text-center">Sr</th>
                <th className="w-14 text-right">Rate</th>
                <th className="w-20 text-right">Amount</th>
                <th className="w-9 text-center">K/I</th>
                <th className="w-16 text-center">Team</th>
                <th className="text-start">Party Name</th>
                <th className="w-20 text-right">{match.teamA.name.toUpperCase()}</th>
                <th className="w-20 text-right">{match.teamB.name.toUpperCase()}</th>
                <th className="w-7 text-center">×</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[11px] text-slate-500">
                    {isUr ? 'اس ٹیبل میں ابھی کوئی انٹری نہیں۔' : 'No entries in this table yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const imp = calcEntryImpacts(row, match);
                  const ki = sideToKI(row.side);
                  const isBack = row.side === 'LAGAI' || row.side === 'YES';
                  const selected = editingId === row.id;

                  return (
                    <tr
                      key={row.id}
                      onClick={() => handleRowClick(row)}
                      className={`cursor-pointer ${
                        selected
                          ? 'bg-yellow-200'
                          : idx % 2 === 1
                          ? 'bg-[#fdf2f8] hover:bg-yellow-100'
                          : 'bg-white hover:bg-yellow-100'
                      }`}
                    >
                      <td className="text-center font-mono text-[10px] text-black">{srOffset + idx + 1}</td>
                      <td className="text-right font-mono font-bold text-black tabular-nums" dir="ltr">
                        {formatRate(row.bhav, row.side)}
                      </td>
                      <td className="text-right font-mono font-bold text-black tabular-nums" dir="ltr">
                        {formatCredits(row.amount)}
                      </td>
                      <td
                        className={`text-center font-bold ${
                          isBack ? 'bg-[#72BBEF] text-black' : 'bg-[#FAA9BA] text-black'
                        }`}
                      >
                        {ki}
                      </td>
                      <td className="text-center font-bold text-black">
                        {row.side === 'YES' || row.side === 'NO' ? 'SESS' : row.teamCode}
                      </td>
                      <td className="font-bold text-black whitespace-nowrap">
                        {row.partyName}
                        {row.role === 'UPLINE' && (
                          <span className="ms-1 text-[9px] font-extrabold text-amber-800">[B]</span>
                        )}
                        {row.role === 'BIG_CLIENT' && (
                          <span className="ms-1 text-[9px] font-extrabold text-emerald-800">[BIG]</span>
                        )}
                      </td>
                      <td
                        className={`text-right font-mono font-extrabold tabular-nums ${
                          imp.bookTeamA > 0
                            ? 'text-[#006600]'
                            : imp.bookTeamA < 0
                            ? 'text-[#cc0000]'
                            : 'text-slate-500'
                        }`}
                        dir="ltr"
                      >
                        {row.side === 'YES' || row.side === 'NO'
                          ? `${row.side === 'YES' ? '+' : '-'}${Math.round(row.amount)}`
                          : formatPlainSigned(imp.bookTeamA)}
                      </td>
                      <td
                        className={`text-right font-mono font-extrabold tabular-nums ${
                          imp.bookTeamB > 0
                            ? 'text-[#006600]'
                            : imp.bookTeamB < 0
                            ? 'text-[#cc0000]'
                            : 'text-slate-500'
                        }`}
                        dir="ltr"
                      >
                        {row.side === 'YES' || row.side === 'NO'
                          ? row.status
                          : formatPlainSigned(imp.bookTeamB)}
                      </td>
                      <td
                        className="text-center"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onRequestDeleteEntry(row.id);
                        }}
                      >
                        <button
                          type="button"
                          className="cursor-pointer px-1 text-[11px] font-black text-red-700 hover:bg-red-100"
                          title="Delete Entry"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot className="sticky bottom-0 z-10">
              <tr className="bg-[#f3d4e8] font-extrabold text-black">
                <td colSpan={2} className="text-start">
                  Total
                </td>
                <td className="text-right font-mono tabular-nums" dir="ltr">
                  {formatCredits(sumAmt)}
                </td>
                <td colSpan={3} />
                <td
                  className={`text-right font-mono tabular-nums ${
                    sumA > 0 ? 'text-[#006600]' : sumA < 0 ? 'text-[#cc0000]' : 'text-black'
                  }`}
                  dir="ltr"
                >
                  {formatPlainSigned(sumA)}
                </td>
                <td
                  className={`text-right font-mono tabular-nums ${
                    sumB > 0 ? 'text-[#006600]' : sumB < 0 ? 'text-[#cc0000]' : 'text-black'
                  }`}
                  dir="ltr"
                >
                  {formatPlainSigned(sumB)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    );
  };

  // Compute net row colors for ladder (top GREEN -> bottom RED, matching screenshot!)
  const getLadderRowStyle = (idx: number, total: number, val: number) => {
    const ratio = idx / Math.max(1, total - 1);
    if (val > 0 && ratio < 0.55) {
      return idx < 4 ? 'bg-[#16a34a] text-white font-black' : 'bg-[#86efac] text-black font-extrabold';
    }
    if (val === 0 && ratio < 0.45) {
      return 'bg-[#bbf7d0] text-black font-bold';
    }
    if (ratio >= 0.6 || val < 0) {
      return idx > total - 5
        ? 'bg-[#dc2626] text-white font-black'
        : 'bg-[#fca5a5] text-black font-extrabold';
    }
    return 'bg-[#fef9c3] text-black font-bold';
  };

  const flashA =
    rateFlashes[`odds:${match.id}:${match.odds[0]?.teamCode}`] === 'up'
      ? 'flash-up'
      : rateFlashes[`odds:${match.id}:${match.odds[0]?.teamCode}`] === 'down'
      ? 'flash-down'
      : '';

  const commOffset = Math.round(matchBook.totalCommission);
  const topLeftVal =
    sessionStats.worstCase !== 0
      ? sessionStats.worstCase
      : Math.min(matchBook.bookTeamA, matchBook.bookTeamB, 0);
  const secondRowRightVal =
    sessionStats.firstSessionLiability !== 0
      ? sessionStats.firstSessionLiability
      : Math.round(matchBook.settledBookNet);

  return (
    <section id="match-book-desktop" className="win-window w-full p-2 space-y-2">
      {/* Classic Match Book (Bookie) Header Strip with Fast Match Search & Flashing Odds */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border border-[#4a1243] px-3 py-1.5 text-white"
        style={{ background: 'linear-gradient(90deg, #5c194f 0%, #9d347e 58%, #7c2467 100%)' }}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-sm font-black tracking-wide sm:text-base">
            {isUr ? 'میچ بک (بکی)' : 'Match Book (Bookie)'}
          </h1>
          <span className="border border-[#4a1243] bg-[#fde047] px-2 py-0.5 text-xs font-black text-black">
            {isUr ? 'میچ' : 'Match'}: {match.title.toUpperCase()}
          </span>
          <span className="font-mono text-xs font-bold text-pink-100" dir="ltr">
            Date: {match.dateLabel}
          </span>
          <span className="font-mono text-xs font-bold text-[#fde047]" dir="ltr">
            Score: {match.score.displayA}
          </span>
          {/* Live auto-flashing Back/Lay quick chips */}
          <div className="flex items-center gap-0.5" dir="ltr">
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  teamCode: match.teamA.code,
                  side: 'LAGAI',
                  marketKind: 'MATCH_ODDS',
                  marketLabel: 'Match Odds',
                  bhav: match.odds[0].backRate.toFixed(2),
                }))
              }
              className={`cursor-pointer border border-sky-800 bg-[#72BBEF] px-1.5 py-0.5 font-mono text-[11px] font-black text-black ${flashA}`}
              title="Click to load Lagai rate"
            >
              {match.teamA.code} {match.odds[0].backRate.toFixed(2)}
            </button>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  teamCode: match.teamA.code,
                  side: 'KHAI',
                  marketKind: 'MATCH_ODDS',
                  marketLabel: 'Match Odds',
                  bhav: match.odds[0].layRate.toFixed(2),
                }))
              }
              className={`cursor-pointer border border-rose-700 bg-[#FAA9BA] px-1.5 py-0.5 font-mono text-[11px] font-black text-black ${flashA}`}
              title="Click to load Khai rate"
            >
              {match.odds[0].layRate.toFixed(2)}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Fast Match Search */}
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-1.5 h-3 w-3 text-[#6b215f]" />
            <input
              type="text"
              value={matchSearch}
              onChange={(e) => setMatchSearch(e.target.value)}
              placeholder={isUr ? 'میچ تلاش...' : 'Find match...'}
              className="win-input w-28 py-0.5 pl-5 text-[10px] font-bold"
              aria-label="Fast search matches"
            />
          </div>
          <select
            value={match.id}
            onChange={(e) => onSelectMatch(e.target.value)}
            className="win-input max-w-[200px] py-0.5 text-[11px] font-bold"
            aria-label="Select Active Match"
          >
            {searchableMatches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.dateLabel})
              </option>
            ))}
          </select>
          <button type="button" onClick={onOpenNewMatch} className="win-btn-classic px-2 py-0.5 text-[11px]">
            + {isUr ? 'نیا میچ' : 'New Match'}
          </button>
          <button type="button" onClick={onOpenPreviousMatches} className="win-btn-classic px-2 py-0.5 text-[11px]">
            {isUr ? 'پچھلے میچز' : 'Previous Match'}
          </button>
          <button type="button" onClick={onOpenDeclareMatch} className="win-btn-yellow px-2 py-0.5 text-[11px]">
            {isUr ? 'ڈکلیئر میچ' : 'Declare Match'}
          </button>
        </div>
      </div>

      {/* Main Split: Left Book Area (KPI Boxes + Quick Entry + Dual White Tables) | Right Ladder (75 to 93) */}
      <div className="grid grid-cols-1 gap-2 xl:grid-cols-[1fr_174px]">
        {/* LEFT MAIN DESKTOP BOOK AREA */}
        <div className="min-w-0 space-y-2">
          {/* Exact 2-Row Position Boxes (Top: 3 boxes | Second Row: 2 boxes) */}
          <div className="space-y-1.5" dir="ltr">
            <div className="grid grid-cols-3 gap-1.5">
              <div className="win-kpi-box flex flex-col items-center justify-center bg-[#ffe4e6] px-2 py-2 text-center">
                <span className="text-[10px] font-bold uppercase text-[#7f1d1d]">
                  {isUr ? 'سیشن رسک / بک' : 'Session Risk / Total'}
                </span>
                <span
                  className={`font-mono text-lg font-black tabular-nums sm:text-2xl ${
                    topLeftVal < 0 ? 'text-[#cc0000]' : 'text-[#006600]'
                  }`}
                >
                  {formatPlainSigned(topLeftVal)}
                </span>
              </div>

              <div className="win-kpi-box flex flex-col items-center justify-center bg-[#dcfce7] px-2 py-2 text-center">
                <span className="text-[10px] font-bold uppercase text-black">
                  {match.teamA.name.toUpperCase()} ({isUr ? 'جیت' : 'IF WIN'})
                </span>
                <span
                  className={`font-mono text-lg font-black tabular-nums sm:text-2xl ${
                    matchBook.bookTeamA >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                  }`}
                >
                  {formatPlainSigned(matchBook.bookTeamA)}
                </span>
              </div>

              <div className="win-kpi-box flex flex-col items-center justify-center bg-[#fce7f3] px-2 py-2 text-center">
                <span className="text-[10px] font-bold uppercase text-[#5c194f]">
                  {isUr ? 'کمیشن / نیٹ' : 'Comm / Net Adj'}
                </span>
                <span className="font-mono text-lg font-black tabular-nums text-[#5c194f] sm:text-2xl">
                  {matchBook.totalCommission > 0
                    ? `${Math.round(commOffset).toLocaleString('en-US')}`
                    : '0'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div className="win-kpi-box flex items-center justify-center gap-3 bg-[#dcfce7] px-3 py-1.5 text-center">
                <span className="text-xs font-black uppercase text-black sm:text-sm">
                  {match.teamB.name.toUpperCase()} ({isUr ? 'جیت' : 'IF WIN'})
                </span>
                <span
                  className={`font-mono text-lg font-black tabular-nums sm:text-xl ${
                    matchBook.bookTeamB >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                  }`}
                >
                  {formatPlainSigned(matchBook.bookTeamB)}
                </span>
              </div>

              <div className="win-kpi-box flex items-center justify-center gap-3 bg-[#fee2e2] px-3 py-1.5 text-center">
                <span className="text-xs font-black uppercase text-black sm:text-sm">
                  {match.teamB.name.toUpperCase()} ({isUr ? 'بک / سیٹل' : 'NET / SESS'})
                </span>
                <span
                  className={`font-mono text-lg font-black tabular-nums sm:text-xl ${
                    secondRowRightVal >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                  }`}
                >
                  {formatPlainSigned(secondRowRightVal)}
                </span>
              </div>
            </div>
          </div>

          {/* Classic Pink Quick Entry Panel (Party, Rate, Amount, K/I, Team + Yellow Save & Update) */}
          <div className="win-bevel space-y-1.5 p-2">
            <form onSubmit={handleSaveNew} className="grid grid-cols-2 items-end gap-1.5 sm:grid-cols-12">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-black">
                  {isUr ? 'پارٹی نام (Party)' : 'Party Name'}
                </label>
                <input
                  list="desktop-party-list"
                  type="text"
                  required
                  value={form.partyName}
                  onChange={(e) => {
                    const name = e.target.value;
                    const found = parties.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
                    setForm((prev) => ({
                      ...prev,
                      partyName: name,
                      commissionPct: found ? String(found.commissionPct) : prev.commissionPct,
                    }));
                  }}
                  placeholder="Sharma"
                  className="win-input w-full font-bold"
                />
                <datalist id="desktop-party-list">
                  {parties.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                  <option value={upline.name} />
                </datalist>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[10px] font-bold text-black">Rate</label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={form.bhav}
                  onChange={(e) => setForm((prev) => ({ ...prev, bhav: e.target.value }))}
                  dir="ltr"
                  className="win-input w-full font-mono font-bold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-black">Amount</label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                  placeholder="50000"
                  dir="ltr"
                  className="win-input w-full font-mono font-bold"
                />
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[10px] font-bold text-black">K / I</label>
                <select
                  value={sideToKI(form.side)}
                  onChange={(e) => {
                    const nextSide = kiToSide(e.target.value);
                    const isSess = nextSide === 'YES' || nextSide === 'NO';
                    setForm((prev) => ({
                      ...prev,
                      side: nextSide,
                      teamCode: isSess ? 'SESSION' : prev.teamCode === 'SESSION' ? match.teamA.code : prev.teamCode,
                      marketKind: isSess ? 'FANCY' : 'MATCH_ODDS',
                      marketLabel: isSess
                        ? match.fancyMarkets[0]?.titleEn ?? '15 Over Session'
                        : 'Match Odds',
                      bhav: isSess
                        ? String(nextSide === 'YES' ? match.fancyMarkets[0]?.yesLine ?? 76 : match.fancyMarkets[0]?.noLine ?? 75)
                        : prev.bhav,
                    }));
                  }}
                  className="win-input w-full font-bold"
                >
                  <option value="I">I (Lagai)</option>
                  <option value="K">K (Khai)</option>
                  <option value="Y">Y (Yes)</option>
                  <option value="N">N (No)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-black">Team / Market</label>
                <select
                  value={form.side === 'YES' || form.side === 'NO' ? 'SESSION' : form.teamCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'SESSION') {
                      setForm((prev) => ({
                        ...prev,
                        teamCode: 'SESSION',
                        side: prev.side === 'NO' ? 'NO' : 'YES',
                        marketKind: 'FANCY',
                        marketLabel: match.fancyMarkets[0]?.titleEn ?? '15 Over Session',
                        bhav: String(match.fancyMarkets[0]?.yesLine ?? 76),
                      }));
                    } else {
                      const od = match.odds.find((o) => o.teamCode === val);
                      setForm((prev) => ({
                        ...prev,
                        teamCode: val,
                        side: prev.side === 'KHAI' ? 'KHAI' : 'LAGAI',
                        marketKind: 'MATCH_ODDS',
                        marketLabel: 'Match Odds',
                        bhav: od ? od.backRate.toFixed(2) : prev.bhav,
                      }));
                    }
                  }}
                  className="win-input w-full font-bold"
                >
                  <option value={match.teamA.code}>{match.teamA.name.toUpperCase()}</option>
                  <option value={match.teamB.code}>{match.teamB.name.toUpperCase()}</option>
                  <option value="SESSION">SESSION / FANCY</option>
                </select>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[10px] font-bold text-black">Type</label>
                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      role: e.target.value as AccountRole,
                      partyName: e.target.value === 'UPLINE' ? upline.name : prev.partyName,
                    }))
                  }
                  className="win-input w-full font-bold"
                >
                  <option value="CUSTOMER">Small</option>
                  <option value="BIG_CLIENT">Big</option>
                  <option value="UPLINE">Boss</option>
                </select>
              </div>

              <div className="col-span-2 flex items-center gap-1 sm:col-span-3">
                <button type="submit" className="win-btn-yellow flex-1 py-1 text-xs">
                  {isUr ? 'سیو (Save)' : 'Save'}
                </button>
                <button
                  type="button"
                  disabled={!editingId}
                  onClick={handleUpdateSelected}
                  className="win-btn-yellow flex-1 py-1 text-xs"
                >
                  {isUr ? 'اپڈیٹ (Update)' : 'Update'}
                </button>
                <button type="button" onClick={handleClearForm} className="win-btn-classic px-2 py-1 text-xs">
                  {isUr ? 'صاف' : 'Clr'}
                </button>
              </div>
            </form>

            {/* Quick Smart Auto-Write Bar with Voice Entry (Urdu / Hindi / English) + Presets */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#d9a7c7] pt-1.5">
              <form onSubmit={handleQuickAutoSubmit} className="flex min-w-[260px] flex-1 flex-wrap items-center gap-1">
                <span className="text-[10px] font-extrabold text-[#5c194f] whitespace-nowrap">
                  {isUr ? 'آٹو / وائس:' : 'Quick / Voice:'}
                </span>

                {/* Voice Language Switcher: UR | HI | EN */}
                <div className="flex items-center border border-[#78276b] bg-white text-[9.5px] font-black" dir="ltr">
                  {(
                    [
                      { id: 'ur-PK', label: 'UR' },
                      { id: 'hi-IN', label: 'HI' },
                      { id: 'en-IN', label: 'EN' },
                    ] as const
                  ).map((vl) => (
                    <button
                      key={vl.id}
                      type="button"
                      onClick={() => setVoiceLang(vl.id)}
                      className={`cursor-pointer px-1.5 py-0.5 ${
                        voiceLang === vl.id ? 'bg-[#6b215f] text-[#fde047]' : 'text-black hover:bg-pink-100'
                      }`}
                    >
                      {vl.label}
                    </button>
                  ))}
                </div>

                {/* Voice Mic Button */}
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-0.5 text-[10px] font-black ${
                    listening
                      ? 'animate-pulse border-red-900 bg-red-600 text-white'
                      : 'border-[#713f12] bg-[#fde047] text-black hover:bg-[#fef08a]'
                  }`}
                  title="Speak entry in Urdu, Hindi, or English"
                >
                  {listening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                  <span>{listening ? (isUr ? 'سن رہا...' : 'Stop') : isUr ? 'بولیں' : 'Voice'}</span>
                </button>

                <input
                  ref={quickInputRef}
                  type="text"
                  value={quickSentence}
                  onChange={(e) => setQuickSentence(e.target.value)}
                  placeholder={
                    isUr
                      ? 'علی 75 76 50 ہزار YES یا Sharma:10k 0.80 K'
                      : 'Ali 75 76 50k Y | Sharma:10k 0.80 K'
                  }
                  dir="ltr"
                  className="win-input min-w-[160px] flex-1 py-0.5 font-mono text-[11px] font-bold"
                />
                <button type="submit" disabled={autoParsing} className="win-btn-yellow px-2.5 py-0.5 text-[11px]">
                  {autoParsing ? '...' : isUr ? 'آٹو لکھیں' : 'Auto Write'}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-1" dir="ltr">
                {[1000, 5000, 10000, 25000, 50000, 100000, 500000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, amount: String(val) }))}
                    className="win-btn-classic px-1.5 py-0.5 font-mono text-[10px]"
                  >
                    {val >= 100000 ? `${val / 100000}L` : `${val / 1000}k`}
                  </button>
                ))}
              </div>
            </div>

            {editingId && (
              <div className="border border-amber-600 bg-yellow-100 px-2 py-0.5 text-[11px] font-bold text-black">
                {isUr
                  ? 'ترمیم موڈ: تبدیلیاں کر کے پیلا "Update" بٹن دبائیں۔'
                  : 'Editing selected row — change fields above and click the yellow Update button.'}
              </div>
            )}
          </div>

          {/* Table Split Mode & Fast Party Search Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'ODDS_SESSION', labelEn: 'Odds | Session (L/R)', labelUr: 'بھاؤ | سیشن' },
                  { id: 'WIN_LOSS', labelEn: 'WIN | LOSS (L/R)', labelUr: 'جیت | ہار' },
                  { id: 'BALANCED', labelEn: 'Balanced Split (L/R)', labelUr: 'دو برابر حصے' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSplitMode(m.id)}
                  className={`win-menu-btn ${splitMode === m.id ? 'win-menu-btn-active' : ''}`}
                >
                  {isUr ? m.labelUr : m.labelEn}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-1.5 h-3 w-3 text-[#6b215f]" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={isUr ? 'فاسٹ تلاش پارٹی...' : 'Fast search party...'}
                  className="win-input w-40 py-0.5 pl-5 text-[11px] font-bold"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    className="win-btn-classic ml-0.5 px-1 py-0.5 text-[10px]"
                  >
                    ×
                  </button>
                )}
              </div>
              <span className="font-mono text-[11px] font-bold text-[#5c194f]" dir="ltr">
                Vol: {formatCredits(matchBook.totalVolume)}
              </span>
            </div>
          </div>

          {/* LEFT AND RIGHT WHITE BOOK TABLES */}
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {renderBookTable(leftEntries, leftTitle, 0)}
            {renderBookTable(rightEntries, rightTitle, leftEntries.length)}
          </div>
        </div>

        {/* RIGHT SIDE VERTICAL LADDER (75 to 93 — Top Green, Bottom Red + LIVE AUTO-UPDATE!) */}
        <aside className="win-window flex flex-col overflow-hidden" dir="ltr">
          <div
            className="flex items-center justify-between px-2 py-1 text-[10.5px] font-black text-[#fde047]"
            style={{ background: 'linear-gradient(180deg, #5c194f 0%, #9b347e 100%)' }}
          >
            <span>LADDER {ladderStart}-{ladderStart + 18}</span>
            <button
              type="button"
              onClick={() => setAutoLadder((p) => !p)}
              className={`cursor-pointer border px-1 py-0.5 text-[9px] font-black ${
                autoLadder
                  ? 'border-[#166534] bg-[#4ade80] text-black'
                  : 'border-pink-200 bg-white text-black'
              }`}
              title="Auto-track live session line"
            >
              {autoLadder ? 'AUTO' : 'MAN'}
            </button>
          </div>

          {/* Live Session Flash Banner */}
          <div
            className={`flex items-center justify-between border-b border-[#d9a7c7] bg-[#fce7f3] px-2 py-0.5 text-[10px] font-black text-[#4a1243] ${
              activeFancyFlash === 'up' ? 'flash-up' : activeFancyFlash === 'down' ? 'flash-down' : ''
            }`}
          >
            <span>LIVE LINE</span>
            <span className="font-mono">
              {liveSessionNo}/{liveSessionYes}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1 border-b border-[#d9a7c7] bg-[#f2d4e7] p-1">
            <button
              type="button"
              onClick={() => {
                setAutoLadder(false);
                setLadderStart((s) => Math.max(0, s - 5));
              }}
              className="win-btn-classic flex-1 py-0.5 text-[10px]"
            >
              -5
            </button>
            <button
              type="button"
              onClick={() => setLadderStart(75)}
              className="win-btn-yellow px-1.5 py-0.5 text-[10px]"
            >
              75-93
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoLadder(false);
                setLadderStart((s) => s + 5);
              }}
              className="win-btn-classic flex-1 py-0.5 text-[10px]"
            >
              +5
            </button>
          </div>

          <div className="flex-1 overflow-auto bg-white">
            <table className="win-table">
              <thead>
                <tr>
                  <th className="w-10 text-center">Run</th>
                  <th className="text-right">Book</th>
                </tr>
              </thead>
              <tbody>
                {sessionStats.ladderRows.map((row, idx) => {
                  const isLiveLine = row.run === liveSessionNo || row.run === liveSessionYes;
                  return (
                    <tr
                      key={row.run}
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          side: 'YES',
                          teamCode: 'SESSION',
                          marketKind: 'FANCY',
                          bhav: String(row.run),
                        }));
                      }}
                      title={`Click to load line ${row.run} into entry`}
                      className={`cursor-pointer ${getLadderRowStyle(
                        idx,
                        sessionStats.ladderRows.length,
                        row.book
                      )} ${
                        isLiveLine
                          ? `outline-2 -outline-offset-2 outline-[#fde047] ${
                              activeFancyFlash === 'up'
                                ? 'flash-up'
                                : activeFancyFlash === 'down'
                                ? 'flash-down'
                                : ''
                            }`
                          : ''
                      } hover:brightness-95`}
                    >
                      <td className="border-[#591c51] py-1 text-center font-mono text-xs">
                        {isLiveLine ? `►${row.run}` : row.run}
                      </td>
                      <td className="border-[#591c51] py-1 pr-2 text-right font-mono text-xs tabular-nums">
                        {formatPlainSigned(row.book)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[#78276b] bg-[#f2d4e7] p-1">
            <button
              type="button"
              onClick={() => onOpenDeclareSession(match.fancyMarkets[0]?.noLine ?? ladderStart + 8)}
              className="win-btn-yellow w-full py-1 text-[10px]"
            >
              Declare Session
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
