import { BlockPuzzle } from '@/components/minigames/BlockPuzzle';
import { GameGate } from '@/components/minigames/GameGate';
import '../tro-choi.css';

export const metadata = { title: 'Xếp Linh Ngọc · Tiên Kiếm', robots: { index: false, follow: false } };
export default function XepNgocPage() { return <GameGate id="xepngoc" title="Xếp Linh Ngọc"><BlockPuzzle /></GameGate>; }
