import { gameBgArt, type GameBgId } from '@/lib/content';
// Nền tiên nữ của một trò Giải Trí. Chưa vẽ ảnh thì chỉ còn nền tối như cũ.
export const GameBg = ({ id }: { id: GameBgId }) => <div className="mg-bg" aria-hidden="true" style={{ backgroundImage: `linear-gradient(180deg, rgba(6,13,20,.82) 0%, rgba(6,13,20,.55) 45%, rgba(6,13,20,.25) 100%), url(${gameBgArt(id)})` }} />;
