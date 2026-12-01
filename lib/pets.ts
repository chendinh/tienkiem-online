// Linh Sủng: a small spirit pet that follows the cultivator (2026-11-28). A branch of its own, apart from the Linh Thú that are tamed and fight in the Party.
// A Linh Sủng never adds to its master's stats and never deals damage (2026-11-29, for balance): it has its OWN stats, and they only make its own support
// skill stronger. In every journey fight it also heals its master a little after each round (Hộ Chủ, 1-2% by form). Linh Lực is how much the skill gives, Linh Mẫn is the chance it acts after a won fight. Each species helps in its own way (Ngọc Thố heals,
// Vân Miêu adds Tu Vi, Kim Lý adds Linh Thạch, Tiên Hạc picks Linh Thảo, Huyền Quy heals rarely but much). One follows at a time; it sits in the "Linh Sủng" slot of the equipment screen, and the bag has a
// "Linh Sủng" tab next to "Vật phẩm" listing them all.
//
// Kept deliberately simple so a casual ("chill") player has nothing to manage:
//   - it hatches from a Linh Noãn (an egg). Only ONE egg is hatched at a time: while one is in the nest no other is found. Every character gets the first;
//   - the one that follows gains experience from every won fight, and never climbs above its master's Level ("thú không vượt chủ");
//   - three forms (Ấu Thể, Thành Thể, Linh Thể), reached at fixed Levels; each form makes its stats stronger;
//   - its Linh Lực and Linh Mẫn at Level 1 are rolled once when it hatches, within its species' range (2026-11-29). No grades or aptitude to read:
//     just the two numbers. After that they grow the same way for everyone with Level and form. A second egg of the same species is not kept as a
//     copy: its spirit goes into the one owned (experience, and that one keeps the better of each roll), so every egg is worth something;
//   - no hunger, nothing lost while away.
// The egg drop, the species, the rolls and whether a skill acts all use hash01 of the save's seed (never the journey's random streams),
// so a save without a Linh Sủng plays exactly as before.
// A Linh Sủng lives in its master's mind (tâm niệm), not in the world: its picture is an ink wash painting (thủy mặc), the opposite of the realistic Linh Thú,
// and the painting grows fuller with each form. It is drawn on its own (never from the character or an item) and the character's portrait never shows it.
// The pictures are a fixed set (species x form, drawn once by `npm run pregen -- --only pets`), so a player never costs a new picture.

export interface Pet { id: number; sp: string; lv: number; xp: number; luc?: number; man?: number }   // luc, man: its Linh Lực and Linh Mẫn at Level 1, rolled when it hatched (missing: the middle of the range)
export interface Egg { id: number; hatch: number }   // hatch: the tick it opens on (only the first egg of the list is in the nest)
// One line of the nest's history: what an egg opened into. `into`: the species it merged into (an egg of a species already owned), `better`: what it raised.
export interface HatchLog { at: number; sp: string; into?: string; better?: string }
export interface PetBox { list: Pet[]; on: number | null; eggs: Egg[]; news?: number[]; log?: HatchLog[] }   // log: the last eggs that opened, newest first   // news: new ones whose hatching the player has not watched yet (components/Pets.tsx PetHatch)

