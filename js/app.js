/* app.js: giao diện và lưu trữ. Phép tính nằm ở core.js. */
(function () {
  'use strict';
  const C = window.Core, $ = s => document.querySelector(s);
  // github.io dùng chung bộ nhớ cho mọi trang của cùng tài khoản, nên khóa phải có tên riêng.
  const KEY = 'so-chi-tieu:v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Lưu trữ ---------- */
  let state, loadError = '', saveError = '';
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { saveError = 'Trình duyệt đang chặn lưu dữ liệu. Những gì bạn ghi sẽ mất khi đóng trang.'; }
    if (!raw) { state = C.fresh(); return; }
    try { state = C.clean(JSON.parse(raw)); } catch (e) {
      // Không ghi đè dữ liệu hỏng: cất một bản riêng để còn cứu.
      try { localStorage.setItem(KEY + ':hong-' + Date.now(), raw); } catch (_) { /* hết chỗ */ }
      state = C.fresh(); loadError = 'Không đọc được dữ liệu cũ. App đã cất riêng một bản và mở sổ mới. Hãy nhập lại file sao lưu gần nhất.';
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveError = ''; }
    catch (e) { saveError = 'Không lưu được vào trình duyệt. Hãy tải bản sao lưu ngay để khỏi mất dữ liệu.'; }
  }
  /* Mọi thay đổi đi qua đây: lưu, vẽ lại, và cho hoàn tác. */
  function change(fn, msg) {
    const before = JSON.stringify(state);
    fn(); save(); render();
    if (msg) toast(msg, () => { state = JSON.parse(before); save(); render(); });
  }

  /* ---------- Định dạng ---------- */
  const nf = new Intl.NumberFormat('vi-VN'), nf1 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
  const minus = s => s.replace('-', '\u2212');
  const money = n => state.settings.hide ? '••••••\u00a0₫' : minus(nf.format(n)) + '\u00a0₫';
  const short = n => state.settings.hide ? '•••' : !n ? '0' : minus(Math.abs(n) >= 1e9 ? nf1.format(n / 1e9) + ' tỷ' : Math.abs(n) >= 1e6 ? nf1.format(n / 1e6) + ' tr' : nf1.format(n / 1e3) + 'k');
  const field = n => !n ? '' : Math.abs(n) < 1000 ? n + 'đ' : nf.format(n);
  const dm = d => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
  const dmy = d => `${dm(d)}/${d.slice(0, 4)}`;
  const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const dayName = d => {
    const now = C.today(); if (d === now) return 'Hôm nay'; if (d === C.addDay(now, -1)) return 'Hôm qua';
    const [y, m, x] = d.split('-').map(Number); return `${WD[new Date(y, m - 1, x).getDay()]}, ${dm(d)}`;
  };
  const monthName = ym => `Tháng ${Number(ym.slice(5))}/${ym.slice(0, 4)}`;
  const catOf = id => state.categories.find(c => c.id === id) || { name: 'Không rõ', icon: '❔' };
  const walletOf = id => state.wallets.find(w => w.id === id) || { name: 'Không rõ' };

  /* ---------- Biểu tượng ---------- */
  const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const I = {
    home: svg('<path d="M4 20V10M9.5 20V4M15 20v-8M20 20v-5"/>'), book: svg('<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 9h6M9 13h6"/>'),
    env: svg('<path d="M3 6h18v13H3zM3 7l9 7 9-7"/>'), chart: svg('<path d="M4 4v16h16M8 15l4-5 3 3 5-7"/>'), more: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'), left: svg('<path d="M14.5 6l-6 6 6 6"/>'), right: svg('<path d="M9.5 6l6 6-6 6"/>'),
    eye: svg('<path d="M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/>'),
    eyeOff: svg('<path d="M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12zM4 20L20 4"/>'), gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>')
  };

  /* ---------- Điều hướng ---------- */
  const TABS = { 'tong-quan': ['Tổng quan', I.home], 'so': ['Sổ', I.book], 'ngan-sach': ['Ngân sách', I.env], 'bao-cao': ['Báo cáo', I.chart], 'cai-dat': ['Cài đặt', I.gear] };
  let ym = C.ymOf(C.today()), filter = { q: '', type: '', cat: '', wallet: '' }, shown = 100;
  const tab = () => { const h = location.hash.slice(1); return TABS[h] ? h : 'tong-quan'; };
  function drawNav() {
    const link = k => `<a href="#${k}"${tab() === k ? ' aria-current="page"' : ''}>${TABS[k][1]}<span>${TABS[k][0]}</span></a>`;
    $('#nav').innerHTML = `<div class="brand">Sổ Chi Tiêu</div>${link('tong-quan')}${link('so')}<button class="add" data-act="add" aria-label="Thêm giao dịch">${I.plus}<span>Thêm giao dịch</span></button>${link('ngan-sach')}${link('bao-cao')}<a href="#cai-dat" class="only-wide"${tab() === 'cai-dat' ? ' aria-current="page"' : ''}>${I.gear}<span>Cài đặt</span></a>`;
  }
  function top(title, month) {
    const last = ym >= C.ymOf(C.today());
    return `<div class="top${month ? ' has-month' : ''}"><h1>${title}</h1>${month ? `<div class="month"><button class="icon" data-act="month" data-n="-1" aria-label="Tháng trước">${I.left}</button><b>${monthName(ym)}</b><button class="icon" data-act="month" data-n="1" aria-label="Tháng sau"${last ? ' disabled' : ''}>${I.right}</button></div>` : ''}<button class="icon" data-act="hide" aria-pressed="${state.settings.hide}" aria-label="Ẩn số tiền">${state.settings.hide ? I.eyeOff : I.eye}</button><a class="icon only-narrow" href="#cai-dat" aria-label="Cài đặt">${I.gear}</a></div>`;
  }
  const notes = () => [
    loadError && `<div class="note" role="alert"><p>${loadError}</p><button class="link" data-act="import">Nhập bản sao lưu</button></div>`,
    saveError && `<div class="note" role="alert"><p>${saveError}</p><button class="link" data-act="backup">Tải bản sao lưu</button></div>`,
    state.settings.sample && `<div class="note"><p>Đây là dữ liệu mẫu để xem thử.</p><button class="link" data-act="clear">Xóa mẫu và bắt đầu</button></div>`
  ].filter(Boolean).join('');

  /* ---------- Tổng quan ---------- */
  function hero(p, s, now) {
    let head;
    if (!p.limit) {
      head = `<p class="lead">${p.current ? 'Tháng này đã tiêu' : 'Đã tiêu trong tháng'}</p><div class="big">${money(s.expense)}</div><p>Đặt ngân sách để biết mỗi ngày còn tiêu được bao nhiêu.</p><button class="btn" data-act="go" data-to="ngan-sach">Đặt ngân sách</button>`;
    } else if (!p.current) {
      head = `<p class="lead">${p.left >= 0 ? 'Tháng này tiêu dưới ngân sách' : 'Tháng này tiêu vượt ngân sách'}</p><div class="big">${money(Math.abs(p.left))}</div><p>Đã tiêu ${money(p.spent)} trên ${money(p.limit)}, không tính khoản cố định.</p>`;
    } else if (p.safe >= 0) {
      head = `<p class="lead">Hôm nay còn tiêu được</p><div class="big">${money(p.safe)}</div><p>Cả tháng còn ${money(p.left)} cho ${p.daysLeft} ngày, không tính khoản cố định.</p>`;
    } else {
      head = `<p class="lead">Hôm nay đã tiêu quá</p><div class="big">${money(-p.safe)}</div><p>${p.left > 0 && p.daysLeft > 1 ? `Từ mai mỗi ngày nên tiêu khoảng ${money(p.tomorrow)} để vừa ngân sách.` : p.left > 0 ? `Cả tháng vẫn còn ${money(p.left)}.` : `Cả tháng đã vượt ngân sách ${money(-p.left)}.`}</p>`;
    }
    const max = Math.max(p.even * 1.4, ...p.days, 1);
    const bars = p.days.map((v, i) => {
      const d = i + 1, later = p.current && d > p.day, isNow = p.current && d === p.day;
      const cls = later ? 'later' : isNow ? 'now' : p.limit && v > p.even ? 'over' : '';
      return `<i class="${cls}" data-tip="${esc(`${dayName(`${ym}-${String(d).padStart(2, '0')}`)}\n${later ? 'Chưa tới' : money(v)}`)}"><b style="height:${(v / max * 100).toFixed(1)}%"></b></i>`;
    }).join('');
    const marks = new Set([1, 10, 20, p.days.length]);
    if (p.current) { for (const m of [...marks]) if (Math.abs(m - p.day) < 3) marks.delete(m); marks.add(p.day); }
    const ticks = p.days.map((_, i) => `<span class="${p.current && i + 1 === p.day ? 'now' : ''}">${marks.has(i + 1) ? i + 1 : ''}</span>`).join('');
    if (!p.spent) return `<section class="hero">${head}</section>`;
    return `<section class="hero">${head}
      <div class="strip" role="img" aria-label="Tiền tiêu từng ngày trong ${monthName(ym).toLowerCase()}. Xem chi tiết ở mục Sổ.">${bars}${p.limit ? `<div class="pace" style="bottom:${(p.even / max * 100).toFixed(1)}%"></div>` : ''}</div>
      <div class="ticks" aria-hidden="true">${ticks}</div>
      ${p.limit ? `<div class="key"><span><i class="dash"></i>Ngân sách chia đều: ${money(p.even)} mỗi ngày</span><span><i style="--c:var(--hero-over)"></i>Ngày vượt mức</span></div>` : ''}</section>`;
  }
  function txRow(t, withDate) {
    const c = t.type === 'transfer' ? { icon: '🔁', name: 'Chuyển ví' } : catOf(t.cat);
    const where = t.type === 'transfer' ? `${walletOf(t.wallet).name} sang ${walletOf(t.to).name}` : `${c.name}, ${walletOf(t.wallet).name}`;
    const amt = t.type === 'income' ? `<span class="a in">+${money(t.amount)}</span>` : t.type === 'expense' ? `<span class="a out">\u2212${money(t.amount)}</span>` : `<span class="a">${money(t.amount)}</span>`;
    return `<li><button class="row" data-act="edit" data-id="${t.id}"><span class="e" aria-hidden="true">${esc(c.icon)}</span><span><span class="t">${esc(t.note || c.name)}</span><span class="s">${esc(where)}${withDate ? `, ${dayName(t.date).toLowerCase()}` : ''}</span></span>${amt}</button></li>`;
  }
  const sorted = list => list.map((t, i) => [t, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1]).map(x => x[0]);
  function dueBox(now) {
    const due = C.dueList(state, now); if (!due.length) return '';
    return `<section class="panel"><header><h2>Khoản định kỳ tới hạn</h2></header><ul class="rows">${due.map(r => `<li><div class="row plain"><span><span class="t">${esc(r.note || catOf(r.cat).name)}</span><span class="s">${money(r.amount)}, ngày ${dm(C.dueDate(r))}</span></span><span class="btns"><button class="btn" data-act="skip" data-id="${r.id}">Bỏ qua</button><button class="btn main" data-act="post" data-id="${r.id}">Ghi sổ</button></span></div></li>`).join('')}</ul></section>`;
  }
  function budgetRow(b, now) {
    const cur = ym === C.ymOf(now), pace = cur && !b.cat.fixed ? Number(now.slice(8)) / C.daysIn(ym) * 100 : null;
    const tag = b.level === 'over' ? `<span class="tag-over">Vượt ${money(-b.left)}</span>` : b.level === 'near' ? `<span class="tag-near">${b.left ? `Sắp hết, còn ${money(b.left)}` : 'Đã dùng hết'}</span>` : `<span>${b.left ? `Còn ${money(b.left)}` : 'Đã dùng hết'}</span>`;
    return `<li><button class="budget" data-act="cat" data-id="${b.cat.id}"><span class="h"><span>${esc(b.cat.icon)} ${esc(b.cat.name)}</span><b>${Math.round(b.ratio * 100)}%</b></span><span class="meter ${b.level}" style="display:block"><i style="width:${Math.min(100, b.ratio * 100).toFixed(1)}%"></i>${pace ? `<b style="left:${pace.toFixed(1)}%"></b>` : ''}</span><span class="s">${tag}<span>${money(b.spent)} / ${money(b.cat.budget)}</span></span></button></li>`;
  }
  function home(now) {
    const p = C.dailyPlan(state, ym, now), s = C.monthStats(state, ym), bal = C.balances(state);
    const rows = C.budgetRows(state, ym), elapsed = p.current ? p.day / p.days.length : 1,
      watch = rows.filter(r => r.level !== 'ok' || (!r.cat.fixed && r.ratio > elapsed)).slice(0, 5);
    const recent = sorted(state.tx.filter(t => C.ymOf(t.date) === ym)).slice(0, 6);
    const since = state.settings.lastBackup, stale = !state.settings.sample && state.tx.length >= 20 && (!since || C.addDay(since, 30) < now);
    const start = !state.tx.length ? `<section class="panel"><header><h2>Bắt đầu</h2></header><p>Nhập số dư các ví, đặt ngân sách cho vài danh mục hay tiêu, rồi ghi khoản đầu tiên ở ô phía trên.</p><div class="btns" style="margin-top:12px"><button class="btn main" data-act="go" data-to="cai-dat">Nhập số dư ví</button><button class="btn" data-act="sample">Xem thử dữ liệu mẫu</button></div></section>` : '';
    return top('Tổng quan', true) + notes() + (stale ? `<div class="note"><p>${since ? 'Đã hơn 30 ngày chưa sao lưu.' : 'Bạn chưa sao lưu lần nào.'} Dữ liệu chỉ nằm trong trình duyệt này.</p><button class="link" data-act="backup">Tải bản sao lưu</button></div>` : '') + hero(p, s, now) +
      `<section class="panel"><h2><label for="q">Ghi nhanh</label></h2><form class="quick" data-form="quick"><input id="q" autocomplete="off" enterkeyhint="done" placeholder="cà phê 35k"><button class="btn main">Ghi sổ</button></form><div class="preview small" id="pv"></div></section>` + start + dueBox(now) +
      `<div class="cols"><div><section class="panel"><header><h2>Gần đây</h2><button class="link" data-act="go" data-to="so">Xem cả sổ</button></header>${recent.length ? `<ul class="rows">${recent.map(t => txRow(t, true)).join('')}</ul>` : '<p class="empty">Tháng này chưa ghi khoản nào.</p>'}</section></div>
      <div><section class="panel"><dl class="three" style="margin:0"><div><dt>Thu</dt><dd class="in">${short(s.income)}</dd></div><div><dt>Chi</dt><dd class="out">${short(s.expense)}</dd></div><div><dt>Còn lại</dt><dd class="${s.net < 0 ? 'neg' : ''}">${short(s.net)}</dd></div></dl></section>
      ${watch.length ? `<section class="panel"><header><h2>Ngân sách cần để ý</h2></header><ul class="rows">${watch.map(b => budgetRow(b, now)).join('')}</ul></section>` : ''}
      <section class="panel"><header><h2>Ví</h2><b>${money(C.sum(Object.values(bal), x => x))}</b></header>${walletRows(bal, true)}</section></div></div>`;
  }
  const walletRows = (bal, hideArchived) => `<ul class="rows">${state.wallets.filter(w => !hideArchived || !w.archived || bal[w.id]).map(w => `<li><button class="row plain" data-act="wallet" data-id="${w.id}"><span class="t">${esc(w.name)}${w.archived ? ' <span class="muted">(đã ẩn)</span>' : ''}</span><span class="a ${bal[w.id] < 0 ? 'neg' : ''}">${money(bal[w.id])}</span></button></li>`).join('')}</ul>`;

  /* ---------- Sổ ---------- */
  const opt = (v, t, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
  function ledger() {
    return top('Sổ', true) + notes() + `<div class="filters"><input type="search" id="fq" data-filter="q" aria-label="Tìm trong ghi chú" placeholder="Tìm theo ghi chú" value="${esc(filter.q)}"><select data-filter="type" aria-label="Loại">${opt('', 'Mọi loại', filter.type)}${opt('expense', 'Chi', filter.type)}${opt('income', 'Thu', filter.type)}${opt('transfer', 'Chuyển ví', filter.type)}</select><select data-filter="cat" aria-label="Danh mục">${opt('', 'Mọi danh mục', filter.cat)}${state.categories.map(c => opt(c.id, c.name, filter.cat)).join('')}</select><select data-filter="wallet" aria-label="Ví">${opt('', 'Mọi ví', filter.wallet)}${state.wallets.map(w => opt(w.id, w.name, filter.wallet)).join('')}</select></div><section class="panel" id="list">${ledgerList()}</section>`;
  }
  function ledgerList() {
    const q = C.plain(filter.q.trim());
    // Đang tìm chữ thì tìm trong mọi tháng.
    const list = sorted(state.tx.filter(t => (q || C.ymOf(t.date) === ym) && (!filter.type || t.type === filter.type) && (!filter.cat || t.cat === filter.cat) && (!filter.wallet || t.wallet === filter.wallet || t.to === filter.wallet) && (!q || C.plain(`${t.note} ${t.cat ? catOf(t.cat).name : ''}`).includes(q))));
    if (!list.length) return `<p class="empty">${q || filter.type || filter.cat || filter.wallet ? 'Không có khoản nào khớp. Thử bỏ bớt bộ lọc.' : 'Tháng này chưa ghi khoản nào. Bấm nút dấu cộng để thêm.'}</p>`;
    const inc = C.sum(list, t => t.type === 'income' ? t.amount : 0), exp = C.sum(list, t => t.type === 'expense' ? t.amount : 0);
    const total = {}; for (const t of list) total[t.date] = (total[t.date] || 0) + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0);
    let day = '', html = `<p class="muted small" style="margin-bottom:12px">${list.length} khoản${q ? ' trong mọi tháng' : ''}, thu ${money(inc)}, chi ${money(exp)}</p>`;
    for (const t of list.slice(0, shown)) {
      if (t.date !== day) { html += (day ? '</ul>' : '') + `<div class="day"><span>${dayName(t.date)}${t.date.slice(0, 4) !== C.today().slice(0, 4) ? '/' + t.date.slice(0, 4) : ''}</span><span class="muted">${money(total[t.date])}</span></div><ul class="rows">`; day = t.date; }
      html += txRow(t);
    }
    return html + '</ul>' + (list.length > shown ? `<button class="link" data-act="more">Xem thêm ${Math.min(100, list.length - shown)} khoản</button>` : '');
  }

  /* ---------- Ngân sách và mục tiêu ---------- */
  function budgets(now) {
    const rows = C.budgetRows(state, ym), s = C.monthStats(state, ym), none = state.categories.filter(c => c.type === 'expense' && !c.budget);
    const total = C.sum(rows, r => r.cat.budget), spent = C.sum(rows, r => r.spent);
    return top('Ngân sách', true) + notes() + `<div class="cols"><div><section class="panel"><header><h2>Ngân sách mỗi tháng</h2>${total ? `<span class="muted small">${short(spent)} / ${short(total)}</span>` : ''}</header>${rows.length ? `<ul class="rows">${rows.map(b => budgetRow(b, now)).join('')}</ul>${ym === C.ymOf(now) ? '<p class="muted small">Vạch đứng là hôm nay. Thanh vượt qua vạch nghĩa là đang tiêu nhanh hơn dự tính.</p>' : ''}` : '<p class="empty">Chưa có ngân sách nào. Chọn một danh mục bên cạnh và nhập số tiền muốn tiêu tối đa mỗi tháng.</p>'}</section></div>
      <div><section class="panel"><header><h2>Mục tiêu tiết kiệm</h2><button class="link" data-act="goal">Thêm mục tiêu</button></header>${state.goals.length ? `<ul class="rows">${state.goals.map(g => { const p = C.goalPlan(g, now), r = Math.min(1, g.saved / g.target); return `<li><div class="budget"><span class="h"><span>${esc(g.name)}</span><b>${Math.floor(r * 100)}%</b></span><span class="meter" style="display:block"><i style="width:${(r * 100).toFixed(1)}%"></i></span><span class="s"><span>${money(g.saved)} / ${money(g.target)}</span><span>${!p.left ? 'Đã đủ' : p.late ? 'Đã quá hạn' : p.monthly ? `Cần ${money(p.monthly)} mỗi tháng tới ${dmy(g.deadline)}` : `Còn ${money(p.left)}`}</span></span><span class="btns"><button class="link" data-act="save" data-id="${g.id}">Góp thêm</button><button class="link" data-act="goal" data-id="${g.id}">Sửa</button></span></div></li>`; }).join('')}</ul>` : '<p class="empty">Chưa có mục tiêu. Thêm một khoản muốn để dành, ví dụ quỹ dự phòng.</p>'}</section>
      ${none.length ? `<section class="panel"><header><h2>Chưa đặt ngân sách</h2></header><ul class="rows">${none.map(c => `<li><button class="row" data-act="cat" data-id="${c.id}"><span class="e" aria-hidden="true">${esc(c.icon)}</span><span class="t">${esc(c.name)}</span><span class="muted">${s.byCat[c.id] ? money(s.byCat[c.id]) : 'Đặt mức'}</span></button></li>`).join('')}</ul></section>` : ''}</div></div>`;
  }

  /* ---------- Báo cáo ---------- */
  function reports(now) {
    const months = [-5, -4, -3, -2, -1, 0].map(n => C.addMonth(ym, n)), data = months.map(m => C.monthStats(state, m)), s = data[5];
    const top1 = Math.max(1e6, ...data.map(d => Math.max(d.income, d.expense)));
    const base = Math.pow(10, Math.floor(Math.log10(top1 / 4))), step = [1, 2, 2.5, 5, 10].map(k => k * base).find(k => k * 4 >= top1), max = step * 4;
    const grid = [1, 2, 3, 4].map(i => `<div class="grid" style="bottom:${i * 25}%"><span>${short(step * i)}</span></div>`).join('');
    const bars = data.map((d, i) => `<div class="g" data-tip="${esc(`${monthName(months[i])}\nThu ${money(d.income)}\nChi ${money(d.expense)}\nCòn lại ${money(d.net)}`)}"><i style="--c:var(--income);height:${d.income / max * 100}%"></i><i style="--c:var(--expense);height:${d.expense / max * 100}%"></i></div>`).join('');
    const cur = ym === C.ymOf(now), prev = C.monthStats(state, C.addMonth(ym, -1), cur ? Number(now.slice(8)) : 0);
    const cats = state.categories.filter(c => c.type === 'expense' && s.byCat[c.id]).sort((a, b) => s.byCat[b.id] - s.byCat[a.id]), big = cats.length ? s.byCat[cats[0].id] : 1;
    const delta = (a, b) => !b ? 'Tháng trước không có' : a === b ? 'Bằng tháng trước' : `${a > b ? 'Tăng' : 'Giảm'} ${money(Math.abs(a - b))}`;
    const rate = s.income ? Math.round(s.net / s.income * 100) : null;
    return top('Báo cáo', true) + notes() + `<section class="panel"><dl class="three stack" style="margin:0"><div><dt>Thu</dt><dd class="in">${money(s.income)}</dd></div><div><dt>Chi</dt><dd class="out">${money(s.expense)}</dd></div><div><dt>Còn lại</dt><dd class="${s.net < 0 ? 'neg' : ''}">${money(s.net)}</dd></div></dl>${rate !== null ? `<p class="muted small" style="margin-top:8px">${rate >= 0 ? `Giữ lại được ${rate}% thu nhập.` : `Chi vượt thu nhập ${-rate}%.`}</p>` : ''}</section>
      <div class="cols"><div><section class="panel"><header><h2>Thu và chi 6 tháng</h2><div class="legend"><span><i style="--c:var(--income)"></i>Thu</span><span><i style="--c:var(--expense)"></i>Chi</span></div></header><div class="plot" role="img" aria-label="Biểu đồ cột thu và chi 6 tháng, số liệu ở bảng bên dưới">${grid}${bars}</div><div class="xs" aria-hidden="true">${months.map(m => `<span>T${Number(m.slice(5))}</span>`).join('')}</div>
      <details><summary>Xem bảng số</summary><div class="scroll"><table><thead><tr><th>Tháng</th><th>Thu</th><th>Chi</th><th>Còn lại</th></tr></thead><tbody>${data.map((d, i) => `<tr><td>${Number(months[i].slice(5))}/${months[i].slice(0, 4)}</td><td>${money(d.income)}</td><td>${money(d.expense)}</td><td>${money(d.net)}</td></tr>`).join('')}</tbody></table></div></details></section></div>
      <div><section class="panel"><header><h2>Tiền đi đâu</h2></header><p class="muted small">So với ${cur ? 'cùng số ngày của ' : ''}tháng trước</p>${cats.length ? cats.map(c => `<div class="hbar"><div class="h"><span>${esc(c.icon)} ${esc(c.name)}</span><b>${money(s.byCat[c.id])}</b></div><div class="m" style="width:${(s.byCat[c.id] / big * 100).toFixed(1)}%"></div><div class="small muted">${Math.round(s.byCat[c.id] / s.expense * 100)}% tổng chi. ${delta(s.byCat[c.id], prev.byCat[c.id])}</div></div>`).join('') : '<p class="empty">Tháng này chưa có khoản chi.</p>'}</section></div></div>`;
  }

  /* ---------- Cài đặt ---------- */
  function settings() {
    const bal = C.balances(state), S = state.settings;
    const cats = type => `<ul class="rows">${state.categories.filter(c => c.type === type).map(c => `<li><button class="row" data-act="cat" data-id="${c.id}"><span class="e" aria-hidden="true">${esc(c.icon)}</span><span class="t">${esc(c.name)}</span><span class="muted small">${c.budget ? short(c.budget) + '/tháng' : ''}</span></button></li>`).join('')}</ul>`;
    return top('Cài đặt') + notes() + `<div class="cols"><div>
      <section class="panel"><header><h2>Ví</h2><button class="link" data-act="wallet">Thêm ví</button></header>${walletRows(bal)}</section>
      <section class="panel"><header><h2>Khoản định kỳ</h2><button class="link" data-act="recur">Thêm khoản</button></header>${state.recurring.length ? `<ul class="rows">${state.recurring.map(r => `<li><button class="row plain" data-act="recur" data-id="${r.id}"><span><span class="t">${esc(r.note || (r.cat ? catOf(r.cat).name : 'Chuyển ví'))}</span><span class="s">Ngày ${r.day} mỗi tháng, lần tới ${dmy(C.dueDate(r))}</span></span><span class="a ${r.type === 'income' ? 'in' : r.type === 'expense' ? 'out' : ''}">${money(r.amount)}</span></button></li>`).join('')}</ul>` : '<p class="empty">Thêm tiền nhà, internet, trả góp... Tới ngày app sẽ nhắc và bạn bấm một nút để ghi.</p>'}</section>
      <section class="panel"><header><h2>Dữ liệu</h2></header><p>Dữ liệu chỉ nằm trong trình duyệt này. Xóa dữ liệu duyệt web hoặc đổi máy là mất, nên hãy tải bản sao lưu đều đặn.</p><p class="muted small" style="margin:4px 0 12px">${S.lastBackup ? `Sao lưu gần nhất: ${dmy(S.lastBackup)}` : 'Chưa sao lưu lần nào'}. File sao lưu không được mã hóa.</p><div class="btns"><button class="btn main" data-act="backup">Tải bản sao lưu</button><button class="btn" data-act="import">Nhập bản sao lưu</button><button class="btn" data-act="csv">Xuất CSV cho Excel</button><button class="btn danger" data-act="clear">Xóa hết</button></div></section></div>
      <div><section class="panel"><header><h2>Màu nền</h2></header><div class="seg">${[['auto', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']].map(([v, t]) => `<label><input type="radio" name="theme" data-theme-set value="${v}"${S.theme === v ? ' checked' : ''}>${t}</label>`).join('')}</div></section>
      <section class="panel"><header><h2>Danh mục chi</h2><button class="link" data-act="cat" data-type="expense">Thêm danh mục</button></header>${cats('expense')}</section>
      <section class="panel"><header><h2>Danh mục thu</h2><button class="link" data-act="cat" data-type="income">Thêm danh mục</button></header>${cats('income')}</section></div></div>`;
  }

  /* ---------- Vẽ ---------- */
  const dark = matchMedia('(prefers-color-scheme: dark)');
  function render() {
    const now = C.today(), t = state.settings.theme;
    document.documentElement.dataset.theme = t === 'auto' ? (dark.matches ? 'dark' : 'light') : t;
    drawNav();
    $('#view').innerHTML = { 'tong-quan': home, 'so': ledger, 'ngan-sach': budgets, 'bao-cao': reports, 'cai-dat': settings }[tab()](now);
    $('#tip').className = '';
    document.title = `${TABS[tab()][0]}, Sổ Chi Tiêu`;
    if ($('#pv')) preview();
  }
  function preview() {
    const v = $('#q').value, r = C.parseQuick(v, state);
    $('#pv').innerHTML = r ? `<span>${r.type === 'income' ? 'Thu' : 'Chi'} <b>${money(r.amount)}</b>, ${esc(catOf(r.cat).name)}, ${esc(walletOf(r.wallet).name)}, ${dayName(r.date).toLowerCase()}</span><button class="link" data-act="detail">Sửa trước khi ghi</button>` : `<span class="muted">${v.trim() ? 'Thêm số tiền, ví dụ 35k, 1tr2 hoặc 120.000' : 'Gõ thêm "hôm qua", "5/12" hoặc tên ví nếu cần. Khoản thu thì gõ "+" ở đầu.'}</span>`;
  }

  /* ---------- Hộp thoại ---------- */
  const dlg = $('#dlg'); let onSubmit = null, onDelete = null;
  function open(title, body, o) {
    onSubmit = o.submit; onDelete = o.remove || null;
    dlg.innerHTML = `<form data-form="dlg" novalidate><h2 id="dlg-title">${title}</h2>${body}<p class="err" role="alert"></p><div class="acts">${o.remove ? `<button type="button" class="btn danger" data-act="remove">${o.removeText || 'Xóa'}</button>` : ''}<button type="button" class="btn" data-act="close">Hủy</button><button class="btn main">${o.ok || 'Lưu'}</button></div></form>`;
    if (!dlg.open) dlg.showModal();
    const f = dlg.querySelector('[data-first]'); if (f) { f.focus(); if (f.select) f.select(); }
  }
  const bad = msg => { dlg.querySelector('.err').textContent = msg; return false; };
  const ask = (title, text, ok, fn) => open(title, `<p>${text}</p>`, { ok, submit: () => { fn(); } });
  const signed = v => { v = v.trim(); if (!v || /^0+\s*(đ|₫)?$/.test(v)) return 0; const neg = /^[-\u2212]/.test(v), n = C.parseAmount(v.replace(/^[-\u2212]\s*/, '')); return n === null ? null : neg ? -n : n; };
  const amountField = (label, v, first) => `<div class="f amount"><label for="amt">${label}</label><input id="amt" name="amount" inputmode="decimal" autocomplete="off" data-amount ${first ? 'data-first' : ''} value="${esc(v)}"><span class="small muted" id="amt-read">Gõ 45 là 45.000 ₫. Gõ được 45k, 1tr2.</span></div>`;

  function flowForm(title, t, o) {
    const active = state.wallets.filter(w => !w.archived || w.id === t.wallet || w.id === t.to);
    const catOpts = type => state.categories.filter(c => c.type === type).map(c => opt(c.id, `${c.icon} ${c.name}`, t.cat)).join('');
    const seg = [['expense', 'Chi'], ['income', 'Thu'], ['transfer', 'Chuyển ví']].map(([v, n]) => `<label><input type="radio" name="type" value="${v}" data-type-set${t.type === v ? ' checked' : ''}>${n}</label>`).join('');
    open(title, `<div class="seg" role="radiogroup" aria-label="Loại">${seg}</div>${amountField('Số tiền', field(t.amount), true)}
      <label class="f" data-for="expense"><span>Danh mục</span><select name="cat-expense">${catOpts('expense')}</select></label><label class="f" data-for="income"><span>Danh mục</span><select name="cat-income">${catOpts('income')}</select></label>
      <div class="two"><label class="f"><span data-wallet-label>Ví</span><select name="wallet">${active.map(w => opt(w.id, w.name, t.wallet)).join('')}</select></label><label class="f" data-for="transfer"><span>Tới ví</span><select name="to">${active.map(w => opt(w.id, w.name, t.to || (active.find(x => x.id !== t.wallet) || {}).id)).join('')}</select></label>
      ${o.day ? `<label class="f"><span>Ngày trong tháng</span><input name="day" type="number" min="1" max="31" inputmode="numeric" value="${t.day}"></label>` : `<label class="f"><span>Ngày</span><input name="date" type="date" value="${t.date}"></label>`}</div>
      <label class="f"><span>Ghi chú</span><input name="note" maxlength="200" autocomplete="off" value="${esc(t.note)}"></label>`, {
      ok: o.ok, remove: o.remove, submit: f => {
        const type = f.get('type'), amount = C.parseAmount(f.get('amount'));
        if (!amount) return bad('Nhập số tiền lớn hơn 0, ví dụ 45k hoặc 120.000.');
        const r = { id: t.id || C.uid(), type, amount, wallet: f.get('wallet'), note: f.get('note').trim() };
        if (type === 'transfer') { r.to = f.get('to'); if (!r.to || r.to === r.wallet) return bad('Chọn hai ví khác nhau.'); }
        else { r.cat = f.get('cat-' + type); if (!r.cat) return bad('Chưa có danh mục cho loại này. Thêm ở Cài đặt.'); }
        if (o.day) { r.day = Number(f.get('day')); if (!Number.isInteger(r.day) || r.day < 1 || r.day > 31) return bad('Nhập ngày từ 1 đến 31.'); }
        else { r.date = f.get('date'); if (!C.validDate(r.date)) return bad('Chọn ngày hợp lệ.'); }
        o.done(r);
      }
    });
    syncType();
  }
  function syncType() {
    const el = dlg.querySelector('[name=type]:checked'); if (!el) return;
    dlg.querySelectorAll('[data-for]').forEach(x => { x.hidden = x.dataset.for !== el.value; x.style.display = x.hidden ? 'none' : ''; });
    dlg.querySelector('[data-wallet-label]').textContent = el.value === 'transfer' ? 'Từ ví' : 'Ví';
  }
  const blank = () => { const w = state.wallets.filter(x => !x.archived); return { type: 'expense', amount: 0, cat: 'anuong', wallet: (w.find(x => x.id === state.settings.lastWallet) || w[0] || {}).id, date: C.today(), note: '' }; };
  function addTx(r) {
    change(() => { state.tx.push(Object.assign({ id: C.uid() }, r)); state.settings.lastWallet = r.wallet; }, `Đã ghi ${money(r.amount)}`);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  const replace = (list, r) => { const i = list.findIndex(x => x.id === r.id); if (i < 0) list.push(r); else list[i] = r; };
  const drop = (key, id) => { state[key] = state[key].filter(x => x.id !== id); };

  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function importFile() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = () => {
      const file = i.files[0]; if (!file) return; const r = new FileReader();
      r.onerror = () => toast('Không đọc được file. Thử chọn lại.');
      r.onload = () => {
        let data; try { data = C.clean(JSON.parse(r.result)); } catch (e) { toast(e instanceof SyntaxError ? 'File bị hỏng hoặc không phải bản sao lưu.' : e.message); return; }
        ask('Nhập bản sao lưu?', `File có ${data.tx.length} giao dịch. Sổ đang mở (${state.tx.length} giao dịch) sẽ bị thay bằng dữ liệu trong file.`, 'Thay bằng file này', () => { loadError = ''; change(() => { state = data; }, 'Đã nhập bản sao lưu'); });
      };
      r.readAsText(file);
    };
    i.click();
  }

  /* ---------- Hành động ---------- */
  const find = (key, id) => state[key].find(x => x.id === id);
  const act = {
    go: d => { location.hash = d.to; },
    month: d => { const n = C.addMonth(ym, Number(d.n)); if (n <= C.ymOf(C.today())) { ym = n; shown = 100; render(); } },
    hide: () => change(() => { state.settings.hide = !state.settings.hide; }),
    more: () => { shown += 100; $('#list').innerHTML = ledgerList(); },
    close: () => dlg.close(),
    remove: () => { const f = onDelete; if (f() !== false) dlg.close(); },
    add: () => flowForm('Thêm giao dịch', blank(), { ok: 'Ghi sổ', done: addTx }),
    detail: () => { const r = C.parseQuick($('#q').value, state); if (r) flowForm('Thêm giao dịch', r, { ok: 'Ghi sổ', done: addTx }); },
    edit: d => { const t = find('tx', d.id); if (t) flowForm('Sửa giao dịch', t, { remove: () => change(() => drop('tx', t.id), 'Đã xóa giao dịch'), done: r => change(() => replace(state.tx, r), 'Đã lưu thay đổi') }); },
    post: d => { const r = find('recurring', d.id); if (!r) return; change(() => { const { day, next, ...t } = r; state.tx.push(Object.assign(t, { id: C.uid(), date: C.dueDate(r) })); r.next = C.addMonth(next, 1); }, `Đã ghi ${r.note || 'khoản định kỳ'}`); },
    skip: d => { const r = find('recurring', d.id); if (r) change(() => { r.next = C.addMonth(r.next, 1); }, 'Đã bỏ qua lần này'); },
    recur: d => {
      const r = find('recurring', d.id), now = C.today();
      flowForm(r ? 'Sửa khoản định kỳ' : 'Thêm khoản định kỳ', r || Object.assign(blank(), { day: Number(now.slice(8)), cat: 'nhacua' }), {
        day: true, remove: r && (() => change(() => drop('recurring', r.id), 'Đã xóa khoản định kỳ')),
        done: x => change(() => { x.next = r ? r.next : C.ymOf(now); if (!r && C.dueDate(x) < now) x.next = C.addMonth(x.next, 1); replace(state.recurring, x); }, 'Đã lưu khoản định kỳ')
      });
    },
    wallet: d => {
      const w = find('wallets', d.id), used = w && (state.tx.some(t => t.wallet === w.id || t.to === w.id) || state.recurring.some(t => t.wallet === w.id || t.to === w.id));
      const bal = w ? C.balances(state)[w.id] : 0;
      open(w ? 'Sửa ví' : 'Thêm ví', `<label class="f"><span>Tên ví</span><input name="name" maxlength="40" autocomplete="off" ${w ? '' : 'data-first'} value="${esc(w ? w.name : '')}"></label>${amountField('Số dư hiện tại', bal ? field(bal) : '0', !!w)}<p class="small muted">Nhập đúng số đang có, app tự chỉnh số dư ban đầu cho khớp. Thẻ tín dụng đang nợ thì gõ dấu trừ ở đầu.</p>${w ? `<label class="check"><input type="checkbox" name="archived"${w.archived ? ' checked' : ''}><span>Ẩn ví này khi ghi giao dịch</span></label>` : ''}`, {
        remove: w && !used && state.wallets.length > 1 ? () => change(() => drop('wallets', w.id), 'Đã xóa ví') : null,
        submit: f => {
          const name = f.get('name').trim(), v = signed(f.get('amount'));
          if (!name) return bad('Nhập tên ví.'); if (v === null) return bad('Số dư chưa đúng, ví dụ 2tr5 hoặc 0.');
          if (f.get('archived') && !state.wallets.some(x => x.id !== w.id && !x.archived)) return bad('Phải còn ít nhất một ví đang dùng.');
          change(() => { if (w) { w.name = name; w.initial += v - bal; w.archived = !!f.get('archived'); } else state.wallets.push({ id: C.uid(), name, initial: v, archived: false }); }, 'Đã lưu ví');
        }
      });
    },
    cat: d => {
      const c = find('categories', d.id), type = c ? c.type : d.type, exp = type === 'expense';
      const used = c && (state.tx.some(t => t.cat === c.id) || state.recurring.some(t => t.cat === c.id));
      open(c ? esc(c.name) : exp ? 'Thêm danh mục chi' : 'Thêm danh mục thu', `${exp ? amountField('Ngân sách mỗi tháng', c ? field(c.budget) : '', !!c) : ''}<div class="two" style="grid-template-columns:1fr 88px"><label class="f"><span>Tên</span><input name="name" maxlength="40" autocomplete="off" ${c && exp ? '' : 'data-first'} value="${esc(c ? c.name : '')}"></label><label class="f"><span>Biểu tượng</span><input name="icon" maxlength="8" value="${esc(c ? c.icon : '🏷️')}"></label></div><label class="f"><span>Từ khóa cho ô Ghi nhanh</span><input name="keys" autocomplete="off" value="${esc(c ? c.keys.join(', ') : '')}"><span class="small muted">Cách nhau bằng dấu phẩy.</span></label>${exp ? `<label class="check"><input type="checkbox" name="fixed"${c && c.fixed ? ' checked' : ''}><span>Khoản cố định<br><span class="small muted">Không tính vào mức tiêu mỗi ngày, ví dụ tiền nhà.</span></span></label>` : ''}${used ? '<p class="small muted">Danh mục đang có giao dịch nên không xóa được.</p>' : ''}`, {
        remove: c && !used && state.categories.filter(x => x.type === type).length > 1 ? () => change(() => drop('categories', c.id), 'Đã xóa danh mục') : null,
        submit: f => {
          const name = f.get('name').trim(), budget = exp ? signed(f.get('amount')) : 0;
          if (!name) return bad('Nhập tên danh mục.'); if (budget === null || budget < 0) return bad('Ngân sách chưa đúng, ví dụ 3tr. Để trống nếu không đặt.');
          const v = { name, icon: f.get('icon').trim() || '🏷️', budget, fixed: !!f.get('fixed'), keys: f.get('keys').split(',').map(k => C.lower(k).trim()).filter(Boolean).slice(0, 60) };
          change(() => { if (c) Object.assign(c, v); else state.categories.push(Object.assign({ id: C.uid(), type }, v)); }, 'Đã lưu danh mục');
        }
      });
    },
    goal: d => {
      const g = find('goals', d.id);
      open(g ? 'Sửa mục tiêu' : 'Thêm mục tiêu', `<label class="f"><span>Để dành cho việc gì</span><input name="name" maxlength="60" autocomplete="off" data-first value="${esc(g ? g.name : '')}"></label>${amountField('Số tiền cần', g ? field(g.target) : '')}<label class="f"><span>Muốn xong trước ngày (không bắt buộc)</span><input type="date" name="deadline" value="${g && g.deadline || ''}"></label>`, {
        remove: g && (() => change(() => drop('goals', g.id), 'Đã xóa mục tiêu')),
        submit: f => {
          const name = f.get('name').trim(), target = C.parseAmount(f.get('amount')), deadline = f.get('deadline') || null;
          if (!name) return bad('Nhập tên mục tiêu.'); if (!target) return bad('Nhập số tiền cần, ví dụ 50tr.');
          change(() => { if (g) Object.assign(g, { name, target, deadline }); else state.goals.push({ id: C.uid(), name, target, saved: 0, deadline }); }, 'Đã lưu mục tiêu');
        }
      });
    },
    save: d => {
      const g = find('goals', d.id); if (!g) return;
      open(`Góp cho ${esc(g.name)}`, `${amountField('Số tiền góp thêm', '', true)}<p class="small muted">Gõ dấu trừ ở đầu nếu rút bớt. Mục tiêu chỉ đánh dấu phần tiền để dành, số dư ví không đổi.</p>`, {
        ok: 'Góp', submit: f => { const v = signed(f.get('amount')); if (!v) return bad('Nhập số tiền, ví dụ 500k.'); if (g.saved + v < 0) return bad('Số rút lớn hơn số đã góp.'); change(() => { g.saved += v; }, 'Đã cập nhật mục tiêu'); }
      });
    },
    sample: () => { if (!state.tx.length) change(() => { const t = state.settings.theme; state = C.sample(C.today()); state.settings.theme = t; }, 'Đã mở dữ liệu mẫu'); },
    clear: () => {
      const s = state.settings.sample;
      ask(s ? 'Xóa dữ liệu mẫu?' : 'Xóa hết dữ liệu?', s ? 'Sổ sẽ trống để bạn bắt đầu. Khoản nào bạn tự thêm lúc xem thử cũng bị xóa.' : `${state.tx.length} giao dịch, các ví, ngân sách và mục tiêu sẽ bị xóa khỏi trình duyệt này. Hãy tải bản sao lưu trước nếu còn cần.`, s ? 'Xóa mẫu' : 'Xóa hết', () => change(() => { const t = state.settings.theme; state = C.fresh(); state.settings.theme = t; ym = C.ymOf(C.today()); }, 'Đã xóa'));
    },
    backup: () => { change(() => { state.settings.lastBackup = C.today(); }); download(`so-chi-tieu-${C.today()}.json`, JSON.stringify(state, null, 1), 'application/json'); toast('Đã tạo file sao lưu'); },
    import: importFile,
    csv: () => { download(`so-chi-tieu-${C.today()}.csv`, C.toCSV(state), 'text/csv;charset=utf-8'); toast('Đã tạo file CSV'); }
  };

  let timer;
  function toast(msg, undo) {
    const t = $('#toast'); clearTimeout(timer);
    t.innerHTML = `<p>${esc(msg)}</p>${undo ? '<button type="button">Hoàn tác</button>' : ''}`; t.className = 'on';
    if (undo) t.querySelector('button').onclick = () => { t.className = ''; undo(); };
    timer = setTimeout(() => { t.className = ''; }, 6000);
  }

  /* ---------- Sự kiện ---------- */
  document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el) act[el.dataset.act](el.dataset); });
  document.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.dataset.form === 'quick') {
      const r = C.parseQuick($('#q').value, state); if (!r) { preview(); $('#q').focus(); return; }
      addTx(r); $('#q').focus();
    } else if (onSubmit(new FormData(e.target)) !== false) dlg.close();
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'q') preview();
    else if (el.dataset.filter) { filter[el.dataset.filter] = el.value; shown = 100; $('#list').innerHTML = ledgerList(); }
    else if ('typeSet' in el.dataset) syncType();
    else if ('themeSet' in el.dataset) change(() => { state.settings.theme = el.value; });
    else if ('amount' in el.dataset) { const v = signed(el.value); $('#amt-read').textContent = !el.value.trim() ? 'Gõ 45 là 45.000 ₫. Gõ được 45k, 1tr2.' : v === null ? 'Chưa đọc được số này' : minus(nf.format(v)) + ' ₫'; }
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const tip = $('#tip');
  document.addEventListener('pointerover', e => {
    const el = e.target.closest && e.target.closest('[data-tip]'); if (!el) { tip.className = ''; return; }
    tip.textContent = el.dataset.tip; tip.className = 'on';
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = Math.max(8, r.top - h - 6) + 'px';
  });
  addEventListener('scroll', () => { tip.className = ''; }, { passive: true });
  addEventListener('hashchange', () => { if (location.hash === '#view') return; shown = 100; render(); scrollTo(0, 0); });
  addEventListener('storage', e => { if (e.key === KEY && !dlg.open) { load(); render(); } }); // tab khác vừa ghi
  dark.addEventListener('change', render);
  let lastDay = C.today();
  document.addEventListener('visibilitychange', () => { const d = C.today(); if (!document.hidden && d !== lastDay && !dlg.open) { if (ym === C.ymOf(lastDay)) ym = C.ymOf(d); lastDay = d; render(); } });

  load(); render();
  if ('serviceWorker' in navigator && isSecureContext && location.protocol !== 'file:' && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
