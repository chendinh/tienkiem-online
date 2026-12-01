// "Hôm Nay": the things a player decides or can fail at each day (docs/hom-nay.md).
// Tháp Thử Luyện (fixed foes, a rule of the day), Kỳ Ngộ with a choice, the omen of the Dị Thú (which stance to take into Phó Bản) and the weekly goal.
// Pure: tables and numbers only, shared by the engine, the server and the browser. No stateful random numbers; the engine does the rolling.
import * as C from './content';
import { MORE_FATES } from './fates';
import { BALANCE as B, baseStat } from './balance';

const hash32 = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return h >>> 0; };
const dayNo = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86400000);

// ---------------------------------------------------------------- Tháp Thử Luyện
export const TOWER = {
  floors: 100,
  lives: 3,        // losses allowed in a day (a win costs nothing)
  perDay: 10,      // floors that can be cleared in a day
  levelFloors: 3,  // floors per Level of the foe (the foe grows a third of a Level each floor, so the floors around a character's own strength are close fights)
  growth: 0.006,   // extra strength per floor on top of the Level
  // one foe stands against the cultivator and up to three Linh Thú: it is built to last and to hurt (maxHp, maxSpirit, atk, def, spd)
  mult: [6, 2, 1.8, 1, 1],
  boss: 1.2,       // every 10th floor
  startUnder: 12,  // everyone stands at least on floor (2 x Level - this): a few comfortable floors, then the close ones
};
// v: which curve `best` was climbed on (the floors changed meaning with 2). team: the Linh Thú picked for the tower (missing: the strongest three).
export interface TowerState { best: number; day: string; lives: number; climbed: number; tries: number; v?: number; team?: number[] }
export const TOWER_V = 2;
export const towerStart = (level: number) => Math.max(0, Math.min(TOWER.floors - 1, 2 * level - TOWER.startUnder));
export type RuleId = 'ban' | 'rush' | 'solo' | 'beast' | 'noheal' | 'rage' | 'armor';
export interface TowerRule { id: RuleId; name: string; text: string; el?: string; rounds?: number }
export function ruleOfDay(day: string): TowerRule {
  const ids: RuleId[] = ['ban', 'rush', 'armor', 'solo', 'rage', 'beast', 'noheal'];
  const n = dayNo(day), id = ids[((n % ids.length) + ids.length) % ids.length];
  if (id === 'ban') { const el = C.EO[hash32(`tower|ban|${day}`) % C.EO.length]; return { id, el, name: `Cấm ${el}`, text: `Chiêu và đòn hệ ${el} của phe ngươi chỉ còn một phần tư sức.` }; }
  if (id === 'rush') return { id, rounds: 8, name: 'Tốc Chiến', text: 'Chỉ có 8 hiệp. Hết hiệp mà địch còn đứng là thua.' };
  if (id === 'armor') return { id, name: 'Thiết Giáp', text: 'Địch dày giáp gấp đôi. Chiêu xuyên giáp được việc.' };
  if (id === 'solo') return { id, name: 'Độc Hành', text: 'Linh Thú và Linh Sủng không được vào tháp.' };
  if (id === 'rage') return { id, name: 'Cuồng Nộ', text: 'Mỗi hiệp địch đánh mạnh thêm 10%. Đánh nhanh thắng nhanh.' };
  if (id === 'beast') return { id, name: 'Thú Vương', text: 'Linh Thú đánh mạnh gấp 2,5 lần, bản thân ngươi chỉ còn 40% sức.' };
  return { id, name: 'Tuyệt Linh', text: 'Không hồi máu được: chiêu trị thương và Linh Sủng đều vô hiệu.' };
}
export interface TowerFoe { floor: number; sp: string; name: string; level: number; el: string[]; stats: number[]; boss: boolean }
/** The foe of a floor: the same for everyone, every day. It never follows the player's strength. */
export function towerFoe(floor: number): TowerFoe {
  const sp = C.SPECIES[hash32(`tower|foe|${floor}`) % C.SPECIES.length];
  const exact = Math.min(B.playableLevelCap, 1 + (floor - 1) / TOWER.levelFloors), level = Math.floor(exact), part = exact - level;
  const boss = floor % 10 === 0;
  const mult = (1 + B.monsterLevelGrowth * exact) * (1 + TOWER.growth * floor) * (boss ? TOWER.boss : 1);
  // between two Levels the numbers are blended, so there is no cliff from one floor to the next
  const base = (i: number) => baseStat(level, i) + (part ? (baseStat(Math.min(B.playableLevelCap, level + 1), i) - baseStat(level, i)) * part : 0);
  const stats = [0, 1, 2, 3, 4].map((i) => Math.max(1, Math.round(base(i) * mult * TOWER.mult[i] * (sp.f[i] ?? 1))));
  const second = C.EO[hash32(`tower|el|${floor}`) % C.EO.length];
  const el = boss && !sp.el.includes(second) ? [...sp.el, second] : [...sp.el];
  return { floor, sp: sp.id, name: boss ? `Trấn Tháp ${sp.name}` : sp.name, level, el, stats, boss };
}
export interface TowerReward { stones: number; goods: { key: string; qty: number }[]; item?: number /* rarity of an artifact */ }
/** Paid once, the first time a floor is cleared. */
export function towerReward(floor: number): TowerReward {
  const goods: TowerReward['goods'] = [];
  if (floor % 5 === 0) goods.push({ key: 'shop:taming1', qty: 2 }, { key: 'shop:hp1', qty: 3 });
  return { stones: 30 + 15 * floor, goods, ...(floor % 10 === 0 ? { item: 3 } : {}) };
}
/** The state as it stands on `day` (lives and the day's count come back). A character is never left under towerStart(level); a state from the old
 *  curve starts there again. */
