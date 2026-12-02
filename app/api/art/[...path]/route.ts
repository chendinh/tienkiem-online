import { drawnArt, shippedArt } from '@/lib/server/artstatus';
import { artTarget } from '@/lib/server/artfiles';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// A fixed picture of the game (/art/books/x.jpg ...) whose file is not part of this build: next.config.mjs sends such a request here (a "fallback" rewrite, so a shipped file is
// always served first). If the owner's page has drawn the picture on the server, it is sent on to its place in the database (a small copy that is missing is made from the
// big picture: lib/server/artfiles.ts artTarget); otherwise 404 and the game shows its stand-in.
// Reads only, never draws: a visitor must not be able to start a paid drawing.
const OK = /^[a-z0-9_-]+(\/[a-z0-9_-]+)*\.(jpg|webp|png)$/;
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const joined = (path || []).join('/'), tw = joined.startsWith('_tw/'), rel = tw ? joined.slice(4) : joined;   // _tw/: asked as the webp twin of a jpg
  const none = () => new Response('not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=60, s-maxage=120' } });
  if (!OK.test(rel)) return none();
  try {
    const shipped = shippedArt();
    // asked as the webp twin of a jpg (next.config.mjs) that has no twin: the jpg itself, with ?nt=1 so the twin rule leaves it alone (no database needed)
    if (tw && shipped.has(rel)) return new Response(null, { status: 307, headers: { Location: `/art/${rel}?nt=1`, 'Cache-Control': 'public, max-age=60, s-maxage=60' } });
    const to = artTarget(rel, await drawnArt(), shipped);
    if (!to) return none();
    return new Response(null, { status: 307, headers: { Location: to, 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
  } catch (e) {
    console.error('[tutien] art', rel, e);
    return none();
  }
}
