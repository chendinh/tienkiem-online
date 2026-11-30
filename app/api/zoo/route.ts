import { after } from 'next/server';
import { beastsOf, carryOn, cutsFor, loadZoo, modeOf, picsFor, portrait, saveZoo, stillOnly, stillsFor, summon } from '@/lib/server/zoo';
import { idle } from '@/lib/server/anim';
import { mutationOf } from '@/lib/anim';
import { ensureDaily } from '@/lib/server/dailystore';
import { json, guard, checkWrite, readBody, requireUser } from '@/lib/server/http';
import { ownerOfPid } from '@/lib/server/ranking';
import { actGame, serverNow } from '@/lib/server/service';
import { countView, viewsOf } from '@/lib/server/zoovisit';
import { ZOO_BGS, ZOO_MAX } from '@/lib/zoo';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;   // a clip is made after the answer is sent: the function must stay alive until it is saved

// Linh Thú Viên of a player (the game's session cookie).
// GET  the player's Dị Biến beasts (each with its look and, when made, its cut-out clip), their layout and the backgrounds
// POST { step: 'summon', beast, mode? }  mode 'still' makes the one still cut-out picture of the look (never a second one) instead of the clip (cheaper); otherwise make the clip of that beast's look if it is missing (once for everybody); answers its stage and a rough waiting time. Ask again until 'ready'.
// GET  ?pics=<species>:<look>,...  the pictures of those looks that exist already (nothing is made)
// POST { step: 'portrait', beast }  make the picture of that beast's look if it is missing (once for everybody); answers 'ready' with its url, or 'making': ask again
// POST { step: 'save', bg, lay }  keep the layout (nothing is spent)
// GET  ?ghe=<public id>  another player's pen, to look at only: the creatures on its backgrounds and the pictures that exist (nothing is made); `self` when it is the caller's own
// POST { step: 'visit', pid }     count the caller as a visitor of that pen (once a day)
// POST { step: 'views' }           the caller's visitor numbers now (asked when the harvest window opens)
// POST { step: 'harvest', rid }   take the reward for the visitors (lib/server/zoovisit.ts)
const PID = /^[a-f0-9]{12}$/;
async function penOf(pid: string, viewer: string) {
  const who = PID.test(pid) ? await ownerOfPid(pid) : null;
  if (!who) return json({ ok: false, code: 'E_NOT_FOUND' }, 404);
  if (who.acc === viewer) return json({ ok: true, self: true });
  await ensureDaily();
  const all = await beastsOf(who.acc);
  if (!all) return json({ ok: false, code: 'E_NOT_FOUND' }, 404);
  const zoo = await loadZoo(who.acc, new Set(all.map((b) => b.id)));
  const placed = new Set(Object.values(zoo.lay).flat().map((i) => i.beast));
  const beasts = all.filter((b) => placed.has(b.id)), keys = beasts.map((b) => ({ sp: b.sp, look: b.look })), cuts = stillOnly() ? new Map() : await cutsFor(keys), stills = await stillsFor(keys);
  return json({ ok: true, owner: who.name, stillOnly: stillOnly(), zoo, beasts: beasts.map((b) => ({ ...b, cut: cuts.get(`${b.sp}:${b.look}`) || null })), stills: Object.fromEntries(stills) });
}
export async function GET(req: Request) {
  return guard(async () => {
    const u = await requireUser(req);
    const pics = new URL(req.url).searchParams.get('pics');
    if (pics !== null) {
      const keys = pics.split(',').slice(0, 60).map((k) => k.split(':')).filter((k) => /^[a-z0-9_-]{1,40}$/.test(k[0] || '') && !!mutationOf(k[1])).map((k) => ({ sp: k[0], look: k[1] }));
      const m = await picsFor(keys);
      return json({ ok: true, pics: Object.fromEntries(m) });
    }
    const ghe = new URL(req.url).searchParams.get('ghe');
    if (ghe !== null) return penOf(ghe, u.id);
    await ensureDaily();   // the species of the day are known only after this
    const beasts = await beastsOf(u.id, true);
    if (!beasts) return json({ ok: false, code: 'E_NOT_FOUND' }, 404);
    const own = new Set(beasts.map((b) => b.id)), keys = beasts.map((b) => ({ sp: b.sp, look: b.look })), cuts = stillOnly() ? new Map() : await cutsFor(keys), stills = await stillsFor(keys);
    return json({
      ok: true, max: ZOO_MAX, stillOnly: stillOnly(), bgs: ZOO_BGS, zoo: await loadZoo(u.id, own),
      beasts: beasts.map((b) => ({ ...b, cut: cuts.get(`${b.sp}:${b.look}`) || null })),
      stills: Object.fromEntries(stills),   // `species:look` -> the still cut-out picture
      views: await viewsOf(u.id, serverNow()),
    });
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    checkWrite(req);
    const u = await requireUser(req);
    const b = await readBody(req);
    if (b?.step === 'visit') {
      const who = typeof b.pid === 'string' && PID.test(b.pid) ? await ownerOfPid(b.pid) : null;
      if (who) await countView(who.acc, u.id, serverNow());
      return json({ ok: true });
    }
    if (b?.step === 'views') return json({ ok: true, views: await viewsOf(u.id, serverNow()) });
    if (b?.step === 'harvest') {
      const out = await actGame(u.id, { type: 'zoo_harvest', rid: b.rid });
      return json({ ok: out.ok, code: out.code, data: out.data, views: await viewsOf(u.id, serverNow()) });
    }
    // a guest's Linh Thú Viên stays closed (it draws with AI): nothing is saved, summoned or painted until it links an email
    if (u.guest && (b?.step === 'save' || b?.step === 'summon' || b?.step === 'portrait')) return json({ ok: false, code: 'E_GUEST_LOCKED' }, 403);
    await ensureDaily();
    const beasts = await beastsOf(u.id, b?.step === 'save');
    if (!beasts) return json({ ok: false, code: 'E_NOT_FOUND' }, 404);
    if (b?.step === 'save') return json({ ok: true, zoo: await saveZoo(u.id, b, new Set(beasts.map((x) => x.id))) });
    if (b?.step === 'summon') {
      const beast = beasts.find((x) => x.id === b.beast);   // only the look of a beast the player really has can be asked for
      if (!beast) return json({ status: 'invalid' });
      const mode = modeOf(b.mode), out = await summon(beast.sp, beast.look, mode);
      if (out.imgStarted || out.started) after(() => carryOn(beast.sp, beast.look, mode));   // keeps the function alive and goes on to the next step by itself
      return json({ ok: true, status: out.status, stage: out.stage, eta: out.eta, cut: out.cut, still: out.still, why: out.why });
    }
    if (b?.step === 'portrait') {
      const beast = beasts.find((x) => x.id === b.beast);   // only a look the player really has can be made
      if (!beast) return json({ status: 'invalid' });
      const out = await portrait(beast.sp, beast.look);
      if (out.started) after(() => idle());
      return json({ ok: true, status: out.status, url: out.url });
    }
    return json({ ok: false, code: 'E_BAD_REQUEST' }, 400);
  });
}