export function towerOn(t: TowerState | undefined, day: string, level = 1): TowerState {
  const start = towerStart(level);
  if (!t) return { best: start, day, lives: TOWER.lives, climbed: 0, tries: 0, v: TOWER_V };
  const best = t.v === TOWER_V ? Math.max(t.best, start) : start;
  if (t.day === day) return t.v === TOWER_V && best === t.best ? t : { ...t, best, v: TOWER_V };
  return { ...t, best, v: TOWER_V, day, lives: TOWER.lives, climbed: 0, tries: 0 };
}
export const towerOpen = (t: TowerState) => t.lives > 0 && t.climbed < TOWER.perDay && t.best < TOWER.floors;

// ---------------------------------------------------------------- Kỳ Ngộ có lựa chọn
export const FATE_PER_DAY = 5, FATE_MAX = 10, FATE_RECENT = 100 /* twenty days before one can come back */, FATE_EL_BONUS = 0.2;
export interface Gain { stones?: number /* per Level */; cp?: number /* ticks of base cultivation */; taming?: number; tamingHigh?: number; pill?: number; pillHigh?: number; mats?: number; item?: number /* rarity */ }
export interface Loss { hp?: number /* share of max */; stones?: number /* share of the purse */; injury?: boolean; cp?: number /* ticks */ }
export interface Fate {
  id: string; title: string; text: string; el?: string;   // a matching Linh Căn helps the risky choice
  safe: { label: string; text: string; gain: Gain };
  risk: { label: string; p: number; win: string; lose: string; gain: Gain; loss: Loss };
}
// the first eighteen are written out here; the rest, one line each, are in lib/fates.ts
const FIRST_FATES: Fate[] = [
  { id: 'dongphu', title: 'Động phủ phong ấn', text: 'Cửa đá khắc cấm chế đã mờ. Bên trong có bảo quang.',
    safe: { label: 'Nhặt quanh cửa', text: 'Ngươi gom ít linh thạch rơi vãi.', gain: { stones: 20 } },
    risk: { label: 'Phá cấm chế', p: 0.5, win: 'Cấm chế vỡ, bảo vật về tay.', lose: 'Cấm chế phản chấn, kinh mạch tổn thương.', gain: { item: 3 }, loss: { hp: 0.5, injury: true } } },
  { id: 'daosi', title: 'Lão đạo đánh cờ', text: 'Một lão đạo bày thế cờ tàn bên suối, mời ngươi đi một nước.',
    safe: { label: 'Đứng xem', text: 'Xem cờ cũng ngộ được đôi phần.', gain: { cp: 120 } },
    risk: { label: 'Đi một nước', p: 0.45, win: 'Nước cờ phá cục. Lão đạo cười lớn, truyền cho một đoạn tâm pháp.', lose: 'Nước cờ hỏng, tâm thần chấn động.', gain: { cp: 600 }, loss: { cp: 100 } } },
  { id: 'hoalinh', title: 'Hỏa Linh Trì', text: 'Ao dung nham sôi, giữa ao có một đóa hỏa liên.', el: 'Hỏa',
    safe: { label: 'Hái cỏ ven ao', text: 'Ven ao mọc nhiều linh thảo.', gain: { mats: 12 } },
    risk: { label: 'Lội ra hái sen', p: 0.4, win: 'Hỏa liên vào tay, linh khí bốc lên ngùn ngụt.', lose: 'Lửa liếm vào người, ngươi vội lui.', gain: { cp: 400, pillHigh: 3 }, loss: { hp: 0.6 } } },
  { id: 'hanDam', title: 'Hàn Đàm trăng chìm', text: 'Đáy đầm lạnh lóe ánh bạc như vầng trăng.', el: 'Thủy',
    safe: { label: 'Múc nước luyện đan', text: 'Nước đầm tinh khiết, luyện được đan.', gain: { pill: 4 } },
    risk: { label: 'Lặn xuống đáy', p: 0.4, win: 'Ngươi vớt lên một pháp khí ngủ dưới đáy.', lose: 'Hàn khí nhập thể, run lập cập hồi lâu.', gain: { item: 3 }, loss: { hp: 0.4, injury: true } } },
  { id: 'cothu', title: 'Cổ thụ ngàn năm', text: 'Cây cổ thụ rỗng ruột, trong hốc có tiếng sột soạt.', el: 'Mộc',
    safe: { label: 'Bẻ linh chi', text: 'Linh chi mọc đầy gốc.', gain: { mats: 15 } },
    risk: { label: 'Thò tay vào hốc', p: 0.55, win: 'Một xấp Khế Ước Phù cổ nằm trong hốc.', lose: 'Rắn độc cắn một nhát.', gain: { tamingHigh: 3 }, loss: { hp: 0.35 } } },
  { id: 'cokiem', title: 'Kiếm mộ', text: 'Trăm thanh kiếm rỉ cắm trên đồi, một thanh còn ngân khe khẽ.', el: 'Kim',
    safe: { label: 'Cúi lạy rồi đi', text: 'Kiếm ý lướt qua, ngươi ngộ được chút ít.', gain: { cp: 150 } },
    risk: { label: 'Rút thanh kiếm', p: 0.35, win: 'Kiếm nhận chủ, rời vỏ đất.', lose: 'Kiếm khí chém ngược.', gain: { item: 3, cp: 150 }, loss: { hp: 0.55 } } },
  { id: 'loiphat', title: 'Mây sấm tụ đỉnh', text: 'Lôi vân cuộn trên đỉnh núi, linh khí đặc quánh.', el: 'Lôi',
    safe: { label: 'Tọa thiền dưới chân núi', text: 'Mượn dư âm sấm mà tu.', gain: { cp: 180 } },
    risk: { label: 'Lên đỉnh dẫn lôi', p: 0.4, win: 'Lôi quang tôi thể, tu vi tăng vọt.', lose: 'Sét đánh trúng, cháy sém.', gain: { cp: 700 }, loss: { hp: 0.6, injury: true } } },
  { id: 'thuongnhan', title: 'Thương nhân bịt mặt', text: 'Hắn chìa ra một hộp gỗ: “Trả tiền trước, mở sau.”',
    safe: { label: 'Từ chối, chỉ đường cho hắn', text: 'Hắn cảm tạ ít linh thạch.', gain: { stones: 15 } },
    risk: { label: 'Mua hộp', p: 0.5, win: 'Trong hộp là linh thạch đầy ắp.', lose: 'Hộp rỗng. Hắn đã biến mất.', gain: { stones: 90 }, loss: { stones: 0.05 } } },
  { id: 'yeuthu', title: 'Yêu thú mắc bẫy', text: 'Một con thú non kẹt trong bẫy thợ săn, mắt long lanh.',
    safe: { label: 'Tháo bẫy từ xa', text: 'Thú non chạy đi, để lại chút lễ.', gain: { taming: 3 } },
    risk: { label: 'Bế ra chữa thương', p: 0.6, win: 'Mẹ nó dẫn đường tới ổ linh phù.', lose: 'Mẹ nó tưởng ngươi hại con, lao tới.', gain: { tamingHigh: 2, cp: 100 }, loss: { hp: 0.4 } } },
  { id: 'danlo', title: 'Đan lô còn ấm', text: 'Một lò đan bỏ dở, lửa chưa tắt.',
    safe: { label: 'Lấy dược liệu thừa', text: 'Dược liệu còn dùng được.', gain: { mats: 10 } },
    risk: { label: 'Luyện tiếp cho xong', p: 0.5, win: 'Đan thành, hương bay khắp động.', lose: 'Nổ lò!', gain: { pillHigh: 6 }, loss: { hp: 0.45 } } },
  { id: 'bia', title: 'Bia đá vô tự', text: 'Bia nhẵn bóng không một chữ, nhìn lâu thấy choáng.', el: 'Thổ',
    safe: { label: 'Chép lại hoa văn đế bia', text: 'Hoa văn cũng đáng giá ít tiền.', gain: { stones: 25 } },
    risk: { label: 'Nhập định trước bia', p: 0.35, win: 'Chữ hiện ra trong thức hải.', lose: 'Tâm thần lạc lối, tu vi tán bớt.', gain: { cp: 900 }, loss: { cp: 150 } } },
  { id: 'monphai', title: 'Đệ tử bị vây', text: 'Ba tên cướp vây một đệ tử tông môn.',
    safe: { label: 'Hô hoán giả làm viện binh', text: 'Cướp bỏ chạy, đệ tử tạ ơn.', gain: { stones: 20, pill: 1 } },
    risk: { label: 'Xông vào đánh', p: 0.55, win: 'Cướp tan tác, tông môn hậu tạ.', lose: 'Ngươi trúng ám khí.', gain: { stones: 60, taming: 3 }, loss: { hp: 0.5, stones: 0.03 } } },
  { id: 'amphong', title: 'Quỷ thị nửa đêm', text: 'Chợ ma mở trong sương, hàng bày không người trông.', el: 'Âm',
    safe: { label: 'Đứng ngoài nhìn', text: 'Nhặt được đồng linh thạch rơi.', gain: { stones: 18 } },
    risk: { label: 'Bước vào chọn một món', p: 0.4, win: 'Món đồ là chân bảo.', lose: 'Âm khí quấn thân, tỉnh dậy mất ít tiền.', gain: { item: 3 }, loss: { stones: 0.06, injury: true } } },
  { id: 'duongquang', title: 'Nhật chiếu kim đỉnh', text: 'Nắng sớm đổ vàng lên một tế đàn cũ.', el: 'Dương',
    safe: { label: 'Tắm nắng điều tức', text: 'Người nhẹ nhõm hẳn.', gain: { cp: 160 } },
    risk: { label: 'Thắp lại tế đàn', p: 0.45, win: 'Tế đàn đáp lời, ban phúc.', lose: 'Lửa tế bùng lên thiêu tay áo.', gain: { cp: 450, tamingHigh: 2 }, loss: { hp: 0.4 } } },
  { id: 'linhmach', title: 'Mạch linh thạch', text: 'Vách núi nứt lộ một vỉa linh thạch, đá phía trên lung lay.',
    safe: { label: 'Gõ phần rìa', text: 'Được vài cục chắc ăn.', gain: { stones: 25 } },
    risk: { label: 'Đào sâu vào trong', p: 0.5, win: 'Trúng lõi mạch!', lose: 'Đá sập, ngươi bò ra trầy trật.', gain: { stones: 100 }, loss: { hp: 0.5 } } },
  { id: 'cobinh', title: 'Bình rượu tiên', text: 'Bình ngọc đậy kín, lắc nghe óc ách.',
    safe: { label: 'Đem bán', text: 'Tiệm trả giá phải chăng.', gain: { stones: 30 } },
    risk: { label: 'Uống cạn', p: 0.5, win: 'Rượu hóa linh khí chạy khắp kinh mạch.', lose: 'Rượu độc. Nằm bẹp một lúc.', gain: { cp: 500 }, loss: { hp: 0.5, injury: true } } },
  { id: 'diemhoa', title: 'Vườn thuốc có chủ', text: 'Vườn linh dược không rào, biển đề: “Chớ hái”.',
    safe: { label: 'Tưới giúp một lượt', text: 'Chủ vườn hiện ra, tặng ít thảo.', gain: { mats: 12 } },
    risk: { label: 'Hái trộm', p: 0.5, win: 'Trót lọt, đầy một gùi.', lose: 'Bị chủ vườn đánh cho một trận.', gain: { mats: 40, pill: 4 }, loss: { hp: 0.4, stones: 0.03 } } },
  { id: 'tienhac', title: 'Hạc giấy lạc đường', text: 'Một con hạc giấy truyền tin đậu lên vai ngươi.',
    safe: { label: 'Thả cho nó bay tiếp', text: 'Hạc nhả lại một viên đan.', gain: { pill: 2 } },
    risk: { label: 'Mở thư xem trộm', p: 0.45, win: 'Thư chỉ chỗ giấu bảo.', lose: 'Cấm chế trên thư nổ tung.', gain: { stones: 50, tamingHigh: 2 }, loss: { hp: 0.35, injury: true } } },
];
export const FATES: Fate[] = [...FIRST_FATES, ...MORE_FATES];
export const FATE = (id: string) => FATES.find((f) => f.id === id);
export interface FateOpen { id: number; k: string }
export interface FateDone { k: string; risk: boolean; win: boolean; got: string[] }
export interface FateState { day: string; n: number; list: FateOpen[]; recent: string[]; done: FateDone[]; got?: number /* how many arrived on `day` */ }
export const fateOdds = (f: Fate, linh: string[]) => Math.min(0.95, f.risk.p + (f.el && linh.includes(f.el) ? FATE_EL_BONUS : 0));
/** The state as it stands on `day`: FATE_PER_DAY new ones arrive (up to FATE_MAX waiting); the same one does not come back until FATE_RECENT others have.
 *  A day that was handed fewer (saved when the number was 2) is topped up. */
