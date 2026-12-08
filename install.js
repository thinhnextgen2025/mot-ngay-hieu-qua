/* Cài "Một ngày hiệu quả" vào màn hình chính.
   Android / tablet (Chrome, Samsung Internet, Edge): nút 1 chạm mở hộp cài của hệ thống.
   iPhone / iPad: hướng dẫn Chia sẻ → Thêm vào MH chính (Safari); mở từ Zalo/Chrome thì nhắc mở bằng Safari.
   Ẩn khi đã cài hoặc bấm "Để sau" (3 ngày). Chạy được cả ở cổng đăng nhập lẫn trong app. */
(function(){
var LK='mnhq_inst_later', DAYS=3;
function ls(k,v){ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch(e){ return null; } }
var ua=navigator.userAgent||'';
var isIOS=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
var inApp=/Zalo|FBAN|FBAV|Instagram|Line\//i.test(ua);
var iosOther=isIOS&&(/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)||inApp);
function standalone(){ try{ return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true; }catch(e){ return false; } }
function later(){ var t=+ls(LK)||0; return t&&Date.now()-t<DAYS*864e5; }
var touch=('ontouchstart' in window)||navigator.maxTouchPoints>0;

if('serviceWorker' in navigator){ try{ navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(function(){}); }catch(e){} }
window.addEventListener('beforeinstallprompt',function(e){ e.preventDefault(); window.__BIP=e; render(); });
window.addEventListener('appinstalled',function(){ window.__BIP=null; ls(LK,null); done(); });

var CSS='#mnhqI{position:fixed;inset:0;z-index:2147483000;background:#0B4A28;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;box-sizing:border-box;padding:calc(24px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom));overflow:auto;font:500 16px/1.45 system-ui,"Noto Sans",sans-serif}'+
'#mnhqI .in{width:100%;max-width:440px;margin:auto}#mnhqI img{width:108px;height:108px;border-radius:26px;box-shadow:0 10px 30px rgba(0,0,0,.3)}'+
'#mnhqI h2{margin:20px 0 6px;font-size:26px;line-height:1.25}#mnhqI p.s{margin:0 0 18px;color:#CFE3D6}'+
'#mnhqI ul{list-style:none;padding:0;margin:0 auto 22px;text-align:left;display:inline-block}#mnhqI ul li{margin:7px 0;padding-left:30px;position:relative}#mnhqI ul li:before{content:"✓";position:absolute;left:0;top:0;width:22px;height:22px;border-radius:50%;background:#0B8137;color:#fff;font-size:13px;line-height:22px;text-align:center;font-weight:800}'+
'#mnhqI .go{display:block;width:100%;font:800 19px system-ui,sans-serif;border:0;border-radius:14px;padding:16px;background:#fff;color:#0B6E2F;cursor:pointer}'+
'#mnhqI .no{display:inline-block;margin-top:14px;font:600 15px system-ui,sans-serif;border:0;background:transparent;color:#CFE3D6;text-decoration:underline;cursor:pointer;padding:8px}'+
'#mnhqI ol{text-align:left;background:#fff;color:#1d2b23;border-radius:14px;padding:14px 16px 14px 38px;margin:0 0 18px}#mnhqI ol li{margin:8px 0}'+
'#mnhqI .ic{display:inline-flex;vertical-align:middle;width:30px;height:30px;border-radius:8px;background:#EEF3F0;align-items:center;justify-content:center;margin:0 3px}'+
'#mnhqI .warn{background:#FFF4E5;color:#7A4100;border-radius:12px;padding:12px 14px;margin:0 0 14px;text-align:left}';
var SHARE='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#007AFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
var ADD='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1d2b23" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
function css(){ if(document.getElementById('mnhqIcss')||!document.head) return; var s=document.createElement('style'); s.id='mnhqIcss'; s.textContent=CSS; document.head.appendChild(s); }
function hide(){ MODE=''; var b=document.getElementById('mnhqI'); if(b) b.remove(); }
function iosSteps(){ return (iosOther?'<div class="warn"><b>Đang mở trong '+(/Zalo/i.test(ua)?'Zalo':inApp?'ứng dụng khác':'Chrome')+'.</b> iPhone chỉ cài được bằng <b>Safari</b>: bấm <b>⋯</b> (hoặc biểu tượng la bàn) → <b>Mở bằng Safari</b>, rồi làm 3 bước dưới.</div>':'')+
  '<ol><li>Bấm nút <b>Chia sẻ</b> <span class="ic">'+SHARE+'</span> '+(/iPad/.test(ua)||navigator.maxTouchPoints>1&&/Macintosh/.test(ua)?'ở góc trên bên phải':'ở thanh dưới cùng')+'.</li>'+
  '<li>Kéo xuống, chọn <b>Thêm vào MH chính</b> <span class="ic">'+ADD+'</span><br><small>(tiếng Anh: Add to Home Screen)</small></li>'+
  '<li>Bấm <b>Thêm</b>. iPhone tự ra màn hình chính, biểu tượng <b>1 ngày HQ</b> nằm ở trang cuối.</li></ol>'; }
var MODE='';
function done(){ if(!document.body) return; css(); MODE='done'; var b=document.getElementById('mnhqI'); if(!b){ b=document.createElement('div'); b.id='mnhqI'; document.body.appendChild(b); }
  var sam=/SamsungBrowser|SM-|Samsung/i.test(ua);
  b.innerHTML='<div class="in"><img src="icon-v2-192.png" alt=""><h2>Đã cài xong!</h2><p class="s">App <b>1 ngày HQ</b> đã có trên máy.</p>'+
    '<ol><li>Bấm nút <b>Home</b> (hoặc vuốt lên từ cạnh dưới) để ra <b>màn hình chính</b>.</li>'+
    '<li>Tìm biểu tượng <b>1 ngày HQ</b> như hình trên: thường nằm ở <b>trang cuối</b> màn hình chính.</li>'+
    '<li>Không thấy thì '+(sam?'<b>vuốt lên</b> mở ngăn ứng dụng (Samsung)':'mở <b>ngăn ứng dụng</b> (vuốt lên)')+', kéo biểu tượng ra màn hình chính.</li>'+
    '<li>Từ giờ mở app bằng biểu tượng đó, không cần vào trình duyệt.</li></ol>'+
    '<button class="go">Đã hiểu</button></div>';
  b.querySelector('.go').onclick=function(){ hide(); }; }
function render(){ if(!document.body) return; css();
  if(standalone()||later()){ hide(); return; }
  var can=!!window.__BIP, ios=isIOS;
  if(!can&&!ios) { hide(); return; }      /* máy tính / trình duyệt không hỗ trợ: không hiện */
  if(!can&&ios&&!touch) { hide(); return; }
  var mode=can?'android':'ios', b=document.getElementById('mnhqI');
  if(b&&(MODE===mode||MODE==='done')) return; MODE=mode;
  if(!b){ b=document.createElement('div'); b.id='mnhqI'; b.setAttribute('role','dialog'); document.body.appendChild(b); }
  b.innerHTML='<div class="in"><img src="icon-v2-192.png" alt=""><h2>Cài app<br>Một ngày hiệu quả</h2><p class="s">Thêm vào màn hình chính để mở nhanh như app thật</p>'+
    (can?'<ul><li>Mở 1 chạm từ màn hình chính</li><li>Toàn màn hình, không thanh địa chỉ</li><li>Luôn hiện số mới nhất</li></ul><button class="go">Cài ngay</button>'
        :iosSteps()+'<button class="go">Đã hiểu</button>')+
    '<br><button class="no">Để sau</button></div>';
  b.querySelector('.go').onclick=function(){
    if(window.__BIP){ var p=window.__BIP; window.__BIP=null; p.prompt(); (p.userChoice||Promise.resolve({})).then(function(r){ if(r&&r.outcome==='accepted') done(); else { MODE=''; render(); } }); }
    else { ls(LK,String(Date.now())); hide(); } };
  b.querySelector('.no').onclick=function(){ ls(LK,String(Date.now())); hide(); };
}
window.__MNHQ_INST={render:render};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',render); else render();
setTimeout(render,1500);
})();
