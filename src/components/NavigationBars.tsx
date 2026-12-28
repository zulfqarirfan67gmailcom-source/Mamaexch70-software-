import { FilterTab, Language, Sport } from '../types/exchange';
import { getTranslations } from '../i18n/translations';

interface NavigationBarsProps {
  activeSport: Sport;
  onSelectSport: (sport: Sport) => void;
  activeFilter: FilterTab;
  onSelectFilter: (filter: FilterTab) => void;
  onPlayNow: () => void;
  lang: Language;
  sportCounts: Record<Sport, number>;
}

const SPORTS: Sport[] = ['Cricket', 'Football', 'Tennis'];
const FILTERS: FilterTab[] = ['ALL', 'ODI', 'T20', 'TEST', 'In-Play', 'BALL IN PLAY'];

export function NavigationBars({
  activeSport,
  onSelectSport,
  activeFilter,
  onSelectFilter,
  onPlayNow,
  lang,
  sportCounts,
}: NavigationBarsProps) {
  const t = getTranslations(lang);

  return (
    <div className="no-print">
      {/* Dark blue sport bar */}
      <nav aria-label="Sports navigation" className="bg-[#0A2E57] border-b border-[#061D38]">
        <div className="flex w-full items-center justify-between gap-3 overflow-x-auto px-3 sm:px-4 sheet-scroll">
          <div className="flex items-center gap-0.5">
            {SPORTS.map((sport) => {
              const active = activeSport === sport;
              return (
                <button
                  key={sport}
                  type="button"
                  onClick={() => onSelectSport(sport)}
                  className={`cursor-pointer whitespace-nowrap shrink-0 border-b-2 px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-300 ${
                    active
                      ? 'border-[#FDE047] bg-[#061D38] text-[#FDE047]'
                      : 'border-transparent text-sky-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{t.sports[sport]}</span>
                  <span className="ml-1.5 font-mono text-xs text-slate-400 tabular-nums">
                    ({sportCounts[sport]})
                  </span>
                </button>
              );
            })}
          </div>
          <div className="hidden whitespace-nowrap text-xs font-medium text-slate-300 md:block">
            {t.demoCreditsTag}
          </div>
        </div>
      </nav>

      {/* Blue filter banner + red PLAY NOW button */}
      <div className="filter-banner-gradient border-b border-[#084c87]">
        <div className="flex w-full items-center justify-between gap-3 px-3 py-1.5 sm:px-4">
          <div
            role="tablist"
            aria-label="Match format filters"
            className="flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5 sheet-scroll"
          >
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onSelectFilter(filter)}
                  className={`cursor-pointer whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047] ${
                    active
                      ? 'bg-[#FDE047] text-[#082f49] shadow-xs'
                      : 'bg-[#084478]/65 text-white hover:bg-[#084478]'
                  }`}
                >
                  {t.filters[filter]}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onPlayNow}
            className="cursor-pointer whitespace-nowrap shrink-0 rounded bg-[#DC2626] px-4 py-2 text-xs font-extrabold tracking-wide text-white shadow-xs transition-colors hover:bg-[#B91C1C] active:bg-[#991B1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-5"
          >
            {t.playNow}
          </button>
        </div>
      </div>
    </div>
  );
}