export type PetSkill = 'heal' | 'cult' | 'stones' | 'herb' | 'shield';   // shield: acts IN the fight (Huyền Quy), not after it
// What a fight row records of the Linh Sủng that followed: which one, its form, and, when its skill acted after the win, what it did (n: Sinh Lực, Tu Vi or Linh Thạch).
// The battle replay (components/BattleStage.tsx) shows it beside the hero and plays the skill at the end.
export interface PetSeen { sp: string; st: number; k?: PetSkill; n?: number }
export interface PetSpecies {
  id: string; name: string;
  skill: string;           // the name of its support skill
  kind: PetSkill;          // what the skill does after a won fight: heal its master (Linh Lực = % of the maximum Sinh Lực), add Linh Lực % to the Tu Vi / Linh Thạch of that fight, or bring Linh Lực stalks of Linh Thảo
  luc: [number, number, number];   // Linh Lực at Level 1 is rolled from the first to the second number when it hatches; the third is what each Level adds (before the form's multiplier)
  man: [number, number, number];   // Linh Mẫn (chance in %, see PET.manCap), the same way
  en: string;              // what it looks like, for the painting
  enter: string;           // what came out of the egg and flew into its master (a light, a breath of qi or a scent)
  how: 'light' | 'qi' | 'scent';   // the same, for the hatching scene
  lore: string;            // its legend, in the Sưu Tập and its popup
  hue: string;             // its colour in the interface
}
export const PET_SPECIES: PetSpecies[] = [
  { id: 'tho', name: 'Ngọc Thố', skill: 'Hồi Xuân', kind: 'heal', luc: [3, 5, 0.2], man: [18, 32, 0.5], hue: '#9fe0d0',
    enter: 'một vệt ánh trăng mát lạnh', how: 'light',
    lore: 'Tương truyền thỏ ngọc giã thuốc trên cung Quảng Hàn. Vệt trăng ấy còn vương dược khí, nên Ngọc Thố giỏi xoa dịu vết thương của chủ.',
    en: 'the Jade Rabbit of the Moon Palace, a mythical spirit beast: a slender rabbit as luminous as white jade, extraordinarily long ears flowing back like silk ribbons with jade-green tips, jade-green auspicious cloud-scroll markings on its body, a golden crescent moon on its forehead and a thin moon halo behind it, a long celestial silk ribbon floating around it' },
  { id: 'meo', name: 'Vân Miêu', skill: 'Ngộ Đạo', kind: 'cult', luc: [10, 20, 0.4], man: [18, 32, 0.5], hue: '#b9c8ff',
    enter: 'một luồng mây khí lững lờ', how: 'qi',
    lore: 'Mây đến rồi đi, chẳng vướng bận điều gì. Có Vân Miêu nằm trong tâm, lòng chủ lặng như mặt hồ, ngộ đạo nhanh hơn.',
    en: 'the Cloud Spirit Cat, an ancient mythical beast and clearly not a house cat: a lithe long-bodied feline with tall tufted ears, narrow glowing golden eyes, silver-blue fur with ancient cloud-scroll markings, a flowing mane of mist, two very long tails that curl into auspicious clouds, a small round jade disc on a red silk cord at its neck, its paws standing on clouds' },
  { id: 'ca', name: 'Kim Lý', skill: 'Chiêu Tài', kind: 'stones', luc: [10, 20, 0.4], man: [15, 29, 0.5], hue: '#ffcf6e',
    enter: 'một làn hương sen thoang thoảng', how: 'scent',
    lore: 'Cá chép vượt Long Môn mang theo phúc khí của sông nước. Kim Lý nằm trong tâm ai, tài lộc tự tìm đến người ấy.',
    en: 'the Golden Dragon Carp that is turning into a dragon at the Dragon Gate: a koi body with gold and vermilion scales, long curling dragon whiskers, small branching golden antlers, very long fins and tail flowing like silk ribbons, a glowing pearl floating before it, leaping above stylised ancient Chinese ink waves' },
  // 2026-11-30. Tiên Hạc: Linh Thảo is worth 1 Linh Thạch, so a day of it stays near what Kim Lý brings. Huyền Quy (2026-12-02): defence, not healing: Linh Lực % less damage taken, and Linh Mẫn % chance a fight to take one whole blow of the foe for its master, once
  { id: 'hac', name: 'Tiên Hạc', skill: 'Hái Thảo', kind: 'herb', luc: [1, 2, 0.05], man: [8, 14, 0.2], hue: '#ffb0a0',
    enter: 'một đạo ráng hồng ấm áp', how: 'light',
    lore: 'Hạc tiên ngậm cỏ linh bay về từ đảo Bồng Lai. Nó quen đường đến những nơi linh thảo mọc, thỉnh thoảng lại mang về cho chủ một nhành.',
    en: 'an immortal red-crowned crane of Penglai, a mythical spirit bird: pure white feathers, a glowing cinnabar crown, very long elegant black and white tail plumes flowing like ribbons, golden cloud-scroll markings on its wings, holding a glowing jade-green spirit herb in its beak, wings spread above stylised clouds' },
  { id: 'quy', name: 'Huyền Quy', skill: 'Huyền Giáp', kind: 'shield', luc: [3, 5, 0.1], man: [10, 18, 0.3], hue: '#8fe08a',
    enter: 'một hơi nước trầm tĩnh như từ đáy hồ sâu', how: 'qi',
    lore: 'Rùa huyền sống ngàn năm, thở chậm hơn núi mọc. Mai nó khắc chòm sao và quẻ cổ; nằm trong tâm ai, đòn đánh vào người ấy như rơi trên đá núi, có khi trượt hẳn đi.',
    en: 'the Black Tortoise spirit, an ancient mythical beast: a single tortoise with a dark jade shell carved with golden constellation and trigram-like patterns, a small dragon-like head with long white whisker brows, a long flowing tail of pale green spirit mist, walking on stylised ancient water waves, no snake' },
];
export const PET = {
  hatchTicks: 1440,        // 2 hours of game time (5 s ticks)
  eggDropP: 1 / 2500,      // per won fight while the nest is empty; a character that plays all day wins about 4000 fights (far fewer while it waits at a Bình Cảnh)
  eggMax: 1,               // one egg is hatched at a time
  listMax: 12,             // Linh Sủng kept; a hatch of a species already owned gives that one experience instead (no duplicates to sort)
  logMax: 20,              // lines kept in the nest's history
  dupXp: 1500,             // what such a hatch gives (about one Level in mid game, several early on)
  xpPerWin: 1,
  xpPerLevel: 120,         // experience from Level n to n+1 is xpPerLevel * n: Thành Thể (Lv9) after about 4300 wins, Linh Thể (Lv17) after about 16000. A new one needs a few days to catch up with its master
  manCap: 75,              // Linh Mẫn never passes this (a skill never acts after every fight)
  guardPct: [1, 1.5, 2],   // Hộ Chủ: in a journey fight, at the end of every round, it heals its master this % of the maximum Sinh Lực (by form: Ấu Thể, Thành Thể, Linh Thể).
                           // A fight lasts about 12 rounds. 10 characters x 1 day: Linh Thạch +15% / +36% / +58% against none (2-5% doubled it)
};
export const STAGES = [
  { name: 'Ấu Thể', from: 1, mult: 1 },
  { name: 'Thành Thể', from: 9, mult: 1.2 },    // when the master is Kim Đan
  { name: 'Linh Thể', from: 17, mult: 1.45 },   // when the master is Hóa Thần
];

