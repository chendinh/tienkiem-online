'use client';
import type { CSSProperties } from 'react';
import { TOWER_ON } from '@/lib/features';
import { BALANCE as B } from '@/lib/balance';
import * as C from '@/lib/content';
import * as D from '@/lib/daily';
import * as MP from '@/lib/minipay';
import * as PB from '@/lib/pets';
import * as R from '@/lib/raid';
import * as TD from '@/lib/today';
import type { Guide } from './ds/InfoTip';
import { Icon } from './ds/Icon';

// Every "how it works" text of the game, one entry per place that has an ⓘ button (<InfoTip {...HELP.x()} />).
// A screen shows numbers, state and actions; the rules live here. Warnings about losing something stay on the screen, in a few words.
const RARITY_KEY = ['Hoàng', 'Huyền', 'Địa', 'Thiên'];

const capLine = () => `Các trò giải trí cộng chung tối đa ${MP.DAY_CAP} Linh Thạch mỗi ngày.`;

export const HELP = {
  fishing: (): Guide => ({ title: 'Câu Cá Linh Thú', lines: [
    `Mỗi con cá được ${MP.FISH_MIN} đến ${MP.FISH_MAX} Linh Thạch tùy loài: loài càng lớn càng đáng giá.`,
    'Con dài hơn mức thường của loài được thêm, ngắn hơn thì bớt.',
    `Cá Dị Biến được gấp ${MP.FISH_MUT} lần.`,
    capLine(),
  ] }),
  memory: (): Guide => ({ title: 'Lật Thẻ Linh Thú', lines: [
    ...([['de', 'Dễ'], ['vua', 'Vừa'], ['kho', 'Khó']] as const).map(([id, name]) => { const m = MP.MEMORY[id]; return `${name}: ${m.base} Linh Thạch nếu xong trong ${m.par} giây.`; }),
    'Nhanh hơn thì được thêm, tối đa gấp đôi. Chậm hơn thì giảm dần, còn ít nhất một nửa.',
    capLine(),
  ] }),
  link: (): Guide => ({ title: 'Nối Linh Thú', lines: [
    'Chạm hai linh thú giống nhau. Nối được khi đường đi không bị ô nào chắn và rẽ nhiều nhất hai lần. Đường đi được vòng ra ngoài bàn.',
    'Mỗi ải có một thế trận: nối xong một cặp thì các ô trôi theo hướng ghi trên thanh giờ.',
    'Ô viền vàng là Dị Biến. Nối được cặp này thì linh thú nối giúp thêm một cặp. Nối liền tay năm cặp cũng được giúp.',
    'Ô đóng băng chưa chọn được. Nối một cặp ở sát bên thì băng vỡ.',
    'Hết đường nối thì bàn tự đảo lại, không mất gì.',
    `Xong trong 60% thời gian được 3 sao. Ải 1 khoảng ${MP.linkBase(1)} Linh Thạch, ải 12 khoảng ${MP.linkBase(12)}. Nhanh hơn thì được thêm, tối đa gấp đôi.`,
    'Chế độ Thư thả không giới hạn giờ. Ván đang chơi, sao và Thú Phổ giữ trên máy này.',
    capLine(),
  ] }),
  slide: (): Guide => ({ title: 'Ghép Tranh Linh Thú', lines: [
    'Chạm hoặc kéo một mảnh cùng hàng, cùng cột với ô trống để đẩy nó sang. Đẩy được cả dãy một lần.',
    'Ghép xong một bức thì bức đó lên màu trong họa quyển. Đủ cả ba mức thì có khung vàng.',
    'Bức đang ghép dở được giữ lại để ghép tiếp. Họa quyển và kỷ lục giữ trên máy này.',
    ...([['de', 'Dễ'], ['vua', 'Vừa'], ['kho', 'Khó']] as const).map(([id, name]) => { const m = MP.SLIDE[id]; return `${name}: ${m.base} Linh Thạch nếu xong trong ${m.par / 60} phút.`; }),
    'Nhanh hơn thì được thêm, tối đa gấp đôi. Chậm hơn thì giảm dần, còn ít nhất một nửa.',
    capLine(),
  ] }),
  blocks: (grace: number, wipe: number, cost: { turn: number; redeal: number; sword: number }, kiepQi: number, time: { base: number; step: number; min: number }): Guide => ({ title: 'Xếp Linh Ngọc', lines: [
    'Kéo khối thả lên bàn. Đặt hết ba khối thì có ba khối mới.',
    <><b>Hai chế độ:</b> Tự do không giới hạn thời gian, ván đang chơi được giữ lại để vào chơi tiếp. Thời gian: mỗi lượt đặt khối có đồng hồ, hết giờ là thua. Ván Thời gian không giữ lại, thoát giữa chừng là mất ván.</>,
    `Đồng hồ mỗi lượt: ${time.base} giây ở Luyện Khí, lên mỗi cảnh giới bớt ${time.step} giây, thấp nhất còn ${time.min} giây. Sắp hết giờ thì viền màn hình bốc lửa đỏ.`,
    'Đầy một hàng hoặc một cột thì vỡ, thi triển chiêu theo hệ nhiều nhất trong đường đó. Phá nhiều đường cùng lúc được nhiều điểm hơn.',
    <><b>Ngũ Hành Tương Sinh:</b> đường vỡ có đủ Kim, Mộc, Thủy, Hỏa, Thổ thì điểm phá nhân đôi và được thêm Linh Lực.</>,
    `Kiếm Ý: các lần phá nối nhau thì điểm nhân lên. ${grace} lượt liền không phá thì mất chuỗi.`,
    <><b>Phá Giới:</b> đạt mốc điểm ghi trên bàn là sang một tinh hà mới, linh ngọc đổi kiểu và màu. Dọn sạch cả bàn thì sang ngay, không cần chờ mốc, và được thưởng {wipe} điểm. Có sáu giới, qua hết thì quay lại giới đầu. Ván mới bắt đầu từ giới đầu.</>,
    <><b>Linh cơ:</b> khi gần tới mốc và bàn còn ít ngọc, có lúc các khối đang chờ dọn sạch được bàn. Dòng chữ trên bàn sẽ báo, còn đặt thế nào là tùy ngươi.</>,
    <><b>Pháp bảo</b> dùng bằng Linh Lực: mỗi đường phá được 1 Linh Lực, pháp bảo nào cũng cần đầy thanh. Nút pháp bảo sáng lên khi đủ.</>,
    <><b>Định Thân Phù</b> ({cost.turn} Linh Lực): xoay khối. Bấm nút, rồi chạm vào khối bên dưới: khối xoay một phần tư vòng và có dấu ↻. Chạm tiếp vào khối đó để xoay thêm, không tốn nữa. Khối vuông và ô đơn không cần xoay.</>,
    <><b>Càn Khôn Đỉnh</b> ({cost.redeal} Linh Lực): bỏ các khối đang có, đổi lấy ba khối mới. Bấm nút là đổi ngay.</>,
    <><b>Phi Kiếm</b> ({cost.sword} Linh Lực): chém sạch một hàng ngang, đầy hay chưa đều được, kể cả Kiếp Thạch. Bấm nút, rồi chạm vào hàng trên bàn. Mỗi ô bị chém được 2 điểm. Bấm lại nút để thôi.</>,
    <><b>Độ kiếp:</b> lên cảnh giới mới thì thiên lôi để lại Kiếp Thạch. Phá hết chúng được thưởng điểm và {kiepQi} Linh Lực.</>,
    'Hết chỗ đặt và không pháp bảo nào cứu được thì hết ván. Kỷ lục của từng chế độ được giữ trên máy này.',
    <><b>Linh Thạch:</b> cứ {MP.BLOCK_POINTS} điểm được 1. Nhận khi hết ván hoặc khi bấm Ván mới.</>,
    capLine(),
  ] }),
  journey: (offlineCapH: number): Guide => ({ title: 'Hành trình', lines: [
    'Mỗi lần gặp do máy chủ sinh ngẫu nhiên: loài, kích thước, tính cách, Dị Biến.',
    `Tắt game vẫn tiếp tục tính giờ, tối đa ${offlineCapH} giờ.`,
    'Để yên một lúc, nhân vật nghỉ chân và tin mới tới thưa hơn (20 đến 30 giây). Chạm vào màn hình là về nhịp thường.',
  ] }),
  equip: (): Guide => ({ title: 'Trang bị và túi đồ', lines: [
    'Kéo món từ túi thả vào ô trang bị để mặc. Bấm vào ô để tháo hoặc xem thông tin.',
    'Túi đầy thì đồ mới vào Kho Tạm. Khi cả hai đầy, món yếu nhất không khóa bị phân giải.',
    'Dọn túi phân giải các món không khóa ra Linh Thạch, tới hạng ngươi chọn. Món có mũi tên xanh (mạnh hơn đồ đang mặc, hoặc ô còn trống) luôn được giữ.',
  ] }),
  petNest: (): Guide => ({ title: 'Linh Sủng', lines: [
    'Thắng trận có lúc nhặt được Linh Noãn. Mỗi lần chỉ ấp được một quả.',
    'Linh Noãn nở ra sẽ nhập vào tâm ngươi và tự theo ngươi ra trận.',
    'Nở ra loài đã có thì linh khí hòa vào con ấy.',
    `Mỗi Linh Sủng có ${PB.STAGES.length} bậc, tự hóa khi đủ cấp. Cấp của nó không vượt cấp của ngươi.`,
  ] }),
  arts: (): Guide => ({ title: 'Thần Thông', lines: [
    <><b>Bí kíp:</b> chỉ bí kíp nằm trong ô mới được tung trong trận. Kéo bí kíp lên ô (hoặc bấm bí kíp rồi bấm ô) để dùng, kéo xuống kệ để cất.</>,
    'Mỗi môn pháp có một đòn cơ bản, luôn dùng được, không tốn Linh Lực. Phải cầm pháp khí của môn nào mới tung được chiêu môn đó.',
    <>Màu viền là độ hiếm: {RARITY_KEY.map((n, i) => <span key={n} className="bkRar" style={{ '--rc': C.RCOLOR[i + 1] } as CSSProperties}>{n}</span>)}</>,
    <><b>Sổ chiêu:</b> chiêu đã học sáng rõ, chiêu có bí kíp viền vàng (học được khi đủ cấp), chiêu chưa có thì mờ. Bấm vào để xem chi tiết và nơi rơi.</>,
    `Thắng yêu thú hoặc Tu Sĩ có khoảng ${Math.round(100 * B.bookDropP)}% rơi một quyển Bí Công; kinh Công Pháp hiếm hơn, khoảng ${(B.methodDropP * 100).toFixed(1)}%.`,
    'Quyển chưa đủ cấp vẫn được giữ. Quyển trùng chiêu đã học thì đổi lấy Linh Thạch. Bật “Tự học Bí Công” trong Cài đặt thì quyển nhặt được học ngay.',
    <><b>Công Pháp:</b> tác động liên tục khi tu luyện, mỗi lúc chỉ dùng một. Hợp hệ Linh Căn thì tu nhanh hơn thêm {Math.round(B.methodAffinityBonus * 100)}% và được cộng vài chỉ số gốc.</>,
  ] }),
  pen: (party: number): Guide => ({ title: 'Linh Thú', lines: [
    `${party} Linh Thú mạnh nhất (★) xuất chiến cùng ngươi.`,
    'Linh Thú trong chuồng tốn phí nuôi, trả mỗi 10 phút.',
    '“Bán nhanh các con dư” không bán Dị Biến và con đang xuất chiến.',
  ] }),
  dex: (tab: 'thu' | 'sung' | 'di' | 'khi'): Guide => (
    tab === 'sung' ? HELP.petNest()
      : tab === 'di' ? { title: 'Album Dị Biến', lines: ['Mỗi Dị Biến mang một trong mười dạng, tùy loài và số hiệu của nó, nên cùng một loài có thể hiện ra nhiều dạng.', 'Chọn một dạng để xem mọi loài.'] }
        : tab === 'khi' ? { title: 'Album Pháp Khí', lines: ['Mỗi ô là một loại pháp khí ở một hệ.', 'Ô có dấu tích là loại ngươi từng cầm; màu khung là hạng cao nhất đã có.'] }
          : { title: 'Linh Thú Đồ Giám', lines: ['Sổ sưu tập các loài yêu thú ngươi đã gặp.', 'Bấm vào một loài đã gặp để xem ảnh lớn, số liệu và truyền thuyết.'] }
  ),
  market: (sellPct: number): Guide => ({ title: 'Phường Thị', lines: [
    'Hàng bán không giới hạn.',
    `Giá bán lại bằng ${sellPct}% giá mua.`,
    'Nguyên liệu nhặt được khi lịch luyện, bán được ở đây.',
  ] }),
  alchemy: (): Guide => ({ title: 'Luyện Đan', lines: [
    'Ghép nguyên liệu thành Hồi Khí Đan, không tốn Linh Thạch.',
    'Đan dùng để hồi sinh lực sau mỗi trận khi bật tự dùng đan.',
    'Linh thảo hái ở Thanh Vân Sơn Cốc, Thanh Trúc Tinh ở Thanh Vân và Hàn Nguyệt Lâm, Hàn Ngọc Tủy ở Hàn Nguyệt Lâm.',
    'Nguyên liệu không dùng vẫn bán được ở Phường Thị.',
  ] }),
  settings: (markup: number): Guide => ({ title: 'Cài đặt', lines: [
    <><b>Tự dùng đan:</b> sau mỗi trận uống Hồi Khí Đan cho đầy sinh lực. Vết thương nhỏ dùng đan hạng 1, đan lớn để dành lúc mất nhiều máu. Bế Quan thì không dùng.</>,
    <><b>Tự mua:</b> mua Hồi Khí Đan hạng 1 hoặc Khế Ước Phù khi hết, giá ×{markup} giá Phường Thị. Tự mua đan chỉ chạy khi bật tự dùng đan.</>,
    <><b>Tắt tự động:</b> giao chiến và đột phá thì hành trình dừng lại chờ ngươi, kể cả khi ngươi vắng mặt. Thu phục thì không dừng: linh thú vào hàng chờ ở mục Hôm Nay.</>,
    <><b>Tự mặc, tự học:</b> tắt thì đồ nằm trong túi, bí kíp nằm trong Thần Thông để ngươi tự quyết định.</>,
    <><b>Tự phân giải:</b> chỉ phân giải món không khóa, khi ô trang bị tương ứng đã có đồ khác.</>,
    <><b>Tự thu phục:</b> tắt thì game hỏi ngươi với quái đáng chú ý (Dị Biến, Tinh Anh, loài mới, rất nhỏ hoặc rất lớn). Hết hạng Khế Ước Phù đã chọn thì dùng hạng thấp hơn; Dị Biến luôn dùng phù mạnh nhất.</>,
  ] }),
  daily: (): Guide => ({ title: 'Nhiệm Vụ và Tin Tức', lines: [
    <><b>Nhiệm vụ ngày:</b> thưởng bằng {Math.round(B.questCultPct * 100)}% Tu Vi cần cho cấp hiện tại, nhận ngay khi thu phục con cuối. Cần Khế Ước Phù; bật “Tự thu phục” trong Cài đặt để máy tự thử khi gặp.</>,
    <><b>Nhiệm vụ phụ:</b> mỗi ngày ba việc Dễ, Vừa, Khó. Càng khó thưởng càng nhiều. Chỉ tính khi đang du hành.</>,
    <><b>Chủ đề tuần:</b> đổi vào thứ Hai, theo thứ tự cố định nên có thể tính trước.</>,
    <><b>Sự kiện rơi đồ:</b> mỗi lần một vùng, kéo dài 15 phút. Tỷ lệ rơi Thiên hoặc Tiên cộng thẳng {Math.round(B.dropEventShown * 100)}%, gặp Linh Thú tăng {Math.round((B.dropEventMonsterMult - 1) * 100)}%, gặp Tu Sĩ và kỳ ngộ ít đi.</>,
    <><b>Linh khí vùng:</b> mỗi vùng đổi hiện tượng mỗi {Math.round(B.phenomenonSlotSec / 3600)} giờ.</>,
    <><b>Yêu thú mới:</b> xuất hiện nhiều gấp {D.TODAY_BOOST} trong ngày đầu.</>,
  ] }),
  /** one guide per kind of Công việc, by the id of the kind */
  job: (id: string): Guide => ({
    items: { title: 'Tìm đồ', lines: [
      <>Khách ở Phường Thị nhờ tìm đồ. Món khách cần có nhãn <Icon name="scroll" size={12} /> trong túi.</>,
      'Mỗi món giao được trả ngay gấp nhiều lần giá phân giải; giao đủ thì thưởng thêm và có khách mới.',
      'Khách ở lại đến khi ngươi giao đủ, không đổi khách khác được.',
      'Đồ thấp chỉ được hỏi theo bộ; đồ lẻ chỉ có hạng Địa và Thiên, kèm hệ hoặc cấp.',
      'Tự phân giải chừa lại một món cho mỗi phần khách cần, còn Dọn túi thì dọn hết như thường.',
    ] },
    beasts: { title: 'Tìm thú', lines: [
      'Khách cần Linh Thú theo hệ, loài nào cũng được.',
      'Mỗi con giao được trả ngay gấp ba giá bán; giao đủ thì thưởng thêm gấp đôi, tặng Khế Ước Phù hạng Huyền trở lên và Hồi Khí Đan.',
      'Dị Biến không giao được. Con yếu nhất hợp yêu cầu được chọn sẵn; đội xuất chiến không nằm trong danh sách.',
      'Giao rồi thì không lấy lại được.',
    ] },
    pills: { title: 'Đặt đan', lines: [
      'Khách thu Hồi Khí Đan giá cao hơn tiệm. Giao bao nhiêu trả bấy nhiêu, đủ thì có thêm nguyên liệu.',
      'Đan luyện ở Luyện Đan, bằng nguyên liệu thu được khi thám hiểm.',
      'Làm càng nhiều việc, bậc càng cao: đơn lớn hơn, đan hạng cao hơn, quà hiếm hơn.',
    ] },
    mats: { title: 'Nguyên liệu', lines: [
      'Khách thu nguyên liệu gấp đôi giá tiệm trở lên. Gom đủ số khách cần thì thưởng thêm và có quà.',
      'Nguyên liệu rơi ra khi thám hiểm, mỗi vùng một loại.',
      'Làm càng nhiều việc, bậc càng cao: đơn lớn hơn, nguyên liệu hiếm hơn, thưởng hậu hơn.',
    ] },
    work: { title: 'Thú đi làm', lines: [
      'Cử Linh Thú hợp yêu cầu đi làm. Làm xong nhận thưởng, thú vẫn là của ngươi.',
      'Đã cử là làm đến xong, không gọi về được; việc cũng không bỏ qua được.',
      'Thú làm cả lúc ngươi không mở game. Trong lúc đó không ra trận, không chiếm chỗ chuồng, không tốn phí nuôi.',
      'Đội xuất chiến không đi làm. Việc Đặc biệt chỉ Dị Biến làm được, thưởng rất hậu.',
    ] },
    expo: { title: 'Triển lãm', lines: [
      'Bày 3 đến 6 món lên bệ thì mở cửa. Khách tu sĩ ghé xem, ai mê thì tặng quà, ai chê thì ngươi cũng chẳng mất gì.',
      'Treo máy ở màn này thì khách mới hỏi mua, hỏi đổi. Đóng màn này thì khách chỉ xem và tặng quà.',
      'Giá gốc của pháp khí là giá phân giải, của Linh Thú tính theo cấp, cỡ và lực chiến. Cộng thêm được tối đa gấp 3, càng đắt càng ít khách mua; từ x2 trở lên hầu như không ai mua.',
      'Khách trả quanh giá bán, lệch tới 30%. Thỉnh thoảng có Phú Thương trả gấp 2 đến 3 giá gốc.',
      'Dị Biến không bán, chỉ đổi lấy một món Thiên ngang cấp ngươi.',
    ] },
  } as Record<string, Guide>)[id] ?? { title: 'Công việc', lines: [] },
  night: (): Guide => ({ title: 'Chợ Đêm', lines: [
    'Nơi tu sĩ đổi đồ cho nhau. Không mua bán: ngươi đưa một món, người kia đưa một món.',
    <><b>Muốn đổi đồ người khác:</b> chọn quầy, chọn món trong túi làm đề nghị, chờ chủ quầy trả lời. Trước đó rút về được bất cứ lúc nào.</>,
    <><b>Muốn bày đồ:</b> chọn món, ghi điều ngươi mong, bày lên quầy, rồi chọn đề nghị ưng ý.</>,
    'Phần “mong” chỉ là lời nhắn; chủ quầy tự chọn đề nghị.',
    'Món bày rời khỏi túi cho tới khi đổi được hoặc dọn quầy. Quầy tự đóng sau 3 ngày, món về hòm thư.',
  ] }),
  tower: (): Guide => ({ title: 'Tháp Thử Luyện', lines: [
    'Địch ở mỗi tầng cố định, không mạnh yếu theo ngươi. Bại thì đổi pháp khí, Thần Thông, Linh Thú rồi đánh lại.',
    'Mỗi ngày một luật khác. Tầng khó hôm nay có thể dễ vào hôm khác.',
    `Mỗi ngày được thua ${TD.TOWER.lives} lần, vượt tối đa ${TD.TOWER.perDay} tầng. Thắng không mất lượt.`,
    'Vào tháp luôn đầy Sinh Lực, không tốn đan, không ảnh hưởng hành trình.',
    'Tháp đưa ngươi vào thẳng gần sức mình, không phải leo từ tầng 1.',
    'Bấm vào Linh Thú để chọn con ra trận. Đội này chỉ dùng cho tháp. Con nào hệ khắc địch có dấu “Khắc”.',
    'Thưởng nhận một lần ở mỗi tầng; tầng 5 có thêm phù và đan, tầng 10 có pháp khí hạng Địa.',
  ] }),
  fates: (): Guide => ({ title: 'Kỳ Ngộ', lines: [
    `Mỗi ngày thêm ${TD.FATE_PER_DAY} kỳ ngộ, giữ tối đa ${TD.FATE_MAX}. Chúng đợi ngươi, không tự trôi mất.`,
    'Đường chắc chắn được ít. Đường liều được nhiều, hỏng thì mất Sinh Lực, Linh Thạch hoặc bị thương.',
    `Linh Căn trùng hệ của kỳ ngộ: đường liều thêm ${Math.round(TD.FATE_EL_BONUS * 100)}% cơ hội.`,
  ] }),
  week: (): Guide => ({ title: 'Rương Tuần', lines: [
    `Trong tuần, ${TD.WEEK_NEED} ngày có làm ít nhất một việc: ${TOWER_ON ? 'leo tháp, ' : ''}giải kỳ ngộ hoặc chọn thế trận Phó Bản.`,
    'Nghỉ 2 ngày vẫn đủ. Tuần bắt đầu thứ Hai, lúc 7 giờ sáng (giờ Việt Nam).',
    'Rương đã đạt mà chưa mở thì được giữ sang tuần sau.',
    'Chuồng Linh Noãn đang có trứng thì phần trứng đổi thành Linh Thạch.',
  ] }),
  raid: (): Guide => ({ title: 'Trảm Dị Thú', lines: [
    `Đọc điềm báo rồi chọn thế trận trước giờ đánh. Chọn đúng: đánh mạnh hơn, chịu đòn nhẹ hơn, thêm ${Math.round(TD.STANCE_BONUS * 100)}% Linh Thạch. Chọn sai không bị phạt.`,
    `Mỗi ngày một Dị Thú. Ghi danh trước ${R.FIGHT_HOUR}:00 (giờ Việt Nam), đánh bằng chỉ số lúc đó.`,
    'Máy chủ đánh một lần cho mọi người, màn này chỉ chiếu lại.',
    'Thắng hay thua, ba món Thiên đều có chủ. Mỗi món bốc riêng: ngươi gây bao nhiêu phần trăm tổng sát thương thì có bấy nhiêu phần trăm cơ hội nhận. Gục giữa trận vẫn được tính.',
    'Chỉ số món đồ theo cấp của người nhận.',
    `Thắng còn có Linh Thạch, Khế Ước Phù, Hồi Khí Đan, nguyên liệu; ba người sát thương cao nhất có thể nhận Bí Kíp theo hệ của Dị Thú. Thua vẫn có quà nhỏ.`,
  ] }),
  battleLog: (): Guide => ({ title: 'Đọc diễn biến trận', lines: [
    'Mỗi dòng là một đòn đánh. Ấn hệ bên trái là hệ của chiêu, con số bên phải là sát thương.',
    <><em className="strong">Khắc chế ×1.50</em>: hệ chiêu thắng hệ đối phương.</>,
    <><em className="weak">Bị chế ×0.67</em>: hệ chiêu bị đối phương khắc.</>,
  ] }),
} satisfies Record<string, (...a: never[]) => Guide>;
