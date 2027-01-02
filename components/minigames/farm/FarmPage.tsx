'use client';
import Link from 'next/link';
import { getAudio, sfx, type Sfx } from '@/lib/audio';
import { Farm } from './Farm';

// The farm inside the site: the way back and the game's own interface sounds.
export const FarmPage = () => <Farm back={<Link href="/tro-choi" aria-label="Về mục Giải Trí">‹</Link>} sound={(n) => sfx(n as Sfx)} wake={() => getAudio()?.unlock()} muted={() => getAudio()?.snap.sfx === false} hold={(on) => getAudio()?.hold(on)} songs={() => getAudio()?.snap.music !== false} />;
