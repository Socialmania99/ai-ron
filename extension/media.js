import { model } from "./ai.js";
import { output } from "./documents.js";
import { random } from "./visual.js";
export function wav(samples, rate) {
  const a = new ArrayBuffer(44 + samples.length * 2),
    v = new DataView(a);
  const str = (i, s) =>
    [...s].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, a.byteLength - 8, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, a.byteLength - 44, true);
  for (let i = 0; i < samples.length; i++)
    v.setInt16(i * 2 + 44, Math.min(1, Math.max(-1, samples[i])) * 32767, true);
  return output("audio.wav", a, "audio/wav");
}
async function speak(text, o, progress) {
  const blocks =
    text.trim().match(/[\s\S]{1,640}(?:\s|$)|[\s\S]{1,640}/g) || [];
  if (blocks.length > 100)
    throw Error("Read up to 60,000 characters at a time.");
  let buffers = [],
    n = 0,
    rate = 16000;
  for (const b of blocks) {
    progress(
      "Rendering speech " + (buffers.length + 1) + " of " + blocks.length,
    );
    const bytes = await model("say", b, {
      voice: o.voice,
      rate: +o.rate,
      pitch: +o.pitch,
    });
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    rate = view.getUint32(24, true);
    const out = new Float32Array((bytes.length - 44) / 2);
    for (let j = 0; j < out.length; j++)
      out[j] = view.getInt16(44 + 2 * j, true) / 32768;
    buffers.push(out);
    n += out.length;
  }
  const data = new Float32Array(n);
  let pos = 0;
  for (const a of buffers) {
    data.set(a, pos);
    pos += a.length;
  }
  return wav(data, rate);
}
export async function say(text, o, progress = () => {}) {
  return { files: [await speak(text, o, progress)] };
}
function compose(text, bpm) {
  const rng = random(text),
    rate = 24000,
    d = 60 / bpm / 2,
    s = new Float32Array(Math.ceil(rate * d * 68)),
    key = 43 + Math.floor(rng() * 9);
  const scale = /dark|rain|sad|night/i.test(text)
    ? [0, 3, 5, 7, 10, 12, 15]
    : [0, 2, 4, 7, 9, 12, 14];
  function note(t, n, len, amp, pan) {
    const f = 440 * 2 ** ((n - 69) / 12);
    for (let i = 0; i < rate * len; i++) {
      const u = i / rate,
        p = 6.283185 * f * u,
        env = Math.min(1, u * 140) * Math.exp((-4 * u) / len);
      const sample =
        amp *
        (Math.sin(p) +
          0.29 * Math.sin(2 * p + 0.3 * Math.sin(p * 3)) +
          0.12 * Math.sin(3 * p)) *
        env;
      const j = Math.floor(t * rate) + i;
      if (j < s.length) s[j] += sample;
      if (pan && j + Math.floor(rate * d * 1.5) < s.length)
        s[j + Math.floor(rate * d * 1.5)] += sample * 0.23;
    }
  }
  let seq = Array.from({ length: 16 }, () => Math.floor(rng() * scale.length));
  for (let j = 0; j < 64; j++) {
    if (j % 8 === 0)
      note(j * d, key + scale[Math.floor(rng() * 4)] - 12, d * 8, 0.32);
    if (rng() > 0.12)
      note(
        j * d,
        key +
          12 +
          scale[
            j % 16 === 15
              ? 0
              : rng() < 0.73
                ? seq[j % 16]
                : Math.floor(rng() * scale.length)
          ],
        d * 2.4,
        0.23,
        true,
      );
    if (j % 4 === 0)
      for (let i = 0; i < rate * 0.2; i++) {
        let t = i / rate;
        s[Math.floor(j * d * rate) + i] +=
          0.26 *
          Math.sin(6.28 * (50 * t + 2 * (1 - Math.exp(-33 * t)))) *
          Math.exp(-18 * t);
      }
  }
  return wav(s, rate);
}
async function decode(file, rate = 16000) {
  const ctx = new OfflineAudioContext(1, 1, rate);
  try {
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    const a = new Float32Array(decoded.length);
    for (let j = 0; j < decoded.numberOfChannels; j++) {
      const samples = decoded.getChannelData(j);
      for (let i = 0; i < a.length; i++)
        a[i] += samples[i] / decoded.numberOfChannels;
    }
    return a;
  } catch {
    throw Error(
      "No supported audio track. Use WAV, MP3 or WebM with Opus, or another format Chrome can decode.",
    );
  }
}
function voiceStats(data) {
  let sum = 0,
    peak = 0,
    offset = 0;
  for (let i = 0; i < data.length; i++) {
    sum += data[i] ** 2;
    if (Math.abs(data[i]) > peak) {
      peak = Math.abs(data[i]);
      offset = i;
    }
  }
  const from = Math.max(0, Math.min(offset - 600, data.length - 2200));
  let lag = 0,
    score = 0;
  for (let n = 40; n < 266; n++) {
    let a = 0,
      b = 0,
      c = 0;
    for (let j = from; j < Math.min(data.length - n, from + 1600); j++) {
      a += data[j] * data[j + n];
      b += data[j] ** 2;
      c += data[j + n] ** 2;
    }
    const corr = a / Math.sqrt(b * c);
    if (corr > score) {
      score = corr;
      lag = n;
    }
  }
  return (
    "Duration  " +
    (data.length / 16000).toFixed(2) +
    " seconds\nRMS level  " +
    (10 * Math.log10(Math.max(sum / data.length, 1e-12))).toFixed(1) +
    " dBFS\nEstimated pitch near peak  " +
    (score > 0.38 ? Math.round(16000 / lag) + " Hz" : "No stable pitch") +
    "\nPeak  " +
    (100 * peak).toFixed(1) +
    "%"
  );
}
export async function media(id, o, { progress, summary }) {
  if (id === 50) return { files: [compose(o.text, +o.tempo)] };
  if ([23, 24, 78].includes(id)) return say(o.text, o, progress);
  if (id === 25) {
    const facts = summary(o.text).split("\n").filter(Boolean).slice(0, 5);
    const lines = [
      "Welcome to the show. Today we are looking at " + facts[0],
      "What should we take away from that?",
      ...facts.slice(1),
      "Thanks for listening.",
    ];
    const clips = [];
    for (let i = 0; i < lines.length; i++)
      clips.push(
        await speak(lines[i], { voice: i % 2 ? "rms" : "slt" }, progress),
      );
    const arrays = await Promise.all(clips.map((c) => decode(c.blob))),
      full = new Float32Array(arrays.reduce((s, a) => s + a.length + 3200, 0));
    let pos = 0;
    arrays.forEach((a) => {
      full.set(a, pos);
      pos += a.length + 3200;
    });
    return {
      files: [wav(full, 16000)],
      text: lines
        .map((l, i) => (i % 2 ? "Sam" : "Alex") + "   " + l)
        .join("\n\n"),
    };
  }
  const audio = await decode(o.files[0], id === 120 ? 44100 : 16000);
  if (id === 120) return { files: [wav(audio, 44100)] };
  if (id === 77) return { text: voiceStats(audio) };
  if (audio.length > 16000 * 1800)
    throw Error("Choose a clip of 30 minutes or less.");
  if (!audio.some((n) => Math.abs(n) > 0.003))
    throw Error("This recording is silent.");
  const transcript = (await model("stt", audio, {}, progress)).trim();
  if (!transcript)
    throw Error("No speech was recognized. Try a clearer English recording.");
  const text = transcript.replace(/\[\d+:\d+\]\s*/g, "");
  if (id === 75)
    return {
      text: (await model(o.lang, text, {}, progress)) + "\n\n" + transcript,
    };
  return {
    text: [28, 31].includes(id)
      ? summary(text) + "\n\nTranscript\n" + transcript
      : transcript,
    files: [output("transcript.txt", transcript)],
  };
}
