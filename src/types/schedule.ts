import { MatchFixture } from './exchange';
import { RealScheduleFixture } from '../data/realIccSchedule';

export type { RealScheduleFixture };

export interface RealScheduleResponse {
  configured: boolean;
  provider: string;
  sourceMode: 'LIVE_API_AND_ICC_FTP' | 'ICC_FTP_ONLY';
  liveApiCount: number;
  updatedAt: string;
  todayIso: string;
  message?: string;
  total: number;
  counts: {
    all: number;
    today: number;
    upcoming: number;
    past: number;
    byYear: Record<string, number>;
  };
  matches: RealScheduleFixture[];
}

export function realFixtureToMatchFixture(item: RealScheduleFixture): MatchFixture {
  const isTest = item.format === 'TEST';
  const isT20 = item.format === 'T20';
  const backA = isTest ? 0.85 : isT20 ? 0.90 : 0.82;
  const layA = Number((backA + 0.02).toFixed(2));
  const backB = Number((1 / Math.max(0.25, backA)).toFixed(2));
  const layB = Number((backB + 0.03).toFixed(2));

  return {
    id: item.id,
    sport: 'Cricket',
    format: item.format,
    title: item.title,
    titleUr: item.title,
    series: item.series,
    seriesUr: item.series,
    venue: item.venue,
    dateLabel: item.dateLabel,
    inPlay: item.inPlay,
    ballInPlay: item.inPlay,
    teamA: {
      code: item.teamACode,
      name: item.teamAName,
      nameUr: item.teamAName,
    },
    teamB: {
      code: item.teamBCode,
      name: item.teamBName,
      nameUr: item.teamBName,
    },
    statusText: `${item.status} · ${item.timePkt}`,
    statusTextUr: `${item.status} · ${item.timePkt}`,
    score: {
      runs: item.inPlay ? 142 : 0,
      wickets: item.inPlay ? 3 : 0,
      overs: item.inPlay ? 15 : 0,
      balls: item.inPlay ? 2 : 0,
      battingTeam: 'A',
      runRateLabel: item.inPlay ? 'CRR 6.20' : item.timePkt,
      partnership: item.inPlay ? '38 (24)' : '-',
      displayA: item.scoreA && item.scoreA !== '-' ? item.scoreA : item.inPlay ? 'Live' : 'Scheduled',
      displayB: item.scoreB && item.scoreB !== '-' ? item.scoreB : 'Yet to bat',
    },
    odds: [
      {
        teamCode: item.teamACode,
        teamName: item.teamAName,
        teamNameUr: item.teamAName,
        backRate: backA,
        backSize: 100000,
        layRate: layA,
        laySize: 80000,
      },
      {
        teamCode: item.teamBCode,
        teamName: item.teamBName,
        teamNameUr: item.teamBName,
        backRate: backB,
        backSize: 80000,
        layRate: layB,
        laySize: 60000,
      },
    ],
    fancyMarkets: [
      {
        id: `${item.id}-fm-sess`,
        kind: 'FANCY',
        titleEn: isTest ? `1st Session (${item.teamACode})` : `15 Over Session (${item.teamACode})`,
        titleUr: isTest ? `پہلا سیشن (${item.teamACode})` : `15 اوور سیشن (${item.teamACode})`,
        noLine: isTest ? 75 : isT20 ? 118 : 75,
        noRate: 100,
        yesLine: isTest ? 76 : isT20 ? 119 : 76,
        yesRate: 100,
        settledResult: null,
      },
      {
        id: `${item.id}-fm-lambi`,
        kind: 'LAMBI',
        titleEn: isTest
          ? `1st Innings Lambi (${item.teamACode})`
          : isT20
          ? `20 Over Lambi (${item.teamACode})`
          : `50 Over Lambi (${item.teamACode})`,
        titleUr: isTest
          ? `پہلی اننگ لمبی (${item.teamACode})`
          : isT20
          ? `20 اوور لمبی (${item.teamACode})`
          : `50 اوور لمبی (${item.teamACode})`,
        noLine: isTest ? 320 : isT20 ? 172 : 285,
        noRate: 100,
        yesLine: isTest ? 322 : isT20 ? 174 : 287,
        yesRate: 100,
        settledResult: null,
      },
    ],
    ballFeed: [],
    settledWinner: null,
  };
}
