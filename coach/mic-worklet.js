/* Mic → PCM16 mono 16 kHz, gói 100 ms. Gửi kèm mức âm (0..1) để vẽ vòng sáng. */
class MicProc extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000; this.pos = 0; this.sum = 0; this.cnt = 0;
    this.out = new Int16Array(1600); this.n = 0; this.peak = 0; this.on = false;
    // Bật/tắt thu ngay trong worklet: tắt thì gửi nốt phần đang gom (để không mất âm cuối), bật thì bỏ mẫu cũ.
    this.port.onmessage = e => {
      const on = !!e.data.on;
      if (!on && this.on && this.n) { const b = this.out.slice(0, this.n); this.port.postMessage({ pcm: b.buffer, level: 0 }, [b.buffer]); }
      if (on && !this.on) { this.n = 0; this.sum = 0; this.cnt = 0; }
      this.on = on;
    };
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    if (!this.on) { let p = 0; for (let i = 0; i < ch.length; i++) { const a = ch[i] < 0 ? -ch[i] : ch[i]; if (a > p) p = a; } this.lv = Math.max(p, (this.lv || 0) * 0.9); return true; }
    for (let i = 0; i < ch.length; i++) {
      const x = ch[i]; this.sum += x; this.cnt++; this.pos += 1;
      const a = x < 0 ? -x : x; if (a > this.peak) this.peak = a;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        let v = this.sum / this.cnt; this.sum = 0; this.cnt = 0;
        v = v > 1 ? 1 : v < -1 ? -1 : v;
        this.out[this.n++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        if (this.n === this.out.length) {
          const b = this.out.slice(0);
          this.port.postMessage({ pcm: b.buffer, level: this.peak }, [b.buffer]);
          this.n = 0; this.peak = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('mic-proc', MicProc);
