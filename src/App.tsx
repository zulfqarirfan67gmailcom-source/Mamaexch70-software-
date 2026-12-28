import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BALL_OUTCOME_POOL,
  INITIAL_ENTRIES,
  INITIAL_MATCHES,
  INITIAL_PARTIES,
} from './data/schedule';
import {
  AccountRole,
  ClientIdRecord,
  DesktopMenuSection,
  FancyMarket,
  FilterTab,
  Language,
  MatchFixture,
  PartyProfile,
  PaymentRecord,
  SheetEntry,
  Sport,
  UplineSettings,
} from './types/exchange';
import { getTranslations } from './i18n/translations';
import {
  calcGlobalTotals,
  calcMatchBook,
  calcPartyKhata,
  calcUplineSummary,
  exportEntriesToCSV,
} from './utils/calculations';
import { useLocalStorage } from './hooks/useLocalStorage';
import { PinkMenuBar } from './components/PinkMenuBar';
import { LiveChainTicker } from './components/LiveChainTicker';
import { MatchBookDesktop } from './components/MatchBookDesktop';
import { DesktopDialogType, DesktopModals } from './components/DesktopModals';
import { PaymentLedgerView } from './components/PaymentLedgerView';
import { BookHisabView } from './components/BookHisabView';
import { SplitResultSheet } from './components/SplitResultSheet';
import { PartyKhataView } from './components/PartyKhataView';
import { UplineAccountView } from './components/UplineAccountView';
import { IdManagerView } from './components/IdManagerView';
import { ScheduleStrip } from './components/ScheduleStrip';
import { LiveFancyDesk } from './components/LiveFancyDesk';
import { SheetFormState } from './components/BigAutoSheet';
import { RateFlashMap } from './components/LiveTickerStrips';
import { PrintSheet } from './components/PrintSheet';
import { ConfirmModal } from './components/ConfirmModal';
import { RealScheduleFixture, realFixtureToMatchFixture } from './types/schedule';
import { RealSchedulePanel } from './components/RealSchedulePanel';
import { OfflineIndicator } from './components/PWAInstallButton';

const STORAGE_KEYS = {
  matches: 'mamaexch70_matches_v2',
  entries: 'mamaexch70_entries_v2',
  parties: 'mamaexch70_parties_v2',
  upline: 'mamaexch70_upline_v1',
  clientIds: 'mamaexch70_ids_v1',
  payments: 'mamaexch70_payments_v1',
  lang: 'mamaexch70_lang_v1',
  selectedMatchId: 'mamaexch70_selected_match_v2',
};

const DEFAULT_UPLINE: UplineSettings = {
  name: 'Master Boss',
  commissionPct: 1,
  partnershipPct: 0,
};

const INITIAL_CLIENT_IDS: ClientIdRecord[] = [
  {
    id: 'id-sharma',
    code: 'MX-1001',
    name: 'Sharma',
    username: 'sharma_book',
    passcode: 'SHM70K',
    role: 'AGENT',
    creditLimit: 500000,
    commissionPct: 2,
    partnershipPct: 10,
    active: true,
    createdAt: '2025-11-25',
  },
  {
    id: 'id-patel',
    code: 'MX-1002',
    name: 'Patel',
    username: 'patel_70',
    passcode: 'PTL49P',
    role: 'CUSTOMER',
    creditLimit: 0,
    commissionPct: 2,
    partnershipPct: 0,
    active: true,
    createdAt: '2025-11-25',
  },
  {
    id: 'id-bilal',
    code: 'MX-1003',
    name: 'Bilal',
    username: 'bilal_agent',
    passcode: 'BIL82A',
    role: 'AGENT',
    creditLimit: 500000,
    commissionPct: 1.5,
    partnershipPct: 25,
    active: true,
    createdAt: '2025-11-25',
  },
  {
    id: 'id-boss',
    code: 'MX-1004',
    name: 'Master Boss',
    username: 'master_upline',
    passcode: 'UP99XX',
    role: 'UPLINE',
    creditLimit: 0,
    commissionPct: 1,
    partnershipPct: 0,
    active: true,
    createdAt: '2025-11-25',
  },
];

function pickBallOutcome() {
  const totalWeight = BALL_OUTCOME_POOL.reduce((s, item) => s + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of BALL_OUTCOME_POOL) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return BALL_OUTCOME_POOL[0];
}

