import Link from 'next/link';
import './tro-choi.css';

export const metadata = { title: 'Trò chơi nhỏ · Tiên Kiếm', robots: { index: false, follow: false } };
// The mini games: pages of their own, outside the game. The game is not loaded here, so nothing of the journey runs while one is played, and nothing here changes the save.
export default function MiniGames() {
  return (
    <main className="mg">
      <header className="mg-top"><Link href="/" className="mg-back" aria-label="Về game">‹ Về game</Link><h1>Trò chơi nhỏ</h1><span /></header>
      <p className="mg-lead">Vài phút giải trí giữa lúc nhân vật đang tu luyện. Chơi cho vui, không ảnh hưởng đến hành trình.</p>
      <div className="mg-list">
        <Link href="/tro-choi/lat-the" className="mg-card"><b>Lật Thẻ Linh Thú</b><span>Nhìn kỹ rồi lật từng cặp linh thú giống nhau. Ít lượt và nhanh là tốt.</span><small>1–2 phút một ván</small></Link>
      </div>
    </main>
  );
}
