import React, { useState, useEffect } from 'react';
import { Download, WifiOff, RefreshCw, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-2 rounded-lg border border-[#1E293B] bg-[#111827] px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:border-[#0EA5E9]/60 hover:bg-[#161F30] transition-colors whitespace-nowrap shrink-0"
      >
        <Download size={14} />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-2 rounded-lg border border-[#1E293B] bg-[#111827] px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:border-[#0EA5E9]/60 transition-colors whitespace-nowrap shrink-0"
        >
          <Share size={14} />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#1E293B] bg-[#111827] p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-100">Install ICC BANDIT on iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-slate-200"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Scroll down and select <strong>Add to Home Screen</strong> for full offline access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#0EA5E9] py-2 text-xs font-semibold text-[#090D16] hover:bg-[#38BDF8] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);

  useEffect(() => {
    const onUpdateReady = () => setSwUpdateAvailable(true);
    window.addEventListener('cloudx-sw-update', onUpdateReady);
    return () => window.removeEventListener('cloudx-sw-update', onUpdateReady);
  }, []);

  if (swUpdateAvailable) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg border border-[#0EA5E9]/40 bg-[#111827] px-4 py-2.5 text-xs font-medium text-slate-100 shadow-2xl">
        <RefreshCw size={14} className="text-[#38BDF8]" />
        <span>New update ready</span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded bg-[#0EA5E9] px-2.5 py-1 font-semibold text-[#090D16] hover:bg-[#38BDF8]"
        >
          Refresh
        </button>
      </div>
    );
  }

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[#111827] px-3 py-2 text-xs font-medium text-amber-300 shadow-xl">
      <WifiOff size={14} />
      <span>Offline Mode — Local Storage Active</span>
    </div>
  );
};