export function fatesOn(s: FateState | undefined, day: string, seed: string | number): FateState {
  const same = !!s && s.day === day, had = same ? s!.got ?? 2 : 0;
  if (same && had >= FATE_PER_DAY) return s!;
  const out: FateState = { day, n: s?.n || 0, list: (s?.list || []).slice(), recent: (s?.recent || []).slice(), done: same ? s!.done : [], got: had };
  for (let i = had; i < FATE_PER_DAY; i++) {
    out.got = i + 1;
    if (out.list.length >= FATE_MAX) continue;   // no room: that one is simply missed
    const busy = new Set([...out.recent, ...out.list.map((x) => x.k)]);
    const pool = FATES.filter((f) => !busy.has(f.id));
    const f = (pool.length ? pool : FATES)[hash32(`fate|${day}|${seed}|${i}`) % (pool.length || FATES.length)];
    out.list.push({ id: ++out.n, k: f.id });
    out.recent = [...out.recent, f.id].slice(-FATE_RECENT);
  }
  return out;
}

// ---------------------------------------------------------------- Phó Bản: điềm báo và thế trận
export type Stance = 'cong' | 'thu' | 'pha';
export const STANCES: { id: Stance; name: string; short: string }[] = [
  { id: 'cong', name: 'Cường Công', short: 'Dồn sức đánh' },
  { id: 'thu', name: 'Cố Thủ', short: 'Giữ thân, chờ thời' },
  { id: 'pha', name: 'Phá Giáp', short: 'Nhắm chỗ hiểm' },
];
export const stanceName = (s: Stance) => STANCES.find((x) => x.id === s)!.name;
/** Read the omen, choose the stance. The text hints, it never names the answer. */
export const OMENS: { text: string; answer: Stance; why: string }[] = [
  { answer: 'thu', text: 'Mắt nó đỏ rực, móng cào nát đá. Cả hang rung theo từng nhịp thở gấp.', why: 'Nó đang cuồng sát: ai giữ được thân thì đứng lâu.' },
  { answer: 'pha', text: 'Mình nó phủ một lớp thạch giáp mới mọc, đao kiếm dội lại leng keng.', why: 'Giáp dày: phải nhắm chỗ hiểm mà phá.' },
  { answer: 'cong', text: 'Nó nằm thu mình giữa hang, linh khí đang tụ chậm về đan điền.', why: 'Nó đang tụ lực, chưa kịp trở tay: dồn sức đánh ngay.' },
  { answer: 'thu', text: 'Gió trong hang đổi chiều liên tục. Nó đi vòng tròn, gầm không dứt.', why: 'Nó sắp quét diện rộng: phải giữ thân.' },
  { answer: 'pha', text: 'Vảy cũ chưa rụng, vảy mới đã chồng lên, ánh thép lạnh người.', why: 'Hai lớp vảy: phải xuyên qua mới đau.' },
  { answer: 'cong', text: 'Một vết thương cũ chưa khép bên sườn. Nó thở nặng, mắt lờ đờ.', why: 'Nó đang yếu: đây là lúc dốc toàn lực.' },
];
export const omenOfDay = (day: string) => OMENS[hash32(`omen|${day}`) % OMENS.length];
export const STANCE_HIT = 1.25, STANCE_TAKEN = 0.8, STANCE_BONUS = 0.25;
export interface RaidPlan { day: string; s: Stance }
export const stanceRight = (plan: RaidPlan | undefined, day: string) => !!plan && plan.day === day && plan.s === omenOfDay(day).answer;

// ---------------------------------------------------------------- Mục tiêu tuần
export const WEEK_NEED = 5;
export interface WeekGoal { w: number; days: string[]; got: boolean; owed: number }
/** The state in week `w`. A chest earned in an earlier week and not opened is kept (owed). */
export function weekOn(g: WeekGoal | undefined, w: number): WeekGoal {
  if (g && g.w === w) return g;
  const owed = (g?.owed || 0) + (g && !g.got && g.days.length >= WEEK_NEED ? 1 : 0);
  return { w, days: [], got: false, owed };
}
export const chestsReady = (g: WeekGoal) => g.owed + (!g.got && g.days.length >= WEEK_NEED ? 1 : 0);
export const WEEK_CHEST = { stonesPerLv: 200, item: 3, taming: 3 };
