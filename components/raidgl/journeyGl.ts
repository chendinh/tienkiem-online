// The one WebGL canvas of the journey's fights. Fights come one after another for hours while the game idles, and iOS allows only a few WebGL contexts, so it is
// made once, moved from fight to fight (components/BattleStage.tsx) and destroyed only when the game is left. No PixiJS here: it is loaded when first asked for.
import type { JourneyStage } from './journey';

let made: Promise<JourneyStage | null> | null = null, live: JourneyStage | null = null;

export function journeyGl(): Promise<JourneyStage | null> {
  // a context the browser took back is not repaired: a new stage is made for the next fight
  if (live?.lost()) releaseJourneyGl();
  if (!made) {
    const mine: Promise<JourneyStage | null> = import('./journey').then((m) => m.createJourneyStage()).then((s) => {
      if (made !== mine) { s.destroy(); return null; }   // released while it was loading
      live = s; return s;
    }).catch(() => null);   // no WebGL: the fights stay plain DOM (not tried again until the game is opened again)
    made = mine;
  }
  return made;
}
export function releaseJourneyGl() {
  live?.destroy();
  live = null; made = null;
}
