// Vân Hải, the cloud sea of Nông Trại Tu Tiên: ten lands afloat and the islets between them, who lives there, and the ways through the air.
// Nothing here draws or moves: buildWorld() lays out tiles and things from fixed seeds, so a day's world is the same for everybody.
const h32 = (...n: number[]) => { let h = 2166136261; for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };

// The map is counted from the farm: its own corner is (0, 0), so the land to the north and west has negative numbers.
export const WORLD = { ox: 100, oy: 120, w: 300, h: 284 };
export const TILE = { grass: 0, path: 1, water: 2, dock: 3, plaza: 5, wall: 7, steps: 8, cloud: 10 } as const;
export type Tune = 'home' | 'town' | 'high' | 'still' | 'fly' | 'war';
export type Isle = { id: string; name: string; sub: string; look: string; cx: number; cy: number; rx: number; ry: number; tune: Tune; find?: string; els: string[]; dusk?: number; about: string };
export const ISLES: Isle[] = [
  { id: 'nha', name: 'Linh Điền Đảo', sub: 'Nhà của bạn', look: '', cx: 13, cy: 18, rx: 27, ry: 28, tune: 'home', els: [], about: 'Ruộng linh thảo, chuồng linh thú và gốc đào già.' },
  { id: 'tran', name: 'Vân Tập Trấn', sub: 'Chợ trên mây, bốn mùa lá đỏ', look: 'thu', cx: 92, cy: 14, rx: 29, ry: 23, tune: 'town', find: 'laphong', els: ['Thổ', 'Kim'], about: 'Phố chợ đông vui nhất Vân Hải. Phi thuyền ghé bến phía bắc.' },
  { id: 'son', name: 'Thanh Loan Sơn Thành', sub: 'Thành đá dựa lưng vào núi', look: 'thanhvan', cx: 20, cy: -72, rx: 33, ry: 31, tune: 'high', find: 'tra', els: ['Mộc', 'Dương'], about: 'Ba tầng thành, tháp bảy tầng, tiếng chuông buổi sớm.' },
  { id: 'truc', name: 'Trúc Hải', sub: 'Biển trúc rì rào', look: 'ha', cx: -56, cy: 10, rx: 22, ry: 21, tune: 'still', find: 'mang', els: ['Mộc', 'Thổ'], about: 'Đi trong trúc nghe như có người thổi sáo.' },
  { id: 'tuyet', name: 'Tuyết Phong', sub: 'Tuyết không bao giờ tan', look: 'dong', cx: 96, cy: -64, rx: 24, ry: 21, tune: 'still', find: 'daobang', els: ['Thủy', 'Dương'], about: 'Có suối nước nóng giữa trời tuyết.' },
  { id: 'hoa', name: 'Hỏa Diệm Đảo', sub: 'Lửa ngủ dưới chân', look: 'xichviem', cx: 90, cy: 92, rx: 24, ry: 21, tune: 'high', find: 'hoangoc', els: ['Hỏa'], dusk: .1, about: 'Ngọn núi lửa già, thợ rèn nào cũng mơ tới một lần.' },
  { id: 'nguyet', name: 'Nguyệt Hồ', sub: 'Nơi trăng xuống tắm', look: 'hannguyet', cx: -50, cy: 84, rx: 25, ry: 21, tune: 'still', find: 'nguyetchau', els: ['Âm', 'Thủy'], dusk: .3, about: 'Ở đây lúc nào cũng là đêm, mặt hồ giữ một vầng trăng.' },
  { id: 'kiem', name: 'Vạn Kiếm Trủng', sub: 'Kiếm ngủ, người đã đi', look: 'loivan', cx: 18, cy: 137, rx: 24, ry: 18, tune: 'high', find: 'kiemtuy', els: ['Lôi', 'Kim'], dusk: .2, about: 'Nghìn thanh kiếm cắm xuống đất sau trận chiến xưa.' },
  { id: 'dao', name: 'Bàn Đào Viên', sub: 'Đào nở ba nghìn năm một lần', look: 'xuan', cx: -52, cy: -64, rx: 22, ry: 20, tune: 'still', find: 'tiendao', els: ['Mộc', 'Dương'], about: 'Vườn đào của tiên, cánh hoa rơi mãi không hết.' },
  { id: 'cung', name: 'Thiên Cung Cổ Tích', sub: 'Cung điện bỏ quên của tiên nhân', look: 'thankhu', cx: 160, cy: 16, rx: 21, ry: 19, tune: 'high', find: 'tienngoc', els: ['Dương', 'Kim'], dusk: .05, about: 'Cột ngọc vẫn đứng, gương trời vẫn sáng.' },
];
export const isleOf = (id: string) => ISLES.findIndex((i) => i.id === id);

// ---------- what each far land gives
export const FINDS: Record<string, { name: string; sell: number; isle: string }> = {
  mang: { name: 'Măng Ngọc', sell: 60, isle: 'truc' }, laphong: { name: 'Lá Phong Đỏ', sell: 46, isle: 'tran' }, tra: { name: 'Vân Vụ Trà', sell: 80, isle: 'son' }, daobang: { name: 'Băng Tủy', sell: 110, isle: 'tuyet' }, hoangoc: { name: 'Hỏa Ngọc', sell: 130, isle: 'hoa' },
  nguyetchau: { name: 'Nguyệt Châu', sell: 120, isle: 'nguyet' }, kiemtuy: { name: 'Kiếm Tủy', sell: 140, isle: 'kiem' }, tiendao: { name: 'Tiên Đào', sell: 100, isle: 'dao' }, tienngoc: { name: 'Tiên Ngọc', sell: 180, isle: 'cung' },
};
export type Mount = { id: string; name: string; how: string; price?: number };
export const MOUNTS: Mount[] = [   // in the order of public/art/pixel/mounts.png
  { id: 'kiem', name: 'Phi Kiếm', how: 'Có sẵn' }, { id: 'may', name: 'Cân Đẩu Vân', how: 'Kết thân với Trà Lão ở Vân Tập Trấn' }, { id: 'holo', name: 'Tử Kim Hồ Lô', how: 'Mua ở Vạn Bảo Các, Vân Tập Trấn', price: 6000 },
  { id: 'sen', name: 'Liên Diệp', how: 'Kết thân với Nguyệt Cô ở Nguyệt Hồ' }, { id: 'hac', name: 'Hạc Giấy', how: 'Kết thân với Đào Tiên ở Bàn Đào Viên' }, { id: 'but', name: 'Thần Bút', how: 'Kết thân với Trúc Âm ở Trúc Hải' }, { id: 'rong', name: 'Thanh Long', how: 'Đọc đủ các Tiên Tích' }, { id: 'kimdiep', name: 'Kim Diệp Thuyền', how: 'Nuôi Cây Thế Giới tới khi chạm trời' },
];

