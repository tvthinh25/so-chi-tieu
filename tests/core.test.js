// Chạy: node --test
const test = require('node:test');
const eq = require('node:assert/strict');
const C = require('../js/core.js');
const NOW = '2026-12-24';

test('đọc số tiền kiểu Việt Nam', () => {
  const cases = {
    '45k': 45000, '45 nghìn': 45000, '45 ngàn': 45000, '35': 35000, '1tr2': 1200000, '1tr25': 1250000, '1tr250': 1250000, '1tr250k': 1250000,
    '1.5tr': 1500000, '1,5 triệu': 1500000, '2 triệu': 2000000, '2 triệu 5': 2500000, '120.000': 120000, '120,000đ': 120000, '1.250.000 ₫': 1250000,
    '50000': 50000, '2k5': 2500, '1 tỷ': 1e9, '1tỷ2': 1.2e9, '12,5k': 12500, '500đ': 500, '500 ₫': 500
  };
  for (const [k, v] of Object.entries(cases)) eq.equal(C.parseAmount(k), v, k);
  for (const bad of ['', 'abc', '0', '-5', '12abc', '1tr2x']) eq.equal(C.parseAmount(bad), null, bad);
});

test('ghi nhanh', () => {
  const s = C.fresh();
  const q = t => C.parseQuick(t, s, NOW);
  const has = (t, o) => { const r = q(t); for (const k in o) eq.equal(r[k], o[k], `${t} → ${k}`); };
  has('cà phê 35k', { type: 'expense', cat: 'caphe', amount: 35000, date: NOW, note: 'Cà phê', wallet: 'tienmat' });
  has('ca phe 35k', { cat: 'caphe' });
  has('đổ xăng 80k hôm qua', { cat: 'dilai', date: '2026-12-23', note: 'Đổ xăng' });
  has('2 ly trà sữa 70k', { cat: 'caphe', amount: 70000 });
  has('70k 2 ly trà sữa', { cat: 'caphe', amount: 70000 });
  has('lương 16tr', { type: 'income', cat: 'luong', amount: 16000000 });
  has('bán hàng 450k momo', { type: 'income', cat: 'banhang', wallet: 'momo' });
  has('tiền điện 1tr2 5/12', { cat: 'hoadon', amount: 1200000, date: '2026-12-05' });
  has('ăn trưa 45k 28/12', { date: '2025-12-28' });
  has('sữa cho bé 380k', { cat: 'concai' });
  has('+200k bạn trả', { type: 'income', cat: 'thukhac', amount: 200000 });
  has('linh tinh 20k', { cat: 'khac' });
  has('cái bàn 300k', { type: 'expense' }); // "bàn" không phải "bán"
  eq.equal(q('cà phê'), null);
  s.tx.push({ id: 'a', type: 'expense', amount: 1, cat: 'giaitri', wallet: 'momo', note: 'Linh tinh', date: NOW });
  has('linh tinh 20k', { cat: 'giaitri' });
});

test('số dư, chuyển ví không tính là chi tiêu', () => {
  const s = C.fresh(); s.wallets[1].initial = 1000000;
  s.tx = [
    { id: '1', type: 'income', amount: 500000, cat: 'luong', wallet: 'nganhang', date: '2026-12-01', note: '' },
    { id: '2', type: 'transfer', amount: 300000, wallet: 'nganhang', to: 'tienmat', date: '2026-12-02', note: '' },
    { id: '3', type: 'expense', amount: 100000, cat: 'anuong', wallet: 'tienmat', date: '2026-12-03', note: '' }];
  eq.deepEqual(C.balances(s), { tienmat: 200000, nganhang: 1200000, momo: 0 });
  const m = C.monthStats(s, '2026-12');
  eq.deepEqual([m.income, m.expense, m.net], [500000, 100000, 400000]);
});

test('mức tiêu hôm nay', () => {
  const s = C.fresh();
  s.categories.find(c => c.id === 'anuong').budget = 3100000;
  s.categories.find(c => c.id === 'nhacua').budget = 5000000; // cố định, không tính
  const add = (d, a, cat) => s.tx.push({ id: C.uid(), type: 'expense', amount: a, cat, wallet: 'tienmat', date: d, note: '' });
  add('2026-12-01', 5000000, 'nhacua'); add('2026-12-10', 2300000, 'anuong'); add(NOW, 40000, 'anuong');
  const p = C.dailyPlan(s, '2026-12', NOW);
  eq.equal(p.daysLeft, 8); eq.equal(p.allowance, 100000); eq.equal(p.safe, 60000); eq.equal(p.left, 760000);
  eq.equal(p.tomorrow, Math.floor(760000 / 7));
});

test('ngày tháng và khoản định kỳ', () => {
  eq.equal(C.addMonth('2026-12', 1), '2027-01'); eq.equal(C.addMonth('2026-01', -1), '2025-12');
  eq.equal(C.dueDate({ day: 31, next: '2027-02' }), '2027-02-28');
  eq.equal(C.validDate('2026-02-30'), false);
  eq.equal(C.goalPlan({ target: 1200000, saved: 0, deadline: '2027-12-31' }, NOW).monthly, 100000);
});

test('sao lưu rồi nhập lại không mất gì, file hỏng bị chặn', () => {
  const s = C.sample(NOW);
  const back = C.clean(JSON.parse(JSON.stringify(s)));
  eq.deepEqual(back.tx, s.tx); eq.deepEqual(C.balances(back), C.balances(s));
  eq.throws(() => C.clean({})); eq.throws(() => C.clean({ ...s, tx: [{ ...s.tx[0], amount: 'x' }] }));
  eq.throws(() => C.clean({ ...s, tx: [{ ...s.tx[0], wallet: 'la' }] }));
});

test('CSV an toàn khi mở bằng Excel', () => {
  const s = C.fresh();
  s.tx.push({ id: '1', type: 'expense', amount: 1000, cat: 'khac', wallet: 'tienmat', date: NOW, note: '=1+1, "x"' });
  eq.ok(C.toCSV(s).endsWith(`1000,"'=1+1, ""x"""`));
});
