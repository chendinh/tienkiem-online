// Chợ Đêm is switched off (lib/features.ts): nothing new goes in, and what it was holding finds its way back to its owners.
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

test('a closed market gives every held item back and takes nothing new', async () => {
  const M = await import('../lib/server/market');
  const join = async (email: string) => {
    const r = await A.register(email, 'matkhau-dai-123', 'test', Date.now(), (_i: string, e: string) => S.createState('f', Date.now(), e));
    const id = (await A.sessionUser(r.token, Date.now()))!.id;
    return id;
  };
  const seller = await join('seller@example.com'), buyer = await join('buyer@example.com');
  // one piece of gear for each, put on the market the way it was done while it was open
  const give = async (id: string, name: string) => {
    const a = (await St.loadAccount(id))!, st = a.state!;
    const it = { id: ++st.uid, name, slot: 'weapon', tier: 1, base: name } as any;
    st.bag.push(it);
    return { a, st, it };
  };
  const s = await give(seller, 'Kiếm Người Bày'), b = await give(buyer, 'Kiếm Người Đề Nghị');
  assert.equal((await M.list(seller, s.st, { id: s.it.id, want: {} }, Date.now())).ok, true);
  await St.saveAccount(s.a);
  const listing = Number((await D.query<{ id: string }>('SELECT id FROM market_listings')).rows[0].id);
  assert.equal((await M.offer(buyer, b.st, { listing, give: b.it.id }, Date.now())).ok, true);
  await St.saveAccount(b.a);

  const bagHas = async (id: string, name: string) => (await St.loadAccount(id))!.state!.bag.filter((x) => x.name === name).length;
  assert.equal(await bagHas(seller, 'Kiếm Người Bày'), 0);

  await S.getGame(seller);
  await S.getGame(buyer);
  await S.getGame(seller);
  assert.equal(await bagHas(seller, 'Kiếm Người Bày'), 1);
  assert.equal(await bagHas(buyer, 'Kiếm Người Đề Nghị'), 1);
  assert.equal((await D.query('SELECT 1 FROM market_inbox')).rows.length, 0);

  const r = await S.actGame(seller, { type: 'market_list', rid: 'closed-market-1', want: {} });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'E_BAD_REQUEST');
});
