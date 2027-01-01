import { LinkGame } from '@/components/minigames/LinkGame';
import '../tro-choi.css';
import './link.css';

export const metadata = { title: 'Nối Linh Thú · Tiên Kiếm', robots: { index: false, follow: false } };
export default function NoiThuPage() { return <LinkGame />; }
