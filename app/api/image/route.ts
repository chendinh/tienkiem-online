import { after } from 'next/server';
import { idle, publicInfo, request } from '@/lib/imagegen';
import { json, requireUser, guard } from '@/lib/server/http';
import { ApiError } from '@/lib/server/auth';
import { ensureDaily } from '@/lib/server/dailystore';
import { isGuestLook } from '@/lib/look';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;   // a picture is drawn after the answer is sent: the function must stay alive until it is saved
// Public: only what the page needs to know (can it ask for pictures, is the provider locked). Spend, budget, models and the queue are on the owner's report page.
// Public and the same for everybody, so the CDN may keep it for a few seconds: a hundred open tabs asking every minute reach the function a few times a minute, not a hundred.
export async function GET() { return guard(async () => json(publicInfo(), 200, { 'Cache-Control': 'public, s-maxage=20, stale-while-revalidate=60' })); }
// A finished picture never changes (its address is the hash of what went into it), so an instance remembers the answer for a while and the next ask for the same look
// does not touch the database at all. Only an exact, finished picture is kept: pending, failed and stand-in ("near") answers are asked again every time.
const READY_TTL = 10 * 60 * 1000, READY_MAX = 3000, READY_KEY_MAX = 700;
const READY = new Map<string, { at: number; res: any }>();
const readyKey = (spec: any): string => { const { pri: _p, ...rest } = spec; const k = JSON.stringify(rest); return k.length <= READY_KEY_MAX ? k : ''; };

// One picture for one player: the guest rule, then the cache, then the real work. Returns the answer; `drawing` tells the caller a picture was queued.
async function one(u: { guest: boolean }, spec: any, out: { drawing: boolean }): Promise<any> {
  // A guest has the plain base picture and the standing pose, drawn for them; what is paid per press (a character wearing equipment, another version) is for an account
  // (2026-11-30) A guest never makes the server draw: its portrait is one of the shared guest looks (lib/look.ts guestLook), and the standing pose,
  // outfit pictures and other versions wait for an email. Every other picture a guest sees (beasts, items, places) is shared and already drawn.
  if (u.guest && spec && typeof spec === 'object' && (spec.kind === 'outfit' || spec.kind === 'pose' || (spec.kind === 'avatar' && (Number(spec.v) > 0 || !isGuestLook(spec.look))))) throw new ApiError('E_GUEST_LOCKED', 403);
  const ck = spec && typeof spec === 'object' ? readyKey(spec) : '';
  const hit = ck ? READY.get(ck) : undefined;
  if (hit && Date.now() - hit.at < READY_TTL) return hit.res;
  const res = await request(spec);
  if (res.status === 'pending') out.drawing = true;
  else if (ck && res.status === 'ready' && !(res as any).near) {
    if (READY.size >= READY_MAX) READY.delete(READY.keys().next().value as string);
    READY.set(ck, { at: Date.now(), res });
  }
  return res;
}

// Drawing costs money, so only a signed-in player may ask for a new picture.
// Body: one spec (the old way), or { batch: [spec, ...] } up to 40 looks asked together: one session check and one function start for all of them, the answers in the same order.
export async function POST(req: Request) {
  return guard(async () => {
    const u = await requireUser(req);
    let body: any = null;
    try { body = await req.json(); } catch {}
    // The creatures and weapons of the day are known only after the registry is loaded. Without this, this server instance answered 'invalid' for the picture
    // of a weapon that is new today (its base is not in the list yet) and the item showed no picture at all.
    await ensureDaily();
    const out = { drawing: false };
    let reply: any;
    if (body && typeof body === 'object' && Array.isArray(body.batch)) {
      const list = body.batch.slice(0, 40), results: any[] = [];
      for (const spec of list) {
        try { results.push(await one(u, spec, out)); }
        catch (e: any) { results.push({ status: 'failed', code: e instanceof ApiError ? e.code : 'E_SERVER' }); }   // one refused look does not spoil the others
      }
      reply = { results };
    } else reply = await one(u, body, out);
    // Serverless hosting freezes the function once the answer is sent. Keep it running until the queued pictures are finished and saved.
    if (out.drawing) after(() => idle());
    return json(reply);
  });
}
