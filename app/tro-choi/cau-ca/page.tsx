import { Fishing } from '@/components/minigames/Fishing';
import { GameGate } from '@/components/minigames/GameGate';
import '../tro-choi.css';

export const metadata = { title: 'Câu Cá Linh Thú · Tiên Kiếm', robots: { index: false, follow: false } };
export default function CauCaPage() { return <GameGate id="cauca" title="Câu Cá Linh Thú"><Fishing /></GameGate>; }
