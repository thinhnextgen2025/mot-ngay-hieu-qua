/* Khởi động + khung app: thanh điều hướng theo vai trò, tài khoản. */
import { connect } from './net.js?v=202612120432';
import { S, esc, $, isSR, isNPP, isSS, isQL, A, on, toast, sheet, closeSheet, onRender, sheetOpen } from './core.js?v=202612120432';
import { viewChat, refreshChat, unreadAll, refreshIss } from './chat.js?v=202612120432';
import { refreshOpen } from './card.js?v=202612120432';
import { viewBoard, viewOverview, viewMine, viewMyOrders } from './orders.js?v=202612120432';
import { viewChia, viewKho } from './stock.js?v=202612120432';
import { initPush } from './push.js?v=202612120432';
import { viewDaily } from './daily.js?v=202612120432';   /* 10/12 · Kiểm soát ngày */   /* 10/12 · thông báo đẩy */

const IC = {
  chat: '<path d="M4 5h16v11H9l-5 4z"/>', board: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>', chia: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
  kho: '<path d="M3 10l9-6 9 6v10H3z"/><path d="M8 20v-6h8v6"/>',
  bottle: '<path d="M10 2h4v4l1.6 3.1c.3.6.4 1.2.4 1.8V21a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10.9c0-.6.1-1.2.4-1.8L10 6z"/><path d="M8 13h8M8 18h8M10 4h4"/>', me: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'
};
function tabs() {   /* 12/12 · thứ tự anh Thịnh: Đơn hàng → Số chia → Chat (rồi các tab khác) */
  if (isSR()) return [['myord', 'Đơn hàng', 'bottle'], ['mine', 'Số chia · Lên đơn', 'me'], ['chat', 'Chat', 'chat']];
  if (isNPP()) return [['board', 'Đơn hàng', 'bottle'], ['chat', 'Chat', 'chat'], ['daily', 'Kiểm soát ngày', 'list'], ['kho', 'Kho', 'kho']];
  if (isSS()) return [['overview', 'Đơn hàng', 'bottle'], ['chia', 'Số chia', 'chia'], ['chat', 'Chat', 'chat'], ['daily', 'Kiểm soát ngày', 'board'], ['kho', 'Kho', 'kho']];
  return [['overview', 'Đơn hàng', 'bottle'], ['chia', 'Số chia', 'chia'], ['chat', 'Chat', 'chat']];
}
if (new URLSearchParams(location.search).has('embed')) document.body.classList.add('embed');   /* 09/12 · nhúng trong tab Quản lý đơn hàng của Một ngày hiệu quả */
const VIEW = { daily: viewDaily, chat: viewChat, board: viewBoard, overview: viewOverview, mine: viewMine, myord: viewMyOrders, chia: viewChia, kho: viewKho };
const ROLE = { sr: 'SR', npp: 'NPP', ss: 'SS', ql: 'RCM · ASM' };

function nav() {
  const u = unreadAll(), pend = isNPP() ? S.ST.orders.filter(o => o.st === 'pend').length : 0;
  $('#nav').innerHTML = tabs().map(([id, n, ic]) => { const b = id === 'chat' ? u : id === 'board' ? pend : 0;
    return `<button class="tab ${S.UI.tab === id ? 'on' : ''}" data-a="tab" data-v="${id}"><svg viewBox="0 0 24 24">${IC[ic]}</svg><span>${document.body.classList.contains('mob') ? n.split(' · ')[0] : n}</span>${b ? `<i>${b > 99 ? '99+' : b}</i>` : ''}</button>`; }).join('');
  $('#who').innerHTML = `<b>${esc(S.ME.name)}</b><span>${ROLE[S.ME.role]} · tuần ${S.ST.week ? S.ST.week.from.slice(8) + '/' + S.ST.week.from.slice(5, 7) + '–' + S.ST.week.to.slice(8) + '/' + S.ST.week.to.slice(5, 7) : ''}</span>`;
  document.title = (u ? `(${u}) ` : '') + 'TG3 Connect';
  /* 09/12 · điện thoại: thanh tiêu đề trên + nút nổi Lên đơn (SR) */
  const T0 = tabs().find(t => t[0] === S.UI.tab); const wk = S.ST.week ? S.ST.week.from.slice(8) + '/' + S.ST.week.from.slice(5, 7) + '–' + S.ST.week.to.slice(8) + '/' + S.ST.week.to.slice(5, 7) : '';
  $('#mbar').innerHTML = `<b>${T0 ? esc(T0[1].split(' · ')[0]) : ''}</b><span>${esc(S.ME.name)} · ${ROLE[S.ME.role]} · tuần ${wk}</span>`;
  $('#mfab').hidden = true;   /* 10/12 · anh Thịnh: bỏ nút nổi ＋ Lên đơn (lên đơn qua chat hoặc nút Lên đơn trong tab) */
}
function render() {
  if (!S.ST) return;
  if (!tabs().some(t => t[0] === S.UI.tab)) S.UI.tab = tabs()[0][0];
  const main = $('#main'); main.dataset.v = S.UI.tab;
  const typing = document.activeElement && main.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName) && document.activeElement.id !== 'fq';
  if (S.UI.tab === 'chat') { if (main.dataset.built !== 'chat') { main.innerHTML = ''; main.dataset.built = 'chat'; } viewChat(main); }
  else if (!typing || main.dataset.built !== S.UI.tab) { main.dataset.built = S.UI.tab; VIEW[S.UI.tab](main); }
  nav(); if (sheetOpen()) { refreshOpen(); refreshIss(); }
  try { localStorage.setItem('tg3v2-' + S.ME.u, JSON.stringify({ tab: S.UI.tab, cv: S.UI.cv, drafts: S.UI.drafts })); } catch (_) {}
}
onRender(render); S.render = render;
/* 09/12 · điện thoại dọc: body.mob → thẻ thay bảng, chat kiểu Zalo (danh sách → vào nhóm, có nút quay lại) */
const MQ = matchMedia('(max-width:760px)'); const setMob = () => { document.body.classList.toggle('mob', MQ.matches); }; setMob();
MQ.addEventListener('change', () => { setMob(); const m = $('#main'); if (m) m.dataset.built = ''; render(); });

