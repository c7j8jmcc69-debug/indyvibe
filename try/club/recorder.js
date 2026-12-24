// Desktop browser recorder for web-app tests (from spike/BrowserRecorderSpike, made production-shaped):
// getDisplayMedia (one tab or window) + microphone mixed through Web Audio, MediaRecorder in 5-second
// chunks, regrouped into fixed 8 MiB parts and uploaded to private staging while recording.
// Nothing is visible to the builder until Send; Discard deletes the parts.
'use strict';

const IV = window.IV || (window.IV = {});

IV.pickMime = function () {
  const options = [
    // avc1 MP4 first: it has a duration, seeks, and opens in Safari and QuickTime (checked with AVFoundation, 21 Dec 2026).
    // Not avc3: Chrome records it happily, but AVFoundation (Safari) can't open it. Catch: Chrome's avc1 stream stops
    // decoding after the captured size changes, so capture() locks the size and the page warns about resizing.
    'video/mp4;codecs="avc1.42E01F,mp4a.40.2"', 'video/mp4',
    'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
  ];
  return options.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
};

// Voice activity: share of 200 ms windows whose loudness is above a speech-ish threshold.
class VoiceMeter {
  constructor(ctx, source) {
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    source.connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
    this.windows = 0; this.voiced = 0; this.lastVoice = performance.now();
  }
  level() {
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0; for (const v of this.buf) sum += v * v;
    return Math.min(1, Math.sqrt(sum / this.buf.length) * 6);
  }
  sample() {
    const l = this.level();
    this.windows++;
    if (l > 0.08) { this.voiced++; this.lastVoice = performance.now(); }
    return l;
  }
  get share() { return this.windows ? this.voiced / this.windows : 0; }
  get silentFor() { return performance.now() - this.lastVoice; }
}

// Microphone check for the briefing ("say your name").
IV.MicCheck = class {
  async start(onLevel) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    this.ctx = new AudioContext();
    this.meter = new VoiceMeter(this.ctx, this.ctx.createMediaStreamSource(this.stream));
    this.peak = 0;
    this.timer = setInterval(() => { const l = this.meter.level(); this.peak = Math.max(this.peak, l); onLevel(l, this.peak); }, 100);
  }
  stop() { clearInterval(this.timer); this.stream?.getTracks().forEach((t) => t.stop()); this.ctx?.close(); }
};

// Uploads a growing recording as fixed-size parts (R2 multipart rule: equal parts, except the last).
IV.PartUploader = class {
  constructor(recordingId, partSize, onProgress) {
    this.id = recordingId; this.size = partSize; this.onProgress = onProgress || (() => {});
    this.pending = []; this.pendingBytes = 0; this.next = 1; this.sent = 0; this.queue = Promise.resolve(); this.failed = null;
  }
  push(blob) {
    this.pending.push(blob); this.pendingBytes += blob.size;
    while (this.pendingBytes >= this.size) {
      const all = new Blob(this.pending);
      const part = all.slice(0, this.size);
      const rest = all.slice(this.size);
      this.pending = rest.size ? [rest] : []; this.pendingBytes = rest.size;
      this.enqueue(part);
    }
  }
  enqueue(blob) {
    const n = this.next++;
    this.queue = this.queue.then(() => this.send(n, blob));
  }
  async send(n, blob) {
    for (let attempt = 1; ; attempt++) {
      if (this.cancelled) throw new Error('Stopped.'); // they left, or chose another video
      try {
        const r = await fetch(`/api/recordings/${this.id}/parts/${n}`, { method: 'PUT', body: blob, credentials: 'same-origin' });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
        this.sent += blob.size; this.onProgress(this.sent);
        return;
      } catch (e) {
        if (attempt >= 4) { this.failed = e; throw e; }
        await new Promise((res) => setTimeout(res, 1000 * attempt * attempt));
      }
    }
  }
  async finish() {
    if (this.pendingBytes > 0) { this.enqueue(new Blob(this.pending)); this.pending = []; this.pendingBytes = 0; }
    await this.queue;
  }
};