// ---------- the people. want: what they may ask for; gift: what comes with the third heart
export type Npc = { id: string; name: string; role: string; isle: string; at: [number, number]; look: number; say: string[]; want: string[]; gift?: { mount?: string; decor?: [string, number]; gold?: number }; shop?: 'seed' | 'mount' };
export const HEARTS = 5;
export const NPCS: Npc[] = [   // look: the row in public/art/pixel/folk.png; at: tiles from the heart of the land
  { id: 'vanbao', name: 'Kim Bất Hoán', role: 'Chủ Vạn Bảo Các', isle: 'tran', at: [-15, 1], look: 0, shop: 'mount', say: ['Vào đây, vào đây! Thứ gì bay được ta cũng có.', 'Hồ lô này chở được cả một mùa gặt.', 'Tiền bạc như mây, tới rồi đi. Tới chỗ ta thì hơi lâu đi.'], want: ['k:tienngoc', 'k:hoangoc', 'e:kim'], gift: { decor: ['koi', 1], gold: 800 } },
  { id: 'camnuong', name: 'Cẩm Nương', role: 'Thợ may', isle: 'tran', at: [11, 1], look: 1, say: ['Áo đẹp phải để gió mặc cùng.', 'Ta nhuộm vải bằng lá phong, mỗi tấm một sắc đỏ.', 'Bộ áo trong tủ nhà ngươi, ta nhận ra đường kim của mẹ ta.'], want: ['k:laphong', 'k:tiendao', 'h:camlo'], gift: { decor: ['arch', 1] } },
  { id: 'tralao', name: 'Trà Lão', role: 'Chủ trà lâu', isle: 'tran', at: [3, 1], look: 2, say: ['Uống chén trà đã. Mây còn đó, không bay mất đâu.', 'Hồi trẻ ta cưỡi mây đi bán trà, giờ mây nằm nhà với ta.', 'Trà ngon ở chỗ nước, nước ngon ở chỗ lòng yên.'], want: ['k:tra', 'k:tiendao', 'h:tuyetlien'], gift: { mount: 'may' } },
  { id: 'keo', name: 'Tiểu Đường', role: 'Bán kẹo hồ lô', isle: 'tran', at: [-7, 9], look: 3, say: ['Kẹo hồ lô đây! Một xâu sáu viên, ăn hết sáu nỗi buồn!', 'Em từng thấy cá Côn bơi dưới mây, to bằng cả cái trấn.', 'Anh chị bay nhanh thế có chóng mặt không?'], want: ['h:xichviem', 'k:tiendao', 'h:thanhlinh'], gift: { decor: ['lantern', 3] } },
  { id: 'nguong', name: 'Vân Ngư Ông', role: 'Câu cá trong mây', isle: 'tran', at: [20, 11], look: 4, say: ['Suỵt. Cá mây nhát lắm.', 'Ba mươi năm ta câu được một con, rồi thả nó đi.', 'Mây hôm nay lặng, bay đường xa được đấy.'], want: ['go', 'k:mang', 'k:nguyetchau'], gift: { decor: ['koi', 1] } },
  { id: 'chuongmon', name: 'Thanh Huyền', role: 'Chưởng môn Thanh Loan', isle: 'son', at: [-3, -12], look: 5, say: ['Kiếm nhanh không bằng tâm tĩnh.', 'Từ đây nhìn xuống, ruộng nhà ngươi nhỏ như một con dấu.', 'Người biết trồng cây thì cũng biết luyện kiếm, đều là chờ đúng lúc.'], want: ['k:kiemtuy', 'H:thanhlinh', 'k:tienngoc'], gift: { decor: ['pillar', 2] } },
  { id: 'lacvan', name: 'Lạc Vân', role: 'Đại sư tỷ', isle: 'son', at: [7, 3], look: 6, say: ['Bay thấp thôi, mới nghe được tiếng mây.', 'Ta tập kiếm lúc gà chưa gáy, vì lúc đó sư phụ cũng chưa dậy.', 'Trên Vân Đài, đừng đứng yên quá ba nhịp thở.'], want: ['k:tra', 'e:moc', 'k:laphong'], gift: { decor: ['bamboo', 3], gold: 500 } },
  { id: 'thietson', name: 'Thiết Sơn', role: 'Thợ rèn', isle: 'son', at: [-13, 4], look: 7, say: ['Đưa đây coi! Kiếm này còn gõ được trăm búa nữa.', 'Lửa ở Hỏa Diệm Đảo mới là lửa. Lửa ở đây chỉ đủ nướng khoai.', 'Tay ta chai rồi, nhưng cầm hoa vẫn nhẹ.'], want: ['da', 'k:hoangoc', 'k:kiemtuy'], gift: { decor: ['urn', 1], gold: 600 } },
  { id: 'trucam', name: 'Trúc Âm', role: 'Nhạc sư', isle: 'truc', at: [1, 1], look: 8, say: ['Ngươi có nghe không? Trúc đang thở.', 'Ta viết nhạc bằng bút thường, bút thần thì để bay.', 'Khúc này chưa có tên. Ngươi đặt giúp ta nhé.'], want: ['k:mang', 'k:nguyetchau', 'h:tuvan'], gift: { mount: 'but' } },
  { id: 'tuyetnhi', name: 'Tuyết Nhi', role: 'Người giữ suối ấm', isle: 'tuyet', at: [-5, 3], look: 9, say: ['Lạnh thì xuống suối ngồi, đừng ngại.', 'Mỗi bông tuyết ta đều đặt tên. Hôm nay hết tên rồi.', 'Ở đây im tới mức nghe được tuyết rơi trên tóc.'], want: ['k:daobang', 'k:hoangoc', 'h:linhchi'], gift: { decor: ['bonsai', 2] } },
  { id: 'hoalao', name: 'Hỏa Lão', role: 'Canh núi lửa', isle: 'hoa', at: [-9, 9], look: 10, say: ['Núi ngủ, ta cũng ngủ. Nó trở mình thì ta dậy.', 'Trứng luộc ở miệng núi, ba hơi thở là chín.', 'Đừng sợ lửa. Sợ kẻ không biết sợ lửa.'], want: ['k:daobang', 'k:hoangoc', 'h:bangtam'], gift: { decor: ['toad', 1] } },
  { id: 'nguyetco', name: 'Nguyệt Cô', role: 'Người chèo trăng', isle: 'nguyet', at: [0, 12], look: 11, say: ['Trăng dưới hồ tròn hơn trăng trên trời, vì nó không phải đi đâu.', 'Ta chờ một người. Chờ mãi thành quen, giờ thấy chờ cũng vui.', 'Nói khẽ thôi, sen đang ngủ.'], want: ['k:nguyetchau', 'h:kimlien', 'k:daobang'], gift: { mount: 'sen' } },
  { id: 'kiemsi', name: 'Kiếm Si', role: 'Người nhặt kiếm', isle: 'kiem', at: [6, 5], look: 12, say: ['Một nghìn không trăm linh ba thanh. Ta đếm lại từ đầu mười hai lần rồi.', 'Thanh nào cũng có tên, chỉ là không còn ai gọi.', 'Nghe kỹ đi, lúc trời sắp mưa chúng nó hát.'], want: ['k:kiemtuy', 'e:loi', 'da'], gift: { decor: ['crystal', 2] } },
  { id: 'daotien', name: 'Đào Tiên', role: 'Chủ vườn đào', isle: 'dao', at: [2, 4], look: 13, say: ['Ăn một quả thôi nhé, ba quả là say cả trăm năm.', 'Cánh hoa rơi là thư ta viết cho gió.', 'Ta gấp hạc giấy, thổi một hơi là nó bay thật.'], want: ['k:tiendao', 'h:camlo', 'k:laphong'], gift: { mount: 'hac' } },
  { id: 'tienquan', name: 'Vô Danh Tiên Quan', role: 'Người cuối cùng ở lại', isle: 'cung', at: [4, 7], look: 14, say: ['Họ đi cả rồi. Ta ở lại tắt đèn, rồi quên mất.', 'Gương kia soi được nơi ngươi muốn về nhất. Với ta nó luôn tối.', 'Đừng tìm đường lên trời. Trời ở ngay dưới chân ngươi đấy.'], want: ['k:tienngoc', 'h:uminh', 'H:camlo'], gift: { decor: ['crystal', 1], gold: 3000 } },
];

