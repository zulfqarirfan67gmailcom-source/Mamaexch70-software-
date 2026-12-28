export type Language = 'en' | 'ur';

export type Sport = 'Cricket' | 'Football' | 'Tennis';

export type MatchFormat = 'ODI' | 'T20' | 'TEST' | 'Football' | 'Tennis';

export type FilterTab = 'ALL' | 'ODI' | 'T20' | 'TEST' | 'In-Play' | 'BALL IN PLAY';

export type BetSide = 'LAGAI' | 'KHAI' | 'YES' | 'NO';

export type EntryStatus = 'OPEN' | 'WON' | 'LOST';

export type AccountRole = 'CUSTOMER' | 'BIG_CLIENT' | 'UPLINE';

export type ClientIdRole = 'CUSTOMER' | 'AGENT' | 'UPLINE';

export interface ClientIdRecord {
  id: string;
  code: string;
  name: string;
  username: string;
  passcode: string;
  role: ClientIdRole;
  creditLimit: number; // 0 = unlimited
  commissionPct: number;
  partnershipPct: number;
  active: boolean;
  createdAt: string;
  notes?: string;
}

export type SheetViewTab =
  | 'ALL_SHEET'
  | 'MATCH_SHEET'
  | 'SMALL_CLIENT_SHEET'
  | 'BIG_CLIENT_SHEET'
  | 'PARTY_KHATA'
  | 'UPLINE_ACCOUNT'
  | 'ID_MANAGER';

export type DesktopMenuSection =
  | 'CLIENT_ENTRIES'
  | 'MATCH_STATUS'
  | 'ALL_HISAB'
  | 'BOOK_HISAB'
  | 'PAYMENT'
  | 'MASTER';

export interface PaymentRecord {
  id: string;
  partyName: string;
  type: 'RECEIVED' | 'PAID';
  amount: number;
  date: string;
  note?: string;
  createdAt: string;
}

export type MarketKind = 'MATCH_ODDS' | 'LAMBI' | 'FANCY';

export interface BallEvent {
  id: string;
  overLabel: string;
  outcome: '0' | '1' | '2' | '3' | '4' | '6' | 'W' | 'Wd' | 'Nb';
  runsAdded: number;
  isWicket: boolean;
  isExtra: boolean;
  commentaryEn: string;
  commentaryUr: string;
  timestamp: string;
}

export interface FancyMarket {
  id: string;
  kind: 'LAMBI' | 'FANCY';
  titleEn: string;
  titleUr: string;
  noLine: number;
  noRate: number;
  yesLine: number;
  yesRate: number;
  currentValue?: number;
  settledResult?: 'YES' | 'NO' | null;
}

export interface MatchOddsLine {
  teamCode: string;
  teamName: string;
  teamNameUr: string;
  backRate: number;
  backSize: number;
  layRate: number;
  laySize: number;
}

export interface MatchFixture {
  id: string;
  sport: Sport;
  format: MatchFormat;
  title: string;
  titleUr: string;
  series: string;
  seriesUr: string;
  venue: string;
  dateLabel: string;
  timePkt?: string;
  scheduleDateIso?: string; // YYYY-MM-DD for sorting
  scheduleBucket?: 'TODAY' | 'TOMORROW' | 'WEEK';
  resultText?: string;
  inPlay: boolean;
  ballInPlay: boolean;
  teamA: {
    code: string;
    name: string;
    nameUr: string;
  };
  teamB: {
    code: string;
    name: string;
    nameUr: string;
  };
  statusText: string;
  statusTextUr: string;
  score: {
    runs: number;
    wickets: number;
    overs: number;
    balls: number;
    target?: number;
    battingTeam: 'A' | 'B';
    runRateLabel: string;
    partnership: string;
    displayA: string;
    displayB: string;
  };
  odds: [MatchOddsLine, MatchOddsLine];
  fancyMarkets: FancyMarket[];
  ballFeed: BallEvent[];
  settledWinner: 'A' | 'B' | null;
}

export interface SheetEntry {
  id: string;
  matchId: string;
  partyName: string;
  role?: AccountRole; // defaults to 'CUSTOMER' for backward compatibility
  marketKind: MarketKind;
  marketLabel: string;
  teamCode: string; // teamA.code, teamB.code, or 'SESSION'
  side: BetSide;
  bhav: number; // decimal odds (e.g., 0.80) for Lagai/Khai, or line (e.g., 49) for Yes/No
  sessionRate?: number; // rate % e.g., 100 (even money)
  amount: number;
  commissionPct: number;
  note?: string;
  status: EntryStatus;
  createdAt: string;
}

export interface PartyProfile {
  id: string;
  name: string;
  role?: AccountRole;
  commissionPct: number;
  partnershipPct: number;
}

export interface UplineSettings {
  name: string;
  commissionPct: number;
  partnershipPct: number;
}

export interface UplineSummary {
  entries: SheetEntry[];
  totalVolume: number;
  openCount: number;
  // From our perspective vs Upline (what we played WITH Upline)
  uplineBookTeamA: number;
  uplineBookTeamB: number;
  customerBookTeamA: number;
  customerBookTeamB: number;
  selfNetTeamA: number;
  selfNetTeamB: number;
  uplineSettledGross: number;
  customerSettledGross: number;
  commissionAmount: number;
  partnershipShare: number;
  // Net settlement with Upline (+ LENA from Upline, - DENA to Upline)
  netLenaDena: number;
}

export interface ParsedQuickEntry {
  valid: boolean;
  partyName: string;
  role?: AccountRole;
  amount: number;
  bhav: number;
  side: BetSide;
  teamCode: string;
  marketKind: MarketKind;
  marketLabel: string;
  pairNoLine?: number;
  pairYesLine?: number;
  errorEn?: string;
  errorUr?: string;
}

export interface EntryImpact {
  // From Party perspective
  partyIfWin: number;
  partyIfLoss: number;
  // From Book (Sheet Owner) perspective
  bookTeamA: number;
  bookTeamB: number;
  commissionAmount: number;
  settledPartyNet: number | null;
  settledBookGross: number | null;
}

export interface MatchBookSummary {
  bookTeamA: number;
  bookTeamB: number;
  totalVolume: number;
  totalCommission: number;
  openCount: number;
  settledCount: number;
  exposure: number;
  settledBookNet: number;
  sessionVolume: number;
  sessionOpenBook: number;
}

export interface PartyKhataRow {
  partyId: string;
  partyName: string;
  entriesCount: number;
  openCount: number;
  totalVolume: number;
  commissionPct: number;
  partnershipPct: number;
  grossBookPnL: number; // positive => House won (LENA from party), negative => House lost (DENA to party)
  commissionCredit: number; // commission earned on volume
  netBeforePartnership: number; // positive => LENA, negative => DENA
  partnershipShare: number;
  netLenaDena: number; // final balance from Sheet Owner's perspective (+ LENA, - DENA)
}