function nowTimeString(): string {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

type ModalState =
  | { type: 'NONE' }
  | { type: 'DELETE_ENTRY'; entryId: string }
  | { type: 'REOPEN_ALL' }
  | { type: 'RESET_DEMO' };

interface LiveScoresResponse {
  configured: boolean;
  provider?: string;
  matches?: Array<{
    id: string;
    name: string;
    status: string;
    matchType: string;
    teamAName: string;
    teamBName: string;
    scoreA: string;
    scoreB: string;
    venue: string;
    inPlay: boolean;
  }>;
}

interface LiveOddsResponse {
  configured: boolean;
  provider?: string;
  events?: Array<{
    id: string;
    homeTeam: string;
    awayTeam: string;
    homeBackBhav: number;
    homeLayBhav: number;
    awayBackBhav: number;
    awayLayBhav: number;
    bookmaker: string;
  }>;
}

export default function App() {
  const [matches, setMatches] = useLocalStorage<MatchFixture[]>(STORAGE_KEYS.matches, INITIAL_MATCHES);
  const [entries, setEntries] = useLocalStorage<SheetEntry[]>(STORAGE_KEYS.entries, INITIAL_ENTRIES);
  const [parties, setParties] = useLocalStorage<PartyProfile[]>(STORAGE_KEYS.parties, INITIAL_PARTIES);
  const [upline, setUpline] = useLocalStorage<UplineSettings>(STORAGE_KEYS.upline, DEFAULT_UPLINE);
  const [clientIds, setClientIds] = useLocalStorage<ClientIdRecord[]>(
    STORAGE_KEYS.clientIds,
    INITIAL_CLIENT_IDS
  );
  const [payments, setPayments] = useLocalStorage<PaymentRecord[]>(STORAGE_KEYS.payments, []);
  const [lang, setLang] = useLocalStorage<Language>(STORAGE_KEYS.lang, 'en');
  const [selectedMatchId, setSelectedMatchId] = useLocalStorage<string>(
    STORAGE_KEYS.selectedMatchId,
    INITIAL_MATCHES[0].id
  );

  const [activeSection, setActiveSection] = useState<DesktopMenuSection>('CLIENT_ENTRIES');
  const [desktopDialog, setDesktopDialog] = useState<DesktopDialogType>('NONE');
  const [prefillSessionRuns, setPrefillSessionRuns] = useState<number | undefined>(undefined);
  const [activeSport, setActiveSport] = useState<Sport>('Cricket');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [hisabScope, setHisabScope] = useState<'MATCH' | 'ALL'>('ALL');
  const [autoBall, setAutoBall] = useState(false);
  const [liveRunning, setLiveRunning] = useState(true);
  const [liveClock, setLiveClock] = useState<string>(() => nowTimeString());
  const [lastSavedAt, setLastSavedAt] = useState<string>(() => nowTimeString());
  const [rateFlashes, setRateFlashes] = useState<RateFlashMap>({});
  const [syncingFeeds, setSyncingFeeds] = useState(false);
  const [partyFilterOverride, setPartyFilterOverride] = useState<string | undefined>(undefined);
  const [scheduleTab, setScheduleTab] = useState<'REAL_2026_2029' | 'BOOK_MATCHES'>('REAL_2026_2029');
  const [toast, setToast] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>({ type: 'NONE' });

  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const t = getTranslations(lang);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Sync HTML direction and language attribute
  useEffect(() => {
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  const activeMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) ?? matches[0],
    [matches, selectedMatchId]
  );

  const [form, setForm] = useState<SheetFormState>(() => ({
    partyName: 'Sharma',
    role: 'CUSTOMER',
    teamCode: INITIAL_MATCHES[0].teamA.code,
    marketKind: 'MATCH_ODDS',
    marketLabel: 'Match Odds',
    side: 'LAGAI',
    bhav: INITIAL_MATCHES[0].odds[0].backRate.toFixed(2),
    amount: '',
    commissionPct: '2',
    note: '',
  }));

  // Keep form teamCode aligned when user switches match
  const handleSelectMatch = useCallback(
    (matchId: string) => {
      setSelectedMatchId(matchId);
      const nextMatch = matches.find((m) => m.id === matchId);
      if (nextMatch) {
        setActiveSport(nextMatch.sport);
        setForm((prev) => ({
          ...prev,
          teamCode: nextMatch.teamA.code,
          marketKind: 'MATCH_ODDS',
          marketLabel: 'Match Odds',
          side: 'LAGAI',
          bhav: nextMatch.odds[0].backRate.toFixed(2),
        }));
      }
      setActiveSection('CLIENT_ENTRIES');
    },
    [matches, setSelectedMatchId]
  );

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (m.sport !== activeSport) return false;
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'In-Play') return m.inPlay;
      if (activeFilter === 'BALL IN PLAY') return m.ballInPlay;
      return m.format === activeFilter;
    });
  }, [matches, activeSport, activeFilter]);

  const matchBook = useMemo(() => calcMatchBook(entries, activeMatch), [entries, activeMatch]);
  const globalTotals = useMemo(() => calcGlobalTotals(entries, matches), [entries, matches]);
  const uplineSummary = useMemo(
    () => calcUplineSummary(entries, matches, activeMatch, upline),
    [entries, matches, activeMatch, upline]
  );
  const allKhataRows = useMemo(
    () => calcPartyKhata(parties, entries, matches, null),
    [parties, entries, matches]
  );
  const scopedKhataRows = useMemo(
    () =>
      calcPartyKhata(parties, entries, matches, hisabScope === 'MATCH' ? activeMatch.id : null),
    [parties, entries, matches, hisabScope, activeMatch.id]
  );

  // Explicit Save Data action
  const handleExplicitSave = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.matches, JSON.stringify(matches));
      localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(entries));
      localStorage.setItem(STORAGE_KEYS.parties, JSON.stringify(parties));
      localStorage.setItem(STORAGE_KEYS.upline, JSON.stringify(upline));
      localStorage.setItem(STORAGE_KEYS.clientIds, JSON.stringify(clientIds));
      localStorage.setItem(STORAGE_KEYS.payments, JSON.stringify(payments));
      setLastSavedAt(nowTimeString());
      showToast(lang === 'ur' ? 'تمام ڈیٹا محفوظ کر لیا گیا (localStorage)۔' : 'All data saved to localStorage.');
    } catch {
      showToast(lang === 'ur' ? 'ڈیٹا محفوظ کرنے میں مسئلہ آیا۔' : 'Could not save data.');
    }
  }, [matches, entries, parties, upline, clientIds, payments, lang, showToast]);

  // Ball-by-Ball live simulation step
  const advanceBall = useCallback(
    (targetMatchId: string) => {
      setMatches((prev) =>
        prev.map((m) => {
          if (m.id !== targetMatchId) return m;
          const ev = pickBallOutcome();
          const nextRuns = m.score.runs + ev.runsAdded;
          const nextWickets = Math.min(10, m.score.wickets + (ev.isWicket ? 1 : 0));
          let nextOvers = m.score.overs;
          let nextBalls = m.score.balls;

          if (!ev.isExtra) {
            if (m.score.balls >= 5) {
              nextOvers += 1;
              nextBalls = 0;
            } else {
              nextBalls += 1;
            }
          }

          const totalOversFloat = nextOvers + nextBalls / 6;
          const crr = totalOversFloat > 0 ? (nextRuns / totalOversFloat).toFixed(2) : '0.00';
          const overLabel =
            m.sport === 'Cricket'
              ? `${nextOvers}.${nextBalls}`
              : m.sport === 'Football'
              ? `${Math.min(90, nextOvers)}'`
              : m.score.runRateLabel;

          let delta = 0;
          if (ev.outcome === '4') delta = -0.02;
          else if (ev.outcome === '6') delta = -0.04;
          else if (ev.outcome === 'W') delta = 0.08;
          else if (ev.outcome === '0') delta = 0.01;

          const newBackA = Math.max(0.15, Math.min(4.5, Number((m.odds[0].backRate + delta).toFixed(2))));
          const newLayA = Number((newBackA + 0.02).toFixed(2));
          const invBackB = Math.max(0.18, Math.min(5.5, Number((1 / Math.max(0.25, newBackA)).toFixed(2))));
          const newLayB = Number((invBackB + 0.03).toFixed(2));

          const updatedFancy = m.fancyMarkets.map((fm) => {
            if (fm.kind === 'LAMBI') {
              const bump = ev.isWicket ? -6 : ev.runsAdded >= 4 ? 3 : ev.runsAdded === 0 ? -1 : 1;
              const nextNo = Math.max(nextRuns + 10, fm.noLine + bump);
              return { ...fm, noLine: nextNo, yesLine: nextNo + 2 };
            }
            const bump = ev.isWicket ? -3 : ev.runsAdded >= 4 ? 2 : 0;
            const nextNo = Math.max(1, fm.noLine + bump);
            return { ...fm, noLine: nextNo, yesLine: nextNo + 1 };
          });

          const newBall = {
            id: `ball-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            overLabel,
            outcome: ev.outcome,
            runsAdded: ev.runsAdded,
            isWicket: ev.isWicket,
            isExtra: ev.isExtra,
            commentaryEn: ev.en,
            commentaryUr: ev.ur,
            timestamp: nowTimeString(),
          };

          return {
            ...m,
            inPlay: true,
            ballInPlay: m.sport === 'Cricket',
            score: {
              ...m.score,
              runs: nextRuns,
              wickets: nextWickets,
              overs: nextOvers,
              balls: nextBalls,
              runRateLabel: m.sport === 'Cricket' ? `CRR ${crr}` : m.score.runRateLabel,
              displayA:
                m.sport === 'Cricket'
                  ? `${nextRuns}/${nextWickets} (${nextOvers}.${nextBalls})`
                  : m.score.displayA,
            },
            odds: [
              { ...m.odds[0], backRate: newBackA, layRate: newLayA },
              { ...m.odds[1], backRate: invBackB, layRate: newLayB },
            ],
            fancyMarkets: updatedFancy,
            ballFeed: [newBall, ...m.ballFeed].slice(0, 30),
          };
        })
      );
    },
    [setMatches]
  );

  useEffect(() => {
    if (!autoBall) return;
    const id = window.setInterval(() => advanceBall(activeMatch.id), 3200);
    return () => window.clearInterval(id);
  }, [autoBall, activeMatch.id, advanceBall]);

  useEffect(() => {
    const id = window.setInterval(() => setLiveClock(nowTimeString()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Live ticking market engine for Odds + Session/Fancy rates + live demo score updates
  useEffect(() => {
    if (!liveRunning) return;
    let tickCount = 0;
    const id = window.setInterval(() => {
      tickCount += 1;
      const shouldUpdateScore = tickCount % 3 === 0;
      const nextFlashes: RateFlashMap = {};

      setMatches((prev) =>
        prev.map((m) => {
          if (!m.inPlay || m.settledWinner) return m;

          let updatedOdds = m.odds;
          if (Math.random() < 0.7) {
            const step = (Math.random() > 0.5 ? 1 : -1) * (Math.random() > 0.75 ? 0.02 : 0.01);
            const nextBackA = Math.max(0.15, Math.min(4.8, Number((m.odds[0].backRate + step).toFixed(2))));
            const nextLayA = Number((nextBackA + 0.02).toFixed(2));
            const nextBackB = Math.max(0.16, Math.min(6.2, Number((1 / Math.max(0.22, nextBackA)).toFixed(2))));
            const nextLayB = Number((nextBackB + 0.03).toFixed(2));

            if (nextBackA !== m.odds[0].backRate) {
              const dir: 'up' | 'down' = nextBackA > m.odds[0].backRate ? 'up' : 'down';
              nextFlashes[`odds:${m.id}:${m.odds[0].teamCode}`] = dir;
              nextFlashes[`odds:${m.id}:${m.odds[1].teamCode}`] = dir === 'up' ? 'down' : 'up';
            }

            updatedOdds = [
              { ...m.odds[0], backRate: nextBackA, layRate: nextLayA },
              { ...m.odds[1], backRate: nextBackB, layRate: nextLayB },
            ];
          }

          const updatedFancy = m.fancyMarkets.map((fm) => {
            if (fm.settledResult || Math.random() > 0.42) return fm;
            const bump = Math.random() > 0.5 ? 1 : -1;
            const minLine = fm.kind === 'LAMBI' ? Math.max(1, m.score.runs + 5) : 1;
            const nextNo = Math.max(minLine, fm.noLine + bump);
            const spread = fm.kind === 'LAMBI' ? 2 : 1;
            if (nextNo !== fm.noLine) {
              nextFlashes[`fancy:${m.id}:${fm.id}`] = nextNo > fm.noLine ? 'up' : 'down';
            }
            return { ...fm, noLine: nextNo, yesLine: nextNo + spread };
          });

          // Gently auto-update live cricket scores every few seconds for demo realism
          let updatedScore = m.score;
          if (shouldUpdateScore && m.sport === 'Cricket' && Math.random() < 0.55) {
            const addedRuns = Math.random() < 0.15 ? 4 : Math.random() < 0.45 ? 1 : 0;
            const nextRuns = m.score.runs + addedRuns;
            const nextBalls = m.score.balls >= 5 ? 0 : m.score.balls + 1;
            const nextOvers = m.score.balls >= 5 ? m.score.overs + 1 : m.score.overs;
            const ovFloat = nextOvers + nextBalls / 6;
            const crr = ovFloat > 0 ? (nextRuns / ovFloat).toFixed(2) : '0.00';
            updatedScore = {
              ...m.score,
              runs: nextRuns,
              overs: nextOvers,
              balls: nextBalls,
              runRateLabel: `CRR ${crr}`,
              displayA: `${nextRuns}/${m.score.wickets} (${nextOvers}.${nextBalls})`,
            };
          }

          return { ...m, score: updatedScore, odds: updatedOdds, fancyMarkets: updatedFancy };
        })
      );

      if (Object.keys(nextFlashes).length > 0) {
        setRateFlashes(nextFlashes);
        window.setTimeout(() => setRateFlashes({}), 700);
      }
    }, 1850);

    return () => window.clearInterval(id);
  }, [liveRunning, setMatches]);

  // Real server-side API feeds (CricketData.org & The Odds API)
  const handleSyncLiveFeeds = useCallback(
    async (silent = false) => {
      if (!silent) setSyncingFeeds(true);
      try {
        const [scoresRes, oddsRes] = await Promise.all([
          fetch('/api/live-scores').then((r) => r.json() as Promise<LiveScoresResponse>),
          fetch('/api/live-odds?sport=cricket_odi').then((r) => r.json() as Promise<LiveOddsResponse>),
        ]);

        let mergedCount = 0;

        if (scoresRes.configured && Array.isArray(scoresRes.matches) && scoresRes.matches.length > 0) {
          mergedCount += scoresRes.matches.length;
          setMatches((prev) => {
            const updated = [...prev];
            for (const live of scoresRes.matches ?? []) {
              const idx = updated.findIndex(
                (m) =>
                  m.id === live.id ||
                  (live.teamAName &&
                    m.title.toLowerCase().includes(live.teamAName.toLowerCase().slice(0, 4)) &&
                    m.title.toLowerCase().includes(live.teamBName.toLowerCase().slice(0, 4)))
              );
              if (idx >= 0) {
                updated[idx] = {
                  ...updated[idx],
                  inPlay: live.inPlay,
                  statusText: live.status,
                  statusTextUr: live.status,
                  score: {
                    ...updated[idx].score,
                    displayA: live.scoreA !== '-' ? live.scoreA : updated[idx].score.displayA,
                    displayB: live.scoreB !== '-' ? live.scoreB : updated[idx].score.displayB,
                  },
                };
              }
            }
            return updated;
          });
        }

        if (oddsRes.configured && Array.isArray(oddsRes.events) && oddsRes.events.length > 0) {
          mergedCount += oddsRes.events.length;
          setMatches((prev) => {
            const updated = [...prev];
            for (const ev of oddsRes.events ?? []) {
              const idx = updated.findIndex(
                (m) =>
                  m.title.toLowerCase().includes(ev.homeTeam.toLowerCase().slice(0, 5)) &&
                  m.title.toLowerCase().includes(ev.awayTeam.toLowerCase().slice(0, 5))
              );
              if (idx >= 0) {
                updated[idx] = {
                  ...updated[idx],
                  odds: [
                    { ...updated[idx].odds[0], backRate: ev.homeBackBhav, layRate: ev.homeLayBhav },
                    { ...updated[idx].odds[1], backRate: ev.awayBackBhav, layRate: ev.awayLayBhav },
                  ],
                };
              }
            }
            return updated;
          });
        }

        if (!silent) {
          if (!scoresRes.configured && !oddsRes.configured) {
            showToast(
              lang === 'ur'
                ? 'لائیو API کیز Secrets میں نہیں ہیں — ریئل ٹائم ڈیمو فیڈ چل رہی ہے۔'
                : 'No server API keys configured — running real-time demo ticker.'
            );
          } else {
            showToast(
              lang === 'ur'
                ? `لائیو فیڈ اپڈیٹ ہوگئی (${mergedCount} ایونٹس)۔`
                : `Live feed synced (${mergedCount} events).`
            );
          }
        }
      } catch {
        if (!silent) {
          showToast(lang === 'ur' ? 'لائیو فیڈ سے رابطہ نہیں ہو سکا۔' : 'Live feed sync failed.');
        }
      } finally {
        if (!silent) setSyncingFeeds(false);
      }
    },
    [lang, setMatches, showToast]
  );

  useEffect(() => {
    let timer: number | undefined;
    let active = true;
    fetch('/api/feed-status')
      .then((r) => r.json() as Promise<{ scoresConfigured?: boolean; oddsConfigured?: boolean }>)
      .then((status) => {
        if (!active || (!status.scoresConfigured && !status.oddsConfigured)) return;
        handleSyncLiveFeeds(true);
        timer = window.setInterval(() => handleSyncLiveFeeds(true), 30000);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
    };
  }, [handleSyncLiveFeeds]);

  const handleAddEntry = useCallback(
    (payload: Omit<SheetEntry, 'id' | 'status' | 'createdAt'>) => {
      const newEntry: SheetEntry = {
        ...payload,
        id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        status: 'OPEN',
        createdAt: nowTimeString(),
      };
      setEntries((prev) => [newEntry, ...prev]);

      if ((payload.role ?? 'CUSTOMER') !== 'UPLINE') {
        setParties((prev) => {
          if (prev.some((p) => p.name.toLowerCase() === payload.partyName.toLowerCase())) return prev;
          return [
            ...prev,
            {
              id: `p-${Date.now()}`,
              name: payload.partyName,
              role: payload.role ?? 'CUSTOMER',
              commissionPct: payload.commissionPct,
              partnershipPct: 0,
            },
          ];
        });
      }
      setLastSavedAt(nowTimeString());
      showToast(t.toastAdded);
    },
    [setEntries, setParties, showToast, t.toastAdded]
  );

  const handleUpdateEntry = useCallback(
    (entryId: string, patch: Partial<Omit<SheetEntry, 'id' | 'createdAt'>>) => {
      setEntries((prev) => prev.map((e) => (e.id === entryId ? { ...e, ...patch } : e)));
      setLastSavedAt(nowTimeString());
      showToast(lang === 'ur' ? 'انٹری اپڈیٹ ہوگئی۔' : 'Entry updated.');
    },
    [lang, setEntries, showToast]
  );

  const handleCreateMatch = useCallback(
    (newMatch: MatchFixture) => {
      setMatches((prev) => [newMatch, ...prev]);
      setSelectedMatchId(newMatch.id);
      setActiveSport(newMatch.sport);
      setForm((prev) => ({
        ...prev,
        teamCode: newMatch.teamA.code,
        marketKind: 'MATCH_ODDS',
        marketLabel: 'Match Odds',
        side: 'LAGAI',
        bhav: newMatch.odds[0].backRate.toFixed(2),
      }));
      setActiveSection('CLIENT_ENTRIES');
      setLastSavedAt(nowTimeString());
      showToast(lang === 'ur' ? `نیا میچ شامل ہو گیا: ${newMatch.title}` : `Created match: ${newMatch.title}`);
    },
    [lang, setMatches, setSelectedMatchId, showToast]
  );

  const handleOpenRealFixture = useCallback(
    (fixture: RealScheduleFixture) => {
      const existing = matches.find((m) => m.id === fixture.id);
      if (existing) {
        setSelectedMatchId(existing.id);
        setActiveSport(existing.sport);
        setForm((prev) => ({
          ...prev,
          teamCode: existing.teamA.code,
          marketKind: 'MATCH_ODDS',
          marketLabel: 'Match Odds',
          side: 'LAGAI',
          bhav: existing.odds[0].backRate.toFixed(2),
        }));
      } else {
        const created = realFixtureToMatchFixture(fixture);
        setMatches((prev) => [created, ...prev]);
        setSelectedMatchId(created.id);
        setActiveSport('Cricket');
        setForm((prev) => ({
          ...prev,
          teamCode: created.teamA.code,
          marketKind: 'MATCH_ODDS',
          marketLabel: 'Match Odds',
          side: 'LAGAI',
          bhav: created.odds[0].backRate.toFixed(2),
        }));
      }
      setActiveSection('CLIENT_ENTRIES');
      setLastSavedAt(nowTimeString());
      showToast(
        lang === 'ur'
          ? `اصلی میچ کھل گیا: ${fixture.title} (${fixture.dateLabel})`
          : `Opened real fixture: ${fixture.title} (${fixture.dateLabel})`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [lang, matches, setMatches, setSelectedMatchId, showToast]
  );

  const handleDeleteMatch = useCallback(
    (matchId: string) => {
      setMatches((prev) => {
        const next = prev.filter((m) => m.id !== matchId);
        if (selectedMatchId === matchId && next.length > 0) {
          setSelectedMatchId(next[0].id);
        }
        return next;
      });
      setEntries((prev) => prev.filter((e) => e.matchId !== matchId));
      showToast(lang === 'ur' ? 'میچ حذف کر دیا گیا۔' : 'Match deleted.');
    },
    [lang, selectedMatchId, setEntries, setMatches, setSelectedMatchId, showToast]
  );

  const handleAddClientFromModal = useCallback(
    (payload: { name: string; role: AccountRole; commissionPct: number; partnershipPct: number }) => {
      if (payload.role === 'UPLINE') {
        setUpline({
          name: payload.name,
          commissionPct: payload.commissionPct,
          partnershipPct: payload.partnershipPct,
        });
      } else {
        setParties((prev) => {
          if (prev.some((p) => p.name.toLowerCase() === payload.name.toLowerCase())) return prev;
          return [
            ...prev,
            {
              id: `p-${Date.now()}`,
              name: payload.name,
              role: payload.role,
              commissionPct: payload.commissionPct,
              partnershipPct: payload.partnershipPct,
            },
          ];
        });
      }
      setForm((prev) => ({
        ...prev,
        partyName: payload.name,
        role: payload.role,
        commissionPct: String(payload.commissionPct),
      }));
      setLastSavedAt(nowTimeString());
      showToast(lang === 'ur' ? `کلائنٹ شامل: ${payload.name}` : `Client added: ${payload.name}`);
    },
    [lang, setParties, setUpline, showToast]
  );

  const handleSelectOdds = useCallback(
    (teamCode: string, side: 'LAGAI' | 'KHAI', rate: number) => {
      setForm((prev) => ({
        ...prev,
        teamCode,
        side,
        marketKind: 'MATCH_ODDS',
        marketLabel: 'Match Odds',
        bhav: rate.toFixed(2),
      }));
      setActiveSection('CLIENT_ENTRIES');
      showToast(`${t.toastFancyLoaded} (${teamCode} ${side} ${rate.toFixed(2)})`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [showToast, t.toastFancyLoaded]
  );

  const handleSelectFancy = useCallback(
    (market: FancyMarket, side: 'YES' | 'NO', line: number) => {
      setForm((prev) => ({
        ...prev,
        teamCode: 'SESSION',
        side,
        marketKind: market.kind,
        marketLabel: lang === 'ur' ? market.titleUr : market.titleEn,
        bhav: String(line),
      }));
      setActiveSection('CLIENT_ENTRIES');
      showToast(`${t.toastFancyLoaded} (${side} ${line})`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [lang, showToast, t.toastFancyLoaded]
  );

  const handleQuickRateClick = useCallback(
    (match: MatchFixture, teamCode: string, side: 'LAGAI' | 'KHAI', rate: number) => {
      setSelectedMatchId(match.id);
      setActiveSport(match.sport);
      setForm((prev) => ({
        ...prev,
        teamCode,
        side,
        marketKind: 'MATCH_ODDS',
        marketLabel: 'Match Odds',
        bhav: rate.toFixed(2),
      }));
      setActiveSection('CLIENT_ENTRIES');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setSelectedMatchId]
  );

  const handleQuickFancyFromTicker = useCallback(
    (match: MatchFixture, market: FancyMarket, side: 'YES' | 'NO', line: number) => {
      setSelectedMatchId(match.id);
      setActiveSport(match.sport);
      setForm((prev) => ({
        ...prev,
        teamCode: 'SESSION',
        side,
        marketKind: market.kind,
        marketLabel: lang === 'ur' ? market.titleUr : market.titleEn,
        bhav: String(line),
      }));
      setActiveSection('CLIENT_ENTRIES');
      showToast(`${t.toastFancyLoaded} (${match.teamA.code} ${side} ${line})`);
    },
    [lang, setSelectedMatchId, showToast, t.toastFancyLoaded]
  );

  const handleSettleMatch = useCallback(
    (winner: 'A' | 'B') => {
      const winCode = winner === 'A' ? activeMatch.teamA.code : activeMatch.teamB.code;
      setMatches((prev) =>
        prev.map((m) =>
          m.id === activeMatch.id ? { ...m, settledWinner: winner, inPlay: false, ballInPlay: false } : m
        )
      );
      setEntries((prev) =>
        prev.map((e) => {
          if (e.matchId !== activeMatch.id || e.side === 'YES' || e.side === 'NO') return e;
          const teamMatched = e.teamCode === winCode;
          const won = e.side === 'LAGAI' ? teamMatched : !teamMatched;
          return { ...e, status: won ? 'WON' : 'LOST' };
        })
      );
      setLastSavedAt(nowTimeString());
      showToast(`${t.toastSettled} (${winCode} ${t.wonSuffix})`);
    },
    [activeMatch, setEntries, setMatches, showToast, t.toastSettled, t.wonSuffix]
  );

  const handleSettleFancy = useCallback(
    (finalRuns: number) => {
      setEntries((prev) =>
        prev.map((e) => {
          if (e.matchId !== activeMatch.id || (e.side !== 'YES' && e.side !== 'NO')) return e;
          const hitYes = finalRuns >= e.bhav;
          const won = e.side === 'YES' ? hitYes : !hitYes;
          return { ...e, status: won ? 'WON' : 'LOST' };
        })
      );
      setMatches((prev) =>
        prev.map((m) =>
          m.id !== activeMatch.id
            ? m
            : {
                ...m,
                fancyMarkets: m.fancyMarkets.map((fm) => ({
                  ...fm,
                  settledResult: finalRuns >= fm.yesLine ? 'YES' : 'NO',
                })),
              }
        )
      );
      setLastSavedAt(nowTimeString());
      showToast(`${t.toastSettled} (${finalRuns})`);
    },
    [activeMatch.id, setEntries, setMatches, showToast, t.toastSettled]
  );

  const handleAddFancyMarket = useCallback(
    (payload: {
      kind: 'LAMBI' | 'FANCY';
      title: string;
      noLine: number;
      yesLine: number;
      noRate: number;
      yesRate: number;
    }) => {
      const newMarket: FancyMarket = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: payload.kind,
        titleEn: payload.title,
        titleUr: payload.title,
        noLine: payload.noLine,
        yesLine: payload.yesLine,
        noRate: payload.noRate,
        yesRate: payload.yesRate,
        settledResult: null,
      };
      setMatches((prev) =>
        prev.map((m) =>
          m.id === activeMatch.id ? { ...m, fancyMarkets: [newMarket, ...m.fancyMarkets] } : m
        )
      );
      showToast(`Added ${payload.title} (${payload.kind}).`);
    },
    [activeMatch.id, setMatches, showToast]
  );

  const handleUpdateFancyMarket = useCallback(
    (
      marketId: string,
      patch: Partial<Pick<FancyMarket, 'noLine' | 'yesLine' | 'noRate' | 'yesRate' | 'titleEn' | 'titleUr'>>
    ) => {
      setMatches((prev) =>
        prev.map((m) =>
          m.id === activeMatch.id
            ? {
                ...m,
                fancyMarkets: m.fancyMarkets.map((fm) =>
                  fm.id === marketId ? { ...fm, ...patch } : fm
                ),
              }
            : m
        )
      );
    },
    [activeMatch.id, setMatches]
  );

  const handleDeleteFancyMarket = useCallback(
    (marketId: string) => {
      setMatches((prev) =>
        prev.map((m) =>
          m.id === activeMatch.id
            ? { ...m, fancyMarkets: m.fancyMarkets.filter((fm) => fm.id !== marketId) }
            : m
        )
      );
      showToast(lang === 'ur' ? 'مارکیٹ حذف کر دی گئی۔' : 'Market removed.');
    },
    [activeMatch.id, lang, setMatches, showToast]
  );

  const handleSettleSingleFancy = useCallback(
    (market: FancyMarket, result: 'YES' | 'NO' | null) => {
      setMatches((prev) =>
        prev.map((m) =>
          m.id === activeMatch.id
            ? {
                ...m,
                fancyMarkets: m.fancyMarkets.map((fm) =>
                  fm.id === market.id ? { ...fm, settledResult: result } : fm
                ),
              }
            : m
        )
      );
      setEntries((prev) =>
        prev.map((e) => {
          if (e.matchId !== activeMatch.id || (e.side !== 'YES' && e.side !== 'NO')) return e;
          const matchesTitle =
            e.marketLabel.toLowerCase() === market.titleEn.toLowerCase() ||
            e.marketLabel.toLowerCase() === market.titleUr.toLowerCase();
          if (!matchesTitle) return e;
          if (result === null) return { ...e, status: 'OPEN' };
          return { ...e, status: e.side === result ? 'WON' : 'LOST' };
        })
      );
      showToast(result ? `${market.titleEn}: ${result} Won` : `${market.titleEn}: Reopened`);
    },
    [activeMatch.id, setEntries, setMatches, showToast]
  );

  const handleUpdateOdds = useCallback(
    (teamCode: string, backRate: number, layRate: number) => {
      setMatches((prev) =>
        prev.map((m) => {
          if (m.id !== activeMatch.id) return m;
          const nextOdds = m.odds.map((o) =>
            o.teamCode === teamCode ? { ...o, backRate, layRate } : o
          ) as [typeof m.odds[0], typeof m.odds[1]];
          return { ...m, odds: nextOdds };
        })
      );
    },
    [activeMatch.id, setMatches]
  );

  const handleConfirmReopenAll = useCallback(() => {
    setEntries((prev) =>
      prev.map((e) => (e.matchId === activeMatch.id ? { ...e, status: 'OPEN' } : e))
    );
    setMatches((prev) =>
      prev.map((m) =>
        m.id === activeMatch.id
          ? {
              ...m,
              settledWinner: null,
              fancyMarkets: m.fancyMarkets.map((fm) => ({ ...fm, settledResult: null })),
            }
          : m
      )
    );
    setModal({ type: 'NONE' });
    setLastSavedAt(nowTimeString());
    showToast(t.toastReopened);
  }, [activeMatch.id, setEntries, setMatches, showToast, t.toastReopened]);

  const handleConfirmDelete = useCallback(
    (entryId: string) => {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
      setModal({ type: 'NONE' });
      setLastSavedAt(nowTimeString());
      showToast(t.toastDeleted);
    },
    [setEntries, showToast, t.toastDeleted]
  );

  const handleConfirmReset = useCallback(() => {
    setMatches(INITIAL_MATCHES);
    setEntries(INITIAL_ENTRIES);
    setParties(INITIAL_PARTIES);
    setPayments([]);
    setSelectedMatchId(INITIAL_MATCHES[0].id);
    setActiveSport('Cricket');
    setActiveFilter('ALL');
    setAutoBall(false);
    setModal({ type: 'NONE' });
    setLastSavedAt(nowTimeString());
    showToast(t.toastReset);
  }, [setMatches, setEntries, setParties, setPayments, setSelectedMatchId, showToast, t.toastReset]);

  const handleUpdateParty = useCallback(
    (partyId: string, name: string, field: 'commissionPct' | 'partnershipPct', value: number) => {
      setParties((prev) => {
        const idx = prev.findIndex(
          (p) => p.id === partyId || p.name.toLowerCase() === name.toLowerCase()
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], [field]: value };
          return copy;
        }
        return [
          ...prev,
          {
            id: partyId,
            name,
            commissionPct: field === 'commissionPct' ? value : 2,
            partnershipPct: field === 'partnershipPct' ? value : 0,
          },
        ];
      });
      if (field === 'commissionPct') {
        setEntries((prev) =>
          prev.map((e) =>
            e.partyName.toLowerCase() === name.toLowerCase() ? { ...e, commissionPct: value } : e
          )
        );
      }
    },
    [setParties, setEntries]
  );

  const handleAddParty = useCallback(
    (name: string, commissionPct: number, partnershipPct: number) => {
      setParties((prev) => {
        if (prev.some((p) => p.name.toLowerCase() === name.toLowerCase())) return prev;
        return [...prev, { id: `p-${Date.now()}`, name, commissionPct, partnershipPct }];
      });
      showToast(`${name} added to Party Khata.`);
    },
    [setParties, showToast]
  );

  const handleEnsureFancyMarket = useCallback(
    (payload: { kind: 'LAMBI' | 'FANCY'; title: string; noLine: number; yesLine: number }) => {
      setMatches((prev) =>
        prev.map((m) => {
          if (m.id !== activeMatch.id) return m;
          const exists = m.fancyMarkets.some(
            (fm) => fm.noLine === payload.noLine && fm.yesLine === payload.yesLine
          );
          if (exists) return m;
          const market: FancyMarket = {
            id: `fm-auto-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            kind: payload.kind,
            titleEn: payload.title,
            titleUr: payload.title,
            noLine: payload.noLine,
            yesLine: payload.yesLine,
            noRate: 100,
            yesRate: 100,
            settledResult: null,
          };
          return { ...m, fancyMarkets: [market, ...m.fancyMarkets] };
        })
      );
    },
    [activeMatch.id, setMatches]
  );

  const handleAddPayment = useCallback(
    (payload: Omit<PaymentRecord, 'id' | 'createdAt'>) => {
      const record: PaymentRecord = {
        ...payload,
        id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: nowTimeString(),
      };
      setPayments((prev) => [record, ...prev]);
      setLastSavedAt(nowTimeString());
      showToast(lang === 'ur' ? 'پیمنٹ محفوظ ہو گئی۔' : 'Payment saved.');
    },
    [lang, setPayments, showToast]
  );

  const handleDeletePayment = useCallback(
    (id: string) => {
      setPayments((prev) => prev.filter((p) => p.id !== id));
      showToast(lang === 'ur' ? 'پیمنٹ حذف کر دی گئی۔' : 'Payment removed.');
    },
    [lang, setPayments, showToast]
  );

  const handleCreateClientId = useCallback(
    (record: Omit<ClientIdRecord, 'id' | 'createdAt' | 'active'>) => {
      const today = new Date().toISOString().slice(0, 10);
      const created: ClientIdRecord = {
        ...record,
        id: `cid-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        active: true,
        createdAt: today,
      };
      setClientIds((prev) => [created, ...prev]);

      if (record.role === 'UPLINE') {
        setUpline({
          name: record.name,
          commissionPct: record.commissionPct,
          partnershipPct: record.partnershipPct,
        });
      } else {
        setParties((prev) => {
          if (prev.some((p) => p.name.toLowerCase() === record.name.toLowerCase())) return prev;
          return [
            ...prev,
            {
              id: `p-${Date.now()}`,
              name: record.name,
              role: record.role === 'AGENT' ? 'BIG_CLIENT' : 'CUSTOMER',
              commissionPct: record.commissionPct,
              partnershipPct: record.partnershipPct,
            },
          ];
        });
      }
      showToast(`Created ID ${record.code} (${record.name}).`);
    },
    [setClientIds, setParties, setUpline, showToast]
  );

  const handleToggleClientId = useCallback(
    (id: string) => {
      setClientIds((prev) =>
        prev.map((rec) => (rec.id === id ? { ...rec, active: !rec.active } : rec))
      );
    },
    [setClientIds]
  );

  const handleDeleteClientId = useCallback(
    (id: string) => {
      setClientIds((prev) => prev.filter((rec) => rec.id !== id));
      showToast('ID deleted.');
    },
    [setClientIds, showToast]
  );

  const handleUseClientId = useCallback(
    (rec: ClientIdRecord) => {
      const nextRole: AccountRole =
        rec.role === 'UPLINE'
          ? 'UPLINE'
          : rec.role === 'AGENT'
          ? 'BIG_CLIENT'
          : 'CUSTOMER';
      setForm((prev) => ({
        ...prev,
        role: nextRole,
        partyName: rec.name,
        commissionPct: String(rec.commissionPct),
      }));
      setActiveSection('CLIENT_ENTRIES');
      showToast(`${rec.code} (${rec.name}) loaded into Match Book.`);
    },
    [showToast]
  );

  const handleExportCsv = useCallback(() => {
    exportEntriesToCSV(entries, matches, allKhataRows, lang);
    showToast(t.toastExported);
  }, [entries, matches, allKhataRows, lang, showToast, t.toastExported]);

  return (
    <div className="win-desktop-bg min-h-screen flex flex-col text-black">
      {/* Top Sky-Blue Header & Dark-Blue Menu Bar (Exact Previous Layout) */}
      <PinkMenuBar
        activeSection={activeSection}
        lang={lang}
        lastSavedAt={lastSavedAt}
        onChangeLang={setLang}
        onSaveData={handleExplicitSave}
        onOpenNewMatch={() => setDesktopDialog('NEW_MATCH')}
        onOpenAddClient={() => setDesktopDialog('ADD_CLIENT')}
        onOpenDeclareSession={() => {
          setPrefillSessionRuns(activeMatch.fancyMarkets[0]?.noLine ?? 76);
          setDesktopDialog('DECLARE_SESSION');
        }}
        onOpenDeclareMatch={() => setDesktopDialog('DECLARE_MATCH')}
        onOpenPreviousMatches={() => setDesktopDialog('PREVIOUS_MATCH')}
        onSelectSection={setActiveSection}
        onPrint={() => window.print()}
        onExportCsv={handleExportCsv}
      />

      {/* Always-Visible 3 Live Scrolling Ticker Strips (Match Odds | Session Fancy | Party Khata L/D) */}
      <LiveChainTicker
        matches={matches}
        activeMatch={activeMatch}
        khataRows={allKhataRows}
        lang={lang}
        liveClock={liveClock}
        liveRunning={liveRunning}
        syncingFeeds={syncingFeeds}
        rateFlashes={rateFlashes}
        onToggleLive={() => setLiveRunning((prev) => !prev)}
        onSyncLiveFeeds={() => handleSyncLiveFeeds(false)}
        onSelectMatch={handleSelectMatch}
        onSelectOdds={handleQuickRateClick}
        onSelectFancy={handleQuickFancyFromTicker}
        onSelectParty={(partyName) => {
          setPartyFilterOverride(partyName);
          setActiveSection('CLIENT_ENTRIES');
          showToast(lang === 'ur' ? `پارٹی فلٹر: ${partyName}` : `Filtered sheet to party: ${partyName}`);
        }}
      />

      {/* Main Desktop Workspace */}
      <main className="no-print w-full flex-1 space-y-2.5 p-1.5 sm:p-2">
        {activeSection === 'CLIENT_ENTRIES' && (
          <>
            <MatchBookDesktop
              match={activeMatch}
              matches={matches}
              entries={entries}
              parties={parties}
              upline={upline}
              matchBook={matchBook}
              form={form}
              setForm={setForm}
              lang={lang}
              rateFlashes={rateFlashes}
              partyFilterOverride={partyFilterOverride}
              onClearPartyFilterOverride={() => setPartyFilterOverride(undefined)}
              quickInputRef={quickInputRef}
              onSelectMatch={handleSelectMatch}
              onAddEntry={handleAddEntry}
              onUpdateEntry={handleUpdateEntry}
              onRequestDeleteEntry={(entryId) => setModal({ type: 'DELETE_ENTRY', entryId })}
              onEnsureFancyMarket={handleEnsureFancyMarket}
              onOpenNewMatch={() => setDesktopDialog('NEW_MATCH')}
              onOpenPreviousMatches={() => setDesktopDialog('PREVIOUS_MATCH')}
              onOpenDeclareSession={(runs) => {
                setPrefillSessionRuns(runs);
                setDesktopDialog('DECLARE_SESSION');
              }}
              onOpenDeclareMatch={() => setDesktopDialog('DECLARE_MATCH')}
              onInvalidQuick={() => showToast(t.toastInvalidQuick)}
              onNotify={showToast}
            />

            {/* Real Live Fancy / Lambi Desk & Live Games Schedule Right Below */}
            <div className="win-window p-1.5">
              <LiveFancyDesk
                match={activeMatch}
                bookTeamA={matchBook.bookTeamA}
                bookTeamB={matchBook.bookTeamB}
                lang={lang}
                autoBall={autoBall}
                rateFlashes={rateFlashes}
                onToggleAutoBall={() => setAutoBall((prev) => !prev)}
                onNextBall={() => advanceBall(activeMatch.id)}
                onSelectOdds={handleSelectOdds}
                onSelectFancy={handleSelectFancy}
                onAddFancyMarket={handleAddFancyMarket}
                onUpdateFancyMarket={handleUpdateFancyMarket}
                onDeleteFancyMarket={handleDeleteFancyMarket}
                onSettleSingleFancy={handleSettleSingleFancy}
                onUpdateOdds={handleUpdateOdds}
              />
            </div>

            <div className="win-window p-1.5">
              <div
                className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 text-white"
                style={{ background: 'linear-gradient(90deg, #5c194f 0%, #9b347e 100%)' }}
              >
                <span className="text-xs font-black text-[#fde047]">
                  {lang === 'ur'
                    ? 'اصلی عالمی کرکٹ شیڈیول (2026–2029) اور بک میچز'
                    : 'REAL WORLD CRICKET SCHEDULE (2026–2029) & BOOK MATCHES'}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setScheduleTab('REAL_2026_2029')}
                    className={`win-menu-btn ${scheduleTab === 'REAL_2026_2029' ? 'win-menu-btn-active' : ''}`}
                  >
                    {lang === 'ur' ? 'شیڈیول 2026–2029' : 'Real 2026–2029'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleTab('BOOK_MATCHES')}
                    className={`win-menu-btn ${scheduleTab === 'BOOK_MATCHES' ? 'win-menu-btn-active' : ''}`}
                  >
                    {lang === 'ur' ? `بک میچز (${matches.length})` : `Book Matches (${matches.length})`}
                  </button>
                </div>
              </div>
              {scheduleTab === 'REAL_2026_2029' ? (
                <RealSchedulePanel
                  lang={lang}
                  activeMatchId={activeMatch.id}
                  onOpenRealFixture={handleOpenRealFixture}
                />
              ) : (
                <>
                  <div className="mb-1.5 flex flex-wrap items-center gap-1">
                    {(['Cricket', 'Football', 'Tennis'] as Sport[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => {
                          setActiveSport(sp);
                          setActiveFilter('ALL');
                        }}
                        className={`win-menu-btn ${activeSport === sp ? 'win-menu-btn-active' : ''}`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                  <ScheduleStrip
                    matches={filteredMatches}
                    selectedMatchId={activeMatch.id}
                    onSelectMatch={handleSelectMatch}
                    onQuickRateClick={handleQuickRateClick}
                    onClearFilter={() => setActiveFilter('ALL')}
                    onSyncLiveFeeds={() => handleSyncLiveFeeds(false)}
                    syncingFeeds={syncingFeeds}
                    lang={lang}
                  />
                </>
              )}
            </div>
          </>
        )}

        {activeSection === 'MATCH_STATUS' && (
          <div className="space-y-2">
            <div className="win-window p-1.5">
              <LiveFancyDesk
                match={activeMatch}
                bookTeamA={matchBook.bookTeamA}
                bookTeamB={matchBook.bookTeamB}
                lang={lang}
                autoBall={autoBall}
                rateFlashes={rateFlashes}
                onToggleAutoBall={() => setAutoBall((prev) => !prev)}
                onNextBall={() => advanceBall(activeMatch.id)}
                onSelectOdds={handleSelectOdds}
                onSelectFancy={handleSelectFancy}
                onAddFancyMarket={handleAddFancyMarket}
                onUpdateFancyMarket={handleUpdateFancyMarket}
                onDeleteFancyMarket={handleDeleteFancyMarket}
                onSettleSingleFancy={handleSettleSingleFancy}
                onUpdateOdds={handleUpdateOdds}
              />
            </div>

            <div className="win-window p-1.5">
              <div
                className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 text-white"
                style={{ background: 'linear-gradient(90deg, #5c194f 0%, #9b347e 100%)' }}
              >
                <span className="text-xs font-black text-[#fde047]">
                  {lang === 'ur' ? 'اصلی کرکٹ شیڈیول (2026–2029)' : 'REAL CRICKET SCHEDULE (2026–2029)'}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setScheduleTab('REAL_2026_2029')}
                    className={`win-menu-btn ${scheduleTab === 'REAL_2026_2029' ? 'win-menu-btn-active' : ''}`}
                  >
                    {lang === 'ur' ? 'شیڈیول 2026–2029' : 'Real 2026–2029'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleTab('BOOK_MATCHES')}
                    className={`win-menu-btn ${scheduleTab === 'BOOK_MATCHES' ? 'win-menu-btn-active' : ''}`}
                  >
                    {lang === 'ur' ? 'بک میچز' : 'Book Matches'}
                  </button>
                </div>
              </div>
              {scheduleTab === 'REAL_2026_2029' ? (
                <RealSchedulePanel
                  lang={lang}
                  activeMatchId={activeMatch.id}
                  onOpenRealFixture={handleOpenRealFixture}
                />
              ) : (
                <>
                  <div className="mb-1.5 flex flex-wrap items-center gap-1">
                    {(['Cricket', 'Football', 'Tennis'] as Sport[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => {
                          setActiveSport(sp);
                          setActiveFilter('ALL');
                        }}
                        className={`win-menu-btn ${activeSport === sp ? 'win-menu-btn-active' : ''}`}
                      >
                        {sp}
                      </button>
                    ))}
                    {(['ALL', 'ODI', 'T20', 'TEST', 'In-Play'] as FilterTab[]).map((ft) => (
                      <button
                        key={ft}
                        type="button"
                        onClick={() => setActiveFilter(ft)}
                        className={`win-menu-btn ${activeFilter === ft ? 'win-menu-btn-active' : ''}`}
                      >
                        {ft}
                      </button>
                    ))}
                  </div>
                  <ScheduleStrip
                    matches={filteredMatches}
                    selectedMatchId={activeMatch.id}
                    onSelectMatch={handleSelectMatch}
                    onQuickRateClick={handleQuickRateClick}
                    onClearFilter={() => setActiveFilter('ALL')}
                    onSyncLiveFeeds={() => handleSyncLiveFeeds(false)}
                    syncingFeeds={syncingFeeds}
                    lang={lang}
                  />
                </>
              )}
            </div>
          </div>
        )}

        {activeSection === 'ALL_HISAB' && (
          <div className="space-y-2">
            <SplitResultSheet
              rows={scopedKhataRows}
              title={
                lang === 'ur'
                  ? 'آل حساب — دو بڑی حصوں والی شیٹ (جیت / لینا | ہار / دینا)'
                  : 'ALL Hisab — Big 2-Part Split Sheet (WIN / LENA & LOSS / DENA)'
              }
              subtitle={hisabScope === 'MATCH' ? activeMatch.title : 'Combined All Matches'}
              lang={lang}
              scope={hisabScope}
              onChangeScope={setHisabScope}
            />
            <div className="win-window p-2">
              <PartyKhataView
                rows={scopedKhataRows}
                parties={parties}
                lang={lang}
                activePartyFilter=""
                onUpdateParty={handleUpdateParty}
                onAddParty={handleAddParty}
                onFilterByParty={() => setActiveSection('CLIENT_ENTRIES')}
              />
            </div>
          </div>
        )}

        {activeSection === 'BOOK_HISAB' && (
          <div className="space-y-2">
            <BookHisabView matches={matches} entries={entries} lang={lang} />
            <div className="win-window p-2">
              <UplineAccountView
                upline={upline}
                summary={uplineSummary}
                activeMatch={activeMatch}
                matches={matches}
                lang={lang}
                onUpdateUpline={(patch) => setUpline((prev) => ({ ...prev, ...patch }))}
                onStartUplineEntry={() => {
                  setForm((prev) => ({
                    ...prev,
                    role: 'UPLINE',
                    partyName: upline.name,
                    commissionPct: String(upline.commissionPct),
                  }));
                  setActiveSection('CLIENT_ENTRIES');
                }}
                onRequestDeleteEntry={(entryId) => setModal({ type: 'DELETE_ENTRY', entryId })}
              />
            </div>
          </div>
        )}

        {activeSection === 'PAYMENT' && (
          <PaymentLedgerView
            payments={payments}
            parties={parties}
            khataRows={allKhataRows}
            lang={lang}
            onAddPayment={handleAddPayment}
            onDeletePayment={handleDeletePayment}
          />
        )}

        {activeSection === 'MASTER' && (
          <div className="space-y-2">
            <div className="win-window flex flex-wrap items-center justify-between gap-2 p-2.5">
              <div>
                <h2 className="text-sm font-black text-[#5c194f]">
                  {lang === 'ur' ? 'ماسٹر کنٹرول اور ID مینیجر' : 'Master Control & ID Manager'}
                </h2>
                <p className="text-[11px] text-slate-700">
                  Export, Print, manage demo IDs, switch language, or reset localStorage demo data.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={handleExplicitSave} className="win-btn-yellow px-3 py-1 text-xs">
                  Save Data
                </button>
                <button type="button" onClick={handleExportCsv} className="win-btn-classic px-3 py-1 text-xs">
                  Export CSV
                </button>
                <button type="button" onClick={() => window.print()} className="win-btn-classic px-3 py-1 text-xs">
                  Print Sheet
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'RESET_DEMO' })}
                  className="win-btn-classic px-3 py-1 text-xs text-red-700"
                >
                  Reset Demo Data
                </button>
              </div>
            </div>

            <div className="win-window p-2">
              <IdManagerView
                clientIds={clientIds}
                entries={entries}
                matches={matches}
                lang={lang}
                onCreateId={handleCreateClientId}
                onToggleIdActive={handleToggleClientId}
                onDeleteId={handleDeleteClientId}
                onUseIdInSheet={handleUseClientId}
              />
            </div>
          </div>
        )}
      </main>

      {/* Print-Only Sheet Output */}
      <PrintSheet
        activeMatch={activeMatch}
        matches={matches}
        entries={entries}
        khataRows={allKhataRows}
        matchBook={matchBook}
        lang={lang}
      />

      {/* Pink/Purple MAMAEXCH70 Status Bar Footer with 18+ Disclaimer */}
      <footer className="no-print mt-1 border-t-2 border-[#360c30] bg-[#5c194f] text-white">
        <div className="flex w-full flex-col justify-between gap-1 px-3 py-1.5 text-[11px] sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="font-bold text-[#fde047]">
              {lang === 'ur' ? 'صرف ڈیمو ورچوئل کریڈٹس (18+)' : 'Demo Virtual Credits Only · 18+'}
            </span>
            <span className="text-pink-100">{t.footerDisclaimer}</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] whitespace-nowrap" dir="ltr">
            <span>Matches: {matches.length}</span>
            <span>Entries: {entries.length}</span>
            <span>Vol: {Math.round(globalTotals.totalVolume).toLocaleString('en-US')}</span>
            <span className="font-black text-[#fde047]">MAMAEXCH70</span>
          </div>
        </div>
      </footer>

      {/* Classic Desktop Dialogs */}
      <DesktopModals
        dialog={desktopDialog}
        prefillSessionRuns={prefillSessionRuns}
        activeMatch={activeMatch}
        matches={matches}
        entries={entries}
        lang={lang}
        onClose={() => setDesktopDialog('NONE')}
        onCreateMatch={handleCreateMatch}
        onDeleteMatch={handleDeleteMatch}
        onSelectMatch={handleSelectMatch}
        onOpenRealFixture={handleOpenRealFixture}
        onAddClient={handleAddClientFromModal}
        onDeclareSession={handleSettleFancy}
        onDeclareMatch={handleSettleMatch}
        onReopenMatch={handleConfirmReopenAll}
      />

      {/* Offline PWA Banner */}
      <OfflineIndicator lang={lang} />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-8 right-3 z-50 border-2 border-[#5c194f] bg-[#fde047] px-3 py-1.5 text-xs font-extrabold text-black shadow-md"
        >
          {toast}
        </div>
      )}

      {/* Confirmation Modals */}
      <ConfirmModal
        open={modal.type === 'DELETE_ENTRY'}
        title={t.confirmDeleteTitle}
        body={t.confirmDeleteBody}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        tone="danger"
        onCancel={() => setModal({ type: 'NONE' })}
        onConfirm={() => {
          if (modal.type === 'DELETE_ENTRY') handleConfirmDelete(modal.entryId);
        }}
      />

      <ConfirmModal
        open={modal.type === 'REOPEN_ALL'}
        title={t.confirmReopenTitle}
        body={t.confirmReopenBody}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        tone="primary"
        onCancel={() => setModal({ type: 'NONE' })}
        onConfirm={handleConfirmReopenAll}
      />

      <ConfirmModal
        open={modal.type === 'RESET_DEMO'}
        title={t.confirmResetTitle}
        body={t.confirmResetBody}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        tone="danger"
        onCancel={() => setModal({ type: 'NONE' })}
        onConfirm={handleConfirmReset}
      />
    </div>
  );
}
