import { model } from "./ai.js";
export function canvas(w, h) {
  if (w * h > 27000000 || w > 16384 || h > 16384 || w < 1 || h < 1)
    throw Error(
      "Image is too large. Resize the source first or choose a smaller output.",
    );
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}
export async function blob(
  c,
  name = "image.png",
  type = "image/png",
  quality = 0.94,
) {
  const out = await new Promise((r) => c.toBlob(r, type, quality));
  if (!out) throw Error("Unable to export this size. Try a smaller file.");
  return { blob: out, name };
}
export function resize(img, w, h, filter = "none") {
  const c = canvas(w, h),
    g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.filter = filter;
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
export async function loadImage(file) {
  const img = await createImageBitmap(file);
  const c = resize(img, img.width, img.height);
  img.close();
  return c;
}
export async function ocr(c) {
  const { default: lib } = await import("./vendor/tesseract.esm.min.js");
  const dir = new URL("./vendor/", import.meta.url).href;
  const worker = await lib.createWorker("eng", 1, {
    workerPath: dir + "worker.min.js",
    corePath: dir + "tesseract-core-simd-lstm.js",
    langPath: dir.slice(0, -1),
    gzip: false,
    workerBlobURL: false,
    cacheMethod: "none",
  });
  try {
    const factor = Math.min(2, 2200 / Math.max(c.width, c.height));
    const { data } = await worker.recognize(
      resize(
        c,
        c.width * factor,
        c.height * factor,
        "grayscale(1) contrast(1.25)",
      ),
    );
    return data.text.trim();
  } finally {
    await worker.terminate();
  }
}
function imageStats(c) {
  const d = resize(c, 110, 110)
    .getContext("2d")
    .getImageData(0, 0, 110, 110).data;
  let avg = 0,
    noise = 0,
    bins = {};
  for (let i = 0; i < d.length; i += 4) {
    const l = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    avg += l;
    noise += Math.abs(d[i] - d[i + 4] || 0);
    const hex =
      "#" +
      [d[i], d[i + 1], d[i + 2]]
        .map((v) =>
          Math.min(255, Math.round(v / 20) * 20)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    bins[hex] = (bins[hex] || 0) + 1;
  }
  return {
    colors: Object.keys(bins)
      .sort((a, b) => bins[b] - bins[a])
      .slice(0, 6),
    exposure: ["dark", "balanced", "bright"][Math.floor(avg / 12100 / 86)],
    noise: (noise / 12100).toFixed(1),
  };
}
async function cut(c, mode, progress) {
  const { width: w, height: h } = c,
    g = c.getContext("2d"),
    im = g.getImageData(0, 0, w, h),
    p = im.data;
  if (mode === "Portrait") {
    progress("Separating the portrait with MODNet…");
    const pixels = resize(c, 512, 512)
      .getContext("2d")
      .getImageData(0, 0, 512, 512).data;
    const m = await model("mask", pixels),
      small = canvas(512, 512),
      ctx = small.getContext("2d"),
      a = ctx.createImageData(512, 512);
    for (let i = 0; i < m.length; i++) a.data[4 * i + 3] = m[i] * 255;
    ctx.putImageData(a, 0, 0);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(small, 0, 0, w, h);
    g.globalCompositeOperation = "source-over";
  } else {
    const bg = p.slice(0, 3);
    for (let i = 0; i < p.length; i += 4)
      p[i + 3] *= Math.min(
        1,
        Math.max(
          0,
          (Math.hypot(p[i] - bg[0], p[i + 1] - bg[1], p[i + 2] - bg[2]) - 32) /
            40,
        ),
      );
    g.putImageData(im, 0, 0);
  }
  return c;
}
function region(c, o, id) {
  const { width: w, height: h } = c,
    g = c.getContext("2d"),
    a = g.getImageData(0, 0, w, h),
    p = a.data;
  let [x, y, u, v] = (o.region || [24, 33, 50, 35]).map((n, i) =>
    Math.round((n * (i % 2 ? h : w)) / 100),
  );
  let r = Math.min(w - 1, x + u),
    b = Math.min(h - 1, y + v);
  x = Math.max(1, x);
  y = Math.max(1, y);
  if (r <= x || b <= y) throw Error("Drag a larger selection over your image.");
  let tint = (o.color || "#555dee")
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
  for (let j = y; j < b; j++)
    for (let i = x; i < r; i++) {
      const k = 4 * (i + j * w),
        l = 0.3 * p[k] + 0.6 * p[k + 1] + 0.1 * p[k + 2],
        f = (i - x) / (r - x),
        s = (j - y) / (b - y);
      for (let z = 0; z < 3; z++) {
        const t = k + z;
        if (id === 83) p[t] = (tint[z] * l) / 145;
        else if (id === 86) p[t] = 0.35 * p[t] + 0.65 * l + 24;
        else {
          const hor =
              p[4 * (j * w + x - 1) + z] * (1 - f) + p[4 * (j * w + r) + z] * f,
            vert =
              p[4 * ((y - 1) * w + i) + z] * (1 - s) +
              p[4 * (b * w + i) + z] * s;
          const mix =
            id === 85
              ? 0.04
              : id === 62
                ? 0.68
                : Math.max(
                    0.05,
                    Math.min(
                      0.95,
                      (s * (1 - s) + 0.01) / (f * (1 - f) + s * (1 - s) + 0.02),
                    ),
                  );
          p[t] = hor * mix + vert * (1 - mix);
        }
      }
    }
  g.putImageData(a, 0, 0);
}
function edges(c, mode) {
  const { width: w, height: h } = c,
    g = c.getContext("2d"),
    a = g.getImageData(0, 0, w, h),
    p = a.data;
  const blur = resize(c, w, h, "blur(" + (mode === 64 ? 3 : 1.4) + "px)")
    .getContext("2d")
    .getImageData(0, 0, w, h).data;
  for (let i = 0; i < p.length; i += 4) {
    const edge =
      Math.abs(p[i] - blur[i]) +
      Math.abs(p[i + 1] - blur[i + 1]) +
      Math.abs(p[i + 2] - blur[i + 2]);
    for (let k = i; k < i + 3; k++)
      p[k] =
        mode === 99
          ? 255 - edge * 3
          : mode === 67
            ? edge > 71
              ? 28
              : Math.round(p[k] / 45) * 45
            : p[k] + (p[k] - blur[k]) * (mode === 64 ? 1.85 : 1.12);
  }
  g.putImageData(a, 0, 0);
  return c;
}
export async function photo(id, o, progress) {
  let c = await loadImage(o.files[0]);
  const w = c.width,
    h = c.height,
    g = c.getContext("2d"),
    fit = (d) => d / Math.max(w, h);
  if ([9, 18, 57, 82, 27].includes(id)) {
    progress("Reading the image with English OCR…");
    let text = await ocr(c);
    if (id === 27) {
      const a = imageStats(c);
      return {
        text:
          w +
          " × " +
          h +
          " px • " +
          (w > h ? "Landscape" : w < h ? "Portrait" : "Square") +
          " • " +
          a.exposure +
          " exposure.\nDominant colors  " +
          a.colors.join("  ") +
          "\n\n" +
          (text ? "Visible text\n" + text : "No clear printed words found."),
        colors: a.colors,
      };
    }
    if (!text)
      throw Error(
        "No readable English text. Try a sharper crop with more contrast.",
      );
    if (id === 82)
      return {
        text: (await model(o.lang, text, {}, progress)) + "\n\n" + text,
      };
    if ([18, 57].includes(id)) {
      const { solve } = await import("./mathwork.js");
      const s = text.split("\n")[0].replace(/(?<=\d)\s*x\s*(?=\d)/g, "*");
      try {
        return { text: "Read  " + s + "\n\n" + (await solve(s)) };
      } catch {
        return {
          text:
            "OCR result\n" +
            text +
            "\n\nCheck the expression, then paste it into Math solver.",
          warning: true,
        };
      }
    }
    return { text };
  }
  if (id === 109) {
    const { colors } = imageStats(c);
    return { colors, text: colors.join("\n") };
  }
  if (id === 59) {
    const a = imageStats(c),
      s = new TextDecoder().decode(
        await o.files[0].slice(0, 200000).arrayBuffer(),
      ),
      tag = s.match(
        /Stable Diffusion|Midjourney|DALL-E|ComfyUI|Adobe Firefly|C2PA/i,
      );
    return {
      text:
        "Dimensions  " +
        w +
        " × " +
        h +
        "\nSampled texture change  " +
        a.noise +
        " / 255\nMetadata marker  " +
        (tag?.[0] || "None found") +
        "\n\nThese clues cannot establish who made an image or whether AI was used.",
    };
  }
  if ([81, 84, 89, 93].includes(id)) await cut(c, o.cutout, progress);
  if ([62, 83, 85, 86, 87].includes(id)) region(c, o, id);
  else if ([63, 64, 67, 99].includes(id)) edges(c, id);
  else if (id === 65) c = resize(c, w * fit(1920), h * fit(1920));
  else if (id === 90) c = edges(resize(c, w * o.scale, h * o.scale), 63);
  else if (id === 91)
    c = edges(resize(c, w, h, "blur(.65px) contrast(1.15) saturate(1.18)"), 63);
  else if (id === 92) {
    const out = canvas(w * 1.4, h * 1.4),
      ctx = out.getContext("2d");
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        ctx.save();
        ctx.translate(
          0.2 * w + (i === 1 ? 2 * w : 0),
          0.2 * h + (j === 1 ? 2 * h : 0),
        );
        ctx.scale(i ? -1 : 1, j ? -1 : 1);
        ctx.drawImage(c, 0, 0);
        ctx.restore();
      }
    c = out;
  } else if (id === 93) {
    g.globalCompositeOperation = "destination-over";
    g.fillStyle = o.color;
    g.fillRect(0, 0, w, h);
  } else if (id === 84) {
    const d = Math.ceil(Math.min(w, h) * 0.025),
      out = canvas(w + 2 * d, h + 2 * d),
      ctx = out.getContext("2d");
    for (let i = 0; i < 36; i++)
      ctx.drawImage(
        c,
        d + d * Math.cos(i * 0.175),
        d + d * Math.sin(i * 0.175),
      );
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(c, d, d);
    c = out;
  } else if ([88, 89, 97].includes(id)) {
    const side = Math.min(w, h),
      sheet = id === 89,
      out = canvas(sheet ? 1200 : 1080, sheet ? 1800 : 1080),
      ctx = out.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.filter =
      id === 97
        ? "contrast(1.1) saturate(.8) brightness(1.08)"
        : "brightness(1.04)";
    for (let j = 0; j < (sheet ? 6 : 1); j++) {
      const x = sheet ? (j % 2) * 600 : 0,
        y = sheet ? Math.floor(j / 2) * 600 : 0,
        d = sheet ? 600 : 1080;
      ctx.drawImage(
        c,
        (w - side) / 2,
        (h - side) * 0.28,
        side,
        side,
        x,
        y,
        d,
        d,
      );
      if (sheet) {
        ctx.strokeStyle = "#bec3cd";
        ctx.strokeRect(x, y, d, d);
      }
    }
    c = out;
  } else if (id === 94)
    c =
      o.style === "Sketch"
        ? edges(c, 99)
        : o.style === "Cartoon"
          ? edges(c, 67)
          : resize(
              c,
              w,
              h,
              o.style === "Vintage"
                ? "sepia(.8) contrast(1.13)"
                : "saturate(1.7) blur(1px) contrast(1.15)",
            );
  else if (id === 80) {
    const ops = {
      bright: "brightness(1.22)",
      dark: "brightness(.8)",
      warm: "sepia(.35)",
      contrast: "contrast(1.25)",
      "gr[ae]y|black": "grayscale(1)",
      blur: "blur(3px)",
      vivid: "saturate(1.8)",
      invert: "invert(1)",
    };
    const filters = Object.entries(ops)
      .filter(([k]) => new RegExp(k, "i").test(o.text))
      .map(([, v]) => v);
    const turn = /rotate/i.test(o.text),
      flip = /flip/i.test(o.text);
    if (!filters.length && !turn && !flip)
      throw Error(
        "Try “brighten”, “warm”, “dark”, “contrast”, “grey”, “blur”, “vivid”, “invert”, “rotate” or “flip”.",
      );
    const out = canvas(turn ? h : w, turn ? w : h),
      ctx = out.getContext("2d");
    ctx.translate(out.width / 2, out.height / 2);
    if (turn) ctx.rotate(Math.PI / 2);
    if (flip) ctx.scale(-1, 1);
    ctx.filter = filters.join(" ") || "none";
    ctx.drawImage(c, -w / 2, -h / 2);
    c = out;
  } else if (id === 111)
    c = resize(c, +o.width, Math.max(1, (h * o.width) / w));
  let ext = id === 110 ? "webp" : id === 112 ? o.formatImage : "png";
  if (ext === "jpeg") {
    const ctx = c.getContext("2d");
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
  }
  const file = await blob(
    c,
    "airon." + ext,
    "image/" + ext,
    Number(o.quality || 94) / 100,
  );
  return {
    text:
      c.width +
      " × " +
      c.height +
      " px   •   " +
      (file.blob.size / 1024).toFixed(1) +
      " KB",
    files: [file],
  };
}
export function random(text) {
  let x = 2971215073;
  for (const ch of text) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
  return () => (x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296;
}
export async function artwork(id, o) {
  const files = [];
  for (let n = 0; n < (id === 96 ? 4 : 1); n++) {
    const rnd = random(o.text + "%" + n),
      s = id === 100 ? 3840 : 1440,
      [a, b] = o.ratio.split(":").map(Number),
      c = canvas((s * a) / Math.max(a, b), (s * b) / Math.max(a, b)),
      { width: w, height: h } = c,
      g = c.getContext("2d");
    let hue =
      Object.entries({
        blue: 220,
        red: 355,
        green: 150,
        purple: 265,
        violet: 275,
        lilac: 265,
        gold: 40,
        pink: 325,
        orange: 27,
        night: 240,
        mint: 165,
      }).find(([k]) => o.text.toLowerCase().includes(k))?.[1] ?? rnd() * 360;
    const color = (shift, l, alpha = 1) =>
      "hsl(" + (hue + shift) + " 79% " + l + "% / " + alpha + ")";
    let grad = g.createLinearGradient(0, 0, w * 0.15, h);
    grad.addColorStop(0, color(0, 24));
    grad.addColorStop(0.6, color(48, 78));
    grad.addColorStop(1, color(103, 84));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    if (id === 96) {
      g.fillStyle = "#fff2d9";
      g.beginPath();
      g.arc(
        w * (0.22 + rnd() * 0.57),
        h * (0.22 + rnd() * 0.27),
        w * 0.09,
        0,
        7,
      );
      g.fill();
      for (let l = 0; l < 8; l++) {
        const ph = rnd() * 10;
        g.fillStyle = color(l * 3, 69 - 8 * l);
        g.beginPath();
        for (let x = 0; x <= w; x++) {
          const t = x / w;
          g.lineTo(
            x,
            h *
              (0.47 +
                l * 0.067 +
                0.059 * Math.sin(t * 8 + ph) +
                0.026 * Math.sin(t * 18 + ph) +
                0.007 * Math.sin(t * 86 + ph)) +
              rnd() * 4,
          );
        }
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.fill();
      }
    } else if (id === 100) {
      const phase = rnd() * 7;
      for (let i = 0; i < 380; i++) {
        g.beginPath();
        g.strokeStyle = color(i * 0.25, 70 + 20 * Math.sin(i * 0.036), 0.5);
        g.lineWidth = 3;
        for (let x = 0; x <= w; x += 6)
          g.lineTo(
            x,
            h *
              (0.08 +
                i / 435 +
                0.24 *
                  Math.sin(phase + (x / w) * 5 + i * 0.011) *
                  Math.cos((x / w) * 3)),
          );
        g.stroke();
      }
    } else {
      for (let i = 0; i < 15; i++) {
        g.fillStyle = color(rnd() * 120, 45 + 45 * rnd(), 0.6);
        g.save();
        g.translate(rnd() * w, rnd() * h);
        g.rotate(rnd() * 3);
        g.beginPath();
        g.roundRect(-w * 0.2, -w * 0.12, w * 0.4, w * 0.24, rnd() * w * 0.12);
        g.fill();
        g.restore();
      }
      if (id === 98) {
        g.fillStyle = "#06031866";
        g.fillRect(0, 0, w, h);
        let lines = o.text.match(/.{1,15}(?:\s|$)|.{1,15}/g).slice(0, 6);
        g.fillStyle = "white";
        g.font = "900 " + Math.min(w * 0.105, h * 0.14) + "px Manrope, AiRonDeva, sans-serif";
        lines.forEach((line, i) =>
          g.fillText(
            line.toUpperCase(),
            0.068 * w,
            h * (0.89 - 0.14 * (lines.length - 1 - i)),
            0.85 * w,
          ),
        );
      }
    }
    files.push(await blob(c, "design-" + (n + 1) + ".png"));
  }
  return { files };
}
