import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { Language } from '../types/exchange';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: Language;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const isUr = lang === 'ur';

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={async () => {
          if (isInstallable) {
            await install();
          } else {
            setShowGuide(true);
          }
        }}
        className="win-btn-yellow inline-flex items-center gap-1 px-2 py-0.5 text-[10px] whitespace-nowrap"
        title={isUr ? 'موبائل / ڈیسک ٹاپ ایپ انسٹال کریں' : 'Install mobile or desktop app'}
      >
        {isIOS ? <Smartphone className="h-3 w-3" /> : <Download className="h-3 w-3" />}
        <span>{isUr ? 'انسٹال ایپ' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3"
        >
          <div className="win-window w-full max-w-sm overflow-hidden shadow-2xl">
            <div
              className="flex items-center justify-between px-3 py-1.5 text-white"
              style={{ background: 'linear-gradient(90deg, #5c1d56 0%, #9b3a84 100%)' }}
            >
              <span className="text-xs font-black">
                {isUr ? 'MAMAEXCH70 ایپ انسٹال کریں' : 'Install MAMAEXCH70 App'}
              </span>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="win-btn-classic px-1.5 py-0.5 text-[10px] text-black"
                aria-label="Close"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            <div className="space-y-2 p-3 text-xs text-black">
              {isIOS ? (
                <div className="win-bevel space-y-1 p-2">
                  <p className="font-bold">
                    {isUr ? 'آئی فون / آئی پیڈ (Safari) پر:' : 'On iPhone / iPad (Safari):'}
                  </p>
                  <p>
                    1.{' '}
                    {isUr
                      ? 'نیچے Safari کے Share بٹن پر ٹیپ کریں۔'
                      : 'Tap the Share button in the Safari toolbar.'}
                  </p>
                  <p>
                    2.{' '}
                    {isUr
                      ? '"Add to Home Screen" منتخب کریں۔'
                      : 'Scroll down and tap "Add to Home Screen".'}
                  </p>
                </div>
              ) : (
                <div className="win-bevel space-y-1 p-2">
                  <p className="font-bold">
                    {isUr ? 'موبائل یا کمپیوٹر (Chrome / Edge) پر:' : 'On Android / Desktop (Chrome / Edge):'}
                  </p>
                  <p>
                    1.{' '}
                    {isUr
                      ? 'براؤزر مینیو (⋮) کھولیں یا ایڈریس بار کا Install آئیکن دبائیں۔'
                      : 'Open browser menu (⋮) or click the Install icon in the address bar.'}
                  </p>
                  <p>
                    2.{' '}
                    {isUr
                      ? '"Install App" یا "Add to Home screen" منتخب کریں۔'
                      : 'Tap "Install App" or "Add to Home screen".'}
                  </p>
                </div>
              )}
              <p className="text-[11px] text-slate-700">
                {isUr
                  ? 'یہ ایپ آف لائن بھی کام کرتی ہے — آپ کا localStorage اور آخری لوڈ شدہ شیڈیول محفوظ رہتا ہے۔'
                  : 'Works offline too — your localStorage ledger and cached schedule stay available without internet.'}
              </p>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="win-btn-yellow px-4 py-1 text-xs"
                >
                  {isUr ? 'ٹھیک ہے' : 'OK'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  const isUr = lang === 'ur';

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-8 left-3 z-50 flex items-center gap-1.5 border-2 border-[#4e1448] bg-[#fde047] px-2.5 py-1 text-[11px] font-extrabold text-black shadow-md"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#9f1239]" />
      <span>
        {isUr
          ? 'آف لائن موڈ — محفوظ شدہ ڈیٹا استعمال ہو رہا ہے۔'
          : 'Offline Mode — Using cached data & localStorage.'}
      </span>
    </div>
  );
}
