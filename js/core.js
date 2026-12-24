/* core.js: toàn bộ phép tính, không đụng tới giao diện hay bộ nhớ.
   Chạy được cả trong trình duyệt (window.Core) và Node (để test). */
(function (root) {
  'use strict';

  const VERSION = 1;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const ymOf = date => date.slice(0, 7);
  const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const addMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const addDay = (date, n) => { const [y, m, d] = date.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
  const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && addDay(s, 0) === s;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

  const lower = s => String(s).normalize('NFC').toLowerCase();
  const plain = s => lower(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  /* ---------- Đọc số tiền kiểu Việt Nam: 45k, 1tr2, 1,5 triệu, 120.000 ---------- */
  const UNIT = { k: 1e3, n: 1e3, 'nghìn': 1e3, 'nghin': 1e3, 'ngàn': 1e3, 'ngan': 1e3, tr: 1e6, m: 1e6, 'triệu': 1e6, 'trieu': 1e6, 'tỷ': 1e9, 'tỉ': 1e9, ty: 1e9, ti: 1e9 };
  const NUM = '\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d+)?';
  const UNITS = 'nghìn|nghin|ngàn|ngan|triệu|trieu|tỷ|tỉ|ty|ti|tr|k|n|m';
  const AMOUNT = `(${NUM})(?:\\s*(${UNITS})(?![a-zà-ỹđ])(?:\\s*(\\d{1,3})(?:k|\\s*(?:nghìn|nghin|ngàn|ngan)|(?=\\s*(?:đồng|đ)?$))(?![\\d/.,a-zà-ỹđ]))?|\\s*(tr|k|tỷ|tỉ|ty)(\\d{1,3})k?(?![\\d/]))?\\s*(?:đồng|vnđ|vnd|₫|đ)?(?![\\da-zà-ỹđ/])`;

  function toNumber(s) {
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
    return Number(s.replace(',', '.'));
  }
  function amountFrom(m) {
    const unitText = m[2] || m[4], tail = m[3] || m[5];
    const unit = unitText ? UNIT[unitText] : 0;
    // "1.250tr" hiếm gặp; khi có đơn vị thì dấu chấm/phẩy là phần thập phân.
    let v = unit ? Number(m[1].replace(',', '.')) : toNumber(m[1]);
    // "35" nghĩa là 35 nghìn; ghi rõ "35đ" thì giữ nguyên 35 đồng.
    if (!unit) return Math.round(v < 1000 && !/(đồng|vnđ|vnd|₫|đ)$/.test(m[0]) ? v * 1000 : v);
    v *= unit;
    if (tail) v += Number(tail) * unit / Math.pow(10, tail.length);
    return Math.round(v);
  }
  function parseAmount(text) {
    const m = lower(text).trim().match(new RegExp(`^${AMOUNT}$`));
    if (!m) return null;
    const v = amountFrom(m);
    return v > 0 && Number.isSafeInteger(v) ? v : null;
  }

  /* ---------- Ghi nhanh: "cà phê 35k hôm qua" ---------- */
  const hasWord = (text, word) => {
    const i = (' ' + text.replace(/[^0-9a-zà-ỹđ]+/g, ' ') + ' ').indexOf(' ' + word + ' ');
    return i >= 0;
  };
  function parseQuick(raw, state, now) {
    now = now || today();
    let text = lower(raw).trim(), date = now;
    if (!text) return null;
    const cut = re => { const m = text.match(re); if (m) text = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim(); return m; };
    if (cut(/(^|\s)(hôm kia|hom kia)(?=\s|$)/)) date = addDay(now, -2);
    else if (cut(/(^|\s)(hôm qua|hom qua)(?=\s|$)/)) date = addDay(now, -1);
    else if (cut(/(^|\s)(hôm nay|hom nay)(?=\s|$)/)) date = now;
    else {
      const m = text.match(/(^|\s)(?:ngày\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?=\s|$)/);
      if (m) {
        let y = m[4] || now.slice(0, 4), d = `${y}-${pad(m[3])}-${pad(m[2])}`;
        if (!m[4] && d > now) d = `${y - 1}-${pad(m[3])}-${pad(m[2])}`;
        if (validDate(d)) { date = d; cut(/(^|\s)(?:ngày\s+)?\d{1,2}\/\d{1,2}(?:\/\d{4})?(?=\s|$)/); }
      }
    }
    const plus = /^\+/.test(text);
    if (plus) text = text.slice(1).trim();

    // Có nhiều con số ("2 ly cà phê 70k"): ưu tiên số có đơn vị, rồi số cuối cùng.
    const found = [...text.matchAll(new RegExp(`(?<![\\da-zà-ỹđ.,/])${AMOUNT}`, 'g'))];
    if (!found.length) return null;
    const m = found.filter(x => x[2] || x[4]).pop() || found.pop();
    const amount = amountFrom(m);
    if (!(amount > 0) || !Number.isSafeInteger(amount)) return null;
    let note = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();

    const accented = plain(note) !== note;
    const norm = accented ? lower : plain;
    const n = norm(note);
    let wallet = null, best = 0;
    for (const w of state.wallets) {
      const name = norm(w.name);
      if (!w.archived && name.length > best && hasWord(n, name)) { wallet = w.id; best = name.length; }
    }
    const usable = state.categories.filter(c => !plus || c.type === 'income');
    let cat = null;
    // Từng ghi y hệt thì theo lần gần nhất.
    const same = note && state.tx.filter(t => t.type !== 'transfer' && lower(t.note) === note && usable.some(c => c.id === t.cat))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (same) cat = usable.find(c => c.id === same.cat);
    if (!cat) {
      best = 0;
      for (const c of usable) for (const k of [c.name, ...(c.keys || [])]) {
        const key = norm(k);
        if (key.length > best && hasWord(n, key)) { cat = c; best = key.length; }
      }
    }
    if (!cat) cat = usable.find(c => c.id === (plus ? 'thukhac' : 'khac')) || usable[0];
    if (!cat) return null;
    note = note ? note[0].toUpperCase() + note.slice(1) : cat.name;
    const active = state.wallets.filter(w => !w.archived);
    wallet = wallet || (active.find(w => w.id === state.settings.lastWallet) || active[0] || {}).id;
    return wallet ? { type: cat.type, amount, cat: cat.id, wallet, date, note } : null;
  }

  /* ---------- Số dư và thống kê ---------- */
  function balances(state) {
    const b = {};
    for (const w of state.wallets) b[w.id] = w.initial || 0;
    for (const t of state.tx) {
      if (t.type === 'income') b[t.wallet] += t.amount;
      else b[t.wallet] -= t.amount;
      if (t.type === 'transfer') b[t.to] += t.amount;
    }
    return b;
  }
  function monthStats(state, ym, maxDay) {
    const s = { income: 0, expense: 0, byCat: {}, count: 0 };
    for (const t of state.tx) {
      if (ymOf(t.date) !== ym || (maxDay && Number(t.date.slice(8)) > maxDay)) continue;
      s.count++;
      if (t.type === 'transfer') continue;
      s[t.type] += t.amount;
      s.byCat[t.cat] = (s.byCat[t.cat] || 0) + t.amount;
    }
    s.net = s.income - s.expense;
    return s;
  }
  /* Mức tiêu mỗi ngày chỉ tính danh mục linh hoạt (không tính tiền nhà, điện nước...). */
  function dailyPlan(state, ym, now) {
    const flex = new Set(state.categories.filter(c => c.type === 'expense' && !c.fixed).map(c => c.id));
    const limit = sum(state.categories.filter(c => flex.has(c.id)), c => c.budget || 0);
    const n = daysIn(ym), days = Array(n).fill(0);
    for (const t of state.tx) if (t.type === 'expense' && ymOf(t.date) === ym && flex.has(t.cat)) days[Number(t.date.slice(8)) - 1] += t.amount;
    const spent = sum(days, x => x);
    const out = { limit, days, spent, left: limit - spent, even: Math.floor(limit / n), current: ymOf(now) === ym };
    if (out.current) {
      const d = Number(now.slice(8));
      const before = sum(days.slice(0, d - 1), x => x);
      out.day = d;
      out.daysLeft = n - d + 1;
      out.allowance = Math.max(0, Math.floor((limit - before) / out.daysLeft));
      out.safe = Math.floor((limit - before) / out.daysLeft) - days[d - 1];
      out.tomorrow = d < n ? Math.max(0, Math.floor((limit - spent) / (n - d))) : 0;
    }
    return out;
  }
  function budgetRows(state, ym) {
    const s = monthStats(state, ym);
    return state.categories.filter(c => c.type === 'expense' && c.budget > 0).map(c => {
      const spent = s.byCat[c.id] || 0, ratio = spent / c.budget;
      return { cat: c, spent, left: c.budget - spent, ratio, level: ratio > 1 ? 'over' : ratio >= 0.8 && !c.fixed ? 'near' : 'ok' };
    }).sort((a, b) => b.ratio - a.ratio);
  }
  const dueDate = r => `${r.next}-${pad(Math.min(r.day, daysIn(r.next)))}`;
  const dueList = (state, now) => state.recurring.filter(r => dueDate(r) <= now).sort((a, b) => dueDate(a).localeCompare(dueDate(b)));
  function goalPlan(g, now) {
    const left = Math.max(0, g.target - g.saved);
    if (!g.deadline || !left) return { left, monthly: null, late: false };
    if (g.deadline < now) return { left, monthly: null, late: true };
    const [y1, m1] = now.split('-').map(Number), [y2, m2] = g.deadline.split('-').map(Number);
    return { left, monthly: Math.ceil(left / Math.max(1, (y2 - y1) * 12 + m2 - m1)), late: false };
  }

  /* ---------- Dữ liệu ban đầu, xuất và nhập ---------- */
  function fresh() {
    const e = (id, icon, name, keys, fixed) => ({ id, icon, name, type: 'expense', budget: 0, fixed: !!fixed, keys });
    const i = (id, icon, name, keys) => ({ id, icon, name, type: 'income', budget: 0, fixed: false, keys });
    return {
      version: VERSION,
      settings: { theme: 'auto', hide: false, lastWallet: 'tienmat', lastBackup: null, sample: false },
      wallets: [
        { id: 'tienmat', name: 'Tiền mặt', initial: 0 },
        { id: 'nganhang', name: 'Ngân hàng', initial: 0 },
        { id: 'momo', name: 'MoMo', initial: 0 }
      ],
      categories: [
        e('anuong', '🍜', 'Ăn uống', ['ăn', 'ăn sáng', 'ăn trưa', 'ăn tối', 'cơm', 'phở', 'bún', 'bánh mì', 'hủ tiếu', 'mì', 'lẩu', 'nhậu', 'bia', 'quán']),
        e('caphe', '☕', 'Cà phê, nước', ['cà phê', 'cafe', 'cf', 'trà sữa', 'trà', 'nước mía', 'sinh tố']),
        e('cho', '🧺', 'Chợ, siêu thị', ['chợ', 'siêu thị', 'rau', 'thịt', 'cá', 'gạo', 'bách hóa xanh', 'winmart', 'coopmart']),
        e('dilai', '🛵', 'Đi lại', ['xăng', 'grab', 'taxi', 'gửi xe', 'giữ xe', 'sửa xe', 'thay nhớt', 'vé xe', 'xe']),
        e('concai', '🧸', 'Con cái', ['con', 'bé', 'sữa', 'tã', 'bỉm', 'học phí']),
        e('suckhoe', '💊', 'Sức khỏe', ['thuốc', 'khám', 'bệnh viện', 'nha khoa', 'gym']),
        e('muasam', '🛍️', 'Mua sắm', ['shopee', 'lazada', 'tiki', 'quần', 'áo', 'giày', 'mua']),
        e('giaitri', '🎬', 'Giải trí', ['phim', 'game', 'du lịch', 'karaoke', 'netflix']),
        e('hieuhi', '🧧', 'Hiếu hỉ, biếu tặng', ['đám cưới', 'cưới', 'đám', 'mừng', 'quà', 'lì xì', 'biếu']),
        e('khac', '📦', 'Chi khác', []),
        e('nhacua', '🏠', 'Nhà cửa', ['tiền nhà', 'thuê nhà', 'trả góp'], true),
        e('hoadon', '💡', 'Điện, nước, mạng', ['tiền điện', 'điện', 'tiền nước', 'internet', 'wifi', 'nạp điện thoại', 'điện thoại', '4g'], true),
        e('vonhang', '🏷️', 'Vốn bán hàng', ['nhập hàng', 'nguyên liệu', 'vốn', 'ship hàng'], true),
        i('luong', '💼', 'Lương', ['lương']),
        i('ot', '⏱️', 'OT, phụ cấp', ['ot', 'tăng ca', 'phụ cấp', 'tiền ca']),
        i('thuong', '🎁', 'Thưởng', ['thưởng']),
        i('banhang', '🏪', 'Bán hàng', ['bán', 'bán hàng', 'tiền hàng']),
        i('thukhac', '💰', 'Thu khác', ['hoàn tiền', 'lãi', 'được cho', 'thu'])
      ],
      tx: [], recurring: [], goals: []
    };
  }

  /* File sao lưu là dữ liệu từ ngoài: chỉ giữ trường đã biết, hỏng thì báo rõ. */
  function clean(data) {
    const fail = msg => { throw new Error(msg); };
    if (!data || typeof data !== 'object' || !Array.isArray(data.tx) || !Array.isArray(data.wallets) || !Array.isArray(data.categories)) fail('File này không phải bản sao lưu của Sổ Chi Tiêu.');
    if (data.version > VERSION) fail('Bản sao lưu được tạo từ phiên bản mới hơn. Hãy cập nhật app rồi nhập lại.');
    const str = (v, max) => String(v == null ? '' : v).slice(0, max || 200);
    const id = v => /^[\w-]{1,40}$/.test(v) ? v : fail('Bản sao lưu có mã không hợp lệ.');
    const int = v => Number.isSafeInteger(v) ? v : fail('Bản sao lưu có số tiền không hợp lệ.');
    const pos = v => int(v) > 0 ? v : fail('Bản sao lưu có số tiền không hợp lệ.');
    const nn = v => Math.max(0, int(v || 0));
    const base = fresh(), s = data.settings || {};
    const out = {
      version: VERSION,
      settings: { theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : 'auto', hide: !!s.hide, lastWallet: str(s.lastWallet, 40), lastBackup: validDate(str(s.lastBackup)) ? s.lastBackup : null, sample: !!s.sample },
      wallets: data.wallets.map(w => ({ id: id(w.id), name: str(w.name, 40), initial: int(w.initial || 0), archived: !!w.archived })),
      categories: data.categories.map(c => ({ id: id(c.id), icon: str(c.icon, 8), name: str(c.name, 40), type: c.type === 'income' ? 'income' : 'expense', budget: nn(c.budget), fixed: !!c.fixed, keys: (Array.isArray(c.keys) ? c.keys : []).slice(0, 60).map(k => str(k, 40)) }))
    };
    if (!out.wallets.length) fail('Bản sao lưu không có ví nào.');
    const W = new Set(out.wallets.map(w => w.id)), C = new Map(out.categories.map(c => [c.id, c.type]));
    const flow = t => {
      const type = ['income', 'expense', 'transfer'].includes(t.type) ? t.type : fail('Bản sao lưu có giao dịch sai loại.');
      if (!W.has(t.wallet)) fail('Bản sao lưu có giao dịch thuộc ví không tồn tại.');
      const r = { id: id(t.id), type, amount: pos(t.amount), wallet: t.wallet, note: str(t.note) };
      if (type === 'transfer') { if (!W.has(t.to) || t.to === t.wallet) fail('Bản sao lưu có lần chuyển ví không hợp lệ.'); r.to = t.to; }
      else { if (C.get(t.cat) !== type) fail('Bản sao lưu có giao dịch sai danh mục.'); r.cat = t.cat; }
      return r;
    };
    out.tx = data.tx.map(t => Object.assign(flow(t), { date: validDate(str(t.date)) ? t.date : fail('Bản sao lưu có ngày không hợp lệ.') }));
    out.recurring = (data.recurring || []).map(r => Object.assign(flow(r), {
      day: Math.min(31, Math.max(1, int(r.day))), next: /^\d{4}-(0[1-9]|1[0-2])$/.test(r.next) ? r.next : fail('Bản sao lưu có khoản định kỳ không hợp lệ.')
    }));
    out.goals = (data.goals || []).map(g => ({ id: id(g.id), name: str(g.name, 60), target: pos(g.target), saved: nn(g.saved), deadline: validDate(str(g.deadline)) ? g.deadline : null }));
    if (!out.categories.length) out.categories = base.categories;
    return out;
  }
  function toCSV(state) {
    const W = Object.fromEntries(state.wallets.map(w => [w.id, w.name])), C = Object.fromEntries(state.categories.map(c => [c.id, c.name]));
    const T = { income: 'Thu', expense: 'Chi', transfer: 'Chuyển ví' };
    // Dấu nháy đầu ô chặn Excel hiểu ghi chú thành công thức.
    const cell = v => { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
    const rows = [...state.tx].sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, T[t.type], C[t.cat], W[t.wallet], W[t.to], t.amount, t.note].map(cell).join(','));
    return '\ufeff' + ['Ngày,Loại,Danh mục,Ví,Đến ví,Số tiền,Ghi chú', ...rows].join('\r\n');
  }

  function sample(now) {
    const s = fresh(); s.settings.sample = true; s.settings.lastWallet = 'nganhang';
    const B = { anuong: 3000000, caphe: 600000, cho: 2500000, dilai: 800000, concai: 1500000, muasam: 1000000, giaitri: 500000, nhacua: 4500000, hoadon: 1200000 };
    s.categories.forEach(c => { c.budget = B[c.id] || 0; });
    s.wallets[0].initial = 2000000; s.wallets[1].initial = 15000000; s.wallets[2].initial = 500000;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const add = (date, type, cat, amount, note, wallet, to) => { if (date <= now) s.tx.push(Object.assign({ id: uid(), type, amount, wallet, note, date }, to ? { to } : { cat })); };
    const L = [['anuong', 'Ăn trưa', 45, 70, .85], ['caphe', 'Cà phê', 25, 45, .5], ['cho', 'Đi chợ', 120, 260, .4], ['dilai', 'Đổ xăng', 70, 100, .2], ['concai', 'Sữa cho bé', 150, 380, .13], ['muasam', 'Shopee', 120, 420, .1], ['giaitri', 'Xem phim', 90, 180, .07]];
    for (let k = -5; k <= 0; k++) {
      const ym = addMonth(ymOf(now), k), d = n => `${ym}-${pad(n)}`;
      add(d(5), 'income', 'luong', 16000000, 'Lương tháng', 'nganhang');
      add(d(5), 'income', 'ot', 1000000 + Math.round(rnd() * 20) * 100000, 'OT, phụ cấp ca', 'nganhang');
      add(d(3), 'expense', 'nhacua', 4500000, 'Tiền nhà', 'nganhang');
      add(d(12), 'expense', 'hoadon', 700000 + Math.round(rnd() * 40) * 10000, 'Tiền điện nước', 'nganhang');
      add(d(6), 'transfer', null, 3000000, 'Rút tiền mặt', 'nganhang', 'tienmat');
      add(d(15), 'income', 'banhang', 800000 + Math.round(rnd() * 12) * 50000, 'Bán hàng', 'momo');
      for (let i = 1; i <= daysIn(ym); i++) for (const [c, n, lo, hi, p] of L) if (rnd() < p) add(d(i), 'expense', c, Math.round(lo + rnd() * (hi - lo)) * 1000, n, c === 'anuong' || c === 'cho' ? 'tienmat' : rnd() < .3 ? 'momo' : 'nganhang');
    }
    // Giữ cho ví mẫu không bị âm.
    const b = balances(s); for (const w of s.wallets) if (b[w.id] < 500000) w.initial += Math.ceil((800000 - b[w.id]) / 100000) * 100000;
    s.recurring = [
      { id: uid(), type: 'expense', amount: 260000, cat: 'hoadon', wallet: 'nganhang', note: 'Internet', day: Math.max(1, Number(now.slice(8)) - 1), next: ymOf(now) },
      { id: uid(), type: 'expense', amount: 4500000, cat: 'nhacua', wallet: 'nganhang', note: 'Tiền nhà', day: 3, next: addMonth(ymOf(now), 1) }
    ];
    s.goals = [{ id: uid(), name: 'Quỹ dự phòng', target: 50000000, saved: 18500000, deadline: `${Number(now.slice(0, 4)) + 1}-12-31` }];
    return s;
  }

  const api = { VERSION, today, ymOf, daysIn, addMonth, addDay, validDate, uid, sum, lower, plain, parseAmount, parseQuick, balances, monthStats, dailyPlan, budgetRows, dueDate, dueList, goalPlan, fresh, clean, toCSV, sample };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Core = api;
})(typeof window === 'undefined' ? globalThis : window);
