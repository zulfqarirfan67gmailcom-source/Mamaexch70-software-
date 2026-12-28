import {
  BetSide,
  EntryImpact,
  Language,
  MatchBookSummary,
  MatchFixture,
  ParsedQuickEntry,
  PartyKhataRow,
  PartyProfile,
  SheetEntry,
  UplineSettings,
  UplineSummary,
} from '../types/exchange';

export function formatCredits(value: number, showPlus = false): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  if (rounded < 0) return `-${abs}`;
  if (rounded > 0 && showPlus) return `+${abs}`;
  return abs;
}

export function formatRate(bhav: number, side: BetSide): string {
  if (side === 'YES' || side === 'NO') {
    return `${Math.round(bhav)}`;
  }
  return bhav.toFixed(2);
}

/**
 * Computes single-entry Party & Bookmaker (House) impact.
 * Standard Lagai/Khai math:
 * - Party plays LAGAI (Back) on Team X at bhav b with stake A:
 *   If X wins: Party +A*b, House -A*b
 *   If X loses: Party -A, House +A
 * - Party plays KHAI (Lay) on Team X at bhav b with stake A:
 *   If X wins: Party -A*b, House +A*b
 *   If X loses: Party +A, House -A
 * - Party plays YES/NO on Session/Lambi/Fancy with stake A (even-money 100 rate):
 *   If wins: Party +A, House -A
 *   If loses: Party -A, House +A
 */
export function calcEntryImpacts(
  entry: Pick<SheetEntry, 'side' | 'bhav' | 'amount' | 'commissionPct' | 'teamCode' | 'status' | 'sessionRate'>,
  match?: MatchFixture
): EntryImpact {
  const amount = Math.max(0, Number(entry.amount) || 0);
  const bhav = Math.max(0, Number(entry.bhav) || 0);
  const commPct = Math.max(0, Number(entry.commissionPct) || 0);
  const commissionAmount = (amount * commPct) / 100;

  let partyIfWin = 0;
  let partyIfLoss = 0;
  let bookTeamA = 0;
  let bookTeamB = 0;

  if (entry.side === 'LAGAI') {
    partyIfWin = amount * bhav;
    partyIfLoss = -amount;
    if (match && entry.teamCode === match.teamA.code) {
      bookTeamA = -partyIfWin; // House pays if A wins
      bookTeamB = -partyIfLoss; // House keeps stake if B wins
    } else if (match && entry.teamCode === match.teamB.code) {
      bookTeamB = -partyIfWin;
      bookTeamA = -partyIfLoss;
    }
  } else if (entry.side === 'KHAI') {
    // When Party lays Team X, Party wins stake if Team X loses, loses stake*bhav if Team X wins
    partyIfWin = amount;
    partyIfLoss = -(amount * bhav);
    if (match && entry.teamCode === match.teamA.code) {
      bookTeamA = amount * bhav;
      bookTeamB = -amount;
    } else if (match && entry.teamCode === match.teamB.code) {
      bookTeamB = amount * bhav;
      bookTeamA = -amount;
    }
  } else {
    // YES / NO session or lambi
    const rateMult = (entry.sessionRate ?? 100) / 100;
    partyIfWin = amount * rateMult;
    partyIfLoss = -amount;
    // Session entries do not distort Match Odds A/B books directly
    bookTeamA = 0;
    bookTeamB = 0;
  }

  let settledPartyNet: number | null = null;
  let settledBookGross: number | null = null;

  if (entry.status === 'WON') {
    settledPartyNet = partyIfWin;
    settledBookGross = -partyIfWin;
  } else if (entry.status === 'LOST') {
    settledPartyNet = partyIfLoss;
    settledBookGross = -partyIfLoss;
  }

  return {
    partyIfWin,
    partyIfLoss,
    bookTeamA,
    bookTeamB,
    commissionAmount,
    settledPartyNet,
    settledBookGross,
  };
}

