import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as C from '../lib/content';
import { bootPictures, laterPictures } from '../lib/preload';

const shipped = (u: string) => existsSync(join(__dirname, '..', 'public', u));
const SCREENS = [{ width: 390, portrait: true }, { width: 1280, portrait: false }, { width: 1920, portrait: false }];

test('preload: every picture of the first screen is a file of the game', () => {
  for (const s of SCREENS) for (const z of C.ZONES) for (let d = 0; d < 8; d++) {
    for (const u of bootPictures({ ...s, zone: z.id, now: Date.UTC(2026, 11, 1 + d) })) assert.ok(shipped(u), u);
  }
});

test('preload: a phone does not fetch the desktop header, and nothing is listed twice', () => {
  const v = { zone: 'thanhvan', now: Date.UTC(2026, 11, 1) };
  const phone = bootPictures({ ...v, ...SCREENS[0] }), desk = bootPictures({ ...v, ...SCREENS[1] });
  assert.ok(phone.includes('/art/zones/thanhvan_v.jpg') && !phone.includes('/art/ui/nav/market.webp'));
  assert.ok(desk.includes('/art/zones/thanhvan.jpg') && desk.includes('/art/ui/nav/market.webp'));
  assert.ok(!bootPictures({ ...v, ...SCREENS[2] }).includes('/art/ui/nav/kho.webp'));
  for (const s of SCREENS) {
    const first = bootPictures({ ...v, ...s }), later = laterPictures({ ...v, ...s });
    assert.equal(new Set([...first, ...later]).size, first.length + later.length);
  }
});

test('preload: a new character waits for the first picture of its prologue', () => {
  const list = bootPictures({ ...SCREENS[0], zone: 'thanhvan', now: 0, prologue: true });
  assert.ok(list.includes('/art/zones/onboard_1_v.jpg') && shipped('/art/zones/onboard_1_v.jpg'));
});

test('preload: the avatar of a phone is the small face copy', () => {
  const v = { zone: 'thanhvan', now: 0, avatar: '/api/img/abc' };
  assert.ok(bootPictures({ ...v, ...SCREENS[0] }).includes('/api/img/abc?s=face'));
  assert.ok(bootPictures({ ...v, ...SCREENS[1] }).includes('/api/img/abc'));
});
