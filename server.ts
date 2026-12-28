import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  deriveTeamCode,
  formatIsoToLabel,
  REAL_ICC_FTP_SCHEDULE,
  RealScheduleFixture,
} from './src/data/realIccSchedule';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type NormalizedScore = {
  id: string;
  name: string;
  status: string;
  matchType: string;
  dateTimeGMT: string;
  teams: string[];
  teamAName: string;
  teamBName: string;
  scoreA: string;
  scoreB: string;
  venue: string;
  inPlay: boolean;
};

type NormalizedOddsEvent = {
  id: string;
  sportKey: string;
  sportTitle: string;
  homeTeam: string;
  awayTeam: string;
  commenceTime: string;
  homeBackBhav: number;
  homeLayBhav: number;
  awayBackBhav: number;
  awayLayBhav: number;
  bookmaker: string;
};

function sanitizeSportKey(raw: string): string {
  const allowed = new Set([
    'cricket_odi',
    'cricket_international_t20',
    'cricket_big_bash',
    'cricket_test_match',
    'soccer_epl',
    'tennis_atp_united_cup',
  ]);
  return allowed.has(raw) ? raw : 'cricket_odi';
}

function toBhav(decimalOdds: number): number {
  if (!Number.isFinite(decimalOdds) || decimalOdds <= 1.01) return 0.5;
  return Number((decimalOdds - 1).toFixed(2));
}

