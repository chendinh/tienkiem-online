import Link from 'next/link';
import './tro-choi.css';
import { CardsEmblem, FarmEmblem, FishEmblem, JadeEmblem, LinkEmblem, ScrollEmblem } from '@/components/minigames/GameEmblem';

export const metadata = { title: 'Giải Trí · Tiên Kiếm', robots: { index: false, follow: false } };
// The mini games: pages of their own, outside the game. The game is not loaded here, so nothing of the journey runs while one is played, and the only thing it changes in the save is the Linh Thạch paid for a result (lib/minipay.ts).
export default function MiniGames() {
  return (
    <main className="mg">
      <header className="mg-top"><Link href="/" className="mg-back" aria-label="Về game">‹ Về game</Link><h1>Giải Trí</h1><span /></header>
      <p className="mg-lead">Vài phút giải trí giữa lúc nhân vật đang tu luyện. Chơi giỏi được thưởng Linh Thạch.</p>
      <div className="mg-list">
        <Link href="/tro-choi/noi-thu" className="mg-card mg-game"><LinkEmblem /><div><b>Nối Linh Thú</b><span>Tìm hai linh thú giống nhau và nối lại, qua mười hai cảnh tiên giới, mỗi cảnh một thế trận.</span><small>2–5 phút một ải</small></div></Link>
        <Link href="/tro-choi/xep-ngoc" className="mg-card mg-game"><JadeEmblem /><div><b>Xếp Linh Ngọc</b><span>Xếp ngũ hành linh ngọc, phá hàng để thi triển chiêu thức, dùng pháp bảo và vượt thiên kiếp.</span><small>Chơi đến khi hết chỗ</small></div></Link>
        <Link href="/tro-choi/cau-ca" className="mg-card mg-game"><FishEmblem /><div><b>Câu Cá Linh Thú</b><span>Ném cần, chờ cá cắn, giật đúng lúc rồi kéo cá lên. Mỗi con có độ dài riêng.</span><small>1–2 phút một mẻ</small></div></Link>
        <Link href="/tro-choi/lat-the" className="mg-card mg-game"><CardsEmblem /><div><b>Lật Thẻ Linh Thú</b><span>Nhìn kỹ rồi lật từng cặp linh thú giống nhau. Ít lượt và nhanh là tốt.</span><small>1–2 phút một ván</small></div></Link>
        <Link href="/tro-choi/ghep-tranh" className="mg-card mg-game"><ScrollEmblem /><div><b>Ghép Tranh Linh Thú</b><span>Đẩy từng mảnh qua ô trống cho tới khi bức tranh liền lại, sưu tập đủ họa quyển linh thú.</span><small>1–10 phút một bức</small></div></Link>
        <Link href="/tro-choi/nong-trai" className="mg-card mg-game"><FarmEmblem /><div><b>Nông Trại Tu Tiên</b><span>Dạo ruộng ngũ sắc, bày trí hòn đảo của riêng bạn, sưu tầm tám bộ nội thất, ngự kiếm qua biển mây.</span><small>Chơi lâu dài, có vàng riêng, không đổi ra Linh Thạch</small></div></Link>
      </div>
    </main>
  );
}
