// Takes just the sound out of an MP4 or MOV screen recording, in the browser, without loading the whole file.
// Yields pieces of about a minute as ADTS AAC (a copy of the original audio, not re-encoded), so only audio is
// ever sent for transcription. Works from a File, or from a URL that answers byte ranges.
'use strict';

const FreeAudio = {
  PIECE_SECONDS: 60,

  fromFile: (file) => ({ size: file.size, window: 262144, read: async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()) }),
  async fromUrl(url) {
    const get = async (a, b) => {
      const r = await fetch(url, { headers: { range: `bytes=${a}-${b - 1}` }, credentials: 'same-origin' });
      if (r.status !== 206) throw new Error('Couldn\'t read the video. Try again.');
      return r;
    };
    const first = await get(0, 1);
    return { size: Number(first.headers.get('content-range').split('/')[1]), window: 8388608, read: async (a, b) => new Uint8Array(await (await get(a, b)).arrayBuffer()) };
  },

  // { pieces, piece(n) → { start_ms, bytes } }, or null when the video has no AAC sound track.
  async open(src) {
    const moov = await this.findMoov(src);
    if (!moov) return null;
    const track = this.audioTrack(moov);
    if (!track || !track.samples.length) return null;
    const { samples, rate, header } = track;
    const cuts = [0];
    for (let i = 1; i < samples.length; i++) if (samples[i].t - samples[cuts[cuts.length - 1]].t >= this.PIECE_SECONDS * rate) cuts.push(i);
    let buf = new Uint8Array(0); let at = 0; // the last stretch read
    const bytesAt = async (a, n) => {
      if (a < at || a + n > at + buf.length) { at = a; buf = await src.read(a, Math.min(src.size, a + Math.max(n, src.window))); }
      return buf.subarray(a - at, a - at + n);
    };
    return { pieces: cuts.length, async piece(n) {
      const part = samples.slice(cuts[n], cuts[n + 1] ?? samples.length);
      const out = new Uint8Array(part.reduce((s, x) => s + x.size + 7, 0)); let o = 0;
      for (const s of part) { out.set(header(s.size), o); out.set(await bytesAt(s.at, s.size), o + 7); o += s.size + 7; }
      return { start_ms: Math.round((part[0].t / rate) * 1000), bytes: out };
    } };
  },

  async findMoov(src) {
    for (let p = 0; p + 8 <= src.size;) {
      const h = await src.read(p, Math.min(src.size, p + 16)); const d = new DataView(h.buffer, h.byteOffset);
      let size = d.getUint32(0); const type = String.fromCharCode(...h.subarray(4, 8));
      if (size === 1 && h.length >= 16) size = Number(d.getBigUint64(8)); else if (size === 0) size = src.size - p;
      if (size < 8) return null;
      if (type === 'moov') return size <= 67108864 ? (await src.read(p, Math.min(src.size, p + size))).slice() : null;
      p += size;
    }
    return null;
  },

  audioTrack(moov) {
    const d = new DataView(moov.buffer, moov.byteOffset, moov.length);
    const kids = (a, b) => { // boxes inside a..b: { type: [[start, end], ...] }
      const out = {};
      while (a + 8 <= b) {
        const n = d.getUint32(a); if (n < 8 || a + n > b) break;
        (out[String.fromCharCode(...moov.subarray(a + 4, a + 8))] ||= []).push([a + 8, a + n]); a += n;
      }
      return out;
    };
    for (const trak of kids(8, moov.length).trak || []) {
      const mdia = kids(...(kids(...trak).mdia?.[0] || [0, 0]));
      const hdlr = mdia.hdlr?.[0]; const minf = mdia.minf?.[0]; const mdhd = mdia.mdhd?.[0];
      if (!hdlr || !minf || !mdhd || String.fromCharCode(...moov.subarray(hdlr[0] + 8, hdlr[0] + 12)) !== 'soun') continue;
      const stbl = kids(...(kids(...minf).stbl?.[0] || [0, 0]));
      const [stsd, stts, stsc, stsz] = ['stsd', 'stts', 'stsc', 'stsz'].map((k) => stbl[k]?.[0]?.[0]);
      const co = (stbl.stco || stbl.co64)?.[0]?.[0];
      if ([stsd, stts, stsc, stsz, co].some((x) => x === undefined)) continue;
      const header = this.adtsHeader(moov.subarray(...stbl.stsd[0])); if (!header) continue;
      const count = d.getUint32(stsz + 8); const fixed = d.getUint32(stsz + 4);
      const sizes = Array.from({ length: count }, (_, i) => fixed || d.getUint32(stsz + 12 + i * 4));
      const samples = []; const runs = d.getUint32(stsc + 4); const chunks = d.getUint32(co + 4); let i = 0;
      for (let r = 0; r < runs; r++) {
        const from = d.getUint32(stsc + 8 + r * 12); const per = d.getUint32(stsc + 12 + r * 12);
        const to = r + 1 < runs ? d.getUint32(stsc + 8 + (r + 1) * 12) : chunks + 1;
        for (let c = from; c < to; c++) {
          let at = stbl.stco ? d.getUint32(co + 8 + (c - 1) * 4) : Number(d.getBigUint64(co + 8 + (c - 1) * 8));
          for (let k = 0; k < per && i < count; k++, i++) { samples.push({ at, size: sizes[i], t: 0 }); at += sizes[i]; }
        }
      }
      let t = 0; let s = 0;
      for (let e = 0; e < d.getUint32(stts + 4); e++) {
        const n = d.getUint32(stts + 8 + e * 8); const step = d.getUint32(stts + 12 + e * 8);
        for (let k = 0; k < n && s < samples.length; k++) { samples[s++].t = t; t += step; }
      }
      return { samples, rate: d.getUint32(mdhd[0] + (moov[mdhd[0]] === 1 ? 20 : 12)), header };
    }
    return null;
  },

  // Reads the AAC settings from the "esds" record and returns a function that writes each frame's 7-byte ADTS header.
  adtsHeader(stsd) {
    let p = -1;
    for (let i = 0; i + 4 < stsd.length; i++) if (stsd[i] === 0x65 && stsd[i + 1] === 0x73 && stsd[i + 2] === 0x64 && stsd[i + 3] === 0x73) { p = i + 8; break; }
    if (p < 0) return null;
    const open = () => { const tag = stsd[p++]; let n = 0; let b; do { b = stsd[p++]; n = (n << 7) | (b & 127); } while (b & 128); return [tag, n]; };
    if (open()[0] !== 3) return null;
    const flags = stsd[p + 2]; p += 3 + (flags & 128 ? 2 : 0) + (flags & 64 ? stsd[p + 3] + 1 : 0) + (flags & 32 ? 2 : 0);
    if (open()[0] !== 4 || stsd[p] !== 0x40) return null; // 0x40: MPEG-4 AAC
    p += 13; if (open()[0] !== 5) return null;
    const freq = ((stsd[p] & 7) << 1) | (stsd[p + 1] >> 7); const ch = (stsd[p + 1] >> 3) & 15;
    if (freq > 12) return null;
    return (size) => { const n = size + 7; return [0xff, 0xf1, 0x40 | (freq << 2) | (ch >> 2), ((ch & 3) << 6) | (n >> 11), (n >> 3) & 255, ((n & 7) << 5) | 31, 0xfc]; };
  },

  base64: (bytes) => new Promise((res, rej) => {
    const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => rej(new Error('Couldn\'t read the sound.')); r.readAsDataURL(new Blob([bytes]));
  }),
};
