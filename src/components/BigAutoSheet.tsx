import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AccountRole,
  BetSide,
  ClientIdRecord,
  EntryStatus,
  Language,
  MarketKind,
  MatchBookSummary,
  MatchFixture,
  PartyKhataRow,
  PartyProfile,
  SheetEntry,
  SheetViewTab,
  UplineSettings,
  UplineSummary,
} from '../types/exchange';
import { getTranslations } from '../i18n/translations';
import {
  calcEntryImpacts,
  calcPartyKhata,
  formatCredits,
  formatRate,
  parseQuickEntry,
} from '../utils/calculations';
import { PartyKhataView } from './PartyKhataView';
import { UplineAccountView } from './UplineAccountView';
import { IdManagerView } from './IdManagerView';
import { SplitResultSheet } from './SplitResultSheet';

export interface SheetFormState {
  partyName: string;
  role: AccountRole;
  teamCode: string;
  marketKind: MarketKind;
  marketLabel: string;
  side: BetSide;
  bhav: string;
  amount: string;
  commissionPct: string;
  note: string;
}

interface BigAutoSheetProps {
  match: MatchFixture;
  matches: MatchFixture[];
  entries: SheetEntry[];
  parties: PartyProfile[];
  khataRows: PartyKhataRow[];
  upline: UplineSettings;
  uplineSummary: UplineSummary;
  matchBook: MatchBookSummary;
  form: SheetFormState;
  setForm: React.Dispatch<React.SetStateAction<SheetFormState>>;
  sheetTab: SheetViewTab;
  onChangeSheetTab: (tab: SheetViewTab) => void;
  lang: Language;
  onAddEntry: (entry: Omit<SheetEntry, 'id' | 'status' | 'createdAt'>) => void;
  onRequestDeleteEntry: (entryId: string) => void;
  onSettleMatch: (winner: 'A' | 'B') => void;
  onSettleFancy: (finalRuns: number) => void;
  onRequestReopenAll: () => void;
  onExportCsv: () => void;
  onPrintSheet: () => void;
  onRequestResetDemo: () => void;
  onUpdateParty: (
    partyId: string,
    name: string,
    field: 'commissionPct' | 'partnershipPct',
    value: number
  ) => void;
  onAddParty: (name: string, commissionPct: number, partnershipPct: number) => void;
  onUpdateUpline: (patch: Partial<UplineSettings>) => void;
  clientIds: ClientIdRecord[];
  onCreateClientId: (record: Omit<ClientIdRecord, 'id' | 'createdAt' | 'active'>) => void;
  onToggleClientId: (id: string) => void;
  onDeleteClientId: (id: string) => void;
  onUseClientId: (record: ClientIdRecord) => void;
  onEnsureFancyMarket: (payload: {
    kind: 'LAMBI' | 'FANCY';
    title: string;
    noLine: number;
    yesLine: number;
  }) => void;
  quickInputRef: React.RefObject<HTMLInputElement | null>;
  onInvalidQuick: () => void;
}

const SIDE_OPTIONS: BetSide[] = ['LAGAI', 'KHAI', 'YES', 'NO'];

