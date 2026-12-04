'use client';
import { useCallback, useState } from 'react';
import { gameAct } from '@/lib/client/api';
import type { MiniGame } from '@/lib/minipay';

// Asks the server for the Linh Thạch of a result and keeps the line to show. null: nothing asked, or still on the way.
export function usePay() {
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const clear = useCallback(() => setNote(null), []);
  const pay = useCallback(async (game: MiniGame, result: Record<string, unknown>) => {
    setNote(null);
    try {
      const o = await gameAct({ type: 'mini_pay', game, ...result });
      const d = o.ok ? (o as { data?: { got: number; today: number; cap: number } }).data : undefined;
      if (d) setNote(d.got > 0 ? { ok: true, text: `+${d.got} Linh Thạch · hôm nay ${d.today}/${d.cap}` } : { ok: false, text: d.today >= d.cap ? `Đã nhận đủ ${d.cap} Linh Thạch hôm nay` : 'Ván này chưa được Linh Thạch' });
      else setNote({ ok: false, text: o.code === 'E_AUTH' || o.code === 'E_NO_CHARACTER' ? 'Vào game và tạo nhân vật để nhận Linh Thạch' : 'Chưa nhận được Linh Thạch' });
    } catch { setNote({ ok: false, text: 'Mất kết nối, chưa nhận được Linh Thạch' }); }
  }, []);
  return { note, pay, clear };
}
export const PayLine = ({ note }: { note: { text: string; ok: boolean } | null }) => <p className={note?.ok ? 'mm-new' : 'mg-paynone'} aria-live="polite">{note?.text || '\u00a0'}</p>;
