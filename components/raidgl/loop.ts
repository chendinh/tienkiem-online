// The loop of a stage and what it depends on (components/RaidScene.tsx, components/BattleStage.tsx). No PixiJS here: it is safe to import anywhere.
export const isPhone = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const prefersStill = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The loop of a stage, at most `fps` frames a second (a function: asked every frame, so a stage can draw faster while something moves). While the tab is hidden, the stage is scrolled away or a window (`windows`) is over it, no frame is asked for;
 *  `frame` is then called a few times a second with `quiet` (never in a hidden tab), so a clock driven by it still reaches its end. `pause` stops and starts what plays by itself. */
export function runLoop(el: HTMLElement, fps: number | (() => number), frame: (now: number, quiet: boolean) => void, pause: (off: boolean) => void, windows = '.modal, .pop-body'): () => void {
  let raf = 0, last = -1e9, off = false, seen = true;
  const gap = () => 1000 / (typeof fps === 'function' ? fps() : fps) - 4;   // a little under, so a display a hair slow does not halve the rate
  const step = (now: number) => { raf = requestAnimationFrame(step); if (now - last >= gap()) { last = now; frame(now, false); } };
  const check = () => {
    const win = document.querySelector(windows);
    const hide = document.hidden || !seen || (!!win && !win.contains(el));
    if (hide !== off) { off = hide; pause(off); if (off) cancelAnimationFrame(raf); else raf = requestAnimationFrame(step); }
    if (off && !document.hidden) frame(performance.now(), true);
  };
  const iv = setInterval(check, 250);
  document.addEventListener('visibilitychange', check);
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; check(); }) : null;
  io?.observe(el);
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); clearInterval(iv); document.removeEventListener('visibilitychange', check); io?.disconnect(); };
}