// The story of the Linh Sủng (2026-11-29): told in the Sưu Tập (its "Linh Sủng" tab), in the bag's Linh Sủng tab and by the hatching scene.
export const PET_STORY = {
  title: 'Tâm Họa Ký',
  short: 'Linh Sủng nở từ Linh Noãn rồi nhập vào tâm ngươi. Nó không có hình hài, nên được vẽ lại bằng tranh.',
  text: [
    'Linh Noãn là linh khí trời đất kết lại thành một quả trứng nhỏ, cầm lên thấy ấm như hơi thở.',
    'Nó không nở ra một con vật. Khi vỏ nứt, thứ bên trong hóa thành một luồng khí, một vệt sáng hay một làn hương, bay thẳng vào người đã ấp nó rồi lặng xuống tâm. Từ đó nó là Ấu Thể, sống trong tâm niệm của chủ.',
    'Linh Sủng không có thân xác. Không ai nhìn thấy nó, chỉ người mang nó cảm được. Vì thế người tu tiên vẽ nó lại bằng mực trên giấy Tuyên: bức tranh chính là hình của nó. Mỗi lần nó hóa dạng, bức tranh lại thêm nét: vài nét mực thưa của Ấu Thể, nét đầy của Thành Thể, rồi bức tranh trọn vẹn ánh nhũ vàng của Linh Thể.',
    'Nó không đánh thay chủ. Trong trận, nó lặng lẽ giữ hơi thở cho chủ sau mỗi hiệp. Sau trận thắng, đôi khi nó giúp chủ một tay theo cách riêng của mình.',
  ],
};
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
// The lines of the hatching scene, one per beat.
export const hatchLines = (sp: string) => {
  const s = PSP(sp);
  return ['Linh Noãn khẽ nứt.', `${cap(s.enter)} thoát ra, bay thẳng vào tâm ngươi.`, 'Nó không có hình hài. Ngươi vẽ lại nó bằng mực.', `${s.name} đã an trú trong tâm, thành Ấu Thể.`];
};
// What the journey says when an egg opens: a new one, or one more of a species already in the heart.
export const hatchSay = (sp: string, follows: boolean) =>
  `Linh Noãn nứt vỡ. ${cap(PSP(sp).enter)} bay thẳng vào tâm ngươi: ${PSP(sp).name} đã an trú, thành Ấu Thể${follows ? ' và theo ngươi ra trận' : ''}.`;