export function calcMatchBook(entries: SheetEntry[], match: MatchFixture): MatchBookSummary {
  let bookTeamA = 0;
  let bookTeamB = 0;
  let totalVolume = 0;
  let totalCommission = 0;
  let openCount = 0;
  let settledCount = 0;
  let settledBookNet = 0;
  let sessionVolume = 0;
  let sessionOpenBook = 0;

  for (const entry of entries) {
    if (entry.matchId !== match.id) continue;
    const impact = calcEntryImpacts(entry, match);
    totalVolume += entry.amount;
    totalCommission += impact.commissionAmount;

    if (entry.side === 'YES' || entry.side === 'NO') {
      sessionVolume += entry.amount;
      if (entry.status === 'OPEN') {
        sessionOpenBook += entry.amount;
      }
    }

    if (entry.status === 'OPEN') {
      openCount += 1;
      bookTeamA += impact.bookTeamA;
      bookTeamB += impact.bookTeamB;
    } else {
      settledCount += 1;
      settledBookNet += impact.settledBookGross ?? 0;
    }
  }

  const worstCaseOpen = Math.min(bookTeamA, bookTeamB, 0);
  const exposure = Math.abs(worstCaseOpen) + sessionOpenBook;

  return {
    bookTeamA,
    bookTeamB,
    totalVolume,
    totalCommission,
    openCount,
    settledCount,
    exposure,
    settledBookNet,
    sessionVolume,
    sessionOpenBook,
  };
}

export function calcGlobalTotals(entries: SheetEntry[], matches: MatchFixture[]) {
  const matchMap = new Map(matches.map((m) => [m.id, m]));
  let totalVolume = 0;
  let totalCommission = 0;
  let totalExposure = 0;
  let settledBookPnL = 0;
  let openCount = 0;

  for (const match of matches) {
    const b = calcMatchBook(entries, match);
    totalVolume += b.totalVolume;
    totalCommission += b.totalCommission;
    totalExposure += b.exposure;
    settledBookPnL += b.settledBookNet;
    openCount += b.openCount;
  }

  // Fallback for any orphaned entries not linked to existing match ids
  for (const entry of entries) {
    if (!matchMap.has(entry.matchId)) {
      totalVolume += entry.amount;
      totalCommission += (entry.amount * entry.commissionPct) / 100;
    }
  }

  return {
    totalVolume,
    totalCommission,
    totalExposure,
    settledBookPnL,
    openCount,
  };
}

export function calcPartyKhata(
  parties: PartyProfile[],
  entries: SheetEntry[],
  matches: MatchFixture[],
  filterMatchId?: string | null
): PartyKhataRow[] {
  const matchMap = new Map(matches.map((m) => [m.id, m]));
  // Party Khata includes Small & Big Commission clients; Boss/Upline stays in its own separate sheet
  const scopedEntries = (filterMatchId ? entries.filter((e) => e.matchId === filterMatchId) : entries).filter(
    (e) => (e.role ?? 'CUSTOMER') !== 'UPLINE'
  );

  // Include any parties typed directly in entries even if not yet in profiles
  const partyMap = new Map<string, PartyProfile>();
  for (const p of parties) {
    if ((p.role ?? 'CUSTOMER') === 'UPLINE') continue;
    partyMap.set(p.name.toLowerCase(), p);
  }
  for (const e of scopedEntries) {
    const key = e.partyName.trim().toLowerCase();
    if (!key) continue;
    if (!partyMap.has(key)) {
      partyMap.set(key, {
        id: `auto-${key}`,
        name: e.partyName.trim(),
        commissionPct: e.commissionPct || 2,
        partnershipPct: 0,
      });
    }
  }

  const rows: PartyKhataRow[] = [];

  for (const party of partyMap.values()) {
    const pEntries = scopedEntries.filter(
      (e) => e.partyName.trim().toLowerCase() === party.name.trim().toLowerCase()
    );

    let totalVolume = 0;
    let openCount = 0;
    let grossBookPnL = 0;
    let commissionCredit = 0;

    for (const e of pEntries) {
      const match = matchMap.get(e.matchId);
      const impact = calcEntryImpacts(e, match);
      totalVolume += e.amount;
      commissionCredit += (e.amount * party.commissionPct) / 100;
      if (e.status === 'OPEN') {
        openCount += 1;
      } else {
        grossBookPnL += impact.settledBookGross ?? 0;
      }
    }

    // Net from Sheet Owner's perspective:
    // Positive = LENA (Party owes House), Negative = DENA (House owes Party)
    const netBeforePartnership = grossBookPnL - commissionCredit;
    const partnershipShare = (netBeforePartnership * party.partnershipPct) / 100;
    const netLenaDena = netBeforePartnership - partnershipShare;

    rows.push({
      partyId: party.id,
      partyName: party.name,
      entriesCount: pEntries.length,
      openCount,
      totalVolume,
      commissionPct: party.commissionPct,
      partnershipPct: party.partnershipPct,
      grossBookPnL,
      commissionCredit,
      netBeforePartnership,
      partnershipShare,
      netLenaDena,
    });
  }

  return rows.sort((a, b) => Math.abs(b.totalVolume) - Math.abs(a.totalVolume));
}

