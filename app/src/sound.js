// CC0 Web Audio sound sprite engine reusing the repo's audio/sfx.mp3 + audio/sounds.json
// plus a subtle dielectric-arc crackle when a capacitor exceeds its 100 V breakdown rating.

export function createSoundEngine(base = './audio/') {
  let ctx = null;
  let buffer = null;
  let manifest = null;
  let markerOffset = 0;
  let loading = null;
  let muted = false;
  let lastBreakdownAt = 0;

  try {
    muted = localStorage.getItem('ef_muted') === '1';
  } catch {
    // ignore storage errors
  }

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  async function load() {
    if (buffer) return true;
    if (loading) return loading;
    loading = (async () => {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx) return false;
        const res = await fetch(`${base}sounds.json`);
        if (!res.ok) return false;
        manifest = await res.json();
        const mp3Res = await fetch(`${base}${manifest.file || 'sfx.mp3'}`);
        if (!mp3Res.ok) return false;
        const arr = await mp3Res.arrayBuffer();
        buffer = await audioCtx.decodeAudioData(arr);

        // Locate the one-sample sync marker near the beginning of the MP3 (handles encoder priming delay)
        if (manifest.marker && buffer.numberOfChannels > 0) {
          const ch = buffer.getChannelData(0);
          const scanLen = Math.min(ch.length, Math.floor(buffer.sampleRate * 0.12));
          let peakIdx = 0;
          let peakVal = 0;
          for (let i = 0; i < scanLen; i++) {
            const v = Math.abs(ch[i]);
            if (v > peakVal) {
              peakVal = v;
              peakIdx = i;
            }
          }
          if (peakVal > 0.2) {
            markerOffset = peakIdx / buffer.sampleRate;
          }
        }
        return true;
      } catch {
        return false;
      }
    })();
    return loading;
  }

  function play(cue, { volume = 0.65, rate = 1.0 } = {}) {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    if (!buffer || !manifest) {
      load().then((ok) => {
        if (ok && !muted) play(cue, { volume, rate });
      });
      return;
    }

    const entry = manifest.sounds?.[cue];
    if (!entry || !entry.variants || entry.variants.length === 0) return;

    const variant = entry.variants[Math.floor(Math.random() * entry.variants.length)];
    const start = Math.max(0, markerOffset + variant[0]);
    const duration = Math.min(variant[1], Math.max(0.05, buffer.duration - start));

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate * (0.97 + Math.random() * 0.06);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    src.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(0, start, duration);
  }

  // Short crisp dielectric spark pop when voltage exceeds 100 V
  function playSpark() {
    if (muted) return;
    const now = performance.now();
    if (now - lastBreakdownAt < 550) return;
    lastBreakdownAt = now;

    const audioCtx = ensureContext();
    if (!audioCtx) return;

    const t = audioCtx.currentTime;
    const len = Math.floor(audioCtx.sampleRate * 0.09);
    const noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800, t);
    filter.Q.setValueAtTime(2.5, t);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(t);
  }

  function setMuted(val) {
    muted = Boolean(val);
    try {
      localStorage.setItem('ef_muted', muted ? '1' : '0');
    } catch {
      // ignore
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function unlock() {
    ensureContext();
    load();
  }

  return { play, playSpark, setMuted, isMuted, unlock };
}