export const hatchSayAgain = (sp: string, into: string, better: string) =>
  `Linh Noãn nứt vỡ. Lại ${PSP(sp).enter} nhập tâm, hòa vào ${into} của ngươi${better ? ` (${better})` : ''}.`;

export const PSP = (id: string) => PET_SPECIES.find((s) => s.id === id) || PET_SPECIES[0];
export const stageOf = (lv: number) => (lv >= STAGES[2].from ? 2 : lv >= STAGES[1].from ? 1 : 0);
export const xpNeed = (lv: number) => PET.xpPerLevel * lv;
// The rolls of a new one (r1, r2 in [0, 1)): whole numbers, every value of the range as likely.
const pick = (r: [number, number, number], x: number) => r[0] + Math.min(r[1] - r[0], Math.floor(x * (r[1] - r[0] + 1)));
export function rollBase(sp: string, r1: number, r2: number): { luc: number; man: number } {
  const s = PSP(sp);
  return { luc: pick(s.luc, r1), man: pick(s.man, r2) };
}
const mid = (r: [number, number, number]) => Math.round((r[0] + r[1]) / 2);
// Its own stats: its rolls, then Level and form.
export function petStats(p: Pet): { luc: number; man: number } {
  const s = PSP(p.sp), m = STAGES[stageOf(p.lv)].mult;
  const l0 = p.luc ?? mid(s.luc), m0 = p.man ?? mid(s.man);
  return { luc: Math.round((l0 + s.luc[2] * (p.lv - 1)) * m), man: Math.min(PET.manCap, Math.round((m0 + s.man[2] * (p.lv - 1)) * m)) };
}
// Hộ Chủ, what every Linh Sủng does in a fight (2026-11-29): its share of the master's Sinh Lực healed after each round.
export const guardPct = (lv: number) => PET.guardPct[stageOf(lv)];
export const GUARD = 'Hộ Chủ';
export const guardText = (lv: number) => `Mỗi hiệp trong trận, hồi ${String(guardPct(lv)).replace('.', ',')}% Sinh Lực cho chủ.`;
// What its skill does, with its numbers, in the player's words.
export const skillText = (p: Pet): string => { const { luc, man } = petStats(p); return skillLine(p.sp, luc, man); };
export function skillLine(sp: string, luc: number, man: number): string {
  const s = PSP(sp);
  if (s.kind === 'shield') return `Trong trận, giảm ${luc}% sát thương chủ nhận vào; ${man}% cơ hội đỡ trọn một chiêu của địch (mỗi trận một lần).`;
  const what = s.kind === 'heal' ? `hồi ${luc}% Sinh Lực cho chủ` : s.kind === 'herb' ? `hái thêm ${luc} Linh Thảo` : s.kind === 'cult' ? `ngộ thêm ${luc}% Tu Vi của trận` : `nhặt thêm ${luc}% Linh Thạch của trận`;
  return `Sau mỗi trận thắng, ${man}% cơ hội ${what}.`;
}
export const petArt = (sp: string, stage: number) => `/art/pets/${sp}_${stage}.jpg`;
export const EGG_ART = '/art/pets/egg.jpg';

export const newBox = (): PetBox => ({ list: [], on: null, eggs: [] });
export const following = (box: PetBox | undefined | null): Pet | null => (box && box.on !== null ? box.list.find((p) => p.id === box.on) || null : null);

// Experience. It stops at its master's Level: the bar stays full until the master climbs.
export function addXp(p: Pet, n: number, masterLv: number): { up: number; stage: boolean } {
  if (n <= 0) return { up: 0, stage: false };
  const st0 = stageOf(p.lv);
  let up = 0;
  p.xp += n;
  while (p.xp >= xpNeed(p.lv) && p.lv < masterLv) { p.xp -= xpNeed(p.lv); p.lv++; up++; }
  if (p.lv >= masterLv) p.xp = Math.min(p.xp, xpNeed(p.lv));
  return { up, stage: stageOf(p.lv) > st0 };
}
export function gainXp(box: PetBox, n: number, masterLv: number): { up: number; stage: boolean } {
  const p = following(box);
  return p ? addXp(p, n, masterLv) : { up: 0, stage: false };
}

// The species an egg opens into: from the save's seed and the egg's id alone.
export const hatchSpecies = (r: number) => PET_SPECIES[Math.min(PET_SPECIES.length - 1, Math.floor(r * PET_SPECIES.length))].id;