async function createServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/feed-status', (_req, res) => {
    res.json({
      scoresConfigured: Boolean(process.env.CRICKET_API_KEY && process.env.CRICKET_API_KEY.trim()),
      oddsConfigured: Boolean(process.env.ODDS_API_KEY && process.env.ODDS_API_KEY.trim()),
    });
  });

  function computeServerProfit(entry: {
    side?: string;
    bhav?: number;
    amount?: number;
    commissionPct?: number;
  }) {
    const amount = Math.max(0, Number(entry.amount) || 0);
    const bhav = Math.max(0, Number(entry.bhav) || 0);
    const commPct = Math.max(0, Number(entry.commissionPct) || 2);
    const commissionAmount = Math.round((amount * commPct) / 100);
    if (entry.side === 'LAGAI') {
      return {
        partyIfWin: Math.round(amount * bhav),
        partyIfLoss: -Math.round(amount),
        commissionAmount,
      };
    }
    if (entry.side === 'KHAI') {
      return {
        partyIfWin: Math.round(amount),
        partyIfLoss: -Math.round(amount * bhav),
        commissionAmount,
      };
    }
    // YES / NO session/lambi even-money 100 rate
    return {
      partyIfWin: Math.round(amount),
      partyIfLoss: -Math.round(amount),
      commissionAmount,
    };
  }

  function serverRuleFallback(
    rawText: string,
    teamACode: string,
    defaultBackA: number,
    uplineName: string
  ) {
    const normalized = rawText
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/(\d+(?:\.\d+)?)\s*(?:paisa|paise|پیسے|پیسہ)\b/gi, (_, num) =>
        (parseFloat(num) / 100).toFixed(2)
      )
      .replace(/(\d+(?:\.\d+)?)\s*(?:hazar|hazaar|ہزار)\b/gi, '$1k')
      .replace(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|لاکھ)\b/gi, '$1lakh')
      .replace(/(\d+(?:\.\d+)?)\s*(?:crore|cr|کروڑ)\b/gi, '$1cr');

    const lower = normalized.toLowerCase();
    const isUpline =
      /\b(upline|boss|master|upar)\b/.test(lower) ||
      /اپ لائن|اوپر|باس|ماسٹر/.test(normalized);
    const isLambiWord = /\b(lambi|50ov|35ov|innings)\b/.test(lower) || normalized.includes('لمبی');
    const tokens = normalized
      .replace(/:/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    let pairNoLine: number | undefined;
    let pairYesLine: number | undefined;
    let pairTokenIdx = -1;
    for (let i = 0; i < tokens.length; i++) {
      const m = tokens[i].match(/^(\d{1,3})[\/\-](\d{1,3})$/);
      if (m) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        if (Math.abs(b - a) >= 1 && Math.abs(b - a) <= 8 && Math.min(a, b) >= 5 && Math.max(a, b) <= 650) {
          pairNoLine = Math.min(a, b);
          pairYesLine = Math.max(a, b);
          pairTokenIdx = i;
          break;
        }
      }
    }

    const parseNum = (tok: string): number | null => {
      const c = tok.replace(/,/g, '').toLowerCase();
      if (/^\d+(\.\d+)?k$/.test(c)) return parseFloat(c) * 1000;
      if (/^\d+(\.\d+)?(l|lac|lakh)$/.test(c)) return parseFloat(c) * 100000;
      if (/^\d+(\.\d+)?(cr|crore)$/.test(c)) return parseFloat(c) * 10000000;
      if (/^\d+(\.\d+)?m$/.test(c)) return parseFloat(c) * 1000000;
      if (/^\d+(\.\d+)?$/.test(c)) return parseFloat(c);
      return null;
    };

    const isNo = /\b(no|khai|khaya)\b/.test(lower) || /کھائی|کھایا|نو|نہیں/.test(normalized);
    const nums = tokens
      .filter((_, idx) => idx !== pairTokenIdx)
      .map(parseNum)
      .filter((v): v is number => v !== null && v > 0);

    let amountNums = [...nums];
    if (pairNoLine === undefined && nums.length >= 2) {
      for (let i = 0; i < nums.length - 1; i++) {
        const a = nums[i];
        const b = nums[i + 1];
        if (
          Number.isInteger(a) &&
          Number.isInteger(b) &&
          Math.abs(b - a) >= 1 &&
          Math.abs(b - a) <= 8 &&
          Math.min(a, b) >= 5 &&
          Math.max(a, b) <= 650
        ) {
          pairNoLine = Math.min(a, b);
          pairYesLine = Math.max(a, b);
          amountNums = nums.filter((_, idx) => idx !== i && idx !== i + 1);
          break;
        }
      }
    }

    const partyToken = tokens.find(
      (tok) =>
        parseNum(tok) === null &&
        !/^(ne|ko|par|pe|ki|ka|ke|yes|no|lagai|lagaya|khai|khaya|lambi|fancy|نے|کو|پر|لگایا|کھایا|یس|نو|لمبی|فینسی)$/i.test(
          tok
        )
    );
    const partyName = isUpline ? uplineName : partyToken || 'Party';

    if (pairNoLine !== undefined && pairYesLine !== undefined && amountNums.length > 0) {
      const amount = Math.max(...amountNums);
      const side = isNo ? 'NO' : 'YES';
      const bhav = isNo ? pairNoLine : pairYesLine;
      const marketKind = isLambiWord || pairNoLine >= 155 ? 'LAMBI' : 'FANCY';
      return {
        valid: true,
        partyName,
        role: isUpline ? 'UPLINE' : 'CUSTOMER',
        marketKind,
        marketLabel: `${marketKind === 'LAMBI' ? 'Lambi' : 'Fancy'} (${pairNoLine}/${pairYesLine})`,
        teamCode: 'SESSION',
        side,
        bhav,
        pairNoLine,
        pairYesLine,
        amount,
        note: rawText.slice(0, 60),
      };
    }

    if (nums.length >= 1) {
      const amount = Math.max(...nums);
      const rate = nums.length >= 2 ? Math.min(...nums) : defaultBackA;
      return {
        valid: true,
        partyName,
        role: isUpline ? 'UPLINE' : 'CUSTOMER',
        marketKind: 'MATCH_ODDS',
        marketLabel: 'Match Odds',
        teamCode: teamACode,
        side: isNo ? 'KHAI' : 'LAGAI',
        bhav: rate,
        amount,
        note: rawText.slice(0, 60),
      };
    }

    return { valid: false };
  }

  // Silent fast server-side natural-language & pair-line entry parser + profit calculator
  app.post('/api/parse-entry', async (req, res) => {
    const startMs = Date.now();
    const body = req.body as {
      text?: string;
      teamACode?: string;
      teamAName?: string;
      teamBCode?: string;
      teamBName?: string;
      defaultBackA?: number;
      defaultLayA?: number;
      uplineName?: string;
      commissionPct?: number;
      fancyTitles?: string[];
      activeFancies?: Array<{ title: string; kind: string; noLine: number; yesLine: number }>;
    };

    const rawText = String(body.text || '').trim();
    if (!rawText || rawText.length > 400) {
      res.status(400).json({ error: 'Invalid entry text.' });
      return;
    }

    const teamACode = String(body.teamACode || 'AUS');
    const teamBCode = String(body.teamBCode || 'NZL');
    const uplineName = String(body.uplineName || 'Master Boss');
    const defaultBackA = Number(body.defaultBackA) || 0.8;
    const commPct = Number(body.commissionPct) || 2;
    const fancyList = Array.isArray(body.activeFancies)
      ? body.activeFancies
          .slice(0, 14)
          .map((f) => `${f.title} [${f.kind} ${f.noLine}/${f.yesLine}]`)
          .join(', ')
      : Array.isArray(body.fancyTitles)
      ? body.fancyTitles.slice(0, 12).join(', ')
      : '';

    const finalize = (parsed: Record<string, unknown>, source: string) => {
      if (!parsed.valid) {
        res.json({ ...parsed, latencyMs: Date.now() - startMs, source });
        return;
      }
      const profit = computeServerProfit({
        side: String(parsed.side || 'LAGAI'),
        bhav: Number(parsed.bhav) || 0,
        amount: Number(parsed.amount) || 0,
        commissionPct: commPct,
      });
      res.json({
        ...parsed,
        ...profit,
        latencyMs: Date.now() - startMs,
        source,
      });
    };

    // If no Gemini key is configured, respond immediately via rule engine
    if (!process.env.GEMINI_API_KEY?.trim()) {
      finalize(serverRuleFallback(rawText, teamACode, defaultBackA, uplineName), 'rule');
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Entry text: "${rawText}"
Active match: ${teamACode} (${body.teamAName || teamACode}) vs ${teamBCode} (${body.teamBName || teamBCode})
Default live ${teamACode} Lagai rate: ${defaultBackA}, Lay rate: ${Number(body.defaultLayA) || defaultBackA + 0.02}
Upline/Master name: "${uplineName}"
Active Lambi/Fancy markets: ${fancyList || 'None'}`,
        system_instruction:
          'You parse South Asian cricket ledger entries written in English, Roman Urdu, or Urdu into strict JSON. Rules: (1) Recognize amounts with k=1000, hazar/ہزار=1000, lakh/lac/لاکھ=100000, crore/cr/کروڑ=10000000, Urdu digits. (2) "paisa" rates like "80 paisa" mean bhav=0.80. (3) CRITICAL PAIR RULE: Two close integers like "75 76", "75/76", "75-76", "290 292" represent a South Asian Lambi/Fancy NO/YES pair! The LOWER number is pairNoLine (NO), the HIGHER number is pairYesLine (YES). If text says yes/lagaya/lagai/لگایا/یس (or unspecified), set side="YES" and bhav=pairYesLine. If text says no/khaya/khai/کھایا/نو, set side="NO" and bhav=pairNoLine. Set teamCode="SESSION", marketKind="LAMBI" if lambi/لمبی/50ov/35ov/innings or pairNoLine>=155 else "FANCY", and marketLabel like "Fancy (75/76)" or "Lambi (290/292)". (4) For non-pair Match Odds: lagai/back/لگائی -> side="LAGAI", khai/lay/کھائی -> side="KHAI", teamCode=teamACode or teamBCode. (5) If text mentions upline/boss/master/upar/اپ لائن/باس/اوپر, set role="UPLINE" and partyName to upline name; otherwise role="CUSTOMER". (6) Return valid=false only if amount truly cannot be determined.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              valid: { type: 'boolean' },
              partyName: { type: 'string' },
              role: { type: 'string', enum: ['CUSTOMER', 'UPLINE'] },
              marketKind: { type: 'string', enum: ['MATCH_ODDS', 'LAMBI', 'FANCY'] },
              marketLabel: { type: 'string' },
              teamCode: { type: 'string' },
              side: { type: 'string', enum: ['LAGAI', 'KHAI', 'YES', 'NO'] },
              bhav: { type: 'number' },
              pairNoLine: { type: 'number' },
              pairYesLine: { type: 'number' },
              amount: { type: 'number' },
              note: { type: 'string' },
            },
            required: [
              'valid',
              'partyName',
              'role',
              'marketKind',
              'marketLabel',
              'teamCode',
              'side',
              'bhav',
              'amount',
            ],
          },
        },
      });

      const jsonStr = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
      finalize(parsed, 'server');
    } catch {
      // Fallback instantly to deterministic pair/amount rule engine so user still gets a result in <1s
      finalize(serverRuleFallback(rawText, teamACode, defaultBackA, uplineName), 'rule');
    }
  });

  // Server-side proxy for official CricketData.org (CricAPI) live scores
  app.get('/api/live-scores', async (_req, res) => {
    const apiKey = process.env.CRICKET_API_KEY?.trim();
    if (!apiKey) {
      res.json({
        configured: false,
        provider: 'CricketData.org',
        matches: [],
        message: 'CRICKET_API_KEY is not configured in server secrets.',
      });
      return;
    }

    try {
      const url = `https://api.cricapi.com/v1/cricScore?apikey=${encodeURIComponent(apiKey)}`;
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        res.status(502).json({
          configured: true,
          provider: 'CricketData.org',
          matches: [],
          message: `Upstream returned HTTP ${response.status}`,
        });
        return;
      }

      const payload = (await response.json()) as {
        status?: string;
        data?: Array<{
          id?: string;
          t1?: string;
          t2?: string;
          t1s?: string;
          t2s?: string;
          status?: string;
          ms?: string;
          matchType?: string;
          dateTimeGMT?: string;
          series?: string;
        }>;
      };

      const rawList = Array.isArray(payload.data) ? payload.data : [];
      const matches: NormalizedScore[] = rawList.slice(0, 12).map((item, idx) => {
        const teamAName = String(item.t1 || 'Team A');
        const teamBName = String(item.t2 || 'Team B');
        const ms = String(item.ms || '').toLowerCase();
        return {
          id: String(item.id || `cric-${idx}`),
          name: `${teamAName} vs ${teamBName}`,
          status: String(item.status || 'Scheduled'),
          matchType: String(item.matchType || 'ODI').toUpperCase(),
          dateTimeGMT: String(item.dateTimeGMT || ''),
          teams: [teamAName, teamBName],
          teamAName,
          teamBName,
          scoreA: String(item.t1s || '-'),
          scoreB: String(item.t2s || '-'),
          venue: String(item.series || 'Live Feed'),
          inPlay: ms === 'live',
        };
      });

      res.json({
        configured: true,
        provider: 'CricketData.org',
        updatedAt: new Date().toISOString(),
        matches,
      });
    } catch {
      res.status(502).json({
        configured: true,
        provider: 'CricketData.org',
        matches: [],
        message: 'Failed to reach CricketData.org API.',
      });
    }
  });

  // Server-side proxy for official The Odds API live decimal odds
  app.get('/api/live-odds', async (req, res) => {
    const apiKey = process.env.ODDS_API_KEY?.trim();
    if (!apiKey) {
      res.json({
        configured: false,
        provider: 'The Odds API',
        events: [],
        message: 'ODDS_API_KEY is not configured in server secrets.',
      });
      return;
    }

    const sportKey = sanitizeSportKey(String(req.query.sport || 'cricket_odi'));

    try {
      const url = `https://api.the-odds-api.com/v4/sports/${encodeURIComponent(
        sportKey
      )}/odds/?apiKey=${encodeURIComponent(apiKey)}&regions=uk,eu&markets=h2h&oddsFormat=decimal`;

      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        res.status(502).json({
          configured: true,
          provider: 'The Odds API',
          events: [],
          message: `Upstream returned HTTP ${response.status}`,
        });
        return;
      }

      const rawEvents = (await response.json()) as Array<{
        id?: string;
        sport_key?: string;
        sport_title?: string;
        commence_time?: string;
        home_team?: string;
        away_team?: string;
        bookmakers?: Array<{
          title?: string;
          markets?: Array<{
            key?: string;
            outcomes?: Array<{ name?: string; price?: number }>;
          }>;
        }>;
      }>;

      const events: NormalizedOddsEvent[] = (Array.isArray(rawEvents) ? rawEvents : [])
        .slice(0, 12)
        .map((ev, idx) => {
          const homeTeam = String(ev.home_team || 'Home');
          const awayTeam = String(ev.away_team || 'Away');
          const book = ev.bookmakers?.[0];
          const market = book?.markets?.find((m) => m.key === 'h2h') ?? book?.markets?.[0];
          const homeOutcome = market?.outcomes?.find((o) => o.name === homeTeam);
          const awayOutcome = market?.outcomes?.find((o) => o.name === awayTeam);
          const homeBhav = toBhav(Number(homeOutcome?.price || 1.9));
          const awayBhav = toBhav(Number(awayOutcome?.price || 1.9));

          return {
            id: String(ev.id || `odds-${idx}`),
            sportKey: String(ev.sport_key || sportKey),
            sportTitle: String(ev.sport_title || 'Cricket'),
            homeTeam,
            awayTeam,
            commenceTime: String(ev.commence_time || ''),
            homeBackBhav: homeBhav,
            homeLayBhav: Number((homeBhav + 0.02).toFixed(2)),
            awayBackBhav: awayBhav,
            awayLayBhav: Number((awayBhav + 0.02).toFixed(2)),
            bookmaker: String(book?.title || 'Market'),
          };
        });

      res.json({
        configured: true,
        provider: 'The Odds API',
        updatedAt: new Date().toISOString(),
        events,
      });
    } catch {
      res.status(502).json({
        configured: true,
        provider: 'The Odds API',
        events: [],
        message: 'Failed to reach The Odds API.',
      });
    }
  });

  // In-memory 5-minute TTL cache for upstream CricketData.org schedule responses
  let scheduleCache: { fetchedAt: number; liveFixtures: RealScheduleFixture[]; errorMsg?: string } = {
    fetchedAt: 0,
    liveFixtures: [],
  };
  const SCHEDULE_CACHE_TTL_MS = 5 * 60 * 1000;

  function toPktTimeString(gmtIso?: string): string {
    if (!gmtIso) return 'TBD PKT';
    const d = new Date(gmtIso);
    if (Number.isNaN(d.getTime())) return 'TBD PKT';
    try {
      const formatted = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Karachi',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d);
      return `${formatted} PKT`;
    } catch {
      return 'TBD PKT';
    }
  }

  function normalizeFormat(raw?: string): 'ODI' | 'T20' | 'TEST' {
    const s = String(raw || '').toLowerCase();
    if (s.includes('test')) return 'TEST';
    if (s.includes('odi') || s.includes('one day')) return 'ODI';
    return 'T20';
  }

  function parseTeamPair(name?: string, teams?: string[]): [string, string] {
    if (Array.isArray(teams) && teams.length >= 2 && teams[0] && teams[1]) {
      return [String(teams[0]).trim(), String(teams[1]).trim()];
    }
    const clean = String(name || '').split(',')[0] || '';
    const parts = clean.split(/\s+vs\s+/i);
    if (parts.length >= 2) {
      return [parts[0].trim(), parts[1].trim()];
    }
    return [clean.trim() || 'Team A', 'Team B'];
  }

  function formatScoreObj(scoreList?: Array<{ r?: number; w?: number; o?: number; inning?: string }>, teamName?: string): string {
    if (!Array.isArray(scoreList) || scoreList.length === 0) return '-';
    const matchLower = String(teamName || '').toLowerCase().slice(0, 5);
    const found = scoreList.find((s) => String(s.inning || '').toLowerCase().includes(matchLower));
    const entry = found ?? scoreList[0];
    if (entry.r === undefined) return '-';
    return `${entry.r}/${entry.w ?? 0} (${entry.o ?? 0})`;
  }

  async function fetchLiveCricketSchedule(apiKey: string, forceRefresh = false): Promise<{
    fixtures: RealScheduleFixture[];
    errorMsg?: string;
  }> {
    const now = Date.now();
    if (!forceRefresh && scheduleCache.fetchedAt > 0 && now - scheduleCache.fetchedAt < SCHEDULE_CACHE_TTL_MS) {
      return { fixtures: scheduleCache.liveFixtures, errorMsg: scheduleCache.errorMsg };
    }

    const endpoints = [
      `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(apiKey)}&offset=0`,
      `https://api.cricapi.com/v1/matches?apikey=${encodeURIComponent(apiKey)}&offset=0`,
    ];

    const collected: RealScheduleFixture[] = [];
    const seenIds = new Set<string>();
    let lastError: string | undefined;

    for (const url of endpoints) {
      try {
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) {
          lastError = `Upstream HTTP ${response.status}`;
          continue;
        }
        const payload = (await response.json()) as {
          status?: string;
          reason?: string;
          data?: Array<{
            id?: string;
            name?: string;
            matchType?: string;
            status?: string;
            venue?: string;
            date?: string;
            dateTimeGMT?: string;
            teams?: string[];
            score?: Array<{ r?: number; w?: number; o?: number; inning?: string }>;
            matchStarted?: boolean;
            matchEnded?: boolean;
          }>;
        };

        if (payload.status !== 'success' && payload.reason) {
          lastError = String(payload.reason);
        }

        const list = Array.isArray(payload.data) ? payload.data : [];
        for (const item of list) {
          const id = String(item.id || '').trim();
          if (!id || seenIds.has(id)) continue;
          seenIds.add(id);

          const [teamARaw, teamBRaw] = parseTeamPair(item.name, item.teams);
          const rawDate = String(item.date || item.dateTimeGMT || '').slice(0, 10);
          const dateIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
            ? rawDate
            : new Date().toISOString().slice(0, 10);
          const year = Number(dateIso.slice(0, 4));
          const inPlay = Boolean(item.matchStarted && !item.matchEnded);

          collected.push({
            id: `api-${id}`,
            title: `${teamARaw.toUpperCase()} VS ${teamBRaw.toUpperCase()}`,
            teamAName: teamARaw.toUpperCase(),
            teamACode: deriveTeamCode(teamARaw),
            teamBName: teamBRaw.toUpperCase(),
            teamBCode: deriveTeamCode(teamBRaw),
            format: normalizeFormat(item.matchType),
            series: String(item.name || 'International Cricket').trim(),
            venue: String(item.venue || 'International Stadium').trim(),
            dateIso,
            dateLabel: formatIsoToLabel(dateIso),
            timePkt: toPktTimeString(item.dateTimeGMT),
            year,
            status: String(item.status || (inPlay ? 'LIVE' : 'Scheduled')).trim(),
            inPlay,
            scoreA: formatScoreObj(item.score, teamARaw),
            scoreB: formatScoreObj(item.score, teamBRaw),
            source: 'LIVE_API',
          });
        }
      } catch {
        lastError = 'Could not reach CricketData.org API.';
      }
    }

    scheduleCache = {
      fetchedAt: now,
      liveFixtures: collected,
      errorMsg: collected.length === 0 ? lastError : undefined,
    };

    return { fixtures: collected, errorMsg: scheduleCache.errorMsg };
  }

  // Real live cricket schedule server endpoint (ODI, T20, Test for 2026–2029)
  app.get('/api/cricket-schedule', async (req, res) => {
    const apiKey = process.env.CRICKET_API_KEY?.trim() || '';
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    const allowedYears = new Set(['ALL', '2026', '2027', '2028', '2029']);
    const rawYear = String(req.query.year || 'ALL').toUpperCase();
    const yearFilter = allowedYears.has(rawYear) ? rawYear : 'ALL';

    const allowedFormats = new Set(['ALL', 'ODI', 'T20', 'TEST']);
    const rawFormat = String(req.query.format || 'ALL').toUpperCase();
    const formatFilter = allowedFormats.has(rawFormat) ? rawFormat : 'ALL';

    const allowedBuckets = new Set(['ALL', 'TODAY', 'UPCOMING', 'PAST']);
    const rawBucket = String(req.query.bucket || 'ALL').toUpperCase();
    const bucketFilter = allowedBuckets.has(rawBucket) ? rawBucket : 'ALL';

    const rawDate = String(req.query.date || '').trim();
    const dateFilter = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';

    const searchFilter = String(req.query.search || '').trim().toLowerCase().slice(0, 80);

    let liveFixtures: RealScheduleFixture[] = [];
    let upstreamMessage: string | undefined;

    if (apiKey) {
      const liveRes = await fetchLiveCricketSchedule(apiKey, forceRefresh);
      liveFixtures = liveRes.fixtures;
      upstreamMessage = liveRes.errorMsg;
    }

    // Merge live API fixtures (preferred on duplicate date + teams) with verified ICC FTP 2026–2029
    const dedup = new Map<string, RealScheduleFixture>();
    const makeKey = (m: RealScheduleFixture) => {
      const pair = [m.teamACode, m.teamBCode].sort().join('_');
      return `${m.dateIso}:${m.format}:${pair}`;
    };

    for (const m of REAL_ICC_FTP_SCHEDULE) {
      dedup.set(makeKey(m), m);
    }
    for (const m of liveFixtures) {
      dedup.set(makeKey(m), m);
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const merged = Array.from(dedup.values()).sort((a, b) => {
      if (a.inPlay !== b.inPlay) return a.inPlay ? -1 : 1;
      return a.dateIso.localeCompare(b.dateIso);
    });

    const byYear: Record<string, number> = { '2026': 0, '2027': 0, '2028': 0, '2029': 0 };
    let todayCount = 0;
    let upcomingCount = 0;
    let pastCount = 0;

    for (const m of merged) {
      const yStr = String(m.year);
      if (byYear[yStr] !== undefined) byYear[yStr] += 1;
      if (m.dateIso === todayIso || m.inPlay) todayCount += 1;
      else if (m.dateIso > todayIso) upcomingCount += 1;
      else pastCount += 1;
    }

    const filtered = merged.filter((m) => {
      if (yearFilter !== 'ALL' && String(m.year) !== yearFilter) return false;
      if (formatFilter !== 'ALL' && m.format !== formatFilter) return false;
      if (dateFilter && m.dateIso !== dateFilter) return false;
      if (bucketFilter === 'TODAY' && m.dateIso !== todayIso && !m.inPlay) return false;
      if (bucketFilter === 'UPCOMING' && !(m.dateIso > todayIso || m.inPlay)) return false;
      if (bucketFilter === 'PAST' && !(m.dateIso < todayIso && !m.inPlay)) return false;
      if (searchFilter) {
        const hay = `${m.title} ${m.teamAName} ${m.teamBName} ${m.teamACode} ${m.teamBCode} ${m.series} ${m.venue} ${m.dateIso} ${m.dateLabel} ${m.format}`.toLowerCase();
        if (!hay.includes(searchFilter)) return false;
      }
      return true;
    });

    res.json({
      configured: Boolean(apiKey),
      provider: 'CricketData.org',
      sourceMode: liveFixtures.length > 0 ? 'LIVE_API_AND_ICC_FTP' : 'ICC_FTP_ONLY',
      liveApiCount: liveFixtures.length,
      updatedAt: new Date().toISOString(),
      todayIso,
      message:
        upstreamMessage ||
        (!apiKey
          ? 'Add CRICKET_API_KEY in server secrets for real-time CricketData.org live API matches. Showing verified ICC FTP 2026–2029 fixtures.'
          : undefined),
      total: merged.length,
      counts: {
        all: merged.length,
        today: todayCount,
        upcoming: upcomingCount,
        past: pastCount,
        byYear,
      },
      matches: filtered,
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MAMAEXCH70 server listening on http://localhost:${PORT}`);
  });
}

createServer();
