import { MemoryMatch } from '@/components/minigames/MemoryMatch';
import '../tro-choi.css';

export const metadata = { title: 'Lật Thẻ Linh Thú · Tiên Kiếm', robots: { index: false, follow: false } };
export default function LatThePage() { return <MemoryMatch />; }
