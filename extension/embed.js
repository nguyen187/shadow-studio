// Runs inside the YouTube player frame embedded in Shadow Studio. Measures how loud the video is
// (from a copy of its audio stream; playback itself is untouched) and sends the levels to the Studio page,
// which uses them to find the speaker's pauses. Nothing leaves the browser.
(() => {
  if (window.top === window) return;
  let v = null, ctx = null, an = null, src = null, stream = null, buf = null, batch = [], last = 0;
  const hook = () => {
    try {
      if (!stream) { stream = v.captureStream ? v.captureStream() : null; if (!stream) return; stream.addEventListener('addtrack', rebind); }
      if (!ctx) { ctx = new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 1024; buf = new Float32Array(an.fftSize); }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      if (!src) rebind();
    } catch (e) { post({ __ss: 'lvl-error', msg: String(e && e.message || e) }); }
  };
  function rebind() {
    try {
      if (!stream || !ctx || !stream.getAudioTracks().length) return;
      if (src) src.disconnect();
      src = ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())); src.connect(an);
    } catch (e) { post({ __ss: 'lvl-error', msg: String(e && e.message || e) }); }
  }
  const post = m => { try { parent.postMessage(m, '*'); } catch (e) {} };
  setInterval(() => {
    if (!v) { v = document.querySelector('video'); if (v) { v.addEventListener('play', hook); v.addEventListener('playing', hook); if (!v.paused) hook(); } return; }
    if (!an || !src || v.paused || ctx.state !== 'running') return;
    an.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    batch.push([+v.currentTime.toFixed(3), +Math.sqrt(s / buf.length).toFixed(5)]);
    const now = Date.now(); if (now - last > 100) { last = now; post({ __ss: 'lvl', v: 1, r: v.playbackRate, f: batch }); batch = []; }
  }, 20);
})();
