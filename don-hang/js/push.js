/* 10/12 · Thông báo đẩy như app thật: nút chuông → bật/tắt cho máy này, chọn loại (Tin nhắn / Đơn hàng & kho).
   Chỉ chạy trên link github.io (service worker ../sw.js, phạm vi cả app Một ngày hiệu quả). */
import { S, esc, $, on, toast, sheet, closeSheet } from './core.js?v=202612120622';
import { isFB } from './net.js?v=202612120622';

const PK = 'BOwKEFI5TH38DNZPRA-qJeNx_sllFb1FAuFCcWADfLXkQB_awKDpWRcYqCRY_VGP-jfS-goJhcvq-9QyEsATfGc';
const LS = 'tg3push';
const can = () => isFB && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || (window.top !== window && (() => { try { return window.top.matchMedia('(display-mode: standalone)').matches || window.top.navigator.standalone === true; } catch (_) { return false; } })());
const pref = () => { try { return Object.assign({ on: false, tin: true, don: true }, JSON.parse(localStorage.getItem(LS + '-' + S.ME.u) || '{}')); } catch (_) { return { on: false, tin: true, don: true }; } };
const setPref = p => { try { localStorage.setItem(LS + '-' + S.ME.u, JSON.stringify(p)); } catch (_) {} };
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
const reg = () => navigator.serviceWorker.register('../sw.js', { scope: '../' }).then(() => navigator.serviceWorker.ready);

async function subscribe(p) {
  const r = await reg();
  let s = await r.pushManager.getSubscription();
  if (s) { const k = s.options && s.options.applicationServerKey; if (k && btoa(String.fromCharCode(...new Uint8Array(k))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== PK) { await s.unsubscribe(); s = null; } }
  if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(PK) });
  await S.NET.act({ type: 'pushSub', sub: s.toJSON(), tin: p.tin, don: p.don });
}
async function unsubscribe() {
  try { const r = await navigator.serviceWorker.getRegistration('../'); const s = r && await r.pushManager.getSubscription();
    if (s) { await S.NET.act({ type: 'pushOff', endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } } catch (_) {}
}
export function bell() {
  const b = $('#bell'); if (!b) return;
  const p = pref(), onNow = p.on && can() && Notification.permission === 'granted';
  b.classList.toggle('on', onNow); b.title = onNow ? 'Thông báo đang bật' : 'Thông báo đang tắt';
  b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>${onNow ? '' : '<path d="M4 4l16 16"/>'}</svg>`;
}
function panel() {
  const p = pref(), perm = can() ? Notification.permission : 'na';
  let note = '';
  if (!isFB) note = 'Thông báo chỉ dùng trên link <b>thinhnextgen2025.github.io/mot-ngay-hieu-qua</b>.';
  else if (iOS && !standalone()) note = '📱 iPhone/iPad: mở bằng <b>Safari</b> → nút Chia sẻ → <b>Thêm vào MH chính</b>, rồi mở app từ màn hình chính và bật lại ở đây (cần iOS 16.4 trở lên).';
  else if (!can()) note = 'Trình duyệt này chưa hỗ trợ thông báo. Dùng Chrome (Android, máy tính) hoặc Safari đã thêm vào màn hình chính (iPhone).';
  else if (perm === 'denied') note = '⚠️ Trình duyệt đang <b>chặn</b> thông báo của app. Bấm biểu tượng ổ khoá cạnh địa chỉ web (hoặc Cài đặt → Thông báo) → cho phép, rồi bật lại.';
  const dis = !can() || (iOS && !standalone()) ? 'disabled' : '';
  sheet('Thông báo', `
   <label class="ntg"><span><b>Nhận thông báo trên máy này</b><small>Báo về máy cả khi đang đóng app, như Zalo</small></span><input type="checkbox" id="pOn" ${p.on && perm === 'granted' ? 'checked' : ''} ${dis}></label>
   <div class="nsub ${p.on && perm === 'granted' ? '' : 'off'}">
    <label class="ntg"><span><b>💬 Tin nhắn</b><small>Tin nhắn chat, vấn đề mới</small></span><input type="checkbox" id="pTin" ${p.tin ? 'checked' : ''}></label>
    <label class="ntg"><span><b>🧾 Đơn hàng & kho</b><small>Đơn mới, duyệt, từ chối, báo key, đã key, trao đổi trong đơn, hàng về</small></span><input type="checkbox" id="pDon" ${p.don ? 'checked' : ''}></label>
    <button class="btn s" data-a="pTest">Gửi thử 1 thông báo</button>
   </div>
   ${note ? `<p class="nnote">${note}</p>` : ''}
   <p class="mu sm">Bật/tắt riêng cho từng máy (điện thoại, laptop). Tin do chính bạn gửi sẽ không báo.</p>`);
  const sync = async () => {
    const q = { on: $('#pOn').checked, tin: $('#pTin').checked, don: $('#pDon').checked };
    if (q.on && !q.tin && !q.don) { q.tin = true; $('#pTin').checked = true; }
    try {
      if (q.on) {
        if (Notification.permission !== 'granted') { const r = await Notification.requestPermission(); if (r !== 'granted') { $('#pOn').checked = false; q.on = false; setPref(q); bell(); toast(r === 'denied' ? 'Bạn đã chặn thông báo. Mở lại trong cài đặt trình duyệt' : 'Chưa cho phép thông báo', 'bad'); return; } }
        await subscribe(q); toast('Đã bật thông báo', 'ok');
      } else { await unsubscribe(); toast('Đã tắt thông báo'); }
      setPref(q); $('.nsub').classList.toggle('off', !q.on); bell();
    } catch (e) { $('#pOn').checked = pref().on; toast('Chưa bật được: ' + e.message, 'bad'); }
  };
  ['pOn', 'pTin', 'pDon'].forEach(id => $('#' + id).addEventListener('change', sync));
}
on('bell', panel);
on('pTest', async () => {
  try { await S.NET.act({ type: 'pushTest' }); toast('Đã gửi. Vài giây nữa thông báo sẽ hiện', 'ok'); }
  catch (e) { toast(e.message, 'bad'); }
});
/* mở app: máy đã bật thì gửi lại đăng ký (đăng ký có thể đổi), quyền bị thu hồi thì về tắt */
export async function initPush() {
  bell(); if (!can()) return;
  const p = pref();
  if (p.on && Notification.permission === 'granted') { try { await subscribe(p); } catch (_) {} }
  else if (p.on) { p.on = false; setPref(p); }
  bell();
  /* bấm thông báo khi app đang mở: chuyển tới nhóm chat */
  navigator.serviceWorker.addEventListener('message', e => { const u = e.data && e.data.tg3go; if (u) go(new URL(u).searchParams); });
  go(new URLSearchParams(location.search), true);
}
function go(q, first) {
  if (q.get('go') !== 'chat') return;
  const cv = q.get('cv'); S.UI.tab = 'chat'; if (cv) { S.UI.cv = cv; S.UI.cvOpen = 1; } closeSheet();
  const m = $('#main'); if (m) m.dataset.built = ''; if (S.render) S.render();
  if (first) { const u = new URL(location.href); ['go', 'cv', 'o'].forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u.pathname + u.search + u.hash); }
}
