'use client';

import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'geton:pwa-install-dismissed-at';
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function PwaRegister({ locale }: { locale: 'en' | 'mm' }) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [iosGuide, setIosGuide] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register service worker in production; unregister on localhost to prevent dev chunk caching.
    if ('serviceWorker' in navigator) {
      const isLocalhost =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      if (isLocalhost) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => undefined);
        if ('caches' in window) {
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
            .catch(() => undefined);
        }
      } else {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .catch(() => undefined);
      }
    }

    // Check if already running as installed standalone PWA.
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (isStandalone) return;

    // Respect user dismissal for 7 days.
    try {
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_MS) return;
    } catch {
      // Ignore storage access failures in private browsing.
    }

    // Detect iOS Safari (iPhone / iPad / iPod).
    const ua = window.navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);

    if (isIos && isSafari) {
      setIosGuide(true);
      setVisible(true);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setVisible(true);
    };

    const onInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures.
    }
  };

  const triggerInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setVisible(false);
    }
    setDeferredPrompt(null);
  };

  if (!visible) return null;

  return (
    <div className="app-chrome fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-xl border border-primary/20 bg-primary p-3.5 text-white shadow-[0_12px_28px_rgba(10,21,48,0.28)] lg:bottom-5 lg:left-auto lg:right-5">
      <div className="flex items-start gap-3">
        <img
          src="/logo.png"
          alt="Get On Fashion"
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-full border border-[#d4a446]/60 bg-black object-cover"
        />
        <div className="min-w-0 flex-1 text-xs leading-relaxed">
          <p className="text-sm font-semibold text-white">
            {locale === 'mm'
              ? 'Get On အက်ပ်ကို ဖုန်းတွင် ထည့်သွင်းပါ'
              : 'Install Get On App'}
          </p>
          {iosGuide ? (
            <p className="mt-1 text-white/85">
              {locale === 'mm' ? (
                <>
                  Safari အောက်ခြေရှိ{' '}
                  <Share size={13} className="mx-0.5 inline text-[#f5c76b]" />{' '}
                  <b>Share</b> ကိုနှိပ်ပြီး{' '}
                  <PlusSquare
                    size={13}
                    className="mx-0.5 inline text-[#f5c76b]"
                  />{' '}
                  <b>Add to Home Screen</b> ကိုရွေးပါ။
                </>
              ) : (
                <>
                  Tap{' '}
                  <Share size={13} className="mx-0.5 inline text-[#f5c76b]" />{' '}
                  <b>Share</b> in Safari, then choose{' '}
                  <PlusSquare
                    size={13}
                    className="mx-0.5 inline text-[#f5c76b]"
                  />{' '}
                  <b>Add to Home Screen</b>.
                </>
              )}
            </p>
          ) : (
            <p className="mt-1 text-white/80">
              {locale === 'mm'
                ? 'ပိုမိုမြန်ဆန်စွာ ဖွင့်သုံးနိုင်ရန် Home Screen ပေါ်တွင် ထည့်သွင်းပါ။'
                : 'Add to your home screen for full-screen POS and faster access.'}
            </p>
          )}
          {deferredPrompt ? (
            <button
              type="button"
              onClick={() => void triggerInstall()}
              className="mt-2.5 inline-flex min-h-9 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-primary transition hover:bg-surface"
            >
              <Download size={14} />
              {locale === 'mm' ? 'ထည့်သွင်းမည်' : 'Install now'}
            </button>
          ) : null}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={locale === 'mm' ? 'ပိတ်မည်' : 'Dismiss'}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/70 hover:bg-white/10 hover:text-white"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