/**
 * Computes separate Upline (Master / Top Boss) account summary vs Customer Book.
 * For UPLINE entries, WE are the player dealing with the Upline:
 * - If we play LAGAI/YES with Upline and win: we RECEIVE (+partyIfWin) from Upline (LENA)
 * - If we play KHAI/NO with Upline and win: we RECEIVE (+partyIfWin) from Upline (LENA)
 * So our P&L vs Upline is directly impact.partyIfWin / impact.partyIfLoss!
 */
export function calcUplineSummary(
  entries: SheetEntry[],
  matches: MatchFixture[],
  activeMatch: MatchFixture,
  upline: UplineSettings
): UplineSummary {
  const matchMap = new Map(matches.map((m) => [m.id, m]));
  const uplineEntries = entries.filter((e) => e.role === 'UPLINE');
  const customerEntries = entries.filter((e) => (e.role ?? 'CUSTOMER') !== 'UPLINE');

  let totalVolume = 0;
  let openCount = 0;
  let uplineBookTeamA = 0;
  let uplineBookTeamB = 0;
  let customerBookTeamA = 0;
  let customerBookTeamB = 0;
  let uplineSettledGross = 0;
  let customerSettledGross = 0;

  for (const e of customerEntries) {
    const m = matchMap.get(e.matchId);
    const impact = calcEntryImpacts(e, m);
    if (e.status === 'OPEN' && e.matchId === activeMatch.id) {
      customerBookTeamA += impact.bookTeamA;
      customerBookTeamB += impact.bookTeamB;
    } else if (e.status !== 'OPEN') {
      customerSettledGross += impact.settledBookGross ?? 0;
    }
  }

  for (const e of uplineEntries) {
    const m = matchMap.get(e.matchId);
    const impact = calcEntryImpacts(e, m);
    totalVolume += e.amount;
    if (e.status === 'OPEN') {
      openCount += 1;
      if (e.matchId === activeMatch.id) {
        // Flip book sign because vs Upline WE are the party placing the hedge
        uplineBookTeamA += -impact.bookTeamA;
        uplineBookTeamB += -impact.bookTeamB;
      }
    } else {
      uplineSettledGross += impact.settledPartyNet ?? 0;
    }
  }

  const commissionAmount = (totalVolume * upline.commissionPct) / 100;
  const selfBeforeShare = customerSettledGross + uplineSettledGross;
  const partnershipShare = (selfBeforeShare * upline.partnershipPct) / 100;
  // Net settlement with Upline (+ LENA from Upline, - DENA to Upline)
  const netLenaDena = uplineSettledGross + commissionAmount - partnershipShare;

  return {
    entries: uplineEntries,
    totalVolume,
    openCount,
    uplineBookTeamA,
    uplineBookTeamB,
    customerBookTeamA,
    customerBookTeamB,
    selfNetTeamA: customerBookTeamA + uplineBookTeamA,
    selfNetTeamB: customerBookTeamB + uplineBookTeamB,
    uplineSettledGross,
    customerSettledGross,
    commissionAmount,
    partnershipShare,
    netLenaDena,
  };
}

