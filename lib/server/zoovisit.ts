// Visitors of a Linh Thú Viên and their reward. A view = one different player on one day (Vietnam time), at most ZOO_VIEW_MAX a day for one pen.
// The reward must be taken the same day: what is left at midnight is lost, so at most ZOO_VIEW_MAX * ZOO_VIEW_PAY can ever wait.
// Only what is needed to pay is kept, and no list of visitors is ever sent to anyone.
import * as G from '../game';
import { raidDay } from '../raid';
import { ZOO_VIEWER_LEVEL, ZOO_VIEW_MAX, ZOO_VIEW_PAY } from '../zoo';
import { query, withLock } from './db';
import { loadAccount } from './store';
import { beastsOf, loadZoo } from './zoo';

export interface ZooViews { today: number; pending: number; pay: number; max: number }

// a linked e-mail (not a quick "guest" account) and a character of at least ZOO_VIEWER_LEVEL
async function counts(viewer: string): Promise<boolean> {
  if (!(await query('SELECT 1 FROM acct_auth WHERE id = $1 AND NOT guest', [viewer])).rowCount) return false;
  const st = (await loadAccount(viewer))?.state;
  return !!st?.player && G.levelOf(st.player) >= ZOO_VIEWER_LEVEL;
}
// is there a creature on the background a visitor is shown (the one the owner saved)?
async function onShow(owner: string): Promise<boolean> {
  const beasts = await beastsOf(owner);
  if (!beasts?.length) return false;
  const z = await loadZoo(owner, new Set(beasts.map((b) => b.id)));
  return !!z.lay[z.bg]?.length;
}

/** Count `viewer` for the pen of `owner`. The owner, a viewer who does not count, an empty pen, a second look on the same day and a full day change nothing. */
export async function countView(owner: string, viewer: string, now: number): Promise<void> {
  if (owner === viewer) return;
  if (!(await counts(viewer)) || !(await onShow(owner))) return;
  const day = raidDay(now);
  await withLock(`zoo:${owner}`, async () => {   // the daily limit holds when many visit at once
    await query('DELETE FROM zoo_views WHERE owner = $1 AND day < $2', [owner, day]);   // past days are over, taken or not
    await query(`INSERT INTO zoo_views (owner, day, viewer) SELECT $1::text, $2::text, $3::text WHERE (SELECT count(*) FROM zoo_views WHERE owner = $1 AND day = $2) < $4::int ON CONFLICT DO NOTHING`, [owner, day, viewer, ZOO_VIEW_MAX]);
  });
}

export async function viewsOf(owner: string, now: number): Promise<ZooViews> {
  const r = (await query<{ today: number; due: number }>(
    `SELECT count(*)::int AS today, count(*) FILTER (WHERE NOT claimed)::int AS due FROM zoo_views WHERE owner = $1 AND day = $2`, [owner, raidDay(now)])).rows[0];
  return { today: r?.today || 0, pending: (r?.due || 0) * ZOO_VIEW_PAY, pay: ZOO_VIEW_PAY, max: ZOO_VIEW_MAX };
}

/** The intent behind "Thu hoạch" (run by service.actGame: the owner's lock, one write, idempotent). It refuses before anything is written. */
export async function harvest(acc: string, st: G.GameState, _body: unknown, now: number): Promise<G.Res> {
  const views = (await query('UPDATE zoo_views SET claimed = true WHERE owner = $1 AND day = $2 AND NOT claimed', [acc, raidDay(now)])).rowCount || 0;
  if (!views) return G.fail('E_ZOO_EMPTY');
  const stones = G.earn(st, views * ZOO_VIEW_PAY, 'zoo_visit');
  return G.ok('', { views, stones });
}