// ---------- old stones with a line of a story each. Read in any order, they tell how the sky was broken
export const STELES: { isle: string; at: [number, number]; title: string; text: string }[] = [
  { isle: 'nha', at: [-15, 9], title: 'Bia dựng ruộng', text: 'Người đầu tiên cắm cuốc ở đây không tìm tiên. Người ấy chỉ muốn một chỗ trồng rau mà nhìn thấy mặt trời mọc.' },
  { isle: 'tran', at: [-21, 9], title: 'Chợ phiên đầu tiên', text: 'Ba chiếc thuyền mắc cạn trên mây. Họ trải chiếu đổi muối lấy trà, tới tối không ai muốn về.' },
  { isle: 'tran', at: [14, -13], title: 'Bến Phi Thuyền', text: 'Thuyền cập bến không cần neo. Chỉ cần có người trên bờ gọi tên.' },
  { isle: 'son', at: [20, -14], title: 'Tháp bảy tầng', text: 'Mỗi tầng xây bởi một đời chưởng môn. Tầng thứ tám để trống, dành cho người chịu xuống núi.' },
  { isle: 'son', at: [-20, 17], title: 'Thanh Loan', text: 'Chim loan xanh đậu ở đây một đêm, sáng ra đá thành thành quách.' },
  { isle: 'truc', at: [-12, -8], title: 'Cây trúc đầu tiên', text: 'Có người trồng một đốt sáo gãy. Ba trăm năm sau thành biển trúc.' },
  { isle: 'tuyet', at: [13, -6], title: 'Lời nhắn trong băng', text: 'Nếu ngươi đọc được dòng này thì mùa đông đã tha cho ta. Ta đi trước, lửa vẫn để lại.' },
  { isle: 'hoa', at: [-15, 12], title: 'Giao ước với lửa', text: 'Núi hứa không thức giấc, người hứa không quên nó đang ngủ.' },
  { isle: 'nguyet', at: [-15, 6], title: 'Vầng trăng thứ hai', text: 'Đêm trời vỡ, một mảnh trăng rơi xuống hồ. Từ đó hồ không có ban ngày.' },
  { isle: 'kiem', at: [-13, 3], title: 'Trận cuối', text: 'Không ai thắng. Họ cắm kiếm xuống đất, rồi cùng nhau đi tìm người còn sống.' },
  { isle: 'kiem', at: [15, -5], title: 'Thanh kiếm không tên', text: 'Chủ của nó dặn: đừng khắc tên ta, khắc tên những người ta không kịp cứu.' },
  { isle: 'dao', at: [-12, 5], title: 'Hội Bàn Đào', text: 'Bàn tiệc bày cho một trăm vị. Chỉ có một đứa bé chăn trâu tới, nên tiên cho nó cả vườn.' },
  { isle: 'cung', at: [-12, 6], title: 'Ngày trời vỡ', text: 'Cung điện nặng quá, trời không đỡ nổi. Đất liền nứt ra, trôi thành những hòn đảo.' },
  { isle: 'cung', at: [12, -3], title: 'Gương Trời', text: 'Gương không soi mặt, chỉ soi nơi đã từng hạnh phúc.' },
];
const ISLET_STORIES: [string, string][] = [
  ['Tảng đá ngồi', 'Hai ông lão đánh cờ ở đây. Ván cờ chưa xong, họ hẹn kiếp sau.'], ['Dấu chân nhỏ', 'Đứa bé nhảy từ đảo này sang đảo kia, tưởng mây là đất. Mây thương, nên đỡ.'], ['Chiếc dép rơi', 'Ai rơi một chiếc dép thì quay lại lấy. Ta giữ giùm chín mươi năm rồi.'],
  ['Cá Côn', 'Nó bơi dưới mây để tìm biển. Không ai nỡ nói biển đã hóa thành mây.'], ['Hòn đảo đi lạc', 'Đảo này trước ở phía nam. Nó thích gió bắc nên tự dời nhà.'], ['Ngọn đèn', 'Thắp cho người bay đêm. Dầu cạn thì đom đóm thay phiên.'],
  ['Cây cô đơn', 'Nó mọc một mình nên vươn rất thẳng. Chim đậu lại kể chuyện cho nó nghe.'], ['Lời hẹn', 'Ta chờ ở đây tới khi hoa nở. Hoa nở rồi, ta lại chờ tới khi hoa tàn.'],
];
/** Every old stone there is. Those of the small islands come and go with them. */
export const STONE_LIST: { title: string; text: string; z: number }[] = [...STELES.map((q) => ({ title: q.title, text: q.text, z: isleOf(q.isle) })).sort((a, b) => a.z - b.z), ...ISLET_STORIES.map(([title, text]) => ({ title, text, z: 99 }))];
export const STONES = STONE_LIST.map((q) => q.title);
/** The roads of light between the lands: pairs of ids. */
export const TRAILS: [string, string][] = [['nha', 'tran'], ['nha', 'son'], ['nha', 'truc'], ['nha', 'kiem'], ['tran', 'cung'], ['tran', 'tuyet'], ['tran', 'hoa'], ['truc', 'dao'], ['truc', 'nguyet'], ['son', 'tuyet'], ['son', 'dao'], ['kiem', 'nguyet'], ['kiem', 'hoa']];