/**
 * Smart Quick Auto-Write Parser.
 * Supports patterns like:
 * - "Ali:10000 0.80 Lagai"
 * - "Usman:5000 Yes 49"
 * - "Bilal 15000 0.85 Khai NZL"
 * - "Hamza:8000 No 294"
 * - "Sara 12k Back 0.90 AUS"
 * - "Kamran:25000 Lay 1.15"
 */
export function parseQuickEntry(
  raw: string,
  match: MatchFixture,
  defaultTeamCode?: string
): ParsedQuickEntry {
  // Normalize Urdu/Arabic-Indic/Devanagari digits (۰-۹ / ٠-٩ / ०-९) to ASCII digits
  const normalizedDigits = raw
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));

  const cleaned = normalizedDigits.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return {
      valid: false,
      partyName: '',
      role: 'CUSTOMER',
      amount: 0,
      bhav: 0,
      side: 'LAGAI',
      teamCode: defaultTeamCode ?? match.teamA.code,
      marketKind: 'MATCH_ODDS',
      marketLabel: 'Match Odds',
    };
  }

  // Detect Upline/Boss keywords anywhere in the sentence
  const lowerFull = cleaned.toLowerCase();
  const isUplineMentioned =
    /\b(upline|boss|master|upar|agent)\b/.test(lowerFull) ||
    cleaned.includes('اپ لائن') ||
    cleaned.includes('اوپر') ||
    cleaned.includes('باس') ||
    cleaned.includes('ماسٹر');

  // Detect Lambi/Fancy keywords anywhere (EN/UR/HI)
  const mentionsLambi =
    /\b(lambi|50ov|35ov|innings)\b/.test(lowerFull) ||
    cleaned.includes('لمبی') ||
    cleaned.includes('लंबी');
  const mentionsFancy =
    /\b(fancy|session|over|ov|wicket|runs)\b/.test(lowerFull) ||
    cleaned.includes('فینسی') ||
    cleaned.includes('سیشن') ||
    cleaned.includes('फैंसी') ||
    cleaned.includes('सेशन');

  // Merge multi-word numbers like "50 hazar" -> "50k", "2 lakh" -> "2lakh", "80 paisa" -> "0.80"
  const preMerged = cleaned
    .replace(/(\d+(?:\.\d+)?)\s*(?:paisa|paise|پیسے|پیسہ|पैसे|पैसा)\b/gi, (_, num) =>
      (parseFloat(num) / 100).toFixed(2)
    )
    .replace(/(\d+(?:\.\d+)?)\s*(?:hazar|hazaar|thousand|ہزار|हज़ार|हजार)\b/gi, '$1k')
    .replace(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|لاکھ|लाख)\b/gi, '$1lakh')
    .replace(/(\d+(?:\.\d+)?)\s*(?:crore|cr|کروڑ|करोड़)\b/gi, '$1cr');

  // Keep action verbs (lagaya/khaya/لگایا/کھایا) so they trigger side detection; strip filler postpositions
  const tokens = preMerged
    .replace(/:/g, ' ')
    .split(/\s+/)
    .filter((tok) => {
      const lt = tok.toLowerCase();
      return ![
        'ne',
        'ko',
        'par',
        'pe',
        'ki',
        'ka',
        'ke',
        'se',
        'me',
        'mein',
        'he',
        'hai',
        'tha',
        'usne',
        'isne',
        'نے',
        'کو',
        'پر',
        'کی',
        'کا',
        'کے',
        'سے',
        'میں',
        'دیا',
        'تھا',
        'ہے',
      ].includes(lt);
    });

  if (tokens.length < 2) {
    return {
      valid: false,
      partyName: tokens[0] || '',
      role: isUplineMentioned ? 'UPLINE' : undefined,
      amount: 0,
      bhav: 0,
      side: 'LAGAI',
      teamCode: defaultTeamCode ?? match.teamA.code,
      marketKind: 'MATCH_ODDS',
      marketLabel: 'Match Odds',
      errorEn: 'Include party, amount, and side (e.g. Ali 75 76 50000 Yes or Ali:10000 0.80 Lagai)',
      errorUr: 'پارٹی، رقم اور لائن لکھیں (مثلاً علی نے 75 76 پر 50 ہزار لگایا)',
    };
  }

  // Detect explicit pair token like "75/76" or "75-76"
  let pairNoLine: number | undefined;
  let pairYesLine: number | undefined;
  let pairTokenIdx = -1;
  for (let i = 0; i < tokens.length; i++) {
    const pm = tokens[i].match(/^(\d{1,3})[\/\-](\d{1,3})$/);
    if (pm) {
      const a = Number(pm[1]);
      const b = Number(pm[2]);
      const diff = Math.abs(b - a);
      if (diff >= 1 && diff <= 8 && Math.min(a, b) >= 5 && Math.max(a, b) <= 650) {
        pairNoLine = Math.min(a, b);
        pairYesLine = Math.max(a, b);
        pairTokenIdx = i;
        break;
      }
    }
  }

  // Detect side token (also recognizes Urdu action verbs لگایا/لگائے/کھایا)
  let side: BetSide | null = null;
  let sideIndex = -1;
  for (let i = 0; i < tokens.length; i++) {
    if (i === pairTokenIdx) continue;
    const t = tokens[i].toLowerCase();
    if (
      [
        'lagai',
        'lagaya',
        'lagaye',
        'lagao',
        'laga',
        'l',
        'back',
        'b',
        'لگائی',
        'لگانا',
        'لگایا',
        'لگائے',
        'بیک',
        'लगाई',
        'लगाया',
        'लगाओ',
        'लगा',
        'बैक',
      ].includes(t)
    ) {
      side = 'LAGAI';
      sideIndex = i;
      break;
    }
    if (
      [
        'khai',
        'khaya',
        'khaye',
        'kha',
        'k',
        'lay',
        'کھائی',
        'کھانا',
        'کھایا',
        'لے',
        'खाई',
        'खाया',
        'खा',
        'ले',
      ].includes(t)
    ) {
      side = 'KHAI';
      sideIndex = i;
      break;
    }
    if (['yes', 'y', 'یس', 'ہاں', 'यस', 'हां', 'हाँ'].includes(t)) {
      side = 'YES';
      sideIndex = i;
      break;
    }
    if (['no', 'n', 'نو', 'نہیں', 'नो', 'नहीं'].includes(t)) {
      side = 'NO';
      sideIndex = i;
      break;
    }
  }

  // Detect optional team code
  let teamCode = defaultTeamCode ?? match.teamA.code;
  const codeA = match.teamA.code.toLowerCase();
  const codeB = match.teamB.code.toLowerCase();
  const nameA = match.teamA.name.toLowerCase();
  const nameB = match.teamB.name.toLowerCase();

  let teamIndex = -1;
  for (let i = 0; i < tokens.length; i++) {
    if (i === sideIndex || i === pairTokenIdx) continue;
    const t = tokens[i].toLowerCase();
    if (t === codeA || (nameA.startsWith(t) && t.length >= 3) || tokens[i] === match.teamA.nameUr) {
      teamCode = match.teamA.code;
      teamIndex = i;
      break;
    }
    if (t === codeB || (nameB.startsWith(t) && t.length >= 3) || tokens[i] === match.teamB.nameUr) {
      teamCode = match.teamB.code;
      teamIndex = i;
      break;
    }
  }

  const remaining = tokens.filter((tok, idx) => {
    if (idx === sideIndex || idx === teamIndex || idx === pairTokenIdx) return false;
    const lt = tok.toLowerCase();
    if (
      [
        'lambi',
        'fancy',
        'session',
        'over',
        'ov',
        'لمبی',
        'فینسی',
        'سیشن',
        'اوور',
        'پر',
        'ہوتا',
        'والا',
        'والی',
      ].includes(lt)
    ) {
      return false;
    }
    return true;
  });

  const parseAmountToken = (tok: string): number | null => {
    const cleanNum = tok.replace(/,/g, '').toLowerCase();
    if (/^\d+(\.\d+)?k$/.test(cleanNum)) {
      return parseFloat(cleanNum.replace('k', '')) * 1000;
    }
    if (/^\d+(\.\d+)?(l|lac|lakh)$/.test(cleanNum)) {
      return parseFloat(cleanNum.replace(/(l|lac|lakh)$/, '')) * 100000;
    }
    if (/^\d+(\.\d+)?(cr|crore)$/.test(cleanNum)) {
      return parseFloat(cleanNum.replace(/(cr|crore)$/, '')) * 10000000;
    }
    if (/^\d+(\.\d+)?m$/.test(cleanNum)) {
      return parseFloat(cleanNum.replace('m', '')) * 1000000;
    }
    if (/^\d+(\.\d+)?$/.test(cleanNum)) {
      return parseFloat(cleanNum);
    }
    return null;
  };

  // Party name is the first non-numeric token (fallback to first token or Party/Upline)
  const rawPartyIdx = remaining.findIndex((tok) => parseAmountToken(tok) === null);
  const rawParty =
    rawPartyIdx >= 0 ? remaining[rawPartyIdx] : isUplineMentioned ? 'Master Boss' : 'Party';
  const partyName = rawParty.charAt(0).toUpperCase() + rawParty.slice(1);

  const numericTokens = remaining
    .filter((_, idx) => idx !== rawPartyIdx)
    .map((tok) => parseAmountToken(tok))
    .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);

  // Detect two consecutive/close integers like "75 76" or "290 292" when not already parsed via slash/dash
  let amountCandidates = [...numericTokens];
  if (pairNoLine === undefined && numericTokens.length >= 2) {
    let foundPair = false;
    for (let i = 0; i < numericTokens.length - 1; i++) {
      const a = numericTokens[i];
      const b = numericTokens[i + 1];
      const diff = Math.abs(b - a);
      if (
        Number.isInteger(a) &&
        Number.isInteger(b) &&
        diff >= 1 &&
        diff <= 8 &&
        Math.min(a, b) >= 5 &&
        Math.max(a, b) <= 650
      ) {
        pairNoLine = Math.min(a, b);
        pairYesLine = Math.max(a, b);
        amountCandidates = numericTokens.filter((_, idx) => idx !== i && idx !== i + 1);
        foundPair = true;
        break;
      }
    }
    if (!foundPair && numericTokens.length >= 3) {
      // Check non-adjacent integers if user put amount between them (rare)
      for (let i = 0; i < numericTokens.length; i++) {
        for (let j = i + 1; j < numericTokens.length; j++) {
          const a = numericTokens[i];
          const b = numericTokens[j];
          const diff = Math.abs(b - a);
          if (
            Number.isInteger(a) &&
            Number.isInteger(b) &&
            diff >= 1 &&
            diff <= 8 &&
            Math.min(a, b) >= 5 &&
            Math.max(a, b) <= 650
          ) {
            pairNoLine = Math.min(a, b);
            pairYesLine = Math.max(a, b);
            amountCandidates = numericTokens.filter((_, idx) => idx !== i && idx !== j);
            break;
          }
        }
        if (pairNoLine !== undefined) break;
      }
    }
  }

  // Handle detected pair line (e.g. "Ali ne 75 76 par 50 hazar lagaya" or "Ali 75/76 20k No")
  if (pairNoLine !== undefined && pairYesLine !== undefined) {
    const isNoSide = side === 'NO' || side === 'KHAI';
    const resolvedSide: BetSide = isNoSide ? 'NO' : 'YES';
    const bhav = isNoSide ? pairNoLine : pairYesLine;
    const resolvedKind =
      mentionsLambi ? 'LAMBI' : mentionsFancy ? 'FANCY' : pairNoLine >= 155 ? 'LAMBI' : 'FANCY';
    const matchedFancy = match.fancyMarkets.find(
      (fm) =>
        (fm.noLine === pairNoLine && fm.yesLine === pairYesLine) ||
        (Math.abs(fm.noLine - pairNoLine!) <= 1 && Math.abs(fm.yesLine - pairYesLine!) <= 1)
    );
    const amount = amountCandidates.length > 0 ? Math.max(...amountCandidates) : 0;

    if (amount <= 0) {
      return {
        valid: false,
        partyName,
        role: isUplineMentioned ? 'UPLINE' : undefined,
        amount: 0,
        bhav,
        side: resolvedSide,
        teamCode: 'SESSION',
        marketKind: resolvedKind,
        marketLabel:
          matchedFancy?.titleEn ??
          `${resolvedKind === 'LAMBI' ? 'Lambi' : 'Fancy'} (${pairNoLine}/${pairYesLine})`,
        pairNoLine,
        pairYesLine,
        errorEn: `Detected ${pairNoLine}/${pairYesLine} ${resolvedKind}. Add amount (e.g. Ali ${pairNoLine} ${pairYesLine} 50000 ${resolvedSide}).`,
        errorUr: `${pairNoLine}/${pairYesLine} ${resolvedKind === 'LAMBI' ? 'لمبی' : 'فینسی'} پہچان لی گئی۔ رقم لکھیں (مثلاً Ali ${pairNoLine} ${pairYesLine} 50000)۔`,
      };
    }

    return {
      valid: true,
      partyName,
      role: isUplineMentioned ? 'UPLINE' : undefined,
      amount,
      bhav,
      side: resolvedSide,
      teamCode: 'SESSION',
      marketKind: resolvedKind,
      marketLabel: `${resolvedKind === 'LAMBI' ? 'Lambi' : 'Fancy'} (${pairNoLine}/${pairYesLine})`,
      pairNoLine,
      pairYesLine,
    };
  }

  if (!side) {
    return {
      valid: false,
      partyName,
      role: isUplineMentioned ? 'UPLINE' : undefined,
      amount: 0,
      bhav: 0,
      side: 'LAGAI',
      teamCode: defaultTeamCode ?? match.teamA.code,
      marketKind: mentionsLambi ? 'LAMBI' : mentionsFancy ? 'FANCY' : 'MATCH_ODDS',
      marketLabel: mentionsLambi ? 'Lambi' : mentionsFancy ? 'Fancy Session' : 'Match Odds',
      errorEn: 'Specify side: Lagai, Khai, Yes, or No (or write a pair like 75 76)',
      errorUr: 'سائیڈ لکھیں: Lagai, Khai, Yes, یا No (یا لائن جوڑا جیسے 75 76)',
    };
  }

  // If user typed only party + amount + side (e.g. "Ali:50000 Lagai" or "Usman:25000 Yes"), auto-fill live rate/line!
  if (numericTokens.length === 1) {
    const isSession = side === 'YES' || side === 'NO';
    const liveOdds = match.odds.find((o) => o.teamCode === teamCode) ?? match.odds[0];
    const targetFancy = isSession
      ? (mentionsLambi
          ? match.fancyMarkets.find((fm) => fm.kind === 'LAMBI')
          : mentionsFancy
          ? match.fancyMarkets.find((fm) => fm.kind === 'FANCY')
          : undefined) ?? match.fancyMarkets[0]
      : undefined;
    const autoBhav = isSession
      ? targetFancy
        ? side === 'YES'
          ? targetFancy.yesLine
          : targetFancy.noLine
        : mentionsLambi
        ? 295
        : 49
      : side === 'KHAI'
      ? liveOdds.layRate
      : liveOdds.backRate;
    const resolvedKind = isSession
      ? mentionsLambi
        ? 'LAMBI'
        : mentionsFancy
        ? 'FANCY'
        : (targetFancy?.kind ?? 'FANCY')
      : 'MATCH_ODDS';
    return {
      valid: numericTokens[0] > 0,
      partyName,
      role: isUplineMentioned ? 'UPLINE' : undefined,
      amount: numericTokens[0],
      bhav: autoBhav,
      side,
      teamCode: isSession ? 'SESSION' : teamCode,
      marketKind: resolvedKind,
      marketLabel: isSession
        ? targetFancy?.titleEn ??
          (resolvedKind === 'LAMBI' ? `Lambi (${autoBhav})` : `Fancy (${autoBhav})`)
        : 'Match Odds',
      pairNoLine: targetFancy?.noLine,
      pairYesLine: targetFancy?.yesLine,
    };
  }

  if (numericTokens.length < 1) {
    return {
      valid: false,
      partyName,
      role: isUplineMentioned ? 'UPLINE' : undefined,
      amount: 0,
      bhav: 0,
      side,
      teamCode,
      marketKind:
        side === 'YES' || side === 'NO' ? (mentionsLambi ? 'LAMBI' : 'FANCY') : 'MATCH_ODDS',
      marketLabel:
        side === 'YES' || side === 'NO'
          ? mentionsLambi
            ? 'Lambi'
            : 'Session Fancy'
          : 'Match Odds',
      errorEn: 'Provide Amount (e.g. Ali:10000 0.80 Lagai or Ali 75 76 50000 Yes)',
      errorUr: 'رقم درج کریں (مثلاً Ali:10000 0.80 Lagai یا Ali 75 76 50000)',
    };
  }

  // Heuristic: largest number is Amount, other is Bhav/Line
  let amount = numericTokens[0];
  let bhav = numericTokens[1];
  if (numericTokens[1] > numericTokens[0] && side !== 'YES' && side !== 'NO') {
    amount = numericTokens[1];
    bhav = numericTokens[0];
  } else if (side === 'YES' || side === 'NO') {
    if (numericTokens[1] > numericTokens[0]) {
      amount = numericTokens[1];
      bhav = numericTokens[0];
    }
  }

  const isSession = side === 'YES' || side === 'NO';
  const resolvedKind = isSession
    ? mentionsLambi
      ? 'LAMBI'
      : mentionsFancy
      ? 'FANCY'
      : bhav >= 155
      ? 'LAMBI'
      : 'FANCY'
    : 'MATCH_ODDS';
  return {
    valid: amount > 0 && bhav > 0,
    partyName,
    role: isUplineMentioned ? 'UPLINE' : undefined,
    amount,
    bhav,
    side,
    teamCode: isSession ? 'SESSION' : teamCode,
    marketKind: resolvedKind,
    marketLabel: isSession
      ? resolvedKind === 'LAMBI'
        ? `Lambi (${bhav})`
        : `Fancy Session (${bhav})`
      : 'Match Odds',
  };
}

