/* TG3 · bộ hiểu đơn gõ tắt: "/lên đơn Hữu Nghĩa 20th tiger bạc 250ml 10 ken lùn".
   Dùng chung trình duyệt + node (thử). Thêm cách ghi tắt: sửa ALIAS / CODE bên dưới. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.SMART = f(); })(this, function () {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
    .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1$2').replace(/[^a-z0-9.\n]+/g, ' ').replace(/[ ]+/g, ' ').trim();

  /* mã SKU gõ thẳng */
  const CODE = { hs25: 'HS25', hs2: 'HS25', hs: 'HS25', hsc: 'HSC', lmc: 'LMC', ts25: 'TS25', ts2: 'TS25', tss: 'TSS', tc25: 'TC25', tc2: 'TC25', tcs: 'TCS', bix: 'BIX', bvc: 'BVC', l35: 'L35', lb3: 'L35', lb355: 'L35', lb: 'L35', lsc: 'LSC', sb6: 'SB6', sb: 'SB6' };   /* 12/12 · anh Thịnh: Strongbow là 1 SKU */
  /* từ → nghĩa. b = nhãn, c = màu, s = cỡ (25 | 33 | chai) */
  const ALIAS = {
    heineken: { b: 'ken' }, ken: { b: 'ken' }, hnk: { b: 'ken' }, heniken: { b: 'ken' }, keng: { b: 'ken' },
    tiger: { b: 'tiger' }, tieger: { b: 'tiger' }, tiegr: { b: 'tiger' }, tigr: { b: 'tiger' }, tigre: { b: 'tiger' }, tigher: { b: 'tiger' }, ti: { b: 'tiger' }, go: { b: 'tiger' }, tigo: { b: 'tiger' }, tai: { b: 'tiger' }, tg: { b: 'tiger' },
    strongbow: { b: 'sb' }, strongbo: { b: 'sb' }, strong: { b: 'sb' }, stronbow: { b: 'sb' }, strongboww: { b: 'sb' }, stb: { b: 'sb' }, bow: { b: 'sb' },
    bivina: { b: 'bix' }, biavina: { b: 'bix' }, bivi: { b: 'bix' },
    larue: { b: 'larue' }, lagu: { b: 'larue' }, lagiu: { b: 'larue' }, laru: { b: 'larue' }, lru: { b: 'larue' }, ru: { b: 'larue' },
    /* 14/12 · anh Thịnh: gõ sai chính tả Larue (laure, larua, la rue…) vẫn là Larue */
    laure: { b: 'larue' }, larua: { b: 'larue' }, lareu: { b: 'larue' }, larui: { b: 'larue' }, laruee: { b: 'larue' }, lauree: { b: 'larue' }, laur: { b: 'larue' }, lauer: { b: 'larue' }, larure: { b: 'larue' }, rue: { b: 'larue' }, lr: { b: 'larue' },
    /* 14/12 · anh Thịnh (đơn Phượng Võ "20th Laure smooth" bị đọc thành HSC): SMOOTH luôn là Larue Smooth (LMC), KHÔNG BAO GIỜ là Heineken.
       f = ép nhãn: thắng cả nhãn khác trong dòng lẫn nhãn của dòng trước */
    smooth: { b: 'larue', c: 'bac', f: 1 }, smoth: { b: 'larue', c: 'bac', f: 1 }, smoot: { b: 'larue', c: 'bac', f: 1 }, smooh: { b: 'larue', c: 'bac', f: 1 }, smoothh: { b: 'larue', c: 'bac', f: 1 }, smut: { b: 'larue', c: 'bac', f: 1 }, smuth: { b: 'larue', c: 'bac', f: 1 }, smuc: { b: 'larue', c: 'bac', f: 1 }, smooc: { b: 'larue', c: 'bac', f: 1 },
    /* 14/12 · silver = Heineken Silver, crystal = Tiger Crystal: nhãn gợi ý (sb), chỉ dùng khi dòng không ghi nhãn — thắng nhãn của dòng trước */
    bac: { c: 'bac' }, silver: { c: 'bac', sb: 'ken' }, crystal: { c: 'bac', sb: 'tiger' }, crytal: { c: 'bac', sb: 'tiger' }, cristal: { c: 'bac', sb: 'tiger' }, trang: { c: 'bac' },
    nau: { c: 'nau' }, xanh: { c: 'xanh' }, blue: { c: 'blue' }, special: { b: 'larue', c: 'blue' }, spe: { b: 'larue', c: 'blue' }, spec: { b: 'larue', c: 'blue' }, specail: { b: 'larue', c: 'blue' }, spcial: { b: 'larue', c: 'blue' },   /* 10/12 · anh Thịnh: larue spe = larue special = LSC */
    lun: { s: '25' }, nho: { s: '25' }, nhi: { s: '25' }, be: { s: '25' }, thap: { s: '25' }, '25': { s: '25' }, '25cl': { s: '25' }, '250': { s: '25' }, '250ml': { s: '25' },
    cao: { s: '33' }, '33': { s: '33' }, '33cl': { s: '33' }, '330': { s: '33' }, '330ml': { s: '33' }, sleek: { s: '33' },
    ket: { s: 'chai' }, chai: { s: 'chai' }, '355': { s: 'chai' }, '355ml': { s: 'chai' }
  };
  /* 14/12 · anh Thịnh "tự nhận biết đơn vị, thiếu dấu các kiểu đi chứ": chuẩn hoá từ trước khi so
     - bỏ dấu câu cuối từ ("nhỏ." → nho), giữ "17." (số thứ tự)
     - ghép phiên âm: la gu / la ru / la rue / la giu → larue · bi vi na / bivi na → bivina · tai ger → tiger
     - sửa chính tả nhãn (sai 1 ký tự, đảo 2 ký tự): tigerr, larrue, heinken, bivna… (chỉ dùng trong dòng hàng) */
  const JOIN = [[['la', 'gu'], 'larue'], [['la', 'ru'], 'larue'], [['la', 'rue'], 'larue'], [['la', 'giu'], 'larue'], [['la', 'du'], 'larue'], [['la', 'rui'], 'larue'],
    [['bi', 'vi', 'na'], 'bivina'], [['bivi', 'na'], 'bivina'], [['bi', 'vina'], 'bivina'], [['tai', 'ger'], 'tiger'], [['hai', 'ken'], 'heineken'], [['ha', 'ni', 'ken'], 'heineken'], [['bia', 'vina'], 'bivina']];
  function tidy(words) {
    const w = words.map(x => /^\d+\.$/.test(x) ? x : x.replace(/\.+$/, '').replace(/^\.+/, '')).filter(Boolean), o = [];
    for (let i = 0; i < w.length; i++) {
      const j = JOIN.find(([p]) => p.every((t, k) => w[i + k] === t)); if (j) { o.push(j[1]); i += j[0].length - 1; continue; }
      o.push(w[i]);
    }
    return o;
  }
  function dist(a, b) {   /* Damerau (OSA) */
    const d = []; for (let i = 0; i <= a.length; i++) { d[i] = [i]; } for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  const FUZ = ['heineken', 'tiger', 'larue', 'bivina', 'strongbow', 'special', 'smooth', 'crystal', 'silver'];
  const fuzzy = w => { if (ALIAS[w] || CODE[w] || w.length < 5 || /\d/.test(w)) return w; let best = null, bd = 9;
    for (const k of FUZ) { const x = dist(w, k), lim = k.length >= 8 ? 2 : 1; if (x <= lim && x < bd) { bd = x; best = k; } } return best || w; };
  const STOP = new Set(['t', 'th', 'thung', 'thg', 'k', 'ml', 'cl', 'lon', 'loai', 'bia', 'va', 'voi', 'them', 'nua', 'cho', 'ban', 'giao', 'don', 'len', 'cua', 'nhe', 'a', 'e']);
  const LABEL = { HS25: 'Ken bạc lùn', HSC: 'Ken bạc cao', LMC: 'Larue smooth lon', TS25: 'Tiger bạc lùn', TSS: 'Tiger bạc cao', TC25: 'Tiger nâu lùn', TCS: 'Tiger nâu cao', BIX: 'Bivina', BVC: 'Bia Việt', L35: 'Larue kết (chai 355)', LSC: 'Larue Special (blue)', SB6: 'Strongbow' };

  /* các từ của 1 dòng hàng → {sku, guess[], miss} ; ctx.b = nhãn của dòng trước (cho "10t bạc nhí") */
  function sku(words, ctx) {
    ctx = ctx || {};
    let b = null, c = null, s = null, lonBig = false, fb = null, sb = null; const guess = [];
    words = tidy(words).map(fuzzy);
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (CODE[w]) return { sku: CODE[w], guess: [] };
      if (w === 'la' && words[i + 1] === 'ru') { b = 'larue'; i++; continue; }
      if (w === 'bia' && words[i + 1] === 'viet') return { sku: 'BVC', guess: [] };
      if (w === 'lon') { lonBig = true; continue; }
      if (w === 'k') { s = 'chai'; continue; }   /* 12/12 · anh Thịnh: K = kết → "20k larue" = 20 L35 (LB355); K đi với nhãn khác cũng hiểu là kết */           // "lớn" và "lon" (lon bia) trùng sau khi bỏ dấu
      const a = ALIAS[w]; if (!a) continue;
      if (a.f) { fb = a.b; c = a.c; continue; }   /* smooth: ép Larue, màu không bị chữ 'bạc' khác đè */
      if (a.b) b = a.b; if (a.c && !(fb && c)) c = a.c; if (a.s) s = a.s; if (a.sb && !sb) sb = a.sb;
    }
    if (fb) b = fb; else if (!b && sb) b = sb;
    if (!s && lonBig) s = '33';
    /* 14/12 · anh Thịnh chốt: "bạc" đứng một mình (dòng không ghi nhãn) = Tiger Crystal, KHÔNG lấy nhãn dòng trước ("10t ken lớn / 5 bạc nhí" → 5 TS25) */
    if (!b) { if (c === 'nau') b = 'tiger'; else if (c === 'bac' && s === 'chai') b = 'larue'; else if (c === 'bac') b = 'tiger'; else if (ctx.b) { b = ctx.b; } }
    if (!b && s === 'chai') b = 'larue';
    if (b === 'larue' && s === '25' && !words.some(w => ALIAS[w] && ALIAS[w].b)) { b = 'tiger'; guess.push('Tiger?'); }   /* 09/12 · 'bạc nhí' sau dòng Larue = Tiger bạc lùn */
    if (!b && c === 'bac') { b = 'tiger'; guess.push('Tiger?'); }
    if (!b) return { sku: null, miss: 'Chưa rõ nhãn (Ken, Tiger, Larue, Bivina…)' };
    if (b === 'bix') { if (s === 'chai') return { sku: null, miss: 'Bivina chai (BXB) không có trong danh sách NPP TG3', b }; return { sku: 'BIX', guess, b }; }   /* 14/12 · Bivina lon = BIX, chai/két = BXB */
    if (b === 'sb') return { sku: 'SB6', guess, b };
    if (b === 'larue') {
      if (c === 'blue' || c === 'xanh') return { sku: 'LSC', guess, b };   /* 09/12 · Larue Special (blue) có số chia từ W50 · 12/12 anh Thịnh: Larue xanh = LSC */
      if (s === 'chai') return { sku: 'L35', guess, b };
      if (!s && !c) guess.push('lon smooth');
      return { sku: 'LMC', guess, b };
    }
    if (b === 'ken') {
      if (c === 'xanh') return { sku: null, miss: 'Ken xanh không có trong danh sách NPP TG3', b };
      if (s === 'chai') return { sku: null, miss: 'Ken chai không có trong danh sách NPP TG3', b };
      if (!s) guess.push('cao');   /* 12/12 · anh Thịnh: không ghi lớn/nhỏ = mặc định lớn (lon cao) */
      return { sku: s === '25' ? 'HS25' : 'HSC', guess, b };
    }
    if (b === 'tiger') {
      if (s === 'chai') return { sku: null, miss: 'Tiger chai không có trong danh sách NPP TG3', b };
      /* 10/12 · anh Thịnh: 'tiger' không ghi gì = TCS (Tiger nâu lon cao). Tiger nâu lùn phải ghi 'lùn'/'25'. Tiger bạc vẫn mặc định lùn. */
      const bac = c === 'bac';
      if (!c) guess.push('nâu'); if (!s) guess.push('cao');   /* 12/12 · anh Thịnh: không ghi lớn/nhỏ = mặc định lớn, cả Tiger bạc */
      return { sku: bac ? (s === '25' ? 'TS25' : 'TSS') : (s === '25' ? 'TC25' : 'TCS'), guess, b };
    }
    return { sku: null, miss: 'Chưa rõ SKU' };
  }

  /* số lượng: số trơn, có thể dính t/th/thùng; KHÔNG tính 250ml, 25cl, 355 sau nhãn… */
  function isQty(words, i) {
    const w = words[i]; if (!/^\d{1,5}$/.test(w)) return false;
    const nx = words[i + 1] || '', pv = words[i - 1] || '';
    if (['t', 'th', 'thung', 'thg'].includes(nx)) return +w > 0;
    if (nx === 'k' && (CODE[words[i + 2]] || ALIAS[words[i + 2]])) return +w > 0;   /* 09/12 · "30k LB" = 30 két */
    if (['ml', 'cl', 'k', 'ngan', 'nghin', 'd', 'dong', 'tr', 'trieu', '%'].includes(nx)) return false;
    if (['25', '33', '250', '330', '355'].includes(w) && (ALIAS[pv] || (CODE[pv] && !/\d/.test(pv)) || pv === 'ru' || pv === 'lon') && !(CODE[nx] || ALIAS[nx])) return false;
    return +w > 0;
  }

  /* 1 đoạn "tên outlet + các dòng hàng" */
  const FILL = ['ban', 'cho', 'giao', 'tiec', 'don', 'len', 'bo', 'sung', 'them', 'gui', 'lay', 'dat', 'khach', 'hang', 'a', 'e', 'nhe'];
  const TAIL = ['them', 'bo', 'sung', 'nua', 'nha', 'nhe', 'a', 'e'];
  const isSkuW = w => !!(CODE[w] || ALIAS[w]) || w === 'la' || w === 'ru';
  function one(text, ctx) {
    let ph = ''; text = String(text).replace(/(?<!\d)(?:\+?84|0)\d(?:[ .]?\d){8}(?!\d)/, m => { ph = m.replace(/\D/g, ''); return ' '; });
    const words = tidy(norm(text).replace(/\n/g, ' ').split(' ').filter(Boolean));
    let k = 0; while (k < words.length && !isQty(words, k)) k++;
    let outWords = words.slice(0, k);
    let pre = []; while (outWords.length && isSkuW(outWords[outWords.length - 1]) && !(outWords.length === 1 && false)) pre.unshift(outWords.pop());
    if (pre.length && !pre.some(w => CODE[w] || (ALIAS[w] && ALIAS[w].b))) { outWords = outWords.concat(pre); pre = []; }   // "Út Nhỏ" không phải SKU
    while (outWords.length && FILL.includes(outWords[0])) outWords.shift();
    while (outWords.length && TAIL.includes(outWords[outWords.length - 1])) outWords.pop();
    /* 09/12 · kiểu "Minh Tâm: ken bạc cao 10t, nâu nhí 10t" (tên SKU trước, số sau) */
    if (pre.some(w => CODE[w] || (ALIAS[w] && ALIAS[w].b))) {
      const W = pre.concat(words.slice(k)), lines = []; let acc = [], lb = ctx && ctx.b;
      for (let x = 0; x < W.length; x++) {
        if (isQty(W, x)) { const q = +W[x]; if (['t', 'th', 'thung', 'k'].includes(W[x + 1])) x++;
          const ws = acc.filter(w => !STOP.has(w) || w === 'lon' || w === 'k'); if (!ws.length) { acc = []; continue; }
          const r = sku(ws, { b: lb }); if (r.b) lb = r.b; lines.push({ q, words: acc.join(' '), sku: r.sku, guess: r.guess || [], miss: r.miss || null }); acc = []; }
        else acc.push(W[x]);
      }
      const outlet = outWords.join(' ').trim();
      return { outlet, name: outlet, ph, lines, b: lb };
    }
    const lines = []; let i = k, lastB = ctx && ctx.b, extra = [];
    while (i < words.length) {
      const q = +words[i]; let j = i + 1; const seg = [];
      while (j < words.length && !isQty(words, j)) { seg.push(words[j]); j++; }
      const ws = seg.filter(w => !STOP.has(w) || w === 'lon' || w === 'k');
      let r = sku(ws, { b: lastB });
      if (!r.sku && !lines.length && pre.length) { r = sku(pre.concat(ws), {}); }
      const rest = ws.filter(w => !isSkuW(w) && w !== 'lon');
      if (!lines.length && pre.length && rest.length) extra = rest;
      if (r.b) lastB = r.b;
      lines.push({ q, words: (lines.length ? '' : pre.join(' ') + ' ') + seg.join(' '), sku: r.sku, guess: r.guess || [], miss: r.miss || null });
      i = j;
    }
    let outlet = outWords.join(' ').trim();
    let name = '';                                                    // tên giữ dấu như người gõ
    if (outlet) { const ow = String(text).split(/\n/).join(' ').split(/\d/)[0].split(/[\s:*,;\-–]+/).filter(w => norm(w)); while (ow.length && FILL.includes(norm(ow[0]))) ow.shift(); while (ow.length && isSkuW(norm(ow[ow.length - 1])) && pre.length) ow.pop(); if (norm(ow.join(' ')) === outlet) name = ow.join(' '); }
    if (!outlet && extra.length) outlet = extra.join(' ');
    return { outlet, name: name || outlet, ph, lines, b: lastB };
  }

  /* cả tin: nhiều outlet (dòng "17. Diễm 30 lmc", hoặc dòng tên rồi các dòng hàng) */
  function parse(text) {
    const raw = String(text || '').replace(/^\s*\/\s*(l[eê]n\s*đ[oơ]n|len\s*don|ld|don)\b/i, '').trim();
    /* 09/12 · mỗi dòng / mỗi đoạn sau dấu phẩy bắt đầu bằng TÊN (không phải số, không phải SKU) và có số thùng = 1 đơn mới */
    const L = [];
    for (const ln of raw.split(/\n+/).map(s => s.trim()).filter(Boolean)) {
      const P = ln.split(/\s*[,;]\s*|(?<!(?:^|\s)\d{1,3})\.\s+(?=[^\d\s])|\s+[-–]\s+(?=[^\d\s])/).filter(Boolean);
      let cur = P[0] || '';
      for (const p of P.slice(1)) { const ws = norm(p).split(' ').filter(Boolean); const name = ws[0] && !/^\d/.test(ws[0]) && !isSkuW(ws[0]) && !STOP.has(ws[0]);
        if (name && ws.some((w, i) => isQty(ws, i)) && !ws.slice(0, ws.findIndex((w, i) => isQty(ws, i))).every(w => isSkuW(w) || STOP.has(w))) { L.push(cur); cur = p; } else cur += ', ' + p; }
      L.push(cur);
    }
    const groups = []; let cur = null;
    const PH = /(?<!\d)(?:\+?84|0)\d(?:[ .]?\d){8}(?!\d)/;
    for (let line of L) {
      const n = norm(line.replace(PH, ' ')), ws = n.split(' ');
      let numbered = /^\d+\s*[.)]/.test(line);
      if (!numbered && /^\d+\s+\S/.test(line) && ws[1] && !isSkuW(ws[1]) && !STOP.has(ws[1]) && ws.slice(2).some((w, i) => isQty(ws, i + 2))) { numbered = true; line = line.replace(/^\d+\s+/, '1. '); }
      const hasQty = ws.some((w, i) => isQty(ws, i));
      const startsQty = isQty(ws, 0);
      if (cur && !hasQty && !numbered && !cur.hasQ) { (cur.notes = cur.notes || []).push(line); continue; }   /* 09/12 · dòng thông tin sau tên (CCCD, SĐT, tên người nhận) */
      if (!cur || numbered || (!startsQty)) { cur = { text: line }; groups.push(cur); }
      else cur.text += '\n' + line;
      if (hasQty) cur.hasQ = true;
      if (!hasQty && !numbered) cur.header = true;
    }
    const out = []; let ctx = {};
    for (const g of groups) { const raw = g.text.replace(/^\d+\s*[.)]\s*/, ''); const r = one(raw, ctx); r.raw = raw + (g.notes ? '\n' + g.notes.join('\n') : ''); ctx = { b: r.b };
      if (g.notes) { r.note = g.notes.join(' · '); if (!r.ph) { const m = r.note.match(/(?<!\d)(?:\+?84|0)\d(?:[ .]?\d){8}(?!\d)/); if (m) r.ph = m[0].replace(/\D/g, ''); } } if (r.outlet || r.lines.length) out.push(r); }
    return out;
  }

  /* gợi ý outlet: OUTS = [[code, name, ward, sr]] ; who = SR đang lên (ưu tiên tuyến mình) */
  function outlets(q, OUTS, who, n, raw) {
    const t = norm(q).split(' ').filter(Boolean); if (!t.length) return [];
    const res = []; const cds = t.filter(w => /^\d{8}$/.test(w));   /* 12/12 · anh Thịnh: tin có kèm mã outlet (vd '66301656 PHONG') → đúng outlet đó */
    for (const o of OUTS) {
      const name = norm(o[1]), code = String(o[0]);
      let sc = 0;
      if (cds.includes(code)) sc = 300;
      else if (code === t.join('')) sc = 100;
      else if (name === t.join(' ')) sc = 90;
      else if ((' ' + name + ' ').includes(' ' + t.join(' ') + ' ')) sc = 80 + (name.startsWith(t.join(' ')) ? 5 : 0);   /* 09/12 · cả cụm khớp liền (vd 'huu nghia') */
      else if (t.every(w => (' ' + name + ' ').includes(' ' + w))) sc = 60 + (name.startsWith(t[0]) ? 10 : 0);
      else if (t.every(w => name.includes(w))) sc = 40;
      else { const hit = t.filter(w => name.includes(w)).length; if (hit && hit >= t.length - 1 && t.length > 1) sc = 20 + hit; }
      if (!sc) continue;
      if (who && o[3] === who) sc += 15;
      sc -= Math.min(10, Math.abs(name.length - t.join(' ').length) / 3);
      res.push([sc, o]);
    }
    res.sort((a, b) => b[0] - a[0]); return raw ? res.slice(0, n || 6) : res.slice(0, n || 6).map(x => x[1]);
  }

  /* 09/12 · AI mini: tin chat thường (không cần /lên đơn) → các đơn nhận diện được.
     conf 'hi' = outlet khớp chắc (trùng tên / cả cụm) và mọi dòng có SKU → tự lên đơn; 'lo' = cần sales bấm xác nhận. */
  const ASK = /\?|\b(khong|ko|k|chua|sao|nao|bao nhieu|may|mấy|ai)\s*$/;
  function detect(text, OUTS, who) {
    const t = String(text || '').trim(); if (!t || t.startsWith('/')) return [];
    if (ASK.test(norm(t).split('\n').pop()) && !/\n/.test(t)) return [];      // câu hỏi 1 dòng: không phải đơn
    const G = parse(t), res = [];
    for (const g of G) {
      const ok = g.lines.filter(l => l.sku), bad = g.lines.filter(l => !l.sku);
      if (!ok.length) continue;
      const L = {}; for (const l of ok) L[l.sku] = (L[l.sku] || 0) + l.q;
      const C = g.outlet ? outlets(g.outlet, OUTS, who, 3, true) : [];
      const top = C[0], sec = C[1];
      const sure = top && (top[0] >= 300 || (norm(top[1][1]) === norm(g.outlet) && (!sec || norm(sec[1][1]) !== norm(g.outlet))) || (top[0] >= 80 && (!sec || sec[0] < top[0] - 8)));
      const unk = bad.filter(l => !/không có trong danh sách/.test(l.miss || ''));
      res.push({ raw: g.raw, name: g.name || g.outlet, ph: g.ph || '', note: g.note || '', L, skip: bad.map(l => `${l.q} ${l.words.trim()}${l.miss ? ' (' + l.miss + ')' : ''}`),
        guess: ok.filter(l => l.guess && l.guess.length).map(l => l.sku), out: sure ? top[1][0] : '', cands: C.map(x => [x[1][0], x[1][1], x[1][2] || '']),
        conf: sure && !unk.length ? 'hi' : 'lo',
        /* 12/12 · anh Thịnh: acc sales dùng chung với telesales. Tin có MÃ OUTLET 8 số đầu tin + dòng địa chỉ hoặc câu 'gửi đơn' = đơn Tele; tin gõ ngắn = đơn Sales */
        tele: /^\d{8}(\s|$)/.test(norm(g.raw)) && (!!g.note || /\bgui don\b/.test(norm(t))) });
    }
    return res;
  }

  /* gợi ý SKU theo chữ đang gõ (từ cuối có thể gõ dở) */
  const ATTR = { HS25: ['ken', 'bac', '25'], HSC: ['ken', 'bac', '33'], LMC: ['larue', 'bac', '33'], L35: ['larue', 'bac', 'chai'], TS25: ['tiger', 'bac', '25'], TSS: ['tiger', 'bac', '33'], TC25: ['tiger', 'nau', '25'], TCS: ['tiger', 'nau', '33'], BIX: ['bix', '', '33'], BVC: ['bvc', '', '33'], LSC: ['larue', 'blue', '33'] };
  function skus(q) {
    const ws = norm(q).split(' ').filter(Boolean); const all = Object.keys(ATTR); if (!ws.length) return all;
    const last = ws[ws.length - 1];
    if (CODE[last]) return [CODE[last]];
    const fit = (k, w) => { const [b, c, sz] = ATTR[k]; return (!w.b || w.b === b) && (!w.c || w.c === c || (w.c === 'nau' && b === 'tiger' && c === 'nau')) && (!w.s || w.s === sz); };
    const want = {};
    const done = ALIAS[last] || last === 'lon' ? ws : ws.slice(0, -1);
    for (const w of done) { if (w === 'lon') { want.s = want.s || '33'; continue; } const a = ALIAS[w]; if (a) Object.assign(want, a); }
    if (want.c === 'nau') want.b = 'tiger';
    let L = all.filter(k => fit(k, want));
    if (done.length < ws.length) {                                   // từ cuối gõ dở
      const opts = Object.entries(ALIAS).filter(([a]) => a.startsWith(last)).map(([, v]) => v); if ('lon'.startsWith(last)) opts.push({ s: '33' });
      const codes = all.filter(k => k.toLowerCase().startsWith(last));
      L = L.filter(k => codes.includes(k) || opts.some(v => fit(k, Object.assign({}, want, v))));
    }
    const ex = sku(ws.filter(w => !STOP.has(w) || w === 'lon' || w === 'k'), {});
    if (done.length === ws.length && ex.sku && L.includes(ex.sku)) L = [ex.sku].concat(L.filter(k => k !== ex.sku));
    return L.slice(0, 6);
  }
  return { norm, parse, one, sku, outlets, skus, isQty, detect, LABEL, ALIAS, CODE };
});