/* ---------- sự kiện chung ---------- */
document.addEventListener('click', e => {
  if (e.target.closest('a')) return;
  const t = e.target.closest('[data-a]'); if (!t || !S.ST) return;
  const f = A[t.dataset.a]; if (!f) return;
  if (t.closest('button') && t.closest('[data-a=open]') && t !== t.closest('[data-a=open]') && t.dataset.a !== 'open') e.stopPropagation();
  const p = f(t, e);
  /* 10/12 · bấm là thấy ngay: nút mờ + vòng xoay trong lúc chờ máy chủ */
  if (p && p.then && t.tagName === 'BUTTON') { const h = setTimeout(() => t.isConnected && t.classList.add('bwait'), 120); p.finally(() => { clearTimeout(h); t.classList.remove('bwait'); }); }
});
on('tab', el => { if (el.dataset.v !== 'chat') document.body.classList.remove('cvopen'); else if (S.UI.tab === 'chat') { S.UI.cvOpen = 0; } S.UI.tab = el.dataset.v; S.UI.f = {}; closeSheet(); render(); $('#main').scrollTop = 0; });
on('closeSheet', closeSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
$('#veil').addEventListener('click', closeSheet);

/* ---------- tài khoản ---------- */
on('acct', async () => {
  if (S.ME.sso) { sheet(`${esc(S.ME.name)}<small>${esc(S.ME.u)} · ${ROLE[S.ME.role]}</small>`, '<p>Bạn đăng nhập bằng tài khoản app <b>Một ngày hiệu quả!</b>. Đổi mật khẩu, đăng xuất ở app đó.</p>'); return; }
  sheet(`${esc(S.ME.name)}<small>${esc(S.ME.u)} · ${ROLE[S.ME.role]}</small>`, `<h3>Đổi mật khẩu</h3>
   <label class="lb">Mật khẩu hiện tại<input type="password" id="pwO" autocomplete="current-password"></label>
   <label class="lb">Mật khẩu mới (ít nhất 8 ký tự)<input type="password" id="pwN" autocomplete="new-password"></label>
   <label class="lb">Nhập lại mật khẩu mới<input type="password" id="pwN2" autocomplete="new-password"></label>
   <button class="btn p" data-a="chPw">Đổi mật khẩu</button>
   ${S.ME.admin ? '<h3>Tài khoản trong nhóm</h3><div id="uList" class="mu">Đang tải…</div>' : ''}`, `<button class="btn" data-a="logout">Đăng xuất</button>`);
  if (S.ME.admin) { try { const L = await S.NET.users(); const el = $('#uList'); if (el) el.innerHTML = L.map(x => `<div class="urow"><span><b>${esc(x.u)}</b> · ${esc(x.name)} <span class="mu sm">${x.role.toUpperCase()}${x.must ? ' · chưa đổi mật khẩu' : ''}</span></span>${x.u === S.ME.u ? '' : `<button class="btn s" data-a="reset" data-u="${esc(x.u)}">Cấp lại</button>`}</div>`).join(''); } catch (er) { const el = $('#uList'); if (el) el.textContent = er.message; } }
});
on('chPw', async () => { const o = $('#pwO').value, n = $('#pwN').value; if (n.length < 8) { toast('Mật khẩu mới ít nhất 8 ký tự'); return; } if (n !== $('#pwN2').value) { toast('Hai lần nhập chưa khớp'); return; }
  try { await S.NET.pass(o, n); S.ME.must = false; closeSheet(); toast('Đã đổi mật khẩu', 'ok'); } catch (er) { toast(er.message, 'bad'); } });
on('reset', async el => { if (!confirm('Cấp lại mật khẩu cho ' + el.dataset.u + '? Mật khẩu cũ hết dùng ngay.')) return;
  try { const r = await S.NET.reset(el.dataset.u); sheet('Mật khẩu mới của ' + esc(r.u), `<p class="big">${esc(r.pw)}</p><p class="mu">Gửi riêng cho người này. Lần đầu đăng nhập họ nên đổi mật khẩu.</p>`, '<button class="btn p" data-a="closeSheet">Xong</button>'); } catch (er) { toast(er.message, 'bad'); } });
on('logout', () => S.NET.logout());

/* ---------- khởi động ---------- */
(async () => {
  try {
    S.NET = await connect(); S.ME = S.NET.me;
    try { Object.assign(S.UI, JSON.parse(localStorage.getItem('tg3v2-' + S.ME.u) || '{}')); } catch (_) {}
    const [o, st] = await Promise.all([S.NET.outlets(), S.NET.state()]);
    S.OUTS = o; S.outById = Object.fromEntries(o.map(x => [x[0], x])); S.ST = st;
    document.body.classList.add('r-' + S.ME.role);
    $('#boot').remove(); render(); initPush();
    S.NET.onChange(async () => { try { S.ST = await S.NET.state(); render(); } catch (_) {} });
    document.addEventListener('visibilitychange', async () => { if (!document.hidden) { try { S.ST = await S.NET.state(); render(); } catch (_) {} } });

  } catch (e) { if (e.message !== '401' && e.message !== 'noacc') $('#boot').innerHTML = `<p>Không tải được: ${esc(e.message)}. Tải lại trang.</p>`; }
})();
/* 09/12 · vuốt trái → phải để quay lại (điện thoại): đóng khung nổi → bước 2 lên đơn → hội thoại → tab trước */
{ const H = []; let x0 = 0, y0 = 0, t0 = 0, ok = false;
  document.addEventListener('click', e => { const t = e.target.closest('[data-a=tab]'); if (t && t.dataset.v !== S.UI.tab) { H.push(S.UI.tab); if (H.length > 20) H.shift(); } }, true);
  const hscroll = el => { for (; el && el !== document.body; el = el.parentElement) { if (el.scrollWidth > el.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollLeft > 0) return true; } return false; };
  document.addEventListener('touchstart', e => { const p = e.touches[0]; ok = e.touches.length === 1 && !e.target.closest('input,textarea,select') && (p.clientX < 40 || !hscroll(e.target)); x0 = p.clientX; y0 = p.clientY; t0 = Date.now(); }, { passive: true });
  /* kéo theo ngón tay khi đang trong hội thoại: thấy rõ đang vuốt quay lại */
  const pane = () => document.body.classList.contains('cvopen') ? document.querySelector('#chat .cm') : null;
  document.addEventListener('touchmove', e => { if (!ok) return; const p = e.touches[0], dx = p.clientX - x0, dy = Math.abs(p.clientY - y0); const c = pane(); if (!c) return;
    if (dx > 12 && dy < dx * 0.6) { c.style.transition = 'none'; c.style.transform = `translateX(${Math.min(dx, innerWidth) * 0.9}px)`; c.style.opacity = String(1 - Math.min(dx, 300) / 600); } }, { passive: true });
  const snap = () => { const c = document.querySelector('#chat .cm'); if (c && c.style.transform) { c.style.transition = 'transform .15s ease,opacity .15s ease'; c.style.transform = ''; c.style.opacity = ''; } };
  document.addEventListener('touchcancel', () => { ok = false; snap(); }, { passive: true });
  document.addEventListener('touchend', e => { snap(); if (!ok) return; ok = false; const p = e.changedTouches[0], dx = p.clientX - x0, dy = Math.abs(p.clientY - y0);
    if (dx < 70 || dy > dx * 0.5 || Date.now() - t0 > 700) return; goBack(); }, { passive: true });
  function goBack() {
    const np = document.getElementById('noPan');
    if (sheetOpen()) return closeSheet();
    if (np && !np.hidden) { if (S.UI.no && S.UI.no.out && document.body.classList.contains('mob')) return A.noOutX(); return A.noClose(); }
    if (document.body.classList.contains('cvopen') && A.back) return A.back();
    const prev = H.pop(); if (prev) { S.UI.tab = prev; S.UI.f = {}; if (prev !== 'chat') document.body.classList.remove('cvopen'); render(); $('#main').scrollTop = 0; }
  } }

/* 10/12 · iPhone: bàn phím bật → khung chat co đúng phần màn hình còn thấy, tiêu đề nhóm đứng yên, không nhảy trang */
{ const vv = window.visualViewport, H = document.documentElement;
  if (vv && !document.body.classList.contains('embed')) {
    H.classList.add('vvfit');
    let raf = 0; const fit = () => { raf = 0; H.style.setProperty('--vvh', Math.round(vv.height) + 'px'); H.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px');
      if (document.body.classList.contains('cvopen') && (window.scrollY || document.scrollingElement.scrollTop)) window.scrollTo(0, 0); };
    const q = () => { if (!raf) raf = requestAnimationFrame(fit); };
    vv.addEventListener('resize', q); vv.addEventListener('scroll', q); addEventListener('orientationchange', () => setTimeout(fit, 300)); fit();
  } }
