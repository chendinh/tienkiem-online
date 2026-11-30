// Visitors of a Linh Thú Viên and their reward (lib/server/zoovisit.ts).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';

// The game stores everything in Postgres. By default the tests start their own (PGlite, Postgres in WebAssembly, behind a socket),
// which serves one connection at a time. Set TEST_DATABASE_URL to run the same tests on a real Postgres (use an EMPTY database):
// then several connections run side by side and the advisory locks of withLock are really exercised.
const freePort = () => new Promise<number>((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = (s.address() as net.AddressInfo).port; s.close(() => res(p)); }); });
let stopDb: () => Promise<void> = async () => {};
// loaded after DATABASE_URL is set
let A: typeof import('../lib/server/auth'), S: typeof import('../lib/server/service'), G: typeof import('../lib/game'), B: typeof import('../lib/balance'), St: typeof import('../lib/server/store'), D: typeof import('../lib/server/db');
before(async () => {
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.PG_POOL_MAX = process.env.PG_POOL_MAX || '5';
  } else {
    const { PGlite } = await import('@electric-sql/pglite'), { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');
    const db = await PGlite.create(), port = await freePort();
    const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 1 });
    await server.start();
    process.env.DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
    process.env.PG_POOL_MAX = '1';
    stopDb = async () => { await server.stop(); await db.close(); };
  }
  process.env.RANK_CACHE_SEC = '5';     // the tests wait for this cache 
  D = await import('../lib/server/db'); St = await import('../lib/server/store');
  A = await import('../lib/server/auth'); S = await import('../lib/server/service'); G = await import('../lib/game'); B = (await import('../lib/balance'));
});
after(async () => { await D.closeDb(); await stopDb(); });

const join = async (email: string, level = 4) => {
  const r = await A.register(email, 'matkhau-dai-123', 'test', Date.now(), (_i: string, e: string) => S.createState('f', Date.now(), e));
  const id = (await A.sessionUser(r.token, Date.now()))!.id;
  const acct = (await St.loadAccount(id))!;
  acct.state.player.realm = 0; acct.state.player.sub = level - 1;
  await St.saveAccount(acct);
  return id;
};
// a player whose pen shows one Dị Biến beast
const keeper = async (email: string) => {
  const Z = await import('../lib/server/zoo'), C = await import('../lib/content'), L = await import('../lib/zoo'), { DEFAULT_PERCHES } = await import('../lib/garden');
  const id = await join(email), acct = (await St.loadAccount(id))!;
  acct.state.beasts.push({ id: 9001, sp: C.SPECIES.find((x) => C.SPECIES_EN[x.id])!.id, mut: true, level: 1, power: 1, pers: 0, cm: 10, cls: 0 });
  await St.saveAccount(acct);
  const p = DEFAULT_PERCHES[L.ZOO_BGS[0].id][0], own = new Set([9001]);
  const show = (on: boolean) => Z.saveZoo(id, { bg: L.ZOO_BGS[0].id, lay: on ? { [L.ZOO_BGS[0].id]: [{ uid: 'aaaa', beast: 9001, x: p.x, y: p.y }] } : {} }, own);
  await show(true);
  return { id, show };
};

test('a visitor counts once a day, the owner takes 10 Linh Thạch for each, and only that day', async () => {
  const V = await import('../lib/server/zoovisit'), Z = await import('../lib/zoo');
  const { id: owner } = await keeper('vuon@example.com'), a = await join('khach1@example.com'), b = await join('khach2@example.com');
  const now = Date.now(), day = 86400e3;
  await V.countView(owner, owner, now);      // looking at one's own pen is not a view
  await V.countView(owner, 'nobody', now);
  assert.equal((await V.viewsOf(owner, now)).pending, 0);
  await V.countView(owner, a, now); await V.countView(owner, a, now); await V.countView(owner, b, now);
  assert.deepEqual(await V.viewsOf(owner, now), { today: 2, pending: 20, pay: 10, max: Z.ZOO_VIEW_MAX });

  const first = await S.actGame(owner, { type: 'zoo_harvest', rid: 'harvest-0001' });
  assert.ok(first.ok); assert.deepEqual(first.data, { views: 2, stones: 20 });
  const stones = (await St.loadAccount(owner))!.state.stones;
  const again = await S.actGame(owner, { type: 'zoo_harvest', rid: 'harvest-0001' });   // the same request again pays nothing more
  assert.ok(again.ok); assert.equal((await St.loadAccount(owner))!.state.stones, stones);
  assert.equal((await S.actGame(owner, { type: 'zoo_harvest', rid: 'harvest-0002' })).code, 'E_ZOO_EMPTY');
  await V.countView(owner, a, now);          // paid already: still once a day
  assert.equal((await V.viewsOf(owner, now)).pending, 0);
  await V.countView(owner, a, now + day);    // the next day the same player counts again
  assert.equal((await V.viewsOf(owner, now + day)).pending, 10);
  assert.equal((await V.viewsOf(owner, now + 2 * day)).pending, 0);   // not taken that day: lost
});

test('guests, characters below Lv4 and an empty pen earn nothing', async () => {
  const V = await import('../lib/server/zoovisit');
  const { id: owner, show } = await keeper('chuvuon@example.com'), low = await join('thap@example.com', 3), guest = await join('tam@example.com'), ok = await join('du@example.com'), now = Date.now();
  await D.query('UPDATE acct_auth SET guest = true WHERE id = $1', [guest]);
  await V.countView(owner, low, now); await V.countView(owner, guest, now);
  assert.equal((await V.viewsOf(owner, now)).today, 0);
  await show(false);
  await V.countView(owner, ok, now);
  assert.equal((await V.viewsOf(owner, now)).today, 0);
  await show(true);
  await V.countView(owner, ok, now);
  assert.equal((await V.viewsOf(owner, now)).today, 1);
});

test('no more than ZOO_VIEW_MAX views count in a day', async () => {
  const V = await import('../lib/server/zoovisit'), Z = await import('../lib/zoo'), { raidDay } = await import('../lib/raid');
  const { id: owner } = await keeper('dong@example.com'), late = await join('muon@example.com'), now = Date.now();
  await D.query(`INSERT INTO zoo_views (owner, day, viewer) SELECT $1::text, $2::text, 'x' || n FROM generate_series(1, $3::int) n`, [owner, raidDay(now), Z.ZOO_VIEW_MAX]);
  await V.countView(owner, late, now);
  const v = await V.viewsOf(owner, now);
  assert.equal(v.today, Z.ZOO_VIEW_MAX); assert.equal(v.pending, 10000);
});
