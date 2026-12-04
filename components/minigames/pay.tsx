'use client';
import { useCallback, useRef, useState } from 'react';
import { gameAct } from '@/lib/client/api';
import { LotusDot } from '../LoadingNote';
import type { MiniGame } from '@/lib/minipay';

// Asks the server for the Linh Thạch of a result and keeps the line to show. null: nothing asked; wait: on the way.
type Note = { text: string; ok: boolean; wait?: boolean };
export function usePay() {
  const [note, setNote] = useState<Note | null>(null);
  const seq = useRef(0);   // only the latest claim may write the line: a late answer never shows on the next result
  const clear = useCallback(() => { seq.current++; setNote(null); }, []);
  const pay = useCallback(async (game: MiniGame, result: Record<string, unknown>) => {
    const me = ++seq.current, show = (n: Note) => { if (seq.current === me) setNote(n); };
    show({ ok: false, wait: true, text: 'Đang tính Linh Thạch…' });
    try {
      const o = await gameAct({ type: 'mini_pay', game, ...result });
      const d = o.ok ? (o as { data?: { got: number; today: number; cap: number } }).data : undefined;
      if (d) show(d.got > 0 ? { ok: true, text: `+${d.got} Linh Thạch · hôm nay ${d.today}/${d.cap}` } : { ok: false, text: d.today >= d.cap ? `Đã nhận đủ ${d.cap} Linh Thạch hôm nay` : 'Ván này chưa được Linh Thạch' });
      else show({ ok: false, text: o.code === 'E_AUTH' || o.code === 'E_NO_CHARACTER' ? 'Vào game và tạo nhân vật để nhận Linh Thạch' : 'Chưa nhận được Linh Thạch' });
    } catch { show({ ok: false, text: 'Mất kết nối, chưa nhận được Linh Thạch' }); }
  }, []);
  return { note, pay, clear };
}
// What is in the line: the lotus while waiting, then the words.
export const PayText = ({ note }: { note: Note }) => <>{note.wait && <LotusDot />}<span>{note.text}</span></>;
// A line of a fixed height (room for two rows of words), so nothing below moves when the answer arrives.
export const PayLine = ({ note }: { note: Note | null }) => <p className={`mg-pay${note?.ok ? ' ok' : ''}`} aria-live="polite">{note && <PayText note={note} />}</p>;
