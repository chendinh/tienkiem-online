'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

// iPhone Safari sometimes keeps a full-screen layer painted after it is gone: the dark backdrop of a closed window, the loading screen,
// the previous page. The page then looks dimmed until the player scrolls, which repaints it. This does that small scroll for them
// (1px and back, in the next frames) whenever such a layer disappears, the route changes, or the page comes back to the front.
// Other browsers do not show the fault, so nothing runs there.
const OVERLAYS = '.modal, .pop-body, .mm-end, .loading, .welcome, .intro, .coach, .gradWrap, .jobsScreen, .authScreen, .raidStageWrap.big, .fx-flash, .fx-vignette';
const isIOS = () => typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

let pending = 0;
function repaint() {
  if (pending) return;
  pending = requestAnimationFrame(() => requestAnimationFrame(() => {
    pending = 0;
    const h = document.documentElement, x = window.scrollX, y = window.scrollY;
    const max = (document.scrollingElement || h).scrollHeight - window.innerHeight;
    h.style.opacity = '0.999';   // a page that cannot scroll is repainted by this alone
    if (max >= 1) window.scrollTo(x, y >= max ? y - 1 : y + 1);
    requestAnimationFrame(() => { h.style.opacity = ''; if (max >= 1) window.scrollTo(x, y); });
  }));
}

export function RepaintGuard() {
  const path = usePathname(), on = useRef(false);

  useEffect(() => {
    if (!isIOS()) return;
    on.current = true;
    let count = document.querySelectorAll(OVERLAYS).length, check = 0;
    const mo = new MutationObserver(() => {
      if (check) return;
      check = requestAnimationFrame(() => { check = 0; const n = document.querySelectorAll(OVERLAYS).length; if (n < count) repaint(); count = n; });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    const back = () => { if (!document.hidden) repaint(); };
    document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back);
    return () => { mo.disconnect(); cancelAnimationFrame(check); document.removeEventListener('visibilitychange', back); window.removeEventListener('pageshow', back); };
  }, []);

  useEffect(() => { if (on.current) repaint(); }, [path]);
  return null;
}