export function BigAutoSheet({
  match,
  matches,
  entries,
  parties,
  khataRows,
  upline,
  uplineSummary,
  matchBook,
  form,
  setForm,
  sheetTab,
  onChangeSheetTab,
  lang,
  onAddEntry,
  onRequestDeleteEntry,
  onSettleMatch,
  onSettleFancy,
  onRequestReopenAll,
  onExportCsv,
  onPrintSheet,
  onRequestResetDemo,
  onUpdateParty,
  onAddParty,
  onUpdateUpline,
  clientIds,
  onCreateClientId,
  onToggleClientId,
  onDeleteClientId,
  onUseClientId,
  onEnsureFancyMarket,
  quickInputRef,
  onInvalidQuick,
}: BigAutoSheetProps) {
  const t = getTranslations(lang);
  const [quickText, setQuickText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<'ALL' | BetSide>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EntryStatus>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | AccountRole>('ALL');
  const [partyFilter, setPartyFilter] = useState('');
  const [fancySettleInput, setFancySettleInput] = useState('');
  const [splitScope, setSplitScope] = useState<'MATCH' | 'ALL'>('MATCH');
  const [splitOpenOverride, setSplitOpenOverride] = useState<boolean | null>(null);
  const [sheetLayout, setSheetLayout] = useState<'SPLIT_WIN_LOSS' | 'SINGLE'>('SPLIT_WIN_LOSS');

  const matchMap = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);

  const splitRows = useMemo(
    () =>
      calcPartyKhata(
        parties,
        entries,
        matches,
        splitScope === 'MATCH' ? match.id : null
      ),
    [parties, entries, matches, splitScope, match.id]
  );

  const hasSettledInMatch = matchBook.settledCount > 0 || match.settledWinner !== null;
  const showSplitSheet = splitOpenOverride ?? hasSettledInMatch;

  const [autoParsing, setAutoParsing] = useState(false);
  const [lastAutoResult, setLastAutoResult] = useState<{
    partyName: string;
    marketLabel: string;
    side: BetSide;
    bhav: number;
    amount: number;
    partyIfWin: number;
    partyIfLoss: number;
    commissionAmount: number;
    latencyMs?: number;
  } | null>(null);

  const parsedQuick = useMemo(
    () =>
      parseQuickEntry(
        quickText,
        match,
        form.teamCode === 'SESSION' ? match.teamA.code : form.teamCode
      ),
    [quickText, match, form.teamCode]
  );

  const quickImpactPreview = useMemo(() => {
    if (!parsedQuick.valid) return null;
    return calcEntryImpacts(
      {
        side: parsedQuick.side,
        bhav: parsedQuick.bhav,
        amount: parsedQuick.amount,
        commissionPct: Number(form.commissionPct) || 2,
        teamCode: parsedQuick.teamCode,
        status: 'OPEN',
        sessionRate: 100,
      },
      match
    );
  }, [parsedQuick, form.commissionPct, match]);

  // Live preview calculation for the active form
  const formPreviewImpact = useMemo(() => {
    const amountNum = Number(form.amount) || 0;
    const bhavNum = Number(form.bhav) || 0;
    const commNum = Number(form.commissionPct) || 0;
    return calcEntryImpacts(
      {
        side: form.side,
        bhav: bhavNum,
        amount: amountNum,
        commissionPct: commNum,
        teamCode: form.side === 'YES' || form.side === 'NO' ? 'SESSION' : form.teamCode,
        status: 'OPEN',
        sessionRate: 100,
      },
      match
    );
  }, [form, match]);

  const handleQuickSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const raw = quickText.trim();
    if (!raw) return;

    if (parsedQuick.valid) {
      const effectiveRole = parsedQuick.role ?? form.role;
      const partyName = effectiveRole === 'UPLINE' ? upline.name : parsedQuick.partyName;
      const existingParty = parties.find(
        (p) => p.name.toLowerCase() === partyName.toLowerCase()
      );
      const commPct =
        effectiveRole === 'UPLINE'
          ? upline.commissionPct
          : existingParty
          ? existingParty.commissionPct
          : Number(form.commissionPct) || 2;
      const isSession = parsedQuick.side === 'YES' || parsedQuick.side === 'NO';

      if (isSession && parsedQuick.pairNoLine !== undefined && parsedQuick.pairYesLine !== undefined) {
        onEnsureFancyMarket({
          kind: parsedQuick.marketKind === 'LAMBI' ? 'LAMBI' : 'FANCY',
          title: parsedQuick.marketLabel,
          noLine: parsedQuick.pairNoLine,
          yesLine: parsedQuick.pairYesLine,
        });
      }

      const impact = calcEntryImpacts(
        {
          side: parsedQuick.side,
          bhav: parsedQuick.bhav,
          amount: parsedQuick.amount,
          commissionPct: commPct,
          teamCode: parsedQuick.teamCode,
          status: 'OPEN',
          sessionRate: 100,
        },
        match
      );

      onAddEntry({
        matchId: match.id,
        partyName,
        role: effectiveRole,
        marketKind: parsedQuick.marketKind,
        marketLabel: parsedQuick.marketLabel,
        teamCode: parsedQuick.teamCode,
        side: parsedQuick.side,
        bhav: parsedQuick.bhav,
        sessionRate: isSession ? 100 : undefined,
        amount: parsedQuick.amount,
        commissionPct: commPct,
        note: effectiveRole === 'UPLINE' ? 'Upline Quick Entry' : 'Quick Auto-Write',
      });
      setLastAutoResult({
        partyName,
        marketLabel: parsedQuick.marketLabel,
        side: parsedQuick.side,
        bhav: parsedQuick.bhav,
        amount: parsedQuick.amount,
        partyIfWin: impact.partyIfWin,
        partyIfLoss: impact.partyIfLoss,
        commissionAmount: impact.commissionAmount,
        latencyMs: 1,
      });
      setQuickText('');
      return;
    }

    // Quietly interpret free-form Urdu / Roman-Urdu / English entry & compute profit on server
    setAutoParsing(true);
    try {
      const resp = await fetch('/api/parse-entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: raw,
          teamACode: match.teamA.code,
          teamAName: match.teamA.name,
          teamBCode: match.teamB.code,
          teamBName: match.teamB.name,
          defaultBackA: match.odds[0].backRate,
          defaultLayA: match.odds[0].layRate,
          uplineName: upline.name,
          commissionPct: Number(form.commissionPct) || 2,
          fancyTitles: match.fancyMarkets.map((fm) => fm.titleEn),
          activeFancies: match.fancyMarkets.map((fm) => ({
            title: fm.titleEn,
            kind: fm.kind,
            noLine: fm.noLine,
            yesLine: fm.yesLine,
          })),
        }),
      });

      if (!resp.ok) {
        onInvalidQuick();
        return;
      }

      const data = (await resp.json()) as {
        valid?: boolean;
        partyName?: string;
        role?: AccountRole;
        marketKind?: MarketKind;
        marketLabel?: string;
        teamCode?: string;
        side?: BetSide;
        bhav?: number;
        pairNoLine?: number;
        pairYesLine?: number;
        amount?: number;
        partyIfWin?: number;
        partyIfLoss?: number;
        commissionAmount?: number;
        latencyMs?: number;
        note?: string;
      };

      if (!data.valid || !data.amount || data.amount <= 0 || !data.side || !data.bhav) {
        onInvalidQuick();
        return;
      }

      const role: AccountRole = data.role === 'UPLINE' ? 'UPLINE' : form.role;
      const partyName =
        role === 'UPLINE' ? upline.name : (data.partyName || 'Party').trim();
      const existingParty = parties.find(
        (p) => p.name.toLowerCase() === partyName.toLowerCase()
      );
      const isSession = data.side === 'YES' || data.side === 'NO';
      const resolvedKind = data.marketKind ?? (isSession ? 'FANCY' : 'MATCH_ODDS');
      const resolvedLabel =
        data.marketLabel ??
        (isSession
          ? data.pairNoLine && data.pairYesLine
            ? `${resolvedKind === 'LAMBI' ? 'Lambi' : 'Fancy'} (${data.pairNoLine}/${data.pairYesLine})`
            : `Session (${data.bhav})`
          : 'Match Odds');
      const commPct =
        role === 'UPLINE'
          ? upline.commissionPct
          : existingParty
          ? existingParty.commissionPct
          : Number(form.commissionPct) || 2;

      if (isSession && data.pairNoLine !== undefined && data.pairYesLine !== undefined) {
        onEnsureFancyMarket({
          kind: resolvedKind === 'LAMBI' ? 'LAMBI' : 'FANCY',
          title: resolvedLabel,
          noLine: Number(data.pairNoLine),
          yesLine: Number(data.pairYesLine),
        });
      }

      const localImpact = calcEntryImpacts(
        {
          side: data.side,
          bhav: Number(data.bhav),
          amount: Number(data.amount),
          commissionPct: commPct,
          teamCode: isSession ? 'SESSION' : data.teamCode || match.teamA.code,
          status: 'OPEN',
          sessionRate: 100,
        },
        match
      );

      onAddEntry({
        matchId: match.id,
        partyName,
        role,
        marketKind: resolvedKind,
        marketLabel: resolvedLabel,
        teamCode: isSession ? 'SESSION' : data.teamCode || match.teamA.code,
        side: data.side,
        bhav: Number(data.bhav),
        sessionRate: isSession ? 100 : undefined,
        amount: Number(data.amount),
        commissionPct: commPct,
        note: data.note || raw.slice(0, 48),
      });
      setLastAutoResult({
        partyName,
        marketLabel: resolvedLabel,
        side: data.side,
        bhav: Number(data.bhav),
        amount: Number(data.amount),
        partyIfWin: data.partyIfWin ?? localImpact.partyIfWin,
        partyIfLoss: data.partyIfLoss ?? localImpact.partyIfLoss,
        commissionAmount: data.commissionAmount ?? localImpact.commissionAmount,
        latencyMs: data.latencyMs,
      });
      setQuickText('');
    } catch {
      onInvalidQuick();
    } finally {
      setAutoParsing(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const partyName = form.role === 'UPLINE' ? upline.name.trim() : form.partyName.trim();
    const amount = Number(form.amount);
    const bhav = Number(form.bhav);
    if (!partyName || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(bhav) || bhav <= 0) {
      onInvalidQuick();
      return;
    }
    const isSession = form.side === 'YES' || form.side === 'NO';
    onAddEntry({
      matchId: match.id,
      partyName: partyName.charAt(0).toUpperCase() + partyName.slice(1),
      role: form.role,
      marketKind: isSession ? (form.marketKind === 'LAMBI' ? 'LAMBI' : 'FANCY') : 'MATCH_ODDS',
      marketLabel: isSession
        ? form.marketLabel && form.marketLabel !== 'Match Odds'
          ? form.marketLabel
          : `Session (${bhav})`
        : 'Match Odds',
      teamCode: isSession ? 'SESSION' : form.teamCode === 'SESSION' ? match.teamA.code : form.teamCode,
      side: form.side,
      bhav,
      sessionRate: isSession ? 100 : undefined,
      amount,
      commissionPct: Math.max(0, Math.min(25, Number(form.commissionPct) || 0)),
      note: form.note.trim(),
    });
    setForm((prev) => ({
      ...prev,
      amount: '',
      note: '',
    }));
  };

  const handleSideClick = (side: BetSide) => {
    setForm((prev) => {
      const isSession = side === 'YES' || side === 'NO';
      if (isSession) {
        const defaultFancy = match.fancyMarkets[0];
        return {
          ...prev,
          side,
          teamCode: 'SESSION',
          marketKind: defaultFancy?.kind ?? 'FANCY',
          marketLabel: defaultFancy ? defaultFancy.titleEn : 'Fancy Session',
          bhav:
            prev.side === 'YES' || prev.side === 'NO'
              ? prev.bhav
              : String(defaultFancy ? (side === 'YES' ? defaultFancy.yesLine : defaultFancy.noLine) : 49),
        };
      }
      const nextTeam = prev.teamCode === 'SESSION' ? match.teamA.code : prev.teamCode;
      const oddsRow = match.odds.find((o) => o.teamCode === nextTeam) ?? match.odds[0];
      return {
        ...prev,
        side,
        teamCode: nextTeam,
        marketKind: 'MATCH_ODDS',
        marketLabel: 'Match Odds',
        bhav: String(side === 'LAGAI' ? oddsRow.backRate.toFixed(2) : oddsRow.layRate.toFixed(2)),
      };
    });
  };

  const handlePartyNameChange = (name: string) => {
    const matched = parties.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
    setForm((prev) => ({
      ...prev,
      partyName: name,
      commissionPct: matched ? String(matched.commissionPct) : prev.commissionPct,
    }));
  };

  const handleSettleFancySubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = Number(fancySettleInput);
    if (!Number.isFinite(num) || num < 0) return;
    onSettleFancy(num);
    setFancySettleInput('');
  };

  const scopedEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      const entryRole: AccountRole = entry.role ?? 'CUSTOMER';
      if (sheetTab === 'MATCH_SHEET' && entry.matchId !== match.id) return false;
      if (sheetTab === 'SMALL_CLIENT_SHEET' && entryRole !== 'CUSTOMER') return false;
      if (sheetTab === 'BIG_CLIENT_SHEET' && entryRole !== 'BIG_CLIENT') return false;
      if (sideFilter !== 'ALL' && entry.side !== sideFilter) return false;
      if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false;
      if (roleFilter !== 'ALL' && entryRole !== roleFilter) return false;
      if (partyFilter && entry.partyName.toLowerCase() !== partyFilter.toLowerCase()) return false;
      if (q) {
        const m = matchMap.get(entry.matchId);
        const hay = `${entry.partyName} ${entry.teamCode} ${entry.marketLabel} ${entry.note ?? ''} ${
          m?.title ?? ''
        } ${entry.side} ${entryRole}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, sheetTab, match.id, sideFilter, statusFilter, roleFilter, partyFilter, searchQuery, matchMap]);

  const winLossSplit = useMemo(() => {
    const wonEntries: Array<{ entry: SheetEntry; rowMatch?: MatchFixture; impact: ReturnType<typeof calcEntryImpacts> }> = [];
    const lostEntries: Array<{ entry: SheetEntry; rowMatch?: MatchFixture; impact: ReturnType<typeof calcEntryImpacts> }> = [];
    const openEntries: Array<{ entry: SheetEntry; rowMatch?: MatchFixture; impact: ReturnType<typeof calcEntryImpacts> }> = [];

    let totalWonParty = 0;
    let totalLostParty = 0;
    let totalOpenIfWin = 0;
    let totalOpenIfLoss = 0;
    let totalSettledBook = 0;
    let totalWonVol = 0;
    let totalLostVol = 0;
    let totalOpenVol = 0;

    for (const entry of scopedEntries) {
      const rowMatch = matchMap.get(entry.matchId);
      const impact = calcEntryImpacts(entry, rowMatch);
      if (entry.status === 'WON') {
        wonEntries.push({ entry, rowMatch, impact });
        totalWonParty += impact.partyIfWin;
        totalWonVol += entry.amount;
        totalSettledBook += impact.settledBookGross ?? 0;
      } else if (entry.status === 'LOST') {
        lostEntries.push({ entry, rowMatch, impact });
        totalLostParty += Math.abs(impact.partyIfLoss);
        totalLostVol += entry.amount;
        totalSettledBook += impact.settledBookGross ?? 0;
      } else {
        openEntries.push({ entry, rowMatch, impact });
        totalOpenIfWin += impact.partyIfWin;
        totalOpenIfLoss += Math.abs(impact.partyIfLoss);
        totalOpenVol += entry.amount;
      }
    }

    return {
      wonEntries,
      lostEntries,
      openEntries,
      totalWonParty,
      totalLostParty,
      totalOpenIfWin,
      totalOpenIfLoss,
      totalSettledBook,
      totalWonVol,
      totalLostVol,
      totalOpenVol,
    };
  }, [scopedEntries, matchMap]);

  const handleFilterByParty = (partyName: string) => {
    setPartyFilter(partyName);
    onChangeSheetTab('ALL_SHEET');
  };

  return (
    <section
      id="big-auto-sheet"
      aria-label={t.autoSheetTitle}
      className="no-print overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      {/* Card Header with Inline Live KPIs + Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F8FAFC] px-3 py-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#0F172A] sm:text-base whitespace-nowrap">
              {t.autoSheetTitle}
            </h2>
            <span className="text-[11px] font-bold text-[#0B65B8] whitespace-nowrap">
              {match.teamA.code} vs {match.teamB.code}
            </span>
          </div>

          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-s border-slate-300 ps-3 font-mono text-[11px] tabular-nums"
            dir="ltr"
          >
            <span>
              <span className="text-slate-500">{match.teamA.code}: </span>
              <strong
                className={
                  matchBook.bookTeamA > 0
                    ? 'text-emerald-700'
                    : matchBook.bookTeamA < 0
                    ? 'text-[#B91C1C]'
                    : 'text-[#0F172A]'
                }
              >
                {formatCredits(matchBook.bookTeamA, true)}
              </strong>
            </span>
            <span>
              <span className="text-slate-500">{match.teamB.code}: </span>
              <strong
                className={
                  matchBook.bookTeamB > 0
                    ? 'text-emerald-700'
                    : matchBook.bookTeamB < 0
                    ? 'text-[#B91C1C]'
                    : 'text-[#0F172A]'
                }
              >
                {formatCredits(matchBook.bookTeamB, true)}
              </strong>
            </span>
            <span>
              <span className="text-slate-500">Vol: </span>
              <strong className="text-[#0F172A]">{formatCredits(matchBook.totalVolume)}</strong>
            </span>
            <span>
              <span className="text-slate-500">Comm: </span>
              <strong className="text-[#0B5EA8]">{formatCredits(matchBook.totalCommission)}</strong>
            </span>
          </div>
        </div>

        {/* Export & Print actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
          >
            <Download className="h-3 w-3" />
            {t.exportCsv}
          </button>
          <button
            type="button"
            onClick={onPrintSheet}
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded bg-[#1E293B] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#0F172A]"
          >
            <Printer className="h-3 w-3" />
            {t.printSheet}
          </button>
          <button
            type="button"
            onClick={onRequestResetDemo}
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] transition-colors hover:bg-rose-100"
          >
            <RotateCcw className="h-3 w-3" />
            {t.resetDemo}
          </button>
        </div>
      </div>

      <div className="space-y-2.5 p-2.5 sm:p-3">
        {/* Balanced 2-Column Entry Desk: Quick Auto-Write (Left) + Manual Form (Right) */}
        <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-[1.05fr_1.2fr]">
          {/* 1. Prominent Large Quick Auto-Write Box */}
          <form
            onSubmit={handleQuickSubmit}
            className="flex flex-col justify-between rounded-lg border-2 border-[#0B65B8]/60 bg-sky-50/80 p-3"
          >
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="quick-auto-write-input"
                  className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B5EA8] sm:text-sm"
                >
                  <Zap className="h-4 w-4 shrink-0" />
                  {lang === 'ur' ? 'فوری بڑی آٹو انٹری (یہاں لکھیں)' : t.quickAutoWrite}
                </label>
                <span className="text-[10px] font-semibold text-slate-500">
                  {lang === 'ur'
                    ? 'مثلاً: علی نے 75 76 پر 50 ہزار لگایا'
                    : 'e.g. Ali 75 76 50k Yes | Ali:10k 0.80 Lagai'}
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  ref={quickInputRef}
                  id="quick-auto-write-input"
                  type="text"
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                  placeholder={t.quickPlaceholder}
                  dir="ltr"
                  className="flex-1 rounded-md border-2 border-sky-300 bg-white px-3.5 py-3 font-mono text-base font-bold text-[#0F172A] placeholder:font-normal placeholder:text-slate-400 focus:border-[#0B65B8] focus:outline-none focus:ring-2 focus:ring-[#0B65B8]/25 sm:text-lg"
                />
                <button
                  type="submit"
                  disabled={autoParsing}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#0B65B8] px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#095397] active:bg-[#084478] disabled:cursor-wait disabled:opacity-75"
                >
                  {autoParsing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{lang === 'ur' ? 'سمجھ رہا...' : 'Checking...'}</span>
                    </>
                  ) : (
                    t.quickAddBtn
                  )}
                </button>
              </div>
            </div>

            <div className="mt-2 min-h-[24px]">
              {quickText.trim().length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs">
                  {parsedQuick.valid && quickImpactPreview ? (
                    <>
                      <span className="font-bold text-emerald-800">{t.previewLabel}:</span>
                      <span className="font-bold text-slate-700">
                        {(parsedQuick.role ?? form.role) === 'UPLINE'
                          ? lang === 'ur'
                            ? `بوس (${upline.name})`
                            : `Boss (${upline.name})`
                          : (parsedQuick.role ?? form.role) === 'BIG_CLIENT'
                          ? lang === 'ur'
                            ? 'بڑا کمیشن'
                            : 'Big Comm'
                          : lang === 'ur'
                          ? 'چھوٹا کلائنٹ'
                          : 'Small Client'}
                      </span>
                      <span className="font-mono font-bold text-[#0F172A]" dir="ltr">
                        {parsedQuick.marketKind === 'LAMBI'
                          ? 'LAMBI'
                          : parsedQuick.marketKind === 'FANCY'
                          ? 'FANCY'
                          : 'ODDS'}
                        {parsedQuick.pairNoLine !== undefined && parsedQuick.pairYesLine !== undefined
                          ? ` ${parsedQuick.pairNoLine}/${parsedQuick.pairYesLine}`
                          : ''}{' '}
                        · {parsedQuick.partyName} · {formatCredits(parsedQuick.amount)} ·{' '}
                        {formatRate(parsedQuick.bhav, parsedQuick.side)} {parsedQuick.side}
                      </span>
                      <span className="font-mono font-bold text-emerald-700 tabular-nums" dir="ltr">
                        {t.ifWin}: {formatCredits(quickImpactPreview.partyIfWin, true)}
                      </span>
                      <span className="font-mono font-bold text-[#B91C1C] tabular-nums" dir="ltr">
                        {t.ifLoss}: {formatCredits(quickImpactPreview.partyIfLoss, true)}
                      </span>
                      <span className="font-mono font-semibold text-[#0B5EA8] tabular-nums" dir="ltr">
                        {t.commEarned}: {formatCredits(quickImpactPreview.commissionAmount)}
                      </span>
                    </>
                  ) : (
                    <span className="font-medium text-sky-900">
                      {parsedQuick.pairNoLine !== undefined && parsedQuick.pairYesLine !== undefined
                        ? lang === 'ur'
                          ? parsedQuick.errorUr
                          : parsedQuick.errorEn
                        : lang === 'ur'
                        ? 'Enter / آٹو شامل دبائیں — 75 76 جوڑا اور اردو جملہ خود سمجھ کر حساب لگا دے گا۔'
                        : 'Press Enter / Auto Add to auto-parse pairs (75 76), Urdu, or English sentences.'}
                    </span>
                  )}
                </div>
              ) : lastAutoResult ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span className="font-bold text-emerald-800">
                      {lang === 'ur' ? 'فوری حساب:' : 'Added:'}
                    </span>
                    <span className="font-mono font-bold text-[#0F172A]" dir="ltr">
                      {lastAutoResult.partyName} · {lastAutoResult.marketLabel} ·{' '}
                      {formatRate(lastAutoResult.bhav, lastAutoResult.side)} {lastAutoResult.side} ·{' '}
                      {formatCredits(lastAutoResult.amount)}
                    </span>
                    <span className="font-mono font-bold text-emerald-700 tabular-nums" dir="ltr">
                      {t.ifWin}: {formatCredits(lastAutoResult.partyIfWin, true)}
                    </span>
                    <span className="font-mono font-bold text-[#B91C1C] tabular-nums" dir="ltr">
                      {t.ifLoss}: {formatCredits(lastAutoResult.partyIfLoss, true)}
                    </span>
                    {typeof lastAutoResult.latencyMs === 'number' && (
                      <span className="font-mono text-[10px] text-slate-500 tabular-nums" dir="ltr">
                        {lastAutoResult.latencyMs}ms
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setLastAutoResult(null)}
                    className="cursor-pointer rounded p-0.5 text-emerald-800 hover:bg-emerald-100"
                    aria-label="Dismiss result"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">{t.quickHint}</p>
              )}
            </div>
          </form>

          {/* 2. Compact Manual Entry Card */}
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
            {/* 3-Way Group Switch + Inline Win/Loss Preview */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 rounded bg-slate-100 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      role: 'CUSTOMER',
                      partyName: prev.partyName === upline.name ? 'Ali' : prev.partyName,
                      commissionPct: prev.role === 'CUSTOMER' ? prev.commissionPct : '2',
                    }))
                  }
                  className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1 transition-colors ${
                    form.role === 'CUSTOMER'
                      ? 'bg-[#0B65B8] text-white'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {lang === 'ur' ? 'چھوٹا کلائنٹ' : 'Small Client'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      role: 'BIG_CLIENT',
                      partyName: prev.partyName === upline.name ? 'Bilal' : prev.partyName,
                      commissionPct: Number(prev.commissionPct) >= 3 ? prev.commissionPct : '4',
                    }))
                  }
                  className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1 transition-colors ${
                    form.role === 'BIG_CLIENT'
                      ? 'bg-emerald-700 text-white'
                      : 'text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  {lang === 'ur' ? 'بڑے کمیشن' : 'Big Comm'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      role: 'UPLINE',
                      partyName: upline.name,
                      commissionPct: String(upline.commissionPct),
                    }))
                  }
                  className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1 transition-colors ${
                    form.role === 'UPLINE'
                      ? 'bg-[#B45309] text-white'
                      : 'text-[#92400E] hover:bg-amber-100'
                  }`}
                >
                  {lang === 'ur' ? `بوس (${upline.name})` : `Boss (${upline.name})`}
                </button>
              </div>

              <div className="flex items-center gap-2.5 font-mono text-[11px] font-bold tabular-nums" dir="ltr">
                <span className="text-emerald-700">
                  W: {formatCredits(formPreviewImpact.partyIfWin, true)}
                </span>
                <span className="text-[#B91C1C]">
                  L: {formatCredits(formPreviewImpact.partyIfLoss, true)}
                </span>
              </div>
            </div>

            {/* Compact Lagai / Khai / Yes / No Buttons */}
            <div className="grid grid-cols-4 gap-1.5">
              {SIDE_OPTIONS.map((side) => {
                const active = form.side === side;
                const isBackSide = side === 'LAGAI' || side === 'YES';
                const label =
                  side === 'LAGAI'
                    ? lang === 'ur'
                      ? 'لگائی'
                      : 'LAGAI'
                    : side === 'KHAI'
                    ? lang === 'ur'
                      ? 'کھائی'
                      : 'KHAI'
                    : side === 'YES'
                    ? 'YES'
                    : 'NO';

                return (
                  <button
                    key={side}
                    type="button"
                    onClick={() => handleSideClick(side)}
                    className={`cursor-pointer whitespace-nowrap rounded px-2 py-1.5 text-[11px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                      isBackSide
                        ? active
                          ? 'bg-[#2B8EDB] text-white ring-1 ring-[#0B5EA8]'
                          : 'bg-[#A7D8FD] text-[#0F172A] hover:bg-[#72BBEF]'
                        : active
                        ? 'bg-[#E15375] text-white ring-1 ring-[#9F1239]'
                        : 'bg-[#FBC5D0] text-[#0F172A] hover:bg-[#FAA9BA]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Compact Entry Form Inputs */}
            <form onSubmit={handleFormSubmit} className="grid grid-cols-2 gap-1.5 sm:grid-cols-6">
              <div className="col-span-1">
                <label className="mb-0.5 block text-[10px] font-semibold text-slate-500">
                  {t.partyName}
                </label>
                <input
                  list="mamaexch-parties"
                  type="text"
                  required
                  value={form.partyName}
                  onChange={(e) => handlePartyNameChange(e.target.value)}
                  placeholder="Ali"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
                />
                <datalist id="mamaexch-parties">
                  {parties.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="col-span-1">
                <label className="mb-0.5 block text-[10px] font-semibold text-slate-500">
                  {t.teamOrMarket}
                </label>
                <select
                  value={form.side === 'YES' || form.side === 'NO' ? 'SESSION' : form.teamCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'SESSION') {
                      handleSideClick('YES');
                    } else {
                      const o = match.odds.find((r) => r.teamCode === val);
                      setForm((prev) => ({
                        ...prev,
                        teamCode: val,
                        marketKind: 'MATCH_ODDS',
                        marketLabel: 'Match Odds',
                        side: prev.side === 'YES' || prev.side === 'NO' ? 'LAGAI' : prev.side,
                        bhav: o
                          ? String(prev.side === 'KHAI' ? o.layRate.toFixed(2) : o.backRate.toFixed(2))
                          : prev.bhav,
                      }));
                    }
                  }}
                  className="w-full rounded border border-slate-300 bg-white px-1.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
                >
                  <option value={match.teamA.code}>{match.teamA.code}</option>
                  <option value={match.teamB.code}>{match.teamB.code}</option>
                  <option value="SESSION">
                    {t.lambi}/{t.fancy}
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-0.5 block text-[10px] font-semibold text-slate-500">
                  {t.bhavOrLine}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={form.bhav}
                  onChange={(e) => setForm((prev) => ({ ...prev, bhav: e.target.value }))}
                  dir="ltr"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs font-bold text-[#0F172A] tabular-nums focus:border-[#0B65B8] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-0.5 block text-[10px] font-semibold text-slate-500">
                  {t.amount}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                  placeholder="Amount"
                  dir="ltr"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs font-bold text-[#0F172A] tabular-nums focus:border-[#0B65B8] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-0.5 block text-[10px] font-semibold text-slate-500">
                  {t.commissionPct}
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  max="25"
                  value={form.commissionPct}
                  onChange={(e) => setForm((prev) => ({ ...prev, commissionPct: e.target.value }))}
                  dir="ltr"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-[#0F172A] tabular-nums focus:border-[#0B65B8] focus:outline-none"
                />
              </div>

              <div className="flex items-end gap-1">
                <button
                  type="submit"
                  className="flex-1 cursor-pointer whitespace-nowrap rounded bg-[#0B65B8] px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#095397]"
                >
                  {lang === 'ur' ? 'شامل' : 'Add'}
                </button>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, amount: '', note: '' }))}
                  className="cursor-pointer rounded border border-slate-300 bg-white px-1.5 py-1.5 text-slate-600 hover:bg-slate-50"
                  title={t.clearForm}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>

            {/* One-tap compact amount row */}
            <div className="flex flex-wrap items-center gap-1 pt-0.5" dir="ltr">
              {[
                { label: '1k', val: 1000 },
                { label: '5k', val: 5000 },
                { label: '10k', val: 10000 },
                { label: '25k', val: 25000 },
                { label: '50k', val: 50000 },
                { label: '1L', val: 100000 },
                { label: '5L', val: 500000 },
                { label: '10L', val: 1000000 },
                { label: '50L', val: 5000000 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, amount: String(preset.val) }))}
                  className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700 tabular-nums hover:border-[#0B65B8] hover:bg-sky-50 hover:text-[#0B5EA8]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 5. Table Tabs — Separate Sheets for Small Clients, Big Comm Clients, Boss/Upline & IDs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
            {(
              [
                'MATCH_SHEET',
                'ALL_SHEET',
                'SMALL_CLIENT_SHEET',
                'BIG_CLIENT_SHEET',
                'UPLINE_ACCOUNT',
                'PARTY_KHATA',
                'ID_MANAGER',
              ] as SheetViewTab[]
            ).map((tab) => {
              const active = sheetTab === tab;
              const isUplineTab = tab === 'UPLINE_ACCOUNT';
              const isBigTab = tab === 'BIG_CLIENT_SHEET';
              const isIdTab = tab === 'ID_MANAGER';
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onChangeSheetTab(tab)}
                  className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                    active
                      ? isUplineTab
                        ? 'bg-[#B45309] text-white shadow-xs'
                        : isBigTab
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : isIdTab
                        ? 'bg-[#0B65B8] text-white shadow-xs'
                        : 'bg-white text-[#0B5EA8] shadow-xs'
                      : isUplineTab
                      ? 'text-[#92400E] hover:bg-amber-100'
                      : isBigTab
                      ? 'text-emerald-800 hover:bg-emerald-100'
                      : isIdTab
                      ? 'text-[#0B5EA8] hover:bg-sky-100'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {t.tabs[tab]}
                </button>
              );
            })}
          </div>

          {sheetTab !== 'PARTY_KHATA' &&
            sheetTab !== 'UPLINE_ACCOUNT' &&
            sheetTab !== 'ID_MANAGER' && (
            <div className="flex flex-wrap items-center gap-2">
              {partyFilter && (
                <button
                  type="button"
                  onClick={() => setPartyFilter('')}
                  className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-[#0B5EA8]"
                >
                  {t.activeFilterParty}: {partyFilter}
                  <X className="h-3 w-3" />
                </button>
              )}

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-40 rounded border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] focus:border-[#0B65B8] focus:outline-none sm:w-48"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'ALL' | AccountRole)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              >
                <option value="ALL">{lang === 'ur' ? 'تمام کھاتے' : 'All Accounts'}</option>
                <option value="CUSTOMER">{lang === 'ur' ? 'چھوٹے کلائنٹ' : 'Small Clients'}</option>
                <option value="BIG_CLIENT">{lang === 'ur' ? 'بڑے کمیشن والے' : 'Big Comm Clients'}</option>
                <option value="UPLINE">{lang === 'ur' ? 'بوس (Upline)' : 'Boss (Upline)'}</option>
              </select>

              <select
                value={sideFilter}
                onChange={(e) => setSideFilter(e.target.value as 'ALL' | BetSide)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              >
                <option value="ALL">{t.allSides}</option>
                <option value="LAGAI">{t.lagai}</option>
                <option value="KHAI">{t.khai}</option>
                <option value="YES">{t.yes}</option>
                <option value="NO">{t.no}</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | EntryStatus)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              >
                <option value="ALL">{t.allStatuses}</option>
                <option value="OPEN">{t.open}</option>
                <option value="WON">{t.won}</option>
                <option value="LOST">{t.lost}</option>
              </select>
            </div>
          )}
        </div>

        {/* 6. Active Table Body */}
        {sheetTab === 'PARTY_KHATA' ? (
          <PartyKhataView
            rows={khataRows}
            parties={parties}
            lang={lang}
            activePartyFilter={partyFilter}
            onUpdateParty={onUpdateParty}
            onAddParty={onAddParty}
            onFilterByParty={handleFilterByParty}
          />
        ) : sheetTab === 'UPLINE_ACCOUNT' ? (
          <UplineAccountView
            upline={upline}
            summary={uplineSummary}
            activeMatch={match}
            matches={matches}
            lang={lang}
            onUpdateUpline={onUpdateUpline}
            onStartUplineEntry={() => {
              setForm((prev) => ({
                ...prev,
                role: 'UPLINE',
                partyName: upline.name,
                commissionPct: String(upline.commissionPct),
              }));
              document
                .getElementById('big-auto-sheet')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            onRequestDeleteEntry={onRequestDeleteEntry}
          />
        ) : sheetTab === 'ID_MANAGER' ? (
          <IdManagerView
            clientIds={clientIds}
            entries={entries}
            matches={matches}
            lang={lang}
            onCreateId={onCreateClientId}
            onToggleIdActive={onToggleClientId}
            onDeleteId={onDeleteClientId}
            onUseIdInSheet={onUseClientId}
          />
        ) : scopedEntries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700">{t.emptySheet}</p>
            <p className="mt-1 text-xs text-slate-500">{t.addFirstEntry}</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border-2 border-slate-300 bg-white">
            {/* Sheet Status & Layout Switch Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-extrabold text-[#0F172A]">
                  {lang === 'ur' ? 'لائیو بڑی شیٹ' : 'BIG LIVE SHEET'}
                </span>
                <span className="font-mono tabular-nums" dir="ltr">
                  · {scopedEntries.length} {lang === 'ur' ? 'انٹریز' : 'rows'}
                </span>
                <span className="font-mono text-emerald-700 tabular-nums" dir="ltr">
                  · {lang === 'ur' ? 'جیت' : 'Won'}: {winLossSplit.wonEntries.length}
                </span>
                <span className="font-mono text-[#B91C1C] tabular-nums" dir="ltr">
                  · {lang === 'ur' ? 'ہار' : 'Lost'}: {winLossSplit.lostEntries.length}
                </span>
                <span className="font-mono text-[#0B5EA8] tabular-nums" dir="ltr">
                  · {t.open}: {winLossSplit.openEntries.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-0.5 rounded bg-slate-200 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setSheetLayout('SPLIT_WIN_LOSS')}
                    className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1 transition-colors ${
                      sheetLayout === 'SPLIT_WIN_LOSS'
                        ? 'bg-[#1E293B] text-white'
                        : 'text-slate-700 hover:text-[#0F172A]'
                    }`}
                  >
                    {lang === 'ur' ? 'دو حصے: جیت | ہار' : '2-Part: WIN | LOSS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetLayout('SINGLE')}
                    className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1 transition-colors ${
                      sheetLayout === 'SINGLE'
                        ? 'bg-[#1E293B] text-white'
                        : 'text-slate-700 hover:text-[#0F172A]'
                    }`}
                  >
                    {lang === 'ur' ? 'ایک شیٹ' : 'Single Sheet'}
                  </button>
                </div>
                <div className="font-mono tabular-nums text-[#0F172A]" dir="ltr">
                  {t.totalVolume}:{' '}
                  <strong>
                    {formatCredits(scopedEntries.reduce((s, e) => s + e.amount, 0))}
                  </strong>
                </div>
              </div>
            </div>

            {sheetLayout === 'SPLIT_WIN_LOSS' ? (
              <div>
                {/* TWO BIG SIDE-BY-SIDE SHEETS: WIN (جیت) | LOSS (ہار) */}
                <div className="grid grid-cols-1 gap-3 bg-slate-100 p-2.5 xl:grid-cols-2">
                  {/* PART 1 — BIG WIN SHEET (جیت شیٹ) */}
                  <div className="flex flex-col overflow-hidden rounded-lg border-2 border-emerald-600 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-700 px-3.5 py-2.5 text-white">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold sm:text-base">
                          {lang === 'ur' ? 'حصہ 1 — جیت شیٹ (WIN)' : 'Part 1 — WIN SHEET'}
                        </span>
                        <span className="font-mono text-xs font-bold text-emerald-100 tabular-nums" dir="ltr">
                          ({winLossSplit.wonEntries.length}
                          {winLossSplit.openEntries.length > 0
                            ? ` + ${winLossSplit.openEntries.length} ${lang === 'ur' ? 'اوپن' : 'open'}`
                            : ''}
                          )
                        </span>
                      </div>
                      <span className="font-mono text-sm font-extrabold tabular-nums sm:text-base" dir="ltr">
                        +{formatCredits(winLossSplit.totalWonParty)}
                      </span>
                    </div>

                    <div className="min-h-[420px] max-h-[76vh] flex-1 overflow-auto sheet-scroll">
                      <table className="w-full min-w-[540px] border-collapse text-xs leading-tight">
                        <thead className="sticky top-0 z-10 shadow-xs">
                          <tr className="bg-emerald-950 text-white divide-x divide-emerald-800">
                            <th className="w-8 px-1.5 py-2 text-center font-semibold">#</th>
                            <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.time}</th>
                            {sheetTab === 'ALL_SHEET' && (
                              <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.match}</th>
                            )}
                            <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.party}</th>
                            <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.market}</th>
                            <th className="px-2 py-2 text-center font-semibold whitespace-nowrap">{t.cols.side}</th>
                            <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">{t.cols.bhav}</th>
                            <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">{t.cols.amount}</th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              {lang === 'ur' ? 'جیت (+)' : 'WIN (+)'}
                            </th>
                            <th className="w-9 px-1.5 py-2 text-center">{t.cols.action}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {winLossSplit.wonEntries.length === 0 && winLossSplit.openEntries.length === 0 ? (
                            <tr>
                              <td
                                colSpan={sheetTab === 'ALL_SHEET' ? 10 : 9}
                                className="px-4 py-14 text-center text-xs font-medium text-slate-400"
                              >
                                {lang === 'ur' ? 'فی الحال کوئی جیت انٹری نہیں۔' : 'No winning entries yet.'}
                              </td>
                            </tr>
                          ) : (
                            <>
                              {winLossSplit.wonEntries.map(({ entry, rowMatch, impact }, idx) => {
                                const isBackCell = entry.side === 'LAGAI' || entry.side === 'YES';
                                return (
                                  <tr
                                    key={entry.id}
                                    className="divide-x divide-slate-100 even:bg-emerald-50/35 hover:bg-emerald-50/80"
                                  >
                                    <td className="px-1.5 py-1.5 text-center font-mono text-[10px] text-slate-500 tabular-nums">
                                      {idx + 1}
                                    </td>
                                    <td className="px-2 py-1.5 font-mono text-[10px] text-slate-500 tabular-nums whitespace-nowrap" dir="ltr">
                                      {entry.createdAt}
                                    </td>
                                    {sheetTab === 'ALL_SHEET' && (
                                      <td className="px-2 py-1.5 font-semibold text-slate-700 whitespace-nowrap">
                                        {rowMatch ? `${rowMatch.teamA.code}v${rowMatch.teamB.code}` : entry.matchId}
                                      </td>
                                    )}
                                    <td className="px-2 py-1.5 font-bold text-[#0F172A] whitespace-nowrap">
                                      <span>{entry.partyName}</span>
                                      {entry.role === 'UPLINE' && (
                                        <span className="ms-1 text-[10px] font-bold text-[#B45309]">
                                          · {lang === 'ur' ? 'بوس' : 'BOSS'}
                                        </span>
                                      )}
                                      {entry.role === 'BIG_CLIENT' && (
                                        <span className="ms-1 text-[10px] font-bold text-emerald-700">
                                          · {lang === 'ur' ? 'بڑا' : 'BIG'}
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">
                                      <span className="font-semibold text-[#0F172A]">{entry.teamCode}</span>
                                      <span className="mx-1 text-slate-400">·</span>
                                      <span className="text-[11px] text-slate-600">{entry.marketLabel}</span>
                                    </td>
                                    <td
                                      className={`px-2 py-1.5 text-center text-[10px] font-extrabold whitespace-nowrap ${
                                        isBackCell
                                          ? 'bg-[#A7D8FD]/80 text-[#0C4A6E]'
                                          : 'bg-[#FBC5D0]/85 text-[#881337]'
                                      }`}
                                    >
                                      {entry.side}
                                    </td>
                                    <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                      {formatRate(entry.bhav, entry.side)}
                                    </td>
                                    <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                      {formatCredits(entry.amount)}
                                    </td>
                                    <td className="px-2.5 py-1.5 text-right font-mono text-xs font-extrabold tabular-nums text-emerald-700 whitespace-nowrap" dir="ltr">
                                      +{formatCredits(impact.partyIfWin)}
                                    </td>
                                    <td className="px-1.5 py-1.5 text-center">
                                      <button
                                        type="button"
                                        onClick={() => onRequestDeleteEntry(entry.id)}
                                        className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-[#DC2626]"
                                        aria-label={`Delete entry ${entry.partyName}`}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}

                              {winLossSplit.openEntries.length > 0 && (
                                <>
                                  <tr className="bg-emerald-100/90 text-emerald-950">
                                    <td
                                      colSpan={sheetTab === 'ALL_SHEET' ? 10 : 9}
                                      className="px-3 py-1.5 text-[11px] font-extrabold"
                                    >
                                      {lang === 'ur'
                                        ? `لائیو کھلی انٹریز — اگر جیتے (+If Win) · ${winLossSplit.openEntries.length}`
                                        : `LIVE OPEN ENTRIES — IF WIN (+) · ${winLossSplit.openEntries.length}`}
                                    </td>
                                  </tr>
                                  {winLossSplit.openEntries.map(({ entry, rowMatch, impact }, idx) => {
                                    const isBackCell = entry.side === 'LAGAI' || entry.side === 'YES';
                                    return (
                                      <tr
                                        key={`win-open-${entry.id}`}
                                        className="divide-x divide-slate-100 bg-sky-50/25 even:bg-white hover:bg-emerald-50/60"
                                      >
                                        <td className="px-1.5 py-1.5 text-center font-mono text-[10px] text-slate-400 tabular-nums">
                                          {idx + 1}
                                        </td>
                                        <td className="px-2 py-1.5 font-mono text-[10px] text-slate-500 tabular-nums whitespace-nowrap" dir="ltr">
                                          {entry.createdAt}
                                        </td>
                                        {sheetTab === 'ALL_SHEET' && (
                                          <td className="px-2 py-1.5 font-semibold text-slate-700 whitespace-nowrap">
                                            {rowMatch ? `${rowMatch.teamA.code}v${rowMatch.teamB.code}` : entry.matchId}
                                          </td>
                                        )}
                                        <td className="px-2 py-1.5 font-bold text-[#0F172A] whitespace-nowrap">
                                          <span>{entry.partyName}</span>
                                          {entry.role === 'UPLINE' && (
                                            <span className="ms-1 text-[10px] font-bold text-[#B45309]">
                                              · {lang === 'ur' ? 'بوس' : 'BOSS'}
                                            </span>
                                          )}
                                          {entry.role === 'BIG_CLIENT' && (
                                            <span className="ms-1 text-[10px] font-bold text-emerald-700">
                                              · {lang === 'ur' ? 'بڑا' : 'BIG'}
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">
                                          <span className="font-semibold text-[#0F172A]">{entry.teamCode}</span>
                                          <span className="mx-1 text-slate-400">·</span>
                                          <span className="text-[11px] text-slate-600">{entry.marketLabel}</span>
                                        </td>
                                        <td
                                          className={`px-2 py-1.5 text-center text-[10px] font-extrabold whitespace-nowrap ${
                                            isBackCell
                                              ? 'bg-[#A7D8FD]/80 text-[#0C4A6E]'
                                              : 'bg-[#FBC5D0]/85 text-[#881337]'
                                          }`}
                                        >
                                          {entry.side}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                          {formatRate(entry.bhav, entry.side)}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                          {formatCredits(entry.amount)}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-emerald-700 whitespace-nowrap" dir="ltr">
                                          +{formatCredits(impact.partyIfWin)}
                                        </td>
                                        <td className="px-1.5 py-1.5 text-center">
                                          <button
                                            type="button"
                                            onClick={() => onRequestDeleteEntry(entry.id)}
                                            className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-[#DC2626]"
                                            aria-label={`Delete entry ${entry.partyName}`}
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </>
                              )}
                            </>
                          )}
                        </tbody>
                        <tfoot className="sticky bottom-0 z-10">
                          <tr className="border-t-2 border-emerald-500 bg-emerald-100 text-emerald-950 font-extrabold">
                            <td colSpan={sheetTab === 'ALL_SHEET' ? 8 : 7} className="px-3 py-2 text-start text-xs">
                              {lang === 'ur' ? 'کل جیت (سیٹل)' : 'Total Settled WIN'}
                              {winLossSplit.openEntries.length > 0 && (
                                <span className="ms-2 font-mono text-[11px] font-bold text-emerald-800" dir="ltr">
                                  ({lang === 'ur' ? 'اگر سب اوپن جیتیں' : 'If open win'}: +{formatCredits(winLossSplit.totalOpenIfWin)})
                                </span>
                              )}
                            </td>
                            <td colSpan={2} className="px-3 py-2 text-right font-mono text-sm tabular-nums" dir="ltr">
                              +{formatCredits(winLossSplit.totalWonParty)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* PART 2 — BIG LOSS SHEET (ہار شیٹ) */}
                  <div className="flex flex-col overflow-hidden rounded-lg border-2 border-[#B91C1C] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#B91C1C] px-3.5 py-2.5 text-white">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold sm:text-base">
                          {lang === 'ur' ? 'حصہ 2 — ہار شیٹ (LOSS)' : 'Part 2 — LOSS SHEET'}
                        </span>
                        <span className="font-mono text-xs font-bold text-rose-100 tabular-nums" dir="ltr">
                          ({winLossSplit.lostEntries.length}
                          {winLossSplit.openEntries.length > 0
                            ? ` + ${winLossSplit.openEntries.length} ${lang === 'ur' ? 'اوپن' : 'open'}`
                            : ''}
                          )
                        </span>
                      </div>
                      <span className="font-mono text-sm font-extrabold tabular-nums sm:text-base" dir="ltr">
                        -{formatCredits(winLossSplit.totalLostParty)}
                      </span>
                    </div>

                    <div className="min-h-[420px] max-h-[76vh] flex-1 overflow-auto sheet-scroll">
                      <table className="w-full min-w-[540px] border-collapse text-xs leading-tight">
                        <thead className="sticky top-0 z-10 shadow-xs">
                          <tr className="bg-rose-950 text-white divide-x divide-rose-800">
                            <th className="w-8 px-1.5 py-2 text-center font-semibold">#</th>
                            <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.time}</th>
                            {sheetTab === 'ALL_SHEET' && (
                              <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.match}</th>
                            )}
                            <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.party}</th>
                            <th className="px-2 py-2 text-start font-semibold whitespace-nowrap">{t.cols.market}</th>
                            <th className="px-2 py-2 text-center font-semibold whitespace-nowrap">{t.cols.side}</th>
                            <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">{t.cols.bhav}</th>
                            <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">{t.cols.amount}</th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              {lang === 'ur' ? 'ہار (-)' : 'LOSS (-)'}
                            </th>
                            <th className="w-9 px-1.5 py-2 text-center">{t.cols.action}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {winLossSplit.lostEntries.length === 0 && winLossSplit.openEntries.length === 0 ? (
                            <tr>
                              <td
                                colSpan={sheetTab === 'ALL_SHEET' ? 10 : 9}
                                className="px-4 py-14 text-center text-xs font-medium text-slate-400"
                              >
                                {lang === 'ur' ? 'فی الحال کوئی ہار انٹری نہیں۔' : 'No losing entries yet.'}
                              </td>
                            </tr>
                          ) : (
                            <>
                              {winLossSplit.lostEntries.map(({ entry, rowMatch, impact }, idx) => {
                                const isBackCell = entry.side === 'LAGAI' || entry.side === 'YES';
                                return (
                                  <tr
                                    key={entry.id}
                                    className="divide-x divide-slate-100 even:bg-rose-50/35 hover:bg-rose-50/80"
                                  >
                                    <td className="px-1.5 py-1.5 text-center font-mono text-[10px] text-slate-500 tabular-nums">
                                      {idx + 1}
                                    </td>
                                    <td className="px-2 py-1.5 font-mono text-[10px] text-slate-500 tabular-nums whitespace-nowrap" dir="ltr">
                                      {entry.createdAt}
                                    </td>
                                    {sheetTab === 'ALL_SHEET' && (
                                      <td className="px-2 py-1.5 font-semibold text-slate-700 whitespace-nowrap">
                                        {rowMatch ? `${rowMatch.teamA.code}v${rowMatch.teamB.code}` : entry.matchId}
                                      </td>
                                    )}
                                    <td className="px-2 py-1.5 font-bold text-[#0F172A] whitespace-nowrap">
                                      <span>{entry.partyName}</span>
                                      {entry.role === 'UPLINE' && (
                                        <span className="ms-1 text-[10px] font-bold text-[#B45309]">
                                          · {lang === 'ur' ? 'بوس' : 'BOSS'}
                                        </span>
                                      )}
                                      {entry.role === 'BIG_CLIENT' && (
                                        <span className="ms-1 text-[10px] font-bold text-emerald-700">
                                          · {lang === 'ur' ? 'بڑا' : 'BIG'}
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">
                                      <span className="font-semibold text-[#0F172A]">{entry.teamCode}</span>
                                      <span className="mx-1 text-slate-400">·</span>
                                      <span className="text-[11px] text-slate-600">{entry.marketLabel}</span>
                                    </td>
                                    <td
                                      className={`px-2 py-1.5 text-center text-[10px] font-extrabold whitespace-nowrap ${
                                        isBackCell
                                          ? 'bg-[#A7D8FD]/80 text-[#0C4A6E]'
                                          : 'bg-[#FBC5D0]/85 text-[#881337]'
                                      }`}
                                    >
                                      {entry.side}
                                    </td>
                                    <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                      {formatRate(entry.bhav, entry.side)}
                                    </td>
                                    <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                      {formatCredits(entry.amount)}
                                    </td>
                                    <td className="px-2.5 py-1.5 text-right font-mono text-xs font-extrabold tabular-nums text-[#B91C1C] whitespace-nowrap" dir="ltr">
                                      -{formatCredits(Math.abs(impact.partyIfLoss))}
                                    </td>
                                    <td className="px-1.5 py-1.5 text-center">
                                      <button
                                        type="button"
                                        onClick={() => onRequestDeleteEntry(entry.id)}
                                        className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-[#DC2626]"
                                        aria-label={`Delete entry ${entry.partyName}`}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}

                              {winLossSplit.openEntries.length > 0 && (
                                <>
                                  <tr className="bg-rose-100/90 text-rose-950">
                                    <td
                                      colSpan={sheetTab === 'ALL_SHEET' ? 10 : 9}
                                      className="px-3 py-1.5 text-[11px] font-extrabold"
                                    >
                                      {lang === 'ur'
                                        ? `لائیو کھلی انٹریز — اگر ہارے (-If Loss) · ${winLossSplit.openEntries.length}`
                                        : `LIVE OPEN ENTRIES — IF LOSS (-) · ${winLossSplit.openEntries.length}`}
                                    </td>
                                  </tr>
                                  {winLossSplit.openEntries.map(({ entry, rowMatch, impact }, idx) => {
                                    const isBackCell = entry.side === 'LAGAI' || entry.side === 'YES';
                                    return (
                                      <tr
                                        key={`loss-open-${entry.id}`}
                                        className="divide-x divide-slate-100 bg-rose-50/20 even:bg-white hover:bg-rose-50/60"
                                      >
                                        <td className="px-1.5 py-1.5 text-center font-mono text-[10px] text-slate-400 tabular-nums">
                                          {idx + 1}
                                        </td>
                                        <td className="px-2 py-1.5 font-mono text-[10px] text-slate-500 tabular-nums whitespace-nowrap" dir="ltr">
                                          {entry.createdAt}
                                        </td>
                                        {sheetTab === 'ALL_SHEET' && (
                                          <td className="px-2 py-1.5 font-semibold text-slate-700 whitespace-nowrap">
                                            {rowMatch ? `${rowMatch.teamA.code}v${rowMatch.teamB.code}` : entry.matchId}
                                          </td>
                                        )}
                                        <td className="px-2 py-1.5 font-bold text-[#0F172A] whitespace-nowrap">
                                          <span>{entry.partyName}</span>
                                          {entry.role === 'UPLINE' && (
                                            <span className="ms-1 text-[10px] font-bold text-[#B45309]">
                                              · {lang === 'ur' ? 'بوس' : 'BOSS'}
                                            </span>
                                          )}
                                          {entry.role === 'BIG_CLIENT' && (
                                            <span className="ms-1 text-[10px] font-bold text-emerald-700">
                                              · {lang === 'ur' ? 'بڑا' : 'BIG'}
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">
                                          <span className="font-semibold text-[#0F172A]">{entry.teamCode}</span>
                                          <span className="mx-1 text-slate-400">·</span>
                                          <span className="text-[11px] text-slate-600">{entry.marketLabel}</span>
                                        </td>
                                        <td
                                          className={`px-2 py-1.5 text-center text-[10px] font-extrabold whitespace-nowrap ${
                                            isBackCell
                                              ? 'bg-[#A7D8FD]/80 text-[#0C4A6E]'
                                              : 'bg-[#FBC5D0]/85 text-[#881337]'
                                          }`}
                                        >
                                          {entry.side}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                          {formatRate(entry.bhav, entry.side)}
                                        </td>
                                        <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                                          {formatCredits(entry.amount)}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-[#B91C1C] whitespace-nowrap" dir="ltr">
                                          -{formatCredits(Math.abs(impact.partyIfLoss))}
                                        </td>
                                        <td className="px-1.5 py-1.5 text-center">
                                          <button
                                            type="button"
                                            onClick={() => onRequestDeleteEntry(entry.id)}
                                            className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-[#DC2626]"
                                            aria-label={`Delete entry ${entry.partyName}`}
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </>
                              )}
                            </>
                          )}
                        </tbody>
                        <tfoot className="sticky bottom-0 z-10">
                          <tr className="border-t-2 border-rose-500 bg-rose-100 text-rose-950 font-extrabold">
                            <td colSpan={sheetTab === 'ALL_SHEET' ? 8 : 7} className="px-3 py-2 text-start text-xs">
                              {lang === 'ur' ? 'کل ہار (سیٹل)' : 'Total Settled LOSS'}
                              {winLossSplit.openEntries.length > 0 && (
                                <span className="ms-2 font-mono text-[11px] font-bold text-rose-800" dir="ltr">
                                  ({lang === 'ur' ? 'اگر سب اوپن ہاریں' : 'If open loss'}: -{formatCredits(winLossSplit.totalOpenIfLoss)})
                                </span>
                              )}
                            </td>
                            <td colSpan={2} className="px-3 py-2 text-right font-mono text-sm tabular-nums" dir="ltr">
                              -{formatCredits(winLossSplit.totalLostParty)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Grand Summary Strip Below Both Big Sheets */}
                <div className="grid grid-cols-2 gap-px border-t-2 border-slate-300 bg-slate-300 text-center sm:grid-cols-4">
                  <div className="bg-emerald-50 px-3 py-2.5">
                    <div className="text-[11px] font-bold text-emerald-900">
                      {lang === 'ur' ? 'کل جیت (سیٹل)' : 'Total Won (Settled)'}
                    </div>
                    <div className="font-mono text-base font-extrabold tabular-nums text-emerald-700" dir="ltr">
                      +{formatCredits(winLossSplit.totalWonParty)}
                    </div>
                  </div>
                  <div className="bg-rose-50 px-3 py-2.5">
                    <div className="text-[11px] font-bold text-rose-900">
                      {lang === 'ur' ? 'کل ہار (سیٹل)' : 'Total Lost (Settled)'}
                    </div>
                    <div className="font-mono text-base font-extrabold tabular-nums text-[#B91C1C]" dir="ltr">
                      -{formatCredits(winLossSplit.totalLostParty)}
                    </div>
                  </div>
                  <div className="bg-sky-50 px-3 py-2.5">
                    <div className="text-[11px] font-bold text-sky-900">
                      {lang === 'ur' ? 'کھلی انٹریز والیوم' : 'Live Open Volume'}
                    </div>
                    <div className="font-mono text-base font-extrabold tabular-nums text-[#0B5EA8]" dir="ltr">
                      {formatCredits(winLossSplit.totalOpenVol)}
                    </div>
                  </div>
                  <div className="bg-white px-3 py-2.5">
                    <div className="text-[11px] font-bold text-slate-700">
                      {lang === 'ur' ? 'خالص بک نتیجہ' : 'Net Book Result'}
                    </div>
                    <div
                      className={`font-mono text-base font-extrabold tabular-nums ${
                        winLossSplit.totalSettledBook > 0
                          ? 'text-emerald-700'
                          : winLossSplit.totalSettledBook < 0
                          ? 'text-[#B91C1C]'
                          : 'text-[#0F172A]'
                      }`}
                      dir="ltr"
                    >
                      {formatCredits(winLossSplit.totalSettledBook, true)}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="min-h-[420px] max-h-[76vh] overflow-auto sheet-scroll">
                <table className="w-full min-w-[880px] border-collapse text-xs leading-tight">
                  <thead className="sticky top-0 z-10 shadow-xs">
                    <tr className="bg-[#1E293B] text-white divide-x divide-slate-700">
                      <th className="px-2 py-2 font-semibold text-center w-8">#</th>
                      <th className="px-2 py-2 font-semibold text-start whitespace-nowrap">{t.cols.time}</th>
                      {sheetTab === 'ALL_SHEET' && (
                        <th className="px-2 py-2 font-semibold text-start whitespace-nowrap">{t.cols.match}</th>
                      )}
                      <th className="px-2 py-2 font-semibold text-start whitespace-nowrap">{t.cols.party}</th>
                      <th className="px-2 py-2 font-semibold text-start whitespace-nowrap">{t.cols.market}</th>
                      <th className="px-2 py-2 font-semibold text-center whitespace-nowrap">{t.cols.side}</th>
                      <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">{t.cols.bhav}</th>
                      <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">{t.cols.amount}</th>
                      <th className="px-1.5 py-2 font-semibold text-right whitespace-nowrap">{t.cols.comm}</th>
                      <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">{t.cols.ifWin}</th>
                      <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">{t.cols.ifLoss}</th>
                      <th className="px-2 py-2 font-semibold text-center whitespace-nowrap">{t.cols.status}</th>
                      <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">{t.cols.netPnL}</th>
                      <th className="px-1.5 py-2 font-semibold text-center w-10">{t.cols.action}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {scopedEntries.map((entry, idx) => {
                      const rowMatch = matchMap.get(entry.matchId);
                      const impact = calcEntryImpacts(entry, rowMatch);
                      const isBackCell = entry.side === 'LAGAI' || entry.side === 'YES';

                      return (
                        <tr
                          key={entry.id}
                          className="divide-x divide-slate-100 even:bg-slate-50/70 transition-colors hover:bg-sky-50/60"
                        >
                          <td className="px-1.5 py-1.5 text-center font-mono text-[10px] text-slate-400 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-2 py-1.5 font-mono text-[10px] text-slate-500 tabular-nums whitespace-nowrap" dir="ltr">
                            {entry.createdAt}
                          </td>
                          {sheetTab === 'ALL_SHEET' && (
                            <td className="px-2 py-1.5 font-semibold text-slate-700 whitespace-nowrap">
                              {rowMatch ? `${rowMatch.teamA.code}v${rowMatch.teamB.code}` : entry.matchId}
                            </td>
                          )}
                          <td className="px-2 py-1.5 font-bold text-[#0F172A] whitespace-nowrap">
                            <span>{entry.partyName}</span>
                            {entry.role === 'UPLINE' && (
                              <span className="ms-1 text-[10px] font-bold text-[#B45309]">
                                · {lang === 'ur' ? 'بوس' : 'BOSS'}
                              </span>
                            )}
                            {entry.role === 'BIG_CLIENT' && (
                              <span className="ms-1 text-[10px] font-bold text-emerald-700">
                                · {lang === 'ur' ? 'بڑا کمیشن' : 'BIG'}
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">
                            <span className="font-semibold text-[#0F172A]">{entry.teamCode}</span>
                            <span className="mx-1 text-slate-400">·</span>
                            <span className="text-[11px] text-slate-600">{entry.marketLabel}</span>
                          </td>
                          <td
                            className={`px-2 py-1.5 text-center text-[10px] font-extrabold whitespace-nowrap ${
                              isBackCell
                                ? 'bg-[#A7D8FD]/80 text-[#0C4A6E]'
                                : 'bg-[#FBC5D0]/85 text-[#881337]'
                            }`}
                          >
                            {entry.side}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                            {formatRate(entry.bhav, entry.side)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono font-extrabold tabular-nums text-[#0F172A]" dir="ltr">
                            {formatCredits(entry.amount)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono text-[10px] tabular-nums text-slate-600" dir="ltr">
                            {entry.commissionPct}%
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-emerald-700" dir="ltr">
                            {formatCredits(impact.partyIfWin, true)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#B91C1C]" dir="ltr">
                            {formatCredits(impact.partyIfLoss, true)}
                          </td>
                          <td className="px-2 py-1.5 text-center text-[10px] font-bold whitespace-nowrap">
                            <span
                              className={
                                entry.status === 'WON'
                                  ? 'text-emerald-700'
                                  : entry.status === 'LOST'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#0B5EA8]'
                              }
                            >
                              {entry.status === 'OPEN'
                                ? t.open
                                : entry.status === 'WON'
                                ? t.won
                                : t.lost}
                            </span>
                          </td>
                          <td
                            className={`px-2 py-1.5 text-right font-mono font-extrabold tabular-nums whitespace-nowrap ${
                              impact.settledBookGross === null
                                ? 'text-slate-400'
                                : impact.settledBookGross > 0
                                ? 'text-emerald-700'
                                : impact.settledBookGross < 0
                                ? 'text-[#B91C1C]'
                                : 'text-slate-600'
                            }`}
                            dir="ltr"
                          >
                            {impact.settledBookGross === null
                              ? '—'
                              : formatCredits(impact.settledBookGross, true)}
                          </td>
                          <td className="px-1.5 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => onRequestDeleteEntry(entry.id)}
                              className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-[#DC2626]"
                              aria-label={`Delete entry ${entry.partyName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Auto-Settle Bar (Cleanly below the Big Win/Loss Sheet) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F172A]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              {t.autoSettleTitle}:
            </span>
            <button
              type="button"
              onClick={() => onSettleMatch('A')}
              className="cursor-pointer whitespace-nowrap rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-emerald-800"
            >
              {match.teamA.code} {t.wonSuffix}
            </button>
            <button
              type="button"
              onClick={() => onSettleMatch('B')}
              className="cursor-pointer whitespace-nowrap rounded bg-[#0B65B8] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#095397]"
            >
              {match.teamB.code} {t.wonSuffix}
            </button>
            <button
              type="button"
              onClick={onRequestReopenAll}
              className="cursor-pointer whitespace-nowrap rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              {t.reopenAll}
            </button>
            <button
              type="button"
              onClick={() => setSplitOpenOverride(!showSplitSheet)}
              className={`cursor-pointer whitespace-nowrap rounded border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                showSplitSheet
                  ? 'border-[#1E293B] bg-[#1E293B] text-white'
                  : 'border-[#0B65B8] bg-sky-50 text-[#0B5EA8] hover:bg-sky-100'
              }`}
            >
              {lang === 'ur'
                ? showSplitSheet
                  ? 'پارٹی جیت/ہار شیٹ چھپائیں'
                  : 'پارٹی دو حصوں والی شیٹ (جیت / ہار)'
                : showSplitSheet
                ? 'Hide Party Win/Loss Sheet'
                : 'Party 2-Part Win/Loss Sheet'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSettleFancySubmit} className="flex items-center gap-1">
              <input
                type="number"
                min="0"
                value={fancySettleInput}
                onChange={(e) => setFancySettleInput(e.target.value)}
                placeholder={t.finalScorePlaceholder}
                dir="ltr"
                className="w-20 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] tabular-nums text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer whitespace-nowrap rounded bg-[#1E293B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0F172A]"
              >
                {t.settleSessionBtn}
              </button>
            </form>

            <div className="flex items-center gap-1.5 font-mono text-xs" dir="ltr">
              <span className="text-[10px] font-semibold text-slate-500">{t.settledPnL}:</span>
              <span
                className={`font-extrabold tabular-nums ${
                  matchBook.settledBookNet > 0
                    ? 'text-emerald-700'
                    : matchBook.settledBookNet < 0
                    ? 'text-[#B91C1C]'
                    : 'text-slate-700'
                }`}
              >
                {formatCredits(matchBook.settledBookNet, true)}
              </span>
            </div>
          </div>
        </div>

        {/* Two-Part Split Result Sheet (LENA | DENA) */}
        {showSplitSheet && (
          <SplitResultSheet
            rows={splitRows}
            title={
              lang === 'ur'
                ? 'پارٹی رزلٹ — دو بڑی حصوں والی شیٹ (جیت / لینا اور ہار / دینا)'
                : 'Party Result — Big 2-Part Split Sheet (WIN / LENA & LOSS / DENA)'
            }
            subtitle={
              splitScope === 'MATCH'
                ? `${match.teamA.code} vs ${match.teamB.code}${
                    match.settledWinner
                      ? lang === 'ur'
                        ? ` · فاتح: ${
                            match.settledWinner === 'A' ? match.teamA.code : match.teamB.code
                          }`
                        : ` · Winner: ${
                            match.settledWinner === 'A' ? match.teamA.code : match.teamB.code
                          }`
                      : ''
                  }`
                : lang === 'ur'
                ? 'تمام میچز کا مجموعی لینا اور دینا حساب'
                : 'Combined LENA & DENA summary across all matches'
            }
            lang={lang}
            scope={splitScope}
            onChangeScope={setSplitScope}
            onFilterByParty={handleFilterByParty}
          />
        )}
      </div>
    </section>
  );
}