// ---------- laying it all out
export type Thing = { k: string; s: 't' | 'b' | 'w'; x: number; y: number; z: number };   // s: which sheet (things, build, world); x, y in pixels at the foot; z: the land it stands on
export type Spot = { x: number; y: number; r: number; kind: 'sit'; name: string };
/** The small islands drift: every morning there are others. They are on no map. */
export type Drift = 'ruong' | 'bia' | 'vuon' | 'tinh' | 'thuong' | 'suoi' | 'hat' | 'phe' | 'thu' | 'cong';
export type Islet = { x: number; y: number; r: number; look: string; kind: Drift; name: string; sub: string };
const DRIFT: Record<Drift, { n: number; sub: string; names: string[] }> = {
  ruong: { n: 3, sub: 'Ai đó bỏ quên một chiếc rương', names: ['Đảo Rương Quên', 'Cồn Vô Chủ', 'Đảo Của Rơi'] }, bia: { n: 3, sub: 'Có một phiến bia cũ', names: ['Đảo Chữ Mờ', 'Cồn Kể Chuyện', 'Đảo Nhớ'] }, vuon: { n: 2, sub: 'Quả ngọt rụng đầy gốc cây', names: ['Vườn Trôi', 'Đảo Trái Chín'] }, tinh: { n: 1, sub: 'Linh tinh mọc thành cụm', names: ['Đảo Tinh Quang', 'Cồn Lấp Lánh'] }, thuong: { n: 1, sub: 'Hàng lạ, giá mềm', names: ['Sạp Trên Mây'] },
  suoi: { n: 1, sub: 'Nước ấm, khói nhẹ', names: ['Suối Mơ', 'Hồ Ấm'] }, hat: { n: 1, sub: 'Gió gom hạt giống về đây', names: ['Đảo Gieo Mây', 'Cồn Hạt Gió'] }, phe: { n: 2, sub: 'Nhà cũ của một vị tiên', names: ['Phế Viên', 'Nhà Cũ Trên Mây'] }, thu: { n: 1, sub: 'Linh thú đang nghỉ chân', names: ['Đảo Ngủ Trưa', 'Cồn Vuốt Ve'] }, cong: { n: 1, sub: 'Bước qua là tới đảo khác', names: ['Cổng Trăng Lạc'] },
};
const LOOKS = ['xuan', 'ha', 'thu', 'dong', 'thanhvan', 'hannguyet', 'xichviem', 'loivan', 'thankhu'];
export type World = {
  tiles: Uint8Array; zone: Uint8Array; solid: Uint8Array; things: Thing[]; lamps: [number, number, number][]; npcs: { npc: Npc; x: number; y: number }[]; steles: { x: number; y: number; title: string; text: string; z: number }[]; boxes: { x: number; y: number; z: number }[];
  spots: Spot[]; orbs: [number, number][]; ports: [number, number][]; finds: [number, number][][]; steam: [number, number][]; islets: Islet[]; loot: { x: number; y: number; z: number; id: string }[]; gates: { x: number; y: number; z: number }[]; stalls: { x: number; y: number; z: number }[];
};
export const idx = (x: number, y: number) => (y + WORLD.oy) * WORLD.w + x + WORLD.ox;
export const inside = (x: number, y: number) => x >= -WORLD.ox && y >= -WORLD.oy && x < WORLD.w - WORLD.ox && y < WORLD.h - WORLD.oy;
/** The ground of the farm itself, kept clear for it: game.ts builds the house, the field, the pen and the pond there. */
export const YARD = { x: -1, y: -1, w: 29, h: 38 };

/** Where the World Tree stands, in the meadow on the way to the east shore. */
export const GREAT = { x: 31, y: 32 };

