import { Language } from '../types/exchange';
import { getTranslations } from '../i18n/translations';
import { formatCredits } from '../utils/calculations';

interface HeaderProps {
  balance: number;
  exposure: number;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onBrandClick: () => void;
}

export function Header({ balance, exposure, lang, onChangeLang, onBrandClick }: HeaderProps) {
  const t = getTranslations(lang);

  return (
    <header className="no-print sky-header-gradient border-b border-[#0369a1] text-white shadow-sm">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-3 py-2 sm:flex-nowrap sm:px-4">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={onBrandClick}
          className="cursor-pointer whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded"
          aria-label="MAMAEXCH70 Home"
        >
          <span className="font-display brand-logo-shadow text-[28px] sm:text-[34px] font-extrabold italic leading-none tracking-[0.03em] text-[#FDE047]">
            MAMAEXCH70
          </span>
        </button>

        {/* Zone 2: Balance & Exp Readout + Language Toggle */}
        <div className="flex flex-wrap items-center justify-end gap-3 sm:flex-nowrap sm:gap-4">
          <div
            className="flex items-center divide-x divide-white/25 rounded-md bg-[#082f49]/80 px-3 py-1.5"
            dir="ltr"
          >
            <div className="pr-3 text-right">
              <div className="text-[10px] font-semibold uppercase leading-tight text-sky-200 whitespace-nowrap">
                {t.balance}
              </div>
              <div className="font-mono text-sm sm:text-[15px] font-bold leading-tight text-white tabular-nums whitespace-nowrap">
                {formatCredits(balance)}
              </div>
            </div>
            <div className="pl-3 text-right">
              <div className="text-[10px] font-semibold uppercase leading-tight text-sky-200 whitespace-nowrap">
                {lang === 'ur' ? 'ایکسپوژر' : 'Exp'}
              </div>
              <div className="font-mono text-sm sm:text-[15px] font-bold leading-tight text-[#FDE047] tabular-nums whitespace-nowrap">
                {formatCredits(exposure)}
              </div>
            </div>
          </div>

          <div
            role="group"
            aria-label="Language switch"
            className="flex shrink-0 items-center rounded-md bg-[#064e7d]/80 p-0.5 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5FF29] ${
                lang === 'en'
                  ? 'bg-[#E5FF29] text-[#0F172A]'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('ur')}
              className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5FF29] ${
                lang === 'ur'
                  ? 'bg-[#E5FF29] text-[#0F172A]'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              اردو
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
