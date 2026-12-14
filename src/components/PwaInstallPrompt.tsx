'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallPrompt({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [iosModalOpen, setIosModalOpen] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(ios);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  if (isStandalone) return null;

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') setDeferredPrompt(null);
      return;
    }
    setIosModalOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-stitch-glass text-[11px] font-bold text-cobalt-brand cursor-pointer'
            : 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full btn-stitch-glass text-xs font-bold text-cobalt-brand cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5" />
        {isIos ? 'Install di iPhone (PWA)' : deferredPrompt ? 'Install Aplikasi' : 'Download / Install App'}
      </button>

      {iosModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIosModalOpen(false)}
        >
          <div
            className="glass-popover rounded-3xl w-full max-w-sm p-5 space-y-3.5 text-light-on-surface text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-container text-cobalt-brand flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold">Install Hikami People di HP</h3>
              </div>
              <button type="button" onClick={() => setIosModalOpen(false)} className="p-1.5 rounded-full btn-stitch-glass cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2 text-xs text-light-on-surface-variant list-decimal pl-4">
                <li>Buka website ini di <strong>Safari iPhone / iPad</strong>.</li>
                <li className="flex items-center gap-1 flex-wrap">
                  Ketuk ikon <Share className="w-3.5 h-3.5 text-cobalt-brand inline" /> <strong>Bagikan (Share)</strong> di bar bawah Safari.
                </li>
                <li>Gulir lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong> → ketuk <strong>Tambah</strong>.</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs text-light-on-surface-variant list-decimal pl-4">
                <li>Ketuk menu <strong>⋮ (titik tiga)</strong> di kanan atas Chrome/Edge.</li>
                <li>Pilih <strong>Tambahkan ke layar utama / Install aplikasi</strong>.</li>
                <li>Konfirmasi <strong>Install</strong> agar muncul sebagai aplikasi layar penuh di HP Anda.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setIosModalOpen(false)}
              className="w-full py-2.5 rounded-xl btn-stitch-primary text-xs font-bold cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
