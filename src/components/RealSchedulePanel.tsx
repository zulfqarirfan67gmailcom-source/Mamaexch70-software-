import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, RefreshCw, Search } from 'lucide-react';
import { Language } from '../types/exchange';
import { RealScheduleFixture, RealScheduleResponse } from '../types/schedule';

interface RealSchedulePanelProps {
  lang: Language;
  activeMatchId: string;
  onOpenRealFixture: (fixture: RealScheduleFixture) => void;
  maxHeightClass?: string;
}

type YearFilter = 'ALL' | '2026' | '2027' | '2028' | '2029';
type FormatFilter = 'ALL' | 'ODI' | 'T20' | 'TEST';
type BucketFilter = 'ALL' | 'TODAY' | 'UPCOMING' | 'PAST';

export function RealSchedulePanel({
  lang,
  activeMatchId,
  onOpenRealFixture,
  maxHeightClass = 'max-h-[460px]',
}: RealSchedulePanelProps) {
  const isUr = lang === 'ur';
  const [yearFilter, setYearFilter] = useState<YearFilter>('ALL');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('ALL');
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<RealScheduleResponse | null>(null);

  const fetchSchedule = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('year', yearFilter);
        params.set('format', formatFilter);
        params.set('bucket', bucketFilter);
        if (dateFilter) params.set('date', dateFilter);
        if (search.trim()) params.set('search', search.trim());
        if (forceRefresh) params.set('refresh', '1');

        const res = await fetch(`/api/cricket-schedule?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as RealScheduleResponse;
        setData(payload);
      } catch {
        setError(
          isUr
            ? 'شیڈیول لوڈ کرنے میں مسئلہ آیا۔ براہ کرم انٹرنیٹ یا سرور چیک کریں۔'
            : 'Unable to reach live schedule server. Cached offline copy will be used if available.'
        );
      } finally {
        setLoading(false);
      }
    },
    [yearFilter, formatFilter, bucketFilter, dateFilter, search, isUr]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchSchedule(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchSchedule]);

  // Group fixtures date-wise for clean chronological reading
  const groupedByDate = useMemo(() => {
    const list = data?.matches ?? [];
    const groups: Array<{ dateIso: string; dateLabel: string; items: RealScheduleFixture[] }> = [];
    const map = new Map<string, RealScheduleFixture[]>();

    for (const item of list) {
      const existing = map.get(item.dateIso);
      if (existing) {
        existing.push(item);
      } else {
        const arr = [item];
        map.set(item.dateIso, arr);
        groups.push({ dateIso: item.dateIso, dateLabel: item.dateLabel, items: arr });
      }
    }
    return groups;
  }, [data]);

  const counts = data?.counts;

  return (
    <div className="space-y-1.5 text-xs">
      {/* Status & Refresh Strip */}
      <div className="win-bevel flex flex-wrap items-center justify-between gap-2 px-2 py-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="border border-[#591c51] bg-[#fde047] px-1.5 py-0.5 text-[10px] font-black text-black">
            {data?.sourceMode === 'LIVE_API_AND_ICC_FTP'
              ? `LIVE API (${data.liveApiCount}) + ICC FTP 2026–2029`
              : 'VERIFIED ICC FTP 2026–2029'}
          </span>
          <span className="text-[11px] font-bold text-[#4a1243]">
            {loading
              ? isUr
                ? 'لوڈ ہو رہا ہے...'
                : 'Loading real schedule...'
              : `${data?.matches.length ?? 0} / ${data?.total ?? 0} ${isUr ? 'میچز' : 'real matches'}`}
          </span>
          {data?.message && (
            <span className="hidden text-[10px] text-slate-700 xl:inline">
              {data.message}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => fetchSchedule(true)}
          disabled={loading}
          className="win-btn-yellow inline-flex items-center gap-1 px-2 py-0.5 text-[10px]"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          <span>{isUr ? 'ریفریش لائیو' : 'Refresh Live'}</span>
        </button>
      </div>

      {/* Filters Row: Bucket + Year + Format + Date + Search */}
      <div className="win-bevel flex flex-wrap items-center gap-1.5 p-1.5">
        {/* Bucket tabs: ALL | Today | Upcoming | Past */}
        <div className="flex flex-wrap items-center gap-0.5">
          {(
            [
              { id: 'ALL', label: `ALL (${counts?.all ?? 0})` },
              { id: 'TODAY', label: `${isUr ? 'آج' : 'Today'} (${counts?.today ?? 0})` },
              { id: 'UPCOMING', label: `${isUr ? 'آنے والے' : 'Upcoming'} (${counts?.upcoming ?? 0})` },
              { id: 'PAST', label: `${isUr ? 'پچھلے' : 'Past'} (${counts?.past ?? 0})` },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBucketFilter(b.id)}
              className={`win-menu-btn px-2 py-0.5 text-[10px] ${
                bucketFilter === b.id ? 'win-menu-btn-active' : ''
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <span className="hidden h-4 w-px bg-[#a36398] sm:inline-block" aria-hidden="true" />

        {/* Year filter: 2026 - 2029 */}
        <div className="flex flex-wrap items-center gap-0.5" dir="ltr">
          {(['ALL', '2026', '2027', '2028', '2029'] as YearFilter[]).map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setYearFilter(yr)}
              className={`win-menu-btn px-1.5 py-0.5 font-mono text-[10px] ${
                yearFilter === yr ? 'win-menu-btn-active' : ''
              }`}
            >
              {yr === 'ALL' ? 'All Yrs' : yr}
              {yr !== 'ALL' && counts?.byYear[yr] !== undefined ? ` (${counts.byYear[yr]})` : ''}
            </button>
          ))}
        </div>

        <span className="hidden h-4 w-px bg-[#a36398] sm:inline-block" aria-hidden="true" />

        {/* Format filter */}
        <div className="flex items-center gap-0.5" dir="ltr">
          {(['ALL', 'ODI', 'T20', 'TEST'] as FormatFilter[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormatFilter(fmt)}
              className={`win-menu-btn px-1.5 py-0.5 text-[10px] ${
                formatFilter === fmt ? 'win-menu-btn-active' : ''
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>

        {/* Date Picker Filter */}
        <div className="flex items-center gap-1" dir="ltr">
          <Calendar className="h-3.5 w-3.5 text-[#5c194f]" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            min="2026-01-01"
            max="2029-12-31"
            className="win-input py-0.5 font-mono text-[10px]"
            aria-label="Filter by date"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="win-btn-classic px-1.5 py-0.5 text-[10px]"
            >
              ×
            </button>
          )}
        </div>

        {/* Fast Team / Series / Venue Search */}
        <div className="relative flex flex-1 min-w-[160px] items-center">
          <Search className="pointer-events-none absolute left-2 h-3 w-3 text-[#6b215f]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isUr ? 'ٹیم، سیریز یا گراؤنڈ تلاش کریں...' : 'Search team, series, venue...'}
            className="win-input w-full py-0.5 pl-6 text-[11px] font-bold"
          />
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="border border-red-700 bg-red-100 px-3 py-2 text-[11px] font-bold text-red-900">
          {error}
        </div>
      )}

      {/* Date-Wise White Classic Desktop Table */}
      <div className={`${maxHeightClass} overflow-auto sheet-scroll bg-white win-inset`}>
        <table className="win-table min-w-[760px]">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-8 text-center">#</th>
              <th className="w-24 text-center">Date / PKT</th>
              <th className="w-14 text-center">Fmt</th>
              <th className="text-start">Teams (Match)</th>
              <th className="text-start">Series & Venue</th>
              <th className="w-36 text-center">Status / Source</th>
              <th className="w-20 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {!loading && groupedByDate.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs font-bold text-slate-600">
                  {isUr
                    ? 'اس فلٹر کے مطابق کوئی میچ نہیں ملا۔ فلٹر صاف کریں۔'
                    : 'No real fixtures match these filters. Try clearing date or team search.'}
                </td>
              </tr>
            ) : (
              groupedByDate.map((group) => (
                <Fragment key={group.dateIso}>
                  {/* Date-wise Separator Row */}
                  <tr className="bg-[#f3d4e8]">
                    <td colSpan={7} className="px-2 py-1 text-[11px] font-black text-[#4a1243]">
                      <div className="flex items-center justify-between" dir="ltr">
                        <span>
                          {group.dateLabel} ({group.dateIso})
                          {data?.todayIso === group.dateIso && (
                            <span className="ml-2 border border-[#7c2467] bg-[#fde047] px-1.5 py-0.5 text-[9px] font-black text-black">
                              TODAY
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-[10px]">
                          {group.items.length} {group.items.length === 1 ? 'match' : 'matches'}
                        </span>
                      </div>
                    </td>
                  </tr>

                  {group.items.map((item, idx) => {
                    const isActive = item.id === activeMatchId;
                    return (
                      <tr
                        key={item.id}
                        className={
                          isActive
                            ? 'bg-yellow-200 font-bold'
                            : idx % 2 === 1
                            ? 'bg-[#fdf2f8] hover:bg-yellow-100'
                            : 'bg-white hover:bg-yellow-100'
                        }
                      >
                        <td className="text-center font-mono text-[10px]">{idx + 1}</td>
                        <td className="text-center font-mono text-[10px]" dir="ltr">
                          <div className="font-bold text-black">{item.dateLabel}</div>
                          <div className="text-slate-600">{item.timePkt}</div>
                        </td>
                        <td className="text-center">
                          <span
                            className={`inline-block border px-1.5 py-0.5 text-[9px] font-black ${
                              item.format === 'TEST'
                                ? 'border-purple-800 bg-purple-100 text-purple-950'
                                : item.format === 'ODI'
                                ? 'border-sky-700 bg-sky-100 text-sky-950'
                                : 'border-emerald-700 bg-emerald-100 text-emerald-950'
                            }`}
                          >
                            {item.format}
                          </span>
                        </td>
                        <td className="font-extrabold text-black">
                          <div>{item.title}</div>
                          {(item.scoreA && item.scoreA !== '-') || (item.scoreB && item.scoreB !== '-') ? (
                            <div className="font-mono text-[10px] font-bold text-[#6b215f]" dir="ltr">
                              {item.teamACode}: {item.scoreA || '-'} · {item.teamBCode}: {item.scoreB || '-'}
                            </div>
                          ) : null}
                        </td>
                        <td className="text-[11px]">
                          <div className="font-bold text-[#3d0f36]">{item.series}</div>
                          <div className="text-[10px] text-slate-700">{item.venue}</div>
                        </td>
                        <td className="text-center">
                          <div
                            className={`text-[10px] font-black ${
                              item.inPlay ? 'text-[#be123c]' : 'text-[#5c194f]'
                            }`}
                          >
                            {item.status}
                          </div>
                          <span
                            className={`mt-0.5 inline-block px-1 py-0.5 font-mono text-[9px] font-black ${
                              item.source === 'LIVE_API'
                                ? 'bg-emerald-700 text-white'
                                : 'bg-[#6b215f] text-[#fde047]'
                            }`}
                          >
                            {item.source === 'LIVE_API' ? 'LIVE API' : 'ICC FTP'}
                          </span>
                        </td>
                        <td className="text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenRealFixture(item)}
                            className="win-btn-yellow px-2 py-0.5 text-[10px]"
                          >
                            {isUr ? 'اوپن بک' : 'Open Book'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
