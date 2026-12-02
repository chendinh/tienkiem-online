import { after } from 'next/server';
import { getGame, actGame, getFightLog } from '@/lib/server/service';
import { touchPresence } from '@/lib/server/presence';
import { paintWanted, wantLooks } from '@/lib/server/zoo';
import { json, checkWrite, readBody, guard, requireUser } from '@/lib/server/http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;   // the pictures of newly tamed Dị Biến beasts are drawn after the answer (lib/server/zoo.ts wantLooks); an ordinary answer still ends at once

// GET: settle up to the server clock and return the state.
export async function GET(req: Request) {
  return guard(async () => {
    const u = await requireUser(req);
    const q = new URL(req.url).searchParams;
    const one = Number(q.get('log'));   // the fight log of one journey row, asked for when the player opens it (lib/feedlogs.ts)
    if (q.has('log')) return json({ ok: true, log: Number.isSafeInteger(one) ? await getFightLog(u.id, one) : null });
    const logs = q.has('logs') ? Number(q.get('logs')) : NaN;   // the newest journey row the browser has seen: only newer rows carry their log
    const out = await getGame(u.id, Number.isSafeInteger(logs) && logs >= 0 ? logs : undefined);
    after(() => touchPresence(u.id));   // the minute counts as online time on the report page
    if (!u.guest && wantLooks(u.id, (out.state as any)?.beasts)) after(() => paintWanted());
    return json(out);
  });
}
// POST: one intent ({ type, rid, ... }). The browser never sends a result, only what it wants to do.
export async function POST(req: Request) {
  return guard(async () => {
    checkWrite(req);
    const u = await requireUser(req);
    const out = await actGame(u.id, await readBody(req));
    if (!u.guest && wantLooks(u.id, (out.state as any)?.beasts)) after(() => paintWanted());   // a beast just tamed: its look is drawn now
    return json(out, out.ok || !out.code ? 200 : out.code === 'E_SERVER' ? 500 : 200);
  });
}