// Simulated capture (development only): a canvas "screen" and a warbling tone as the "voice",
// so the whole pipeline can be exercised without a person choosing a tab and talking.
function simulatedStreams(getLabel) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  const g = canvas.getContext('2d');
  const t0 = performance.now();
  const draw = () => {
    const s = (performance.now() - t0) / 1000;
    g.fillStyle = '#FBF4E8'; g.fillRect(0, 0, 1280, 720);
    g.fillStyle = '#D4F75A'; g.fillRect(80 + (s * 120) % 1000, 300, 120, 120);
    g.fillStyle = '#16130F'; g.font = 'bold 44px sans-serif'; g.fillText('Simulated screen: Tip Split', 80, 120);
    g.font = '30px sans-serif'; g.fillText(getLabel(), 80, 190); g.fillText(`${s.toFixed(1)} s`, 80, 620);
  };
  const timer = setInterval(draw, 1000 / 30); draw();
  const video = canvas.captureStream(30);
  const ctx = new AudioContext();
  const osc = ctx.createOscillator(); osc.frequency.value = 220;
  const gain = ctx.createGain(); gain.gain.value = 0;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.4; const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.35;
  lfo.connect(lfoGain).connect(gain.gain); osc.connect(gain);
  const dest = ctx.createMediaStreamDestination(); gain.connect(dest);
  osc.start(); lfo.start();
  return { video, audio: dest.stream, cleanup: () => { clearInterval(timer); ctx.close(); } };
}

IV.Recorder = class {
  constructor({ simulated, getLabel, onTick, onStop }) {
    this.simulated = simulated; this.getLabel = getLabel || (() => ''); this.onTick = onTick || (() => {}); this.onStop = onStop || (() => {});
    this.chunks = []; this.markers = []; this.mime = IV.pickMime(); this.stopped = false;
  }
  async capture() {
    if (this.simulated) {
      const s = simulatedStreams(this.getLabel);
      this.display = s.video; this.mic = s.audio; this.cleanupSim = s.cleanup;
    } else {
      // Ask for one tab or window, never the whole screen (privacy: testers share only the app).
      this.display = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 15, max: 30 } },
        audio: false, preferCurrentTab: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'exclude',
      });
      try {
        this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) { this.display.getTracks().forEach((t) => t.stop()); throw e; }
    }
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(this.mic);
    const dest = this.ctx.createMediaStreamDestination();
    src.connect(dest);
    this.meter = new VoiceMeter(this.ctx, src);
    this.stream = new MediaStream([...this.display.getVideoTracks(), ...dest.stream.getAudioTracks()]);
    // The browser's own "Stop sharing" button ends the video track: treat it as Stop.
    const vt = this.display.getVideoTracks()[0];
    vt.addEventListener('ended', () => this.stop());
    // Keep the frame size fixed if the shared window is resized (avc1 can't change size mid-stream).
    // Unverified in a real capture: the owner's browser run checks it (prototype/README.md).
    const st = vt.getSettings();
    this.size = `${st.width}x${st.height}`;
    if (!this.simulated && st.width && st.height) {
      try { await vt.applyConstraints({ width: { exact: st.width }, height: { exact: st.height }, resizeMode: 'crop-and-scale' }); } catch { /* not supported: the resize warning still shows */ }
    }
    return this.display.getVideoTracks()[0].getSettings().displaySurface || (this.simulated ? 'simulated' : 'unknown');
  }
  start(uploader) {
    this.uploader = uploader;
    this.rec = new MediaRecorder(this.stream, { mimeType: this.mime || undefined, videoBitsPerSecond: 1500000, audioBitsPerSecond: 64000 });
    this.mime = this.rec.mimeType || this.mime || 'video/webm';
    this.rec.ondataavailable = (e) => { if (e.data && e.data.size) { this.chunks.push(e.data); this.uploader.push(e.data); } };
    this.done = new Promise((res) => { this.rec.onstop = res; });
    this.t0 = performance.now();
    this.rec.start(5000);
    this.rec.onerror = () => this.stop(); // keep what was recorded rather than lose it
    const vt = this.stream.getVideoTracks()[0];
    this.timer = setInterval(() => {
      const st = vt.getSettings();
      const resized = !!(st.width && this.size && `${st.width}x${st.height}` !== this.size);
      this.onTick({ ms: this.now(), level: this.meter.sample(), silentFor: this.meter.silentFor, resized });
    }, 200);
  }
  now() { return Math.round(performance.now() - this.t0); }
  mark(kind, task, extra = {}) { const m = { t_ms: this.now(), kind, task, ...extra }; this.markers.push(m); return m; }
  async stop() {
    if (this.stopped) return; this.stopped = true;
    clearInterval(this.timer);
    this.durationMs = this.now();
    if (this.rec && this.rec.state !== 'inactive') this.rec.stop();
    await this.done;
    this.display?.getTracks().forEach((t) => t.stop()); this.mic?.getTracks().forEach((t) => t.stop());
    this.cleanupSim?.(); this.ctx?.close();
    this.blob = new Blob(this.chunks, { type: this.mime.split(';')[0] });
    this.onStop(this);
  }
  get voiceShare() { return Math.round(this.meter.share * 100) / 100; }
};
