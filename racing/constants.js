(function (global) {
  'use strict';

  const RACER_CHARS = [
    { id: 'muc',   name: 'Mực Turbo',      color: '#8b5cf6', body: '#a78bfa', dark: '#5b21b6', accent: '#f472b6', shape: 'squid' },
    { id: 'map',   name: 'Cá Mập Drift',   color: '#0284c7', body: '#38bdf8', dark: '#0369a1', accent: '#e0f2fe', shape: 'shark' },
    { id: 'rua',   name: 'Rùa Tên Lửa',    color: '#059669', body: '#34d399', dark: '#047857', accent: '#facc15', shape: 'turtle' },
    { id: 'cua',   name: 'Cua Bão Táp',    color: '#e11d48', body: '#fb7185', dark: '#9f1239', accent: '#fde047', shape: 'crab' },
    { id: 'au',    name: 'Hải Âu F1',      color: '#f59e0b', body: '#fbbf24', dark: '#b45309', accent: '#ffffff', shape: 'gull' },
    { id: 'bach',  name: 'Bạch Tuộc Vàng', color: '#ea580c', body: '#fb923c', dark: '#9a3412', accent: '#fef08a', shape: 'octo' },
  ];

  // 8 chaotic items with exact rubber-banding drop rates (top vs bottom)
  const ITEMS = {
    nitro:       { id: 'nitro',       icon: '🔥', name: 'Nitro Bàn Thờ',      desc: 'Phóng vọt +2.2 bước tức thì!',           topW: 30, botW: 25, target: 'self',  kind: 'boost' },
    shield:      { id: 'shield',      icon: '🛡️', name: 'Khiên Phản Đòn',     desc: 'Chặn & phản ngược 1 đòn kế tiếp!',       topW: 25, botW: 5,  target: 'self',  kind: 'buff' },
    banana:      { id: 'banana',      icon: '🍌', name: 'Vỏ Chuối Độc',       desc: 'Làm đối thủ xoay 720°, tụt −1.5 bước!',  topW: 25, botW: 10, target: 'rival', kind: 'attack' },
    ice_block:   { id: 'ice_block',   icon: '🧊', name: 'Đóng Băng Màn Hình', desc: 'Bắt đối thủ đập băng 3 lần mới đọc!',    topW: 10, botW: 15, target: 'top1',  kind: 'troll' },
    troll_dodge: { id: 'troll_dodge', icon: '🏃', name: 'Nút Né Chuột',       desc: 'Nút đúng chạy trốn 2 lần mới bấm được!', topW: 10, botW: 15, target: 'rival', kind: 'troll' },
    flip_screen: { id: 'flip_screen', icon: '🙃', name: 'Lộn Ngược Thế Giới', desc: 'Xoay ngược khung câu hỏi 180°!',         topW: 0,  botW: 10, target: 'top1',  kind: 'troll' },
    blue_shell:  { id: 'blue_shell',  icon: '🚀', name: 'Tên Lửa Công Lý',    desc: 'Khóa Top 1, hất tung & tụt −2.5 bước!',  topW: 0,  botW: 12, target: 'top1',  kind: 'attack' },
    chaos_swap:  { id: 'chaos_swap',  icon: '🌀', name: 'Hố Đen Hoán Đổi',    desc: 'Đổi thẳng vị trí với người phía trên!',  topW: 0,  botW: 8,  target: 'above', kind: 'chaos' },
  };
  const ITEM_LIST = Object.values(ITEMS);

  // Realistic human reading pace so players aren't outrun while reading!
  const BOT_PROFILES = [
    { key: 'speedster', name: 'Tốc Độ Bàn Thờ',   minMs: 5200, maxMs: 7800,  acc: 0.72, allIn: 0.55, bullyTop: false },
    { key: 'camper',    name: 'Núp Lùm Chơi Bẩn', minMs: 7800, maxMs: 11200, acc: 0.82, allIn: 0.30, bullyTop: true  },
    { key: 'gambler',   name: 'Hệ Tâm Linh',      minMs: 4800, maxMs: 11800, acc: 0.60, allIn: 1.00, bullyTop: false },
    { key: 'nerd',      name: 'Học Bá',           minMs: 6200, maxMs: 9200,  acc: 0.86, allIn: 0.25, bullyTop: false },
  ];

  const DIFFICULTY_MOD = {
    easy:   { accDelta: -0.14, speedMul: 1.30, label: 'Dễ' },
    normal: { accDelta:  0.00, speedMul: 1.05, label: 'Vừa' },
    hard:   { accDelta:  0.08, speedMul: 0.82, label: 'Gắt' },
  };

  const TRACK_LENGTHS = [
    { val: 15, label: 'Ngắn (15)' },
    { val: 20, label: 'Chuẩn (20)' },
    { val: 30, label: 'Dài (30)' },
  ];

  const SCOPES = [
    { key: 'all',    label: '🔥 Tất cả 6 môn' },
    { key: 'ttll',   label: 'TTLL' },
    { key: 'dv',     label: 'Địa văn' },
    { key: 'both',   label: 'TTLL + ĐV' },
    { key: 'lbt',    label: 'La bàn từ' },
    { key: 'mtt',    label: 'Máy tàu thủy' },
    { key: 'qlatld', label: 'QLATLĐ HH' },
    { key: 'ktct',   label: 'KTCT' },
  ];

  const TICKER_LINES = {
    start:    ['🏁 KÈO ĐUA BẮT ĐẦU! Ai về bét đội mũ hề miễn phí nhé!', '🚦 Đèn xanh bật rồi! Nhấn ga bằng não nào các thuyền trưởng!'],
    banana:   ['🍌 {T} vừa vồ ếch vì vỏ chuối của {A}, tụt thẳng xuống đáy xã hội!', '🍌 Ối giời ơi! {T} drift 720° không phanh nhờ pha chơi bẩn của {A}!'],
    rocket:   ['🚀 CÔNG LÝ ĐÃ THỰC THI! {T} ăn trọn quả tên lửa từ {A}!', '🚀 {A} khai hỏa Tên Lửa Công Lý — {T} bay lên trời hóng gió!'],
    shield:   ['🛡️ GẬY ÔNG ĐẬP LƯNG ÔNG! {T} bật khiên vả ngược lại {A}!', '🛡️ Pha phản đòn thần sầu! {T} biến {A} thành nạn nhân chính mình!'],
    swap:     ['🌀 {A} vừa cướp trắng vị trí của {T} trong sự ngỡ ngàng!', '🌀 Hố Đen mở ra! {A} và {T} đổi kiếp trong một nốt nhạc!'],
    ice:      ['🧊 {A} đông đá màn hình {T}! Đập 3 cái mới được đọc đề nha!', '🧊 Trời trở rét đột ngột — {T} đang cong tay đập băng của {A}!'],
    flip:     ['🙃 {A} lộn ngược thế giới của {T}! Chồng cây chuối mà đọc!', '🙃 {T} xoay đầu 180° vì pha phá đảo của {A}!'],
    dodge:    ['🏃 {A} thả phép nút đáp án né chuột lên {T}! Cười xỉu!', '🏃 {T} đang đuổi bắt đáp án như đuổi người yêu cũ!'],
    nitro:    ['🔥 {A} bật Nitro Bàn Thờ! Khói mù cả đường đua!', '⚡ {A} bẻ lái khét lẹt với +2.2 bước Nitro!'],
    streak5:  ['🔥 {A} đang cháy khét lẹt (chuỗi {S})! Ai đó ném vỏ chuối đi!', '👑 {A} bốc lửa {S} câu liên tiếp — quá nguy hiểm!'],
    finalLap: ['🚨 BÁO ĐỘNG ĐỎ! {A} sắp chạm vạch đích, bắn nó lẹ lên!', '🏁 FINAL LAP! {A} đã vượt mốc 85% đường đua!'],
    gambleOk: ['🎰 {A} ALL-IN THÀNH CÔNG (+3.0 bước)! Nhân phẩm đỉnh chóp!', '💎 {A} chơi lớn ăn đậm tại Cổng Cờ Bạc!'],
    gambleNo: ['💀 {A} ra đê ở Cổng Cờ Bạc (−2.0 bước)! Khóc tiếng Mán!', '📉 {A} tất tay hơi lố — tụt 2 bước đầy cay đắng!'],
    speed:    ['⚡ THẦN TỐC! {A} chốt đúng trong {SEC}s (+0.6 bước)!'],
    wrong:    ['💨 {A} xịt lốp! Khóa 1.2s để suy nghĩ lại cuộc đời!'],
    finish:   ['🏆 {A} ĐÃ CÁN ĐÍCH VỊ TRÍ SỐ 1! Quá khét!'],
  };

  function pickLine(kind, vars) {
    const arr = TICKER_LINES[kind] || [''];
    let s = arr[Math.floor(Math.random() * arr.length)];
    if (vars) {
      for (const k of Object.keys(vars)) s = s.replaceAll('{' + k + '}', String(vars[k]));
    }
    return s;
  }

  global.TURBO_CONST = {
    RACER_CHARS,
    ITEMS,
    ITEM_LIST,
    BOT_PROFILES,
    DIFFICULTY_MOD,
    TRACK_LENGTHS,
    SCOPES,
    SPEED_FAST_MS: 3800,     // <= 3.8s -> +0.6
    SPEED_BONUS_MS: 7500,    // <= 7.5s -> +0.3
    SPEED_BONUS_STEP: 0.3,
    FEEDBACK_OK_MS: 2100,    // Comfortable reading time + instant skip button
    WRONG_LOCK_MS: 2600,
    GAMBLE_AT_RATIO: 0.70,
    FINAL_LAP_RATIO: 0.85,
    pickLine,
  };
})(window);