export function exportEntriesToCSV(
  entries: SheetEntry[],
  matches: MatchFixture[],
  khataRows: PartyKhataRow[],
  lang: Language
) {
  const matchMap = new Map(matches.map((m) => [m.id, m]));
  const header = [
    'Time',
    'Match',
    'Party',
    'Market',
    'Team/Code',
    'Side',
    'Bhav/Line',
    'Amount',
    'Comm %',
    'If Win (Party)',
    'If Loss (Party)',
    'Status',
    'Settled Party Net',
    'Settled Book Gross',
    'Note',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((e) => {
    const match = matchMap.get(e.matchId);
    const impact = calcEntryImpacts(e, match);
    return [
      e.createdAt,
      match ? (lang === 'ur' ? match.titleUr : match.title) : e.matchId,
      e.partyName,
      e.marketLabel,
      e.teamCode,
      e.side,
      formatRate(e.bhav, e.side),
      e.amount,
      e.commissionPct,
      Math.round(impact.partyIfWin),
      Math.round(impact.partyIfLoss),
      e.status,
      impact.settledPartyNet === null ? '' : Math.round(impact.settledPartyNet),
      impact.settledBookGross === null ? '' : Math.round(impact.settledBookGross),
      e.note ?? '',
    ].map(escapeCsv);
  });

  const khataSection = [
    [],
    ['PARTY KHATA SUMMARY'],
    ['Party', 'Entries', 'Volume', 'Comm %', 'Partnership %', 'Gross Book PnL', 'Comm', 'Partner Share', 'Net Lena/Dena'],
    ...khataRows.map((k) =>
      [
        k.partyName,
        k.entriesCount,
        k.totalVolume,
        k.commissionPct,
        k.partnershipPct,
        Math.round(k.grossBookPnL),
        Math.round(k.commissionCredit),
        Math.round(k.partnershipShare),
        Math.round(k.netLenaDena),
      ].map(escapeCsv)
    ),
  ];

  const csvContent =
    '\uFEFF' +
    [header.map(escapeCsv).join(','), ...rows.map((r) => r.join(',')), ...khataSection.map((r) => r.join(','))].join(
      '\r\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.setAttribute('href', url);
  link.setAttribute('download', `MAMAEXCH70_AutoSheet_${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
