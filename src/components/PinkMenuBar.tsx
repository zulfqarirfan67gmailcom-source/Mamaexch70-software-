import { DesktopMenuSection, Language } from '../types/exchange';
import { PWAInstallButton } from './PWAInstallButton';

interface PinkMenuBarProps {
  activeSection: DesktopMenuSection;
  lang: Language;
  lastSavedAt: string;
  onChangeLang: (lang: Language) => void;
  onSaveData: () => void;
  onOpenNewMatch: () => void;
  onOpenAddClient: () => void;
  onOpenDeclareSession: () => void;
  onOpenDeclareMatch: () => void;
  onOpenPreviousMatches: () => void;
  onSelectSection: (section: DesktopMenuSection) => void;
  onPrint: () => void;
  onExportCsv: () => void;
}

export function PinkMenuBar({
  activeSection,
  lang,
  lastSavedAt,
  onChangeLang,
  onSaveData,
  onOpenNewMatch,
  onOpenAddClient,
  onOpenDeclareSession,
  onOpenDeclareMatch,
  onOpenPreviousMatches,
  onSelectSection,
  onPrint,
  onExportCsv,
}: PinkMenuBarProps) {
  const isUr = lang === 'ur';

  return (
    <header className="no-print sticky top-0 z-30 w-full select-none">
      {/* Classic Light Pink/Purple Title Bar with ONLY SPORTS tab & PWA Install button */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4a1243] px-2.5 py-1 text-white"
        style={{ background: 'linear-gradient(180deg, #a63d86 0%, #7c2467 55%, #5c194f 100%)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display brand-logo-shadow text-lg sm:text-xl font-extrabold italic leading-none tracking-[0.03em] text-[#fde047]">
            MAMAEXCH70
          </span>
          <span className="text-xs font-bold tracking-wide text-pink-100">
            {isUr
              ? '— میچ بک (بکی) ڈیسک ٹاپ سافٹ ویئر v2.5'
              : '— Match Book (Bookie) Software v2.5'}
          </span>
          {/* ONLY SPORTS tab (no CRASH, no LOTTERY, no OUR CASINO) */}
          <span className="border border-[#fde047] bg-[#46103d] px-2 py-0.5 text-[10px] font-black tracking-wider text-[#fde047]">
            SPORTS
          </span>
          <span className="hidden text-[10px] text-pink-200 md:inline">
            [{isUr ? 'آخری محفوظ' : 'Saved'}: {lastSavedAt}]
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <PWAInstallButton lang={lang} />
          <button
            type="button"
            onClick={onPrint}
            className="win-btn-classic px-2 py-0.5 text-[10px]"
          >
            {isUr ? 'پرنٹ' : 'Print'}
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="win-btn-classic px-2 py-0.5 text-[10px]"
          >
            CSV
          </button>
          <div className="flex items-center border border-[#fde047]/70 bg-[#46103d] text-[10px] font-bold">
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`cursor-pointer px-1.5 py-0.5 ${
                lang === 'en' ? 'bg-[#fde047] text-black' : 'text-pink-100 hover:bg-[#6a1c5b]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('ur')}
              className={`cursor-pointer px-1.5 py-0.5 ${
                lang === 'ur' ? 'bg-[#fde047] text-black' : 'text-pink-100 hover:bg-[#6a1c5b]'
              }`}
            >
              اردو
            </button>
          </div>
        </div>
      </div>

      {/* Top PINK / Purple Desktop Menu Bar (All 12 Requested Commands) */}
      <nav aria-label="Software Menu Bar" className="win-menubar w-full overflow-x-auto sheet-scroll px-1.5 py-1">
        <div className="flex min-w-max items-center gap-1">
          <button type="button" onClick={onSaveData} className="win-btn-yellow px-2.5 py-1 text-[11px] whitespace-nowrap">
            {isUr ? 'محفوظ کریں (Save)' : 'Save Data'}
          </button>
          <button type="button" onClick={onOpenNewMatch} className="win-menu-btn">
            {isUr ? 'نیا میچ' : 'New Match'}
          </button>
          <button type="button" onClick={onOpenAddClient} className="win-menu-btn">
            {isUr ? 'نیا کلائنٹ' : 'ADD Client'}
          </button>
          <button type="button" onClick={onOpenDeclareSession} className="win-menu-btn">
            {isUr ? 'سیشن ڈکلیئر' : 'Declare Session'}
          </button>
          <button type="button" onClick={onOpenDeclareMatch} className="win-menu-btn">
            {isUr ? 'میچ ڈکلیئر' : 'Declare Match'}
          </button>

          <span className="mx-0.5 h-5 w-px bg-pink-200/60" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onSelectSection('MATCH_STATUS')}
            className={`win-menu-btn ${activeSection === 'MATCH_STATUS' ? 'win-menu-btn-active' : ''}`}
          >
            {isUr ? 'میچ سٹیٹس' : 'Match Status'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('CLIENT_ENTRIES')}
            className={`win-menu-btn ${activeSection === 'CLIENT_ENTRIES' ? 'win-menu-btn-active' : ''}`}
          >
            {isUr ? 'کلائنٹ انٹریز' : 'Client Entries'}
          </button>
          <button type="button" onClick={onOpenPreviousMatches} className="win-menu-btn">
            {isUr ? 'پچھلے میچز' : 'Previous Match'}
          </button>

          <span className="mx-0.5 h-5 w-px bg-pink-200/60" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onSelectSection('ALL_HISAB')}
            className={`win-menu-btn ${activeSection === 'ALL_HISAB' ? 'win-menu-btn-active' : ''}`}
          >
            {isUr ? 'آل حساب' : 'ALL Hisab'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('BOOK_HISAB')}
            className={`win-menu-btn ${activeSection === 'BOOK_HISAB' ? 'win-menu-btn-active' : ''}`}
          >
            {isUr ? 'بک حساب' : 'Book Hisab'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('PAYMENT')}
            className={`win-menu-btn ${activeSection === 'PAYMENT' ? 'win-menu-btn-active' : ''}`}
          >
            {isUr ? 'پیمنٹ' : 'Payment'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('MASTER')}
            className={`win-menu-btn ${activeSection === 'MASTER' ? 'win-menu-btn-active' : ''}`}
          >
            {isUr ? 'ماسٹر / IDs' : 'Master'}
          </button>
        </div>
      </nav>
    </header>
  );
}
