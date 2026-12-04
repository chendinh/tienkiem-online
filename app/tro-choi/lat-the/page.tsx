import { MemoryMatch } from '@/components/minigames/MemoryMatch';
import { GameGate } from '@/components/minigames/GameGate';
import '../tro-choi.css';

export const metadata = { title: 'Lật Thẻ Linh Thú · Tiên Kiếm', robots: { index: false, follow: false } };
export default function LatThePage() { return <GameGate id="latthe" title="Lật Thẻ Linh Thú"><MemoryMatch /></GameGate>; }
