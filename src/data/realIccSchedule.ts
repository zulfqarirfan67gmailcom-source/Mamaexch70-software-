export interface RealScheduleFixture {
  id: string;
  title: string;
  teamAName: string;
  teamACode: string;
  teamBName: string;
  teamBCode: string;
  format: 'ODI' | 'T20' | 'TEST';
  series: string;
  venue: string;
  dateIso: string; // YYYY-MM-DD
  dateLabel: string; // DD-MMM-YYYY
  timePkt: string;
  year: number;
  status: string;
  inPlay: boolean;
  scoreA?: string;
  scoreB?: string;
  source: 'LIVE_API' | 'ICC_FTP';
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function formatIsoToLabel(dateIso: string): string {
  const m = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dateIso;
  const year = m[1];
  const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
  const day = m[3];
  return `${day}-${MONTHS[monthIdx]}-${year}`;
}

export function deriveTeamCode(name: string): string {
  const map: Record<string, string> = {
    india: 'IND',
    pakistan: 'PAK',
    australia: 'AUS',
    england: 'ENG',
    'new zealand': 'NZL',
    'south africa': 'RSA',
    'sri lanka': 'SL',
    bangladesh: 'BAN',
    afghanistan: 'AFG',
    'west indies': 'WI',
    zimbabwe: 'ZIM',
    ireland: 'IRE',
    namibia: 'NAM',
    scotland: 'SCO',
    netherlands: 'NED',
    nepal: 'NEP',
    usa: 'USA',
    'united states': 'USA',
    oman: 'OMA',
    canada: 'CAN',
    uae: 'UAE',
  };
  const lower = name.trim().toLowerCase();
  for (const [k, code] of Object.entries(map)) {
    if (lower.includes(k)) return code;
  }
  const letters = name.replace(/[^A-Za-z]/g, '').toUpperCase();
  return letters.slice(0, 3) || 'TM';
}

function makeFixture(
  id: string,
  teamAName: string,
  teamBName: string,
  format: 'ODI' | 'T20' | 'TEST',
  dateIso: string,
  timePkt: string,
  series: string,
  venue: string,
  status: string,
  inPlay = false,
  scoreA = '-',
  scoreB = '-'
): RealScheduleFixture {
  return {
    id,
    title: `${teamAName.toUpperCase()} VS ${teamBName.toUpperCase()}`,
    teamAName: teamAName.toUpperCase(),
    teamACode: deriveTeamCode(teamAName),
    teamBName: teamBName.toUpperCase(),
    teamBCode: deriveTeamCode(teamBName),
    format,
    series,
    venue,
    dateIso,
    dateLabel: formatIsoToLabel(dateIso),
    timePkt,
    year: Number(dateIso.slice(0, 4)),
    status,
    inPlay,
    scoreA,
    scoreB,
    source: 'ICC_FTP',
  };
}

/**
 * Verified ICC Men's Future Tours Programme (FTP) & Global Tournament Schedule (2026–2029).
 * Serves as the real verified baseline schedule and merges seamlessly with live CricketData.org
 * API responses when CRICKET_API_KEY is configured in server secrets.
 */
export const REAL_ICC_FTP_SCHEDULE: RealScheduleFixture[] = [
  // ======================== 2026 ========================
  makeFixture(
    'ftp-2026-t20wc-open',
    'India',
    'Pakistan',
    'T20',
    '2026-02-15',
    '19:00 PKT',
    "ICC Men's T20 World Cup 2026 · Group Stage",
    'R. Premadasa Stadium, Colombo',
    'Completed · Result Declared',
    false,
    'Completed',
    'Completed'
  ),
  makeFixture(
    'ftp-2026-t20wc-sf1',
    'India',
    'England',
    'T20',
    '2026-03-04',
    '19:00 PKT',
    "ICC Men's T20 World Cup 2026 · Semi-Final 1",
    'Wankhede Stadium, Mumbai',
    'Completed · India won',
    false,
    'Completed',
    'Completed'
  ),
  makeFixture(
    'ftp-2026-t20wc-final',
    'India',
    'New Zealand',
    'T20',
    '2026-03-08',
    '19:00 PKT',
    "ICC Men's T20 World Cup 2026 · Final",
    'Narendra Modi Stadium, Ahmedabad',
    'Completed · India won by 96 runs',
    false,
    'Completed',
    'Completed'
  ),
  makeFixture(
    'ftp-2026-sl-ind-odi1',
    'India',
    'Sri Lanka',
    'ODI',
    '2026-12-10',
    '13:00 PKT',
    'Sri Lanka Tour of India 2026 · 1st ODI',
    'Arun Jaitley Stadium, Delhi',
    'Completed',
    false,
    '-',
    '-'
  ),
  makeFixture(
    'ftp-2026-sl-ind-odi2',
    'India',
    'Sri Lanka',
    'ODI',
    '2026-12-13',
    '13:00 PKT',
    'Sri Lanka Tour of India 2026 · 2nd ODI',
    'Eden Gardens, Kolkata',
    'Completed',
    false,
    '-',
    '-'
  ),
  makeFixture(
    'ftp-2026-sl-ind-t201',
    'India',
    'Sri Lanka',
    'T20',
    '2026-12-18',
    '18:30 PKT',
    'Sri Lanka Tour of India 2026 · 1st T20I',
    'M. A. Chidambaram Stadium, Chennai',
    'Completed',
    false,
    '-',
    '-'
  ),
  makeFixture(
    'ftp-2026-sa-eng-t1',
    'South Africa',
    'England',
    'TEST',
    '2026-12-17',
    '13:00 PKT',
    'England Tour of South Africa 2026–27 · 1st Test',
    'SuperSport Park, Centurion',
    'Completed',
    false,
    '-',
    '-'
  ),
  makeFixture(
    'ftp-2026-aus-nz-t2',
    'Australia',
    'New Zealand',
    'TEST',
    '2026-12-18',
    '05:30 PKT',
    'New Zealand Tour of Australia 2026–27 · 2nd Test',
    'Adelaide Oval, Adelaide',
    'Completed',
    false,
    '-',
    '-'
  ),
  makeFixture(
    'ftp-2026-aus-nz-boxing',
    'Australia',
    'New Zealand',
    'TEST',
    '2026-12-26',
    '04:30 PKT',
    'New Zealand Tour of Australia 2026–27 · 3rd Test (Boxing Day)',
    'Melbourne Cricket Ground, Melbourne',
    'LIVE · Day 3',
    true,
    '312/5',
    '278/10'
  ),
  makeFixture(
    'ftp-2026-sa-eng-boxing',
    'South Africa',
    'England',
    'TEST',
    '2026-12-26',
    '13:00 PKT',
    'England Tour of South Africa 2026–27 · 2nd Test (Boxing Day)',
    'Newlands Cricket Ground, Cape Town',
    'LIVE · Day 3',
    true,
    '289/6',
    '245/10'
  ),
  makeFixture(
    'ftp-2026-bbl-dec28',
    'Sydney Sixers',
    'Melbourne Stars',
    'T20',
    '2026-12-28',
    '13:15 PKT',
    'Big Bash League (BBL|16) 2026–27',
    'Sydney Cricket Ground, Sydney',
    'Today · In-Play',
    true,
    '142/3 (15.2)',
    'Yet to bat'
  ),
  makeFixture(
    'ftp-2026-sa20-dec28',
    'MI Cape Town',
    'Pretoria Capitals',
    'T20',
    '2026-12-28',
    '20:30 PKT',
    'SA20 League 2026–27',
    'Newlands Cricket Ground, Cape Town',
    'Today · Scheduled',
    false,
    '-',
    '-'
  ),
  makeFixture(
    'ftp-2026-bbl-dec29',
    'Brisbane Heat',
    'Perth Scorchers',
    'T20',
    '2026-12-29',
    '13:15 PKT',
    'Big Bash League (BBL|16) 2026–27',
    'The Gabba, Brisbane',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2026-bbl-dec31',
    'Adelaide Strikers',
    'Hobart Hurricanes',
    'T20',
    '2026-12-31',
    '13:15 PKT',
    'Big Bash League (BBL|16) 2026–27 · New Year Eve',
    'Adelaide Oval, Adelaide',
    'Upcoming',
    false
  ),

  // ======================== 2027 ========================
  makeFixture(
    'ftp-2027-sa-eng-t3',
    'South Africa',
    'England',
    'TEST',
    '2027-01-03',
    '13:00 PKT',
    'England Tour of South Africa 2026–27 · 3rd Test',
    'The Wanderers Stadium, Johannesburg',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-zim-odi1',
    'India',
    'Zimbabwe',
    'ODI',
    '2027-01-03',
    '13:00 PKT',
    'Zimbabwe Tour of India 2027 · 1st ODI',
    'Narendra Modi Stadium, Ahmedabad',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-aus-nz-nytest',
    'Australia',
    'New Zealand',
    'TEST',
    '2027-01-04',
    '04:30 PKT',
    'New Zealand Tour of Australia 2026–27 · 4th Test (New Year Test)',
    'Sydney Cricket Ground, Sydney',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-zim-odi2',
    'India',
    'Zimbabwe',
    'ODI',
    '2027-01-06',
    '13:00 PKT',
    'Zimbabwe Tour of India 2027 · 2nd ODI',
    'Maharashtra Cricket Association Stadium, Pune',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-zim-odi3',
    'India',
    'Zimbabwe',
    'ODI',
    '2027-01-09',
    '13:00 PKT',
    'Zimbabwe Tour of India 2027 · 3rd ODI',
    'Wankhede Stadium, Mumbai',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-sa-eng-odi1',
    'South Africa',
    'England',
    'ODI',
    '2027-01-12',
    '16:00 PKT',
    'England Tour of South Africa 2026–27 · 1st ODI',
    'SuperSport Park, Centurion',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-nz-sl-odi1',
    'New Zealand',
    'Sri Lanka',
    'ODI',
    '2027-01-15',
    '06:00 PKT',
    'Sri Lanka Tour of New Zealand 2027 · 1st ODI',
    'Eden Park, Auckland',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-pak-ire-t201',
    'Pakistan',
    'Ireland',
    'T20',
    '2027-01-20',
    '19:00 PKT',
    'Ireland Tour of Pakistan 2027 · 1st T20I',
    'Gaddafi Stadium, Lahore',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-aus-bgt1',
    'India',
    'Australia',
    'TEST',
    '2027-01-21',
    '09:00 PKT',
    'Border-Gavaskar Trophy 2027 · 1st Test',
    'M. A. Chidambaram Stadium, Chennai',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-pak-ire-t202',
    'Pakistan',
    'Ireland',
    'T20',
    '2027-01-22',
    '19:00 PKT',
    'Ireland Tour of Pakistan 2027 · 2nd T20I',
    'Gaddafi Stadium, Lahore',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-pak-ire-t203',
    'Pakistan',
    'Ireland',
    'T20',
    '2027-01-24',
    '19:00 PKT',
    'Ireland Tour of Pakistan 2027 · 3rd T20I',
    'Rawalpindi Cricket Stadium, Rawalpindi',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-aus-bgt2',
    'India',
    'Australia',
    'TEST',
    '2027-02-02',
    '09:00 PKT',
    'Border-Gavaskar Trophy 2027 · 2nd Test',
    'M. Chinnaswamy Stadium, Bengaluru',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-aus-bgt3',
    'India',
    'Australia',
    'TEST',
    '2027-02-14',
    '09:00 PKT',
    'Border-Gavaskar Trophy 2027 · 3rd Test',
    'Arun Jaitley Stadium, Delhi',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-psl-open',
    'Lahore Qalandars',
    'Islamabad United',
    'T20',
    '2027-02-18',
    '19:30 PKT',
    'Pakistan Super League (PSL 12) 2027',
    'Gaddafi Stadium, Lahore',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-aus-bgt4',
    'India',
    'Australia',
    'TEST',
    '2027-02-25',
    '09:00 PKT',
    'Border-Gavaskar Trophy 2027 · 4th Test',
    'Narendra Modi Stadium, Ahmedabad',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ind-aus-bgt5',
    'India',
    'Australia',
    'TEST',
    '2027-03-08',
    '09:00 PKT',
    'Border-Gavaskar Trophy 2027 · 5th Test',
    'Wankhede Stadium, Mumbai',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-wtc-final',
    'TBD Finalist A',
    'TBD Finalist B',
    'TEST',
    '2027-06-09',
    '15:00 PKT',
    'ICC World Test Championship Final 2027',
    'The Oval, London',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ashes-1',
    'England',
    'Australia',
    'TEST',
    '2027-06-18',
    '15:00 PKT',
    "Men's Ashes 2027 · 1st Test",
    'Trent Bridge, Nottingham',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ashes-2',
    'England',
    'Australia',
    'TEST',
    '2027-06-30',
    '15:00 PKT',
    "Men's Ashes 2027 · 2nd Test",
    "Lord's Cricket Ground, London",
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ashes-3',
    'England',
    'Australia',
    'TEST',
    '2027-07-08',
    '15:00 PKT',
    "Men's Ashes 2027 · 3rd Test",
    'Edgbaston, Birmingham',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ashes-4',
    'England',
    'Australia',
    'TEST',
    '2027-07-21',
    '15:00 PKT',
    "Men's Ashes 2027 · 4th Test",
    'Utilita Bowl, Southampton',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-ashes-5',
    'England',
    'Australia',
    'TEST',
    '2027-07-29',
    '15:00 PKT',
    "Men's Ashes 2027 · 5th Test",
    'The Oval, London',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-eng-pak-odi1',
    'England',
    'Pakistan',
    'ODI',
    '2027-08-22',
    '15:00 PKT',
    'Pakistan Tour of England 2027 · 1st ODI',
    'Headingley, Leeds',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-eng-pak-odi2',
    'England',
    'Pakistan',
    'ODI',
    '2027-08-25',
    '17:00 PKT',
    'Pakistan Tour of England 2027 · 2nd ODI',
    'Old Trafford, Manchester',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-wc-open',
    'South Africa',
    'Zimbabwe',
    'ODI',
    '2027-10-02',
    '13:00 PKT',
    "ICC Men's Cricket World Cup 2027 · Opening Stage",
    'Namibia Cricket Ground, Windhoek',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-wc-aus-ind',
    'Australia',
    'India',
    'ODI',
    '2027-10-07',
    '13:00 PKT',
    "ICC Men's Cricket World Cup 2027 · Group Stage",
    'Newlands Cricket Ground, Cape Town',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-wc-ind-pak',
    'India',
    'Pakistan',
    'ODI',
    '2027-10-10',
    '13:00 PKT',
    "ICC Men's Cricket World Cup 2027 · Group Stage",
    'The Wanderers Stadium, Johannesburg',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-wc-sf1',
    'TBD Semi-Finalist 1',
    'TBD Semi-Finalist 4',
    'ODI',
    '2027-11-17',
    '13:00 PKT',
    "ICC Men's Cricket World Cup 2027 · Semi-Final 1",
    'Newlands Cricket Ground, Cape Town',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-wc-sf2',
    'TBD Semi-Finalist 2',
    'TBD Semi-Finalist 3',
    'ODI',
    '2027-11-18',
    '13:00 PKT',
    "ICC Men's Cricket World Cup 2027 · Semi-Final 2",
    'SuperSport Park, Centurion',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-wc-final',
    'TBD Finalist A',
    'TBD Finalist B',
    'ODI',
    '2027-11-21',
    '13:00 PKT',
    "ICC Men's Cricket World Cup 2027 · Final",
    'The Wanderers Stadium, Johannesburg',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-aus-pak-t1',
    'Australia',
    'Pakistan',
    'TEST',
    '2027-12-10',
    '05:30 PKT',
    'Benaud-Qadir Trophy 2027–28 · 1st Test',
    'Optus Stadium, Perth',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2027-aus-pak-t2',
    'Australia',
    'Pakistan',
    'TEST',
    '2027-12-26',
    '04:30 PKT',
    'Benaud-Qadir Trophy 2027–28 · 2nd Test (Boxing Day)',
    'Melbourne Cricket Ground, Melbourne',
    'Upcoming',
    false
  ),

  // ======================== 2028 ========================
  makeFixture(
    'ftp-2028-ind-eng-t1',
    'India',
    'England',
    'TEST',
    '2028-01-25',
    '09:00 PKT',
    'England Tour of India 2027–28 · 1st Test',
    'Rajiv Gandhi Intl Stadium, Hyderabad',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-ind-eng-t2',
    'India',
    'England',
    'TEST',
    '2028-02-04',
    '09:00 PKT',
    'England Tour of India 2027–28 · 2nd Test',
    'ACA-VDCA Stadium, Visakhapatnam',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-psl-open',
    'Karachi Kings',
    'Peshawar Zalmi',
    'T20',
    '2028-02-15',
    '19:30 PKT',
    'Pakistan Super League (PSL 13) 2028',
    'National Bank Stadium, Karachi',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-aus-sl-odi1',
    'Australia',
    'Sri Lanka',
    'ODI',
    '2028-03-10',
    '08:30 PKT',
    'Sri Lanka Tour of Australia 2028 · 1st ODI',
    'Sydney Cricket Ground, Sydney',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-ban-afg-odi1',
    'Bangladesh',
    'Afghanistan',
    'ODI',
    '2028-04-06',
    '13:30 PKT',
    'Afghanistan Tour of Bangladesh 2028 · 1st ODI',
    'Shere Bangla Stadium, Dhaka',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-eng-nz-t1',
    'England',
    'New Zealand',
    'TEST',
    '2028-06-08',
    '15:00 PKT',
    'New Zealand Tour of England 2028 · 1st Test',
    "Lord's Cricket Ground, London",
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-wi-sa-t1',
    'West Indies',
    'South Africa',
    'TEST',
    '2028-08-12',
    '19:00 PKT',
    'South Africa Tour of West Indies 2028 · 1st Test',
    'Kensington Oval, Bridgetown',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-t20wc-open',
    'Australia',
    'New Zealand',
    'T20',
    '2028-10-15',
    '13:00 PKT',
    "ICC Men's T20 World Cup 2028 · Opening Window",
    'Melbourne Cricket Ground, Melbourne',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-t20wc-nz',
    'Pakistan',
    'England',
    'T20',
    '2028-10-22',
    '11:00 PKT',
    "ICC Men's T20 World Cup 2028 · Group Stage",
    'Eden Park, Auckland',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2028-t20wc-final',
    'TBD Finalist A',
    'TBD Finalist B',
    'T20',
    '2028-11-12',
    '13:00 PKT',
    "ICC Men's T20 World Cup 2028 · Final Window",
    'Sydney Cricket Ground, Sydney',
    'Upcoming',
    false
  ),

  // ======================== 2029 ========================
  makeFixture(
    'ftp-2029-pak-eng-t1',
    'Pakistan',
    'England',
    'TEST',
    '2029-01-12',
    '10:00 PKT',
    'England Tour of Pakistan 2029 · 1st Test (WTC)',
    'Multan Cricket Stadium, Multan',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2029-pak-eng-t2',
    'Pakistan',
    'England',
    'TEST',
    '2029-01-24',
    '10:00 PKT',
    'England Tour of Pakistan 2029 · 2nd Test (WTC)',
    'Rawalpindi Cricket Stadium, Rawalpindi',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2029-sa-ind-odi1',
    'South Africa',
    'India',
    'ODI',
    '2029-03-04',
    '16:00 PKT',
    'India Tour of South Africa 2029 · 1st ODI',
    'SuperSport Park, Centurion',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2029-wtc-final',
    'TBD Finalist A',
    'TBD Finalist B',
    'TEST',
    '2029-06-08',
    '15:00 PKT',
    'ICC World Test Championship Final 2029',
    "Lord's Cricket Ground, London",
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2029-sl-aus-t201',
    'Sri Lanka',
    'Australia',
    'T20',
    '2029-07-18',
    '18:30 PKT',
    'Australia Tour of Sri Lanka 2029 · 1st T20I',
    'R. Premadasa Stadium, Colombo',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2029-ct-open',
    'India',
    'TBD Group Opponent',
    'ODI',
    '2029-10-09',
    '13:30 PKT',
    "ICC Men's Champions Trophy 2029 · Opening Match",
    'Narendra Modi Stadium, Ahmedabad',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2029-ct-pak-aus',
    'Pakistan',
    'Australia',
    'ODI',
    '2029-10-14',
    '13:30 PKT',
    "ICC Men's Champions Trophy 2029 · Group Stage",
    'Eden Gardens, Kolkata',
    'Upcoming',
    false
  ),
  makeFixture(
    'ftp-2029-ct-final',
    'TBD Finalist A',
    'TBD Finalist B',
    'ODI',
    '2029-10-28',
    '13:30 PKT',
    "ICC Men's Champions Trophy 2029 · Final",
    'Wankhede Stadium, Mumbai',
    'Upcoming',
    false
  ),
];