let made: World | null = null, last = 1; const days = new Map<number, World>();
/** The world of a day: the great lands, which never change, and the islands of that morning. Without a day, the one asked for last. */
export function buildWorld(day = last): World {
  last = day; let w = days.get(day); if (!w) { w = drift(lands(), day); if (days.size > 3) days.delete(days.keys().next().value!); days.set(day, w); } return w;
}
function drift(b: World, day: number): World {
  const w: World = { ...b, tiles: b.tiles.slice(), zone: b.zone.slice(), solid: b.solid.slice(), things: [...b.things], lamps: [...b.lamps], steles: [...b.steles], boxes: [...b.boxes], spots: [...b.spots], steam: [...b.steam], islets: [], loot: [], gates: [], stalls: [] }, h = (...n: number[]) => h32(day, 4177, ...n);
  const kinds = (Object.keys(DRIFT) as Drift[]).flatMap((k) => Array<Drift>(DRIFT[k].n).fill(k)), stories = [...ISLET_STORIES].sort((a, c) => h(a[0].length, a[1].length, 9) - h(c[0].length, c[1].length, 9)); let told = 0;
  for (let i = 0; i < 900 && w.islets.length < kinds.length; i++) {
    const x = Math.floor(-90 + h(i, 1) * 278), y = Math.floor(-110 + h(i, 2) * 264), r = 3.8 + h(i, 3) * 1.8; if ((x > -28 && x < 44 && y > 36 && y < 120) || ISLES.some((q) => Math.hypot((x - q.cx) / (q.rx + 12), (y - q.cy) / (q.ry + 12)) < 1) || w.islets.some((q) => Math.hypot(q.x - x, q.y - y) < 24)) continue;
    const n = w.islets.length, z = 10 + n, kind = kinds[n], D = DRIFT[kind], a0 = h(i, 4) * 6; w.islets.push({ x, y, r, kind, look: LOOKS[Math.floor(h(i, 5) * LOOKS.length)], name: D.names[Math.floor(h(i, 6) * D.names.length)], sub: D.sub });
    for (let Y = Math.floor(y - r * 1.5); Y <= y + r * 1.5; Y++) for (let X = Math.floor(x - r * 1.9); X <= x + r * 1.9; X++) { if (!inside(X, Y)) continue; const a = Math.atan2((Y - y) / r, (X - x) / r / 1.25), d = Math.hypot((X - x) / r / 1.25, (Y - y) / r); if (d < 1 + .09 * Math.sin(3 * a + a0) + .05 * Math.sin(5 * a + a0 * 2)) { w.tiles[idx(X, Y)] = TILE.grass; w.zone[idx(X, Y)] = z; } }
    const on = (X: number, Y: number) => inside(X, Y) && w.zone[idx(X, Y)] === z && !w.solid[idx(X, Y)] && w.tiles[idx(X, Y)] === TILE.grass, used = new Set<string>([`${x},${y + 2}`]);
    const put = (s: Thing['s'], k: string, X: number, Y: number, bw = 1) => { w.things.push({ k, s, x: X * 16 + 8, y: Y * 16 + 15, z }); for (let q = 0; q < bw; q++) { const A = X - (bw - 1 >> 1) + q; if (inside(A, Y)) w.solid[idx(A, Y)] = 1; used.add(`${A},${Y}`); } }, lamp = (X: number, Y: number, q: number) => w.lamps.push([X * 16 + 8, Y * 16 - 6, q]);
    const pool = (cx: number, cy: number, rx: number, ry: number) => { for (let Y = Math.floor(cy - ry); Y <= cy + ry; Y++) for (let X = Math.floor(cx - rx); X <= cx + rx; X++) if (((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 < 1 && on(X, Y)) { w.tiles[idx(X, Y)] = TILE.water; w.solid[idx(X, Y)] = 1; } };
    const lay = (id: (j: number) => string, m: number) => { for (let j = 0, c = 0; j < 60 && c < m; j++) { const X = x + Math.round((h(i, j, 11) - .5) * r * 1.9), Y = y + Math.round((h(i, j, 12) - .5) * r * 1.4); if (!on(X, Y) || used.has(`${X},${Y}`)) continue; used.add(`${X},${Y}`); w.loot.push({ x: X, y: Y, z, id: id(c) }); c++; } };
    const gems = Object.keys(FINDS), one = Math.floor(h(i, 21) * gems.length);
    if (kind === 'ruong') { put('t', ['giant', 'tree', 'pine', 'bamboo'][i % 4], x - 2, y - 1); w.boxes.push({ x: x + 1, y, z }); w.solid[idx(x + 1, y)] = 1; used.add(`${x + 1},${y}`); put('b', 'lantern', x + 3, y - 1); lamp(x + 3, y - 1, 46); }
    if (kind === 'bia') { const [title, text] = stories[told++ % stories.length]; w.steles.push({ x: x + 1, y, title, text, z }); put('w', 'stele', x + 1, y); put('t', ['pine', 'tree2', 'bamboo'][i % 3], x - 2, y - 1); }
    if (kind === 'vuon') { put('t', 'giant', x, y - 1, 3); lay(() => `k:${gems[one]}`, 7); }
    if (kind === 'tinh') { for (const [a, c] of [[-2, -1], [1, -2], [3, 0]]) { put('b', 'crystal', x + a, y + c); lamp(x + a, y + c, 40); } lay((j) => `e:${['kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'am', 'duong'][Math.floor(h(i, j, 22) * 8)]}`, 5); }
    if (kind === 'thuong') { put('w', ['stall2', 'stall3'][i % 2], x, y - 1, 4); w.stalls.push({ x, y: y - 1, z }); lamp(x, y - 1, 60); put('t', 'bush', x - 4, y); }
    if (kind === 'suoi') { pool(x, y - 1, r * .7, r * .42); w.spots.push({ x: x * 16 + 8, y: (y + 2) * 16 + 4, r: 30, kind: 'sit', name: 'Hơi nước ấm vờn quanh' }); for (let j = 0; j < 5; j++) w.steam.push([(x - 2 + j) * 16, (y - 1 + j % 2) * 16]); put('t', 'rock', x - 4, y); }
    if (kind === 'hat') { put('t', 'tree', x - 2, y - 2); lay((j) => `s:${['tuvan', 'uminh', 'tuvan'][j % 3]}`, 6); }
    if (kind === 'phe') { put('t', 'pillar', x - 3, y - 1); put('t', 'pillar', x + 3, y - 1); put('t', 'rock', x - 2, y + 1); w.loot.push({ x, y, z, id: `d:${RUIN[Math.floor(h(i, 23) * RUIN.length)]}` }); used.add(`${x},${y}`); lay(() => `k:${gems[one]}`, 2); }
    if (kind === 'thu') { put('t', 'tree', x - 3, y - 1); put('t', 'bush', x + 3, y - 1); }
    if (kind === 'cong') { put('w', 'moon_gate', x, y - 1, 1); w.gates.push({ x, y: y - 1, z }); lamp(x, y - 2, 70); }
    for (let j = 0; j < 26; j++) { const X = x + Math.round((h(i, j, 31) - .5) * r * 2.4), Y = y + Math.round((h(i, j, 32) - .5) * r * 2); if (on(X, Y) && !used.has(`${X},${Y}`)) { used.add(`${X},${Y}`); w.things.push({ k: ['flowers', 'flowers2', 'tuft', 'fern'][Math.floor(h(i, j, 33) * 4)], s: 't', x: X * 16 + 5 + Math.floor(h(i, j, 34) * 7), y: Y * 16 + 13, z }); } }
  }
  w.orbs = b.orbs.filter(([x, y]) => w.tiles[idx(Math.floor(x / 16), Math.floor(y / 16))] === TILE.cloud); return w;
}
const RUIN = ['truc', 'tra', 'sen', 'nguyet', 'tuyet', 'hoa', 'kiem', 'cung'].flatMap((s) => ['ghe', 'den', 'ban', 'co', 'chau', 'binh'].map((f) => `${s}_${f}`));
function lands(): World {
  if (made) return made; const n = WORLD.w * WORLD.h, tiles = new Uint8Array(n).fill(TILE.cloud), zone = new Uint8Array(n).fill(255), solid = new Uint8Array(n), keep = new Uint8Array(n);
  const w: World = { tiles, zone, solid, things: [], lamps: [], npcs: [], steles: [], boxes: [], spots: [], orbs: [], ports: [], finds: ISLES.map(() => []), steam: [], islets: [], loot: [], gates: [], stalls: [] };
  const at = (x: number, y: number) => inside(x, y) ? tiles[idx(x, y)] : TILE.cloud, land = (x: number, y: number) => at(x, y) !== TILE.cloud;
  const shore = (x: number, y: number, r: number) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (!land(x + i, y + j)) return true; return false; };
  const blob = (z: number, cx: number, cy: number, rx: number, ry: number, seed: number, rough = 1) => { for (let y = Math.floor(cy - ry * 1.4); y <= cy + ry * 1.4; y++) for (let x = Math.floor(cx - rx * 1.4); x <= cx + rx * 1.4; x++) { if (!inside(x, y)) continue; const a = Math.atan2((y - cy) / ry, (x - cx) / rx), d = Math.hypot((x - cx) / rx, (y - cy) / ry); if (d < 1 + rough * (.1 * Math.sin(3 * a + seed) + .07 * Math.sin(5 * a + seed * 2.3) + .035 * Math.sin(11 * a + seed * 4))) { tiles[idx(x, y)] = TILE.grass; zone[idx(x, y)] = z; } } };
  ISLES.forEach((i, z) => blob(z, i.cx, i.cy, i.rx, i.ry, z * 1.7 + 1));
  for (let y = -4; y < 41; y++) for (let x = -4; x < 32; x++) { tiles[idx(x, y)] = TILE.grass; zone[idx(x, y)] = 0; }
  // Bát Cảnh Viên, drawn with a ruler: straight edges, round corners, a round end
  const yard = (x: number, y: number) => { const a = Math.abs(x - 8), side = 20 + .7 * Math.sin(y * .7), b = y - 90; return (y > 38 && y <= 90 && a <= side - Math.max(0, 43 - y) * 3) || (b > 0 && (a / 20) ** 2 + (b / 19) ** 2 < 1); };
  for (let y = 38; y < 111; y++) for (let x = -14; x < 31; x++) if (yard(x, y) && !land(x, y)) { tiles[idx(x, y)] = TILE.grass; zone[idx(x, y)] = 0; }
  const hold = (x: number, y: number, a = 1, b = 1) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (inside(i, j)) keep[idx(i, j)] = 1; };
  const wall = (x: number, y: number, a = 1, b = 1) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (inside(i, j)) { solid[idx(i, j)] = 1; keep[idx(i, j)] = 1; } };
  const lay = (x: number, y: number, a: number, b: number, t: number) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (land(i, j) && tiles[idx(i, j)] !== TILE.wall && tiles[idx(i, j)] !== TILE.steps) { tiles[idx(i, j)] = t; keep[idx(i, j)] = 1; if (t === TILE.water) solid[idx(i, j)] = 1; else solid[idx(i, j)] = 0; } };
  const pond = (cx: number, cy: number, rx: number, ry: number) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) lay(x, y, 1, 1, TILE.water); };
  const lamp = (x: number, y: number, r: number) => w.lamps.push([x, y, r]);
  /** Puts something down with its foot on tile (x, y); it blocks bw tiles across and bh up from there. */
  const put = (z: number, s: Thing['s'], k: string, x: number, y: number, bw = 1, bh = 1, clear = 0) => { w.things.push({ k, s, x: x * 16 + 8, y: y * 16 + 15, z }); if (bw) wall(x - Math.floor((bw - 1) / 2), y - bh + 1, bw, bh); if (clear) hold(x - Math.floor((bw - 1) / 2) - 1, y - bh, bw + 2, bh + 1 + clear); };
  const light = (z: number, x: number, y: number) => { put(z, 'b', 'lantern', x, y); lamp(x * 16 + 8, y * 16 - 10, 46); };
  /** A cliff right across a land, with steps through it. */
  const cliff = (z: number, line: (x: number) => number, gates: [number, number][]) => { const q = ISLES[z]; for (let x = q.cx - q.rx * 1.3 | 0; x <= q.cx + q.rx * 1.3; x++) { const way = gates.find(([a, b]) => x - q.cx >= a && x - q.cx < a + b), y0 = Math.round(line(way ? way[0] + way[1] / 2 : x - q.cx)) + q.cy; if (!land(x, y0 - 1) && !land(x, y0 + 3)) continue; for (let j = 0; j < 3; j++) { if (!land(x, y0 + j)) continue; const g = !!way, i = idx(x, y0 + j); tiles[i] = g ? TILE.steps : TILE.wall; solid[i] = g ? 0 : 1; keep[i] = 1; } hold(x, y0 - 1, 1, 1); hold(x, y0 + 3, 1, 1); } };
  /** Wild growth over what is left of a land. */
  const grow = (z: number, cx: number, cy: number, rx: number, ry: number, kinds: [string, Thing['s'], number][], low: string[], seed: number) => {
    for (let y = Math.floor(cy - ry * 1.3); y <= cy + ry * 1.3; y++) for (let x = Math.floor(cx - rx * 1.3); x <= cx + rx * 1.3; x++) {
      if (!inside(x, y) || zone[idx(x, y)] !== z || keep[idx(x, y)] || at(x, y) !== TILE.grass) continue; const r = h32(x, y, seed); let sum = 0;
      if (!shore(x, y, 2) && !keep[idx(x, y - 1)] && !solid[idx(x - 1, y)] && !solid[idx(x + 1, y)]) { let did = false; for (const [k, s, p] of kinds) { sum += p; if (r < sum) { put(z, s, k, x, y); did = true; break; } } if (did) continue; }
      if (h32(x, y, seed + 1) < .17) { const k = low[Math.floor(h32(x, y, seed + 2) * low.length)]; w.things.push({ k, s: 't', x: x * 16 + 5 + Math.floor(h32(x, y, 9) * 7), y: y * 16 + 13, z }); }
    }
  };
  const C = (id: string) => { const z = isleOf(id); return { z, x: ISLES[z].cx, y: ISLES[z].cy }; };
  // who and what stands where comes first, so nothing grows over it
  for (const q of NPCS) { const c = C(q.isle); hold(c.x + q.at[0] - 1, c.y + q.at[1] - 1, 3, 3); } for (const q of STELES) { const c = C(q.isle); hold(c.x + q.at[0] - 1, c.y + q.at[1] - 1, 3, 3); }
  const box = (id: string, x: number, y: number) => { const c = C(id); hold(c.x + x - 1, c.y + y - 1, 3, 3); w.boxes.push({ x: c.x + x, y: c.y + y, z: c.z }); };
  const sit = (x: number, y: number, name: string, r = 24) => { w.spots.push({ x: x * 16 + 8, y: y * 16 + 10, r, kind: 'sit', name }); hold(x - 1, y - 1, 3, 3); };
  const { path, plaza, water, dock } = TILE;

  { // the farm's island: an orchard to the west, a meadow to the south, a beach of cloud to the east
    hold(YARD.x, YARD.y, YARD.w, YARD.h); lay(-16, 9, 18, 2, path); lay(8, 29, 2, 18, path); lay(17, 23, 25, 2, path); lay(-9, 11, 2, 12, path); lay(-9, 21, 5, 2, path);
    // the avenue, a way to each courtyard, blossom at even steps, a lamp on each side of every door
    lay(7, 43, 3, 49, TILE.plaza); for (let y = 88; y < 107; y++) for (let x = -2; x < 19; x++) { const d = Math.hypot(x - 8, y - 97); if (d < 8.4) lay(x, y, 1, 1, TILE.plaza); }
    for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + (i + .5) / 16 * Math.PI * 2; if (i && i < 15) put(0, 't', 'bush', Math.round(8 + Math.cos(a) * 9.6 - (Math.cos(a) < 0 ? .01 : -.01)), Math.round(97 + Math.sin(a) * 9.2)); } hold(-14, 42, 45, 70);
    for (const y of [47, 58, 69, 80]) for (const q of [-1, 1]) { lay(q < 0 ? 5 : 10, y + 3, 2, 3, TILE.plaza); put(0, 't', 'tree', 8 + q * 3, y + 1); put(0, 't', 'tree', 8 + q * 3, y + 8); for (const j of [1, 7]) put(0, 't', 'pine', 8 + q * 18, y + j); for (const j of [2, 6]) light(0, 8 + q * 2, y + j); }
    for (let y = 13; y < 32; y += 4) for (let x = -7; x < -2; x += 3) if (!shore(x, y, 2) && !keep[idx(x, y)]) put(0, 't', 'tree', x, y); for (const x of [-12, -5]) light(0, x, 8); for (const y of [32, 39]) light(0, 11, y); light(0, 33, 22); box('nha', 0, 23); lay(GREAT.x, 25, 1, 8, path); hold(GREAT.x - 5, 27, 11, 9); wall(GREAT.x, GREAT.y - 1); light(0, GREAT.x - 3, 26); light(0, GREAT.x + 4, 26); pond(32, 14, 4.3, 3.3); put(0, 't', 'giant', -11, 27, 3, 1, 1); sit(-11, 29, 'Gốc đào sau vườn'); }
  { // the market town
    const { z, x, y } = C('tran'); lay(x - 30, y + 2, 60, 3, plaza); lay(x - 7, y + 1, 15, 9, plaza); lay(x - 1, y + 9, 3, 16, path); lay(x - 20, y + 14, 40, 2, path); lay(x + 15, y - 14, 2, 16, path); lay(x - 20, y - 8, 36, 2, path);
    put(z, 'w', 'tea_house', x, y - 1, 9, 4, 1); put(z, 'w', 'shop3', x - 15, y, 6, 3, 1); put(z, 'w', 'shop1', x - 23, y, 6, 3, 1); put(z, 'w', 'shop2', x + 10, y, 6, 3, 1); put(z, 'w', 'shop1', x + 20, y, 6, 3, 1); for (const [k, a] of [['stall2', -14], ['stall3', -9], ['stall4', 10], ['stall2', 15]] as [string, number][]) put(z, 'w', k, x + a, y + 8, 4, 2, 1);
    put(z, 'w', 'shop2', x - 13, y + 13, 6, 3, 1); put(z, 'w', 'shop3', x + 9, y + 13, 6, 3, 1); put(z, 'w', 'shop3', x - 9, y - 9, 6, 3, 1); put(z, 'w', 'shop2', x + 5, y - 9, 6, 3, 1); put(z, 'w', 'well', x, y + 7, 3, 1, 1); put(z, 'w', 'bell', x - 18, y - 10, 5, 2, 1);
    for (const [a, b] of [[-5, 9], [5, 9], [-22, 6], [22, 6]]) { w.things.push({ k: 'lights', s: 'w', x: (x + a) * 16 + 8, y: (y + b) * 16 + 15, z }); wall(x + a - 3, y + b); wall(x + a + 3, y + b); lamp((x + a) * 16 + 8, (y + b) * 16 - 24, 58); } w.things.push({ k: 'archway', s: 'w', x: (x - 27) * 16 + 8, y: (y + 2) * 16 + 2, z });
    for (const [a, b] of [[-3, 11], [3, 11], [13, -6], [18, -6], [-3, 18], [3, 18]]) light(z, x + a, y + b); for (const a of [-23, -15, 10, 20]) lamp((x + a) * 16 + 8, y * 16 - 30, 52); lamp(x * 16 + 8, y * 16 - 40, 64); box('tran', -24, -7); sit(x + 18, y + 11, 'Bờ câu mây'); w.things.push({ k: 'skyship', s: 'w', x: (x + 16) * 16, y: (y - 25) * 16, z }); }
  { // the city on the mountain: three terraces, one road
    const { z, x, y } = C('son'); cliff(z, (a) => 9 + Math.sin(a * .3) * 1.2, [[-2, 5], [-16, 3]]); cliff(z, (a) => -7 + Math.sin(a * .24 + 2) * 1.2, [[-2, 5], [14, 3]]); lay(x - 2, y - 11, 5, 45, plaza); lay(x - 14, y - 1, 30, 7, plaza); lay(x - 16, y + 14, 34, 2, path); lay(x - 18, y - 11, 38, 2, path);
    put(z, 'w', 'palace', x, y - 15, 13, 5, 1); put(z, 'w', 'pagoda', x + 15, y - 13, 5, 3, 1); put(z, 'w', 'bell', x - 15, y - 13, 5, 2, 1); put(z, 'w', 'shop2', x - 13, y - 2, 6, 3, 1); put(z, 'w', 'shop3', x + 13, y - 2, 6, 3, 1); w.things.push({ k: 'archway', s: 'w', x: x * 16 + 8, y: (y + 18) * 16, z }); wall(x - 4, y + 17); wall(x + 4, y + 17);
    for (const a of [-8, 9]) for (const b of [0, 5]) put(z, 't', 'pillar', x + a, y + b); for (const [a, b] of [[-5, 7], [5, 7], [-5, 20], [5, 20], [-5, -9], [5, -9]]) light(z, x + a, y + b); put(z, 'w', 'hut', x - 11, y + 19, 6, 3, 1); put(z, 'w', 'hut', x + 12, y + 20, 6, 3, 1); pond(x + 20, y + 4, 4, 2.6); box('son', 24, 8); sit(x - 21, y + 3, 'Mỏm đá ngắm mây'); lamp((x) * 16 + 8, (y - 17) * 16, 70); }
  { // the sea of bamboo
    const { z, x, y } = C('truc'); for (let a = -24; a < 24; a++) { const b = Math.round(Math.sin(a * .28) * 5); lay(x + a, y + b, 1, 2, path); } lay(x - 4, y - 2, 9, 6, path); put(z, 'w', 'hut', x - 7, y - 3, 6, 3, 1); pond(x + 9, y + 8, 5, 3.2); lay(x + 8, y + 5, 2, 4, dock); sit(x + 8, y + 7, 'Cầu trúc'); light(z, x + 5, y - 3); light(z, x - 3, y + 5); box('truc', 13, -9); }
  { // snow, and one warm pool
    const { z, x, y } = C('tuyet'); lay(x - 1, y - 2, 2, 26, path); lay(x - 14, y + 5, 30, 2, path); put(z, 'w', 'hut', x + 8, y + 3, 6, 3, 1); put(z, 'w', 'hut', x - 12, y + 3, 6, 3, 1); pond(x - 2, y - 7, 5.4, 3.4); sit(x - 2, y - 3, 'Suối nước nóng'); for (let i = 0; i < 9; i++) w.steam.push([(x - 6 + i) * 16, (y - 7 + (i % 3) - 1) * 16]); for (const [a, b] of [[-8, -6], [5, -5], [-7, -9], [4, -9]]) put(z, 't', 'boulder', x + a, y + b, 2, 1); for (const [a, b] of [[14, -11], [-15, -4], [16, 9]]) put(z, 'b', 'crystal', x + a, y + b); light(z, x + 3, y + 8); light(z, x - 4, y + 8); box('tuyet', -15, 10); }
  { // fire
    const { z, x, y } = C('hoa'); put(z, 'w', 'volcano', x, y + 1, 11, 6, 1); lamp(x * 16 + 8, y * 16 - 110, 90); pond(x + 11, y + 6, 4, 2.4); pond(x - 13, y + 1, 3, 4.4); lay(x - 1, y + 2, 2, 24, path); lay(x - 15, y + 9, 30, 2, path); for (let b = 2; b < 9; b++) lay(x + 5 + Math.floor(b / 2), y + b, 1, 1, water); put(z, 'w', 'hut', x - 12, y + 15, 6, 3, 1); light(z, x + 3, y + 13); light(z, x - 4, y + 13); for (const q of [[11, 6], [-13, 1]]) lamp((x + q[0]) * 16, (y + q[1]) * 16, 64); box('hoa', 12, -8); sit(x + 5, y + 14, 'Tảng đá ấm'); }
  { // the lake where the moon is
    const { z, x, y } = C('nguyet'); pond(x, y - 1, 16, 10.5); for (let b = -4; b < 3; b++) for (let a = -4; a < 5; a++) if (Math.hypot(a / 4.6, (b + 1) / 3.4) < 1) lay(x + a, y + b, 1, 1, TILE.grass); lay(x - 1, y + 1, 3, 9, dock); lay(x - 1, y + 10, 3, 14, path); lay(x - 18, y + 13, 36, 2, path); put(z, 'w', 'moon_gate', x, y - 2, 6, 1, 1); lamp(x * 16 + 8, (y - 5) * 16, 80); sit(x, y, 'Cổng trăng'); for (const [a, b] of [[-5, 12], [6, 12]]) light(z, x + a, y + b); for (const [a, b] of [[-19, -4], [19, 2], [-17, 10]]) put(z, 'b', 'crystal', x + a, y + b); box('nguyet', 19, -5);
    for (let i = 0; i < 26; i++) { const a = h32(i, 61) * 6.28, r = .5 + h32(i, 62) * .42, X = Math.round(x + Math.cos(a) * 15 * r), Y = Math.round(y - 1 + Math.sin(a) * 9.6 * r); if (at(X, Y) === water) w.things.push({ k: i % 3 ? 'pad' : 'lotus', s: 'b', x: X * 16 + 8, y: Y * 16 + 10, z }); } }
  { // where the swords were left
    const { z, x, y } = C('kiem'); lay(x - 1, y - 24, 2, 26, path); for (let b = -4; b < 5; b++) for (let a = -6; a < 7; a++) if (Math.hypot(a / 6.4, b / 4.4) < 1) lay(x + a, y + b, 1, 1, plaza); put(z, 'w', 'sword2', x, y - 1, 3, 1, 1); lamp(x * 16 + 8, (y - 4) * 16, 60); for (let i = 0; i < 46; i++) { const a = h32(i, 71) * 6.28, r = .42 + h32(i, 72) * .44, X = Math.round(x + Math.cos(a) * 24 * r), Y = Math.round(y + Math.sin(a) * 18 * r); if (!shore(X, Y, 2) && !keep[idx(X, Y)]) put(z, 'w', h32(i, 73) < .5 ? 'sword3' : 'sword1', X, Y, 1, 1); } box('kiem', -17, -4); sit(x + 9, y + 9, 'Gò nghe kiếm hát'); }
  { // the peach garden
    const { z, x, y } = C('dao'); lay(x - 1, y - 2, 2, 24, path); lay(x - 14, y + 7, 28, 2, path); pond(x + 9, y - 1, 4.6, 3); for (const [a, b] of [[-1, -5], [-11, -3], [-8, 13], [9, 13], [10, -9], [-13, -12]]) if (!shore(x + a, y + b, 2)) put(z, 't', 'giant', x + a, y + b, 3, 1, 1); put(z, 'b', 'pavilion', x - 6, y + 4, 5, 2, 1); sit(x - 1, y - 3, 'Gốc đào nghìn năm'); light(z, x + 3, y + 10); light(z, x - 4, y + 10); box('dao', 14, 4); }
  { // the old court of the immortals
    const { z, x, y } = C('cung'); cliff(z, (a) => 1 + Math.cos(a * .2) * .6, [[-2, 5]]); lay(x - 9, y + 5, 19, 8, plaza); lay(x - 2, y - 4, 5, 28, plaza); lay(x - 24, y + 8, 46, 2, plaza); lay(x - 8, y - 4, 17, 4, plaza); put(z, 'w', 'court', x, y - 5, 10, 4, 1); lamp(x * 16 + 8, (y - 7) * 16, 90); for (const a of [-7, 8]) for (const b of [6, 11]) put(z, 't', 'pillar', x + a, y + b); for (const a of [-11, 12]) put(z, 'w', 'moon_gate', x + a, y - 5, 5, 1, 1); for (const [a, b] of [[-5, 5], [5, 5]]) put(z, 'b', 'urn', x + a, y + b); box('cung', 15, 5); sit(x, y - 2, 'Trước Gương Trời'); }
  for (const q of NPCS) { const c = C(q.isle); w.npcs.push({ npc: q, x: c.x + q.at[0], y: c.y + q.at[1] }); } for (const q of STELES) { const c = C(q.isle); w.steles.push({ x: c.x + q.at[0], y: c.y + q.at[1], title: q.title, text: q.text, z: c.z }); }
  // what grows wild, land by land
  const G: [string, [string, Thing['s'], number][], string[]][] = [
    ['nha', [['tree', 't', .03], ['pine', 't', .02], ['tree2', 't', .025], ['bush', 't', .02]], ['flowers', 'flowers2', 'tuft', 'tuft', 'fern']], ['tran', [['tree', 't', .05], ['tree2', 't', .04], ['bush', 't', .03]], ['flowers', 'tuft', 'tuft', 'flowers2']],
    ['son', [['pine', 't', .09], ['tree', 't', .03], ['boulder', 't', .02], ['bush', 't', .02]], ['fern', 'tuft', 'tuft', 'flowers2']], ['truc', [['bamboo', 't', .24], ['bush', 't', .02], ['rock', 't', .01]], ['fern', 'tuft', 'tuft']],
    ['tuyet', [['pine', 't', .08], ['tree2', 't', .02], ['rock', 't', .02]], ['tuft', 'flowers2', 'tuft']], ['hoa', [['boulder', 't', .03], ['rock', 't', .05], ['tree2', 't', .025], ['pine', 't', .015]], ['tuft', 'flowers']],
    ['nguyet', [['pine', 't', .05], ['tree', 't', .03], ['bush', 't', .03]], ['flowers2', 'flowers', 'tuft', 'fern']], ['kiem', [['rock', 't', .025], ['tree2', 't', .02], ['boulder', 't', .01]], ['tuft', 'tuft', 'flowers2']],
    ['dao', [['tree', 't', .06], ['tree2', 't', .05], ['bush', 't', .02]], ['flowers', 'flowers2', 'flowers', 'tuft']], ['cung', [['tree', 't', .03], ['pine', 't', .03], ['rock', 't', .02]], ['flowers', 'tuft', 'fern']]];
  for (const [id, kinds, low] of G) { const q = ISLES[isleOf(id)]; grow(isleOf(id), q.cx, q.cy, q.rx, q.ry, kinds, low, isleOf(id) * 10 + 3); }
  for (const q of w.steles) { w.things.push({ k: 'stele', s: 'w', x: q.x * 16 + 8, y: q.y * 16 + 15, z: q.z }); solid[idx(q.x, q.y)] = 1; } for (const q of w.boxes) solid[idx(q.x, q.y)] = 1;
  // where treasures may lie: open ground away from the yard and the streets
  ISLES.forEach((q, z) => { if (!q.find) return; for (let y = q.cy - 30; y < q.cy + 30; y++) for (let x = q.cx - 40; x < q.cx + 40; x++) if (inside(x, y) && zone[idx(x, y)] === z && at(x, y) === TILE.grass && !solid[idx(x, y)] && !keep[idx(x, y)] && h32(x, y, 77) < .2) w.finds[z].push([x, y]); });
  // the roads of light, and the place on each shore where they arrive
  for (const [a, b] of TRAILS) {
    const p = ISLES[isleOf(a)], q = ISLES[isleOf(b)], dx = (q.cx - p.cx) * 16, dy = (q.cy - p.cy) * 16, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, bend = (h32(isleOf(a), isleOf(b)) - .5) * 260; for (let d = 0; d < L; d += 30) { const t = d / L, s = Math.sin(t * Math.PI) * bend + Math.sin(t * 26) * 16, x = p.cx * 16 + dx * t + nx * s, y = p.cy * 16 + dy * t + ny * s; if (!land(Math.floor(x / 16), Math.floor(y / 16)) && !land(Math.floor(x / 16), Math.floor(y / 16) - 2)) w.orbs.push([Math.round(x), Math.round(y)]); } }
  const gate: Record<string, [number, number]> = { nha: [6, 11], tran: [-20, 3], son: [0, 21], truc: [3, 3], tuyet: [0, 10], hoa: [0, 11], nguyet: [0, 14], kiem: [0, -9], dao: [0, 9], cung: [0, 10] }; ISLES.forEach((q) => w.ports.push([q.cx + gate[q.id][0], q.cy + gate[q.id][1]]));
  return made = w;
}
/** Today's treasures of a land: about a dozen, elsewhere tomorrow. */
export function findsToday(w: World, z: number, day: number, n = 12): [number, number][] { const all = w.finds[z]; return [...all.keys()].sort((a, b) => h32(a, day, z) - h32(b, day, z)).slice(0, n).map((i) => all[i]); }
