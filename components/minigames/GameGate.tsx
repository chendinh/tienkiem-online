'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { gameBgArt, type GameBgId } from '@/lib/content';
// Màn mở đầu của một trò Giải Trí: ngắm tranh tiên nữ trước, bấm "Bắt đầu" thì trò mới được dựng (không có gì chạy ngầm phía sau).
export function GameGate({ id, title, children }: { id: GameBgId; title: string; children: ReactNode }) {
  const [on, setOn] = useState(false);
  if (on) return <>{children}</>;
  return (
    <main className="mg mg-gate">
      <div className="mg-gate-art" aria-hidden="true" style={{ backgroundImage: `url(${gameBgArt(id)})` }} />
      <header className="mg-top"><Link href="/tro-choi" className="mg-back">‹ Giải Trí</Link><h1>{title}</h1><span /></header>
      <button type="button" className="mg-btn hot mg-gate-go" onClick={() => setOn(true)}>Bắt đầu</button>
    </main>
  );
}
