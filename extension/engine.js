import { arithmetic, snippet, reviewCode, verse } from "./skills.js";
import { model } from "./ai.js";
import { catalog } from "./catalog.js";
import { canvas, blob, artwork, photo, random } from "./visual.js";
import { maths } from "./mathwork.js";
import { media, say } from "./media.js";
import { documents, wordFile, output, printPDF } from "./documents.js";
const clean = (s) => s.replace(/\s+/g, " ").trim();
const words = (s) =>
  s.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) || [];
const split = (s) =>
  s
    .split(/\n+|(?<=[.!?。])\s+/)
    .map(clean)
    .filter(Boolean);
function counts(list) {
  const m = new Map();
  for (const w of list) m.set(w, (m.get(w) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}
const keys = (s) =>
  counts(
    words(s).filter(
      (w) =>
        w.length > 3 &&
        !/^(this|have|that|from|into|they|with|would|will|your|about|their|then|each|when|were|only|some|than|also|what|more|been|which|there|these|where|most|through|does)$/.test(
          w,
        ),
    ),
  );
function summary(text) {
  const lines = [...new Set(split(text))],
    rank = new Map(keys(text).slice(0, 28));
  if (!lines.length) throw Error("No readable sentences found.");
  return lines
    .map((line, i) => ({
      i,
      line,
      score:
        words(line).reduce((v, w) => v + (rank.get(w) || 0), 0) /
          Math.sqrt(line.length) +
        (i === 0 ? 3 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(7, Math.max(2, Math.ceil(lines.length * 0.32))))
    .sort((a, b) => a.i - b.i)
    .map((r) => r.line)
    .join("\n");
}
function captions(id, s) {
  if (/^https?:\/\//i.test(s.trim()))
    throw Error(
      "A link needs a network connection. Paste the displayed transcript or import SRT, VTT or TXT.",
    );
  const clock = (t) =>
    t.split(":").reduce((n, v) => n * 60 + Number(v.replace(",", ".")), 0);
  const stamp = (n) => {
    const ms = Math.round(n * 1000);
    return (
      [
        Math.floor(ms / 3600000),
        Math.floor(ms / 60000) % 60,
        Math.floor(ms / 1000) % 60,
      ]
        .map((n) => String(n).padStart(2, "0"))
        .join(":") +
      "," +
      String(ms % 1000).padStart(3, "0")
    );
  };
  let rows = [],
    cur;
  for (const line of s.replaceAll("\r", "").split("\n").map(clean)) {
    if (!line || /^(WEBVTT|Kind:|Language:|NOTE\b|\d+$)/i.test(line)) continue;
    let m = line.match(
      /^\[?((?:\d+:)?\d{1,3}:\d\d(?:[,.]\d+)?)\]?\s*(?:-->\s*((?:\d+:)?\d{1,3}:\d\d(?:[,.]\d+)?))?\s*(.*)$/,
    );
    if (m) {
      cur = {
        t: clock(m[1]),
        end: m[2] ? clock(m[2]) : null,
        text: m[2] ? "" : m[3],
      };
      rows.push(cur);
    } else if (cur) cur.text += " " + line;
    else rows.push({ t: rows.length * 4, text: line });
  }
  rows = rows.filter((r) => r.text.trim());
  if (!rows.length) throw Error("No caption text found.");
  const joined = rows.map((r) => clean(r.text.replace(/<[^>]+>/g, "")));
  const text = rows
    .map((r, i) => "[" + stamp(r.t).slice(0, 8) + "] " + joined[i])
    .join("\n");
  if (id === 21) {
    const srt = rows
      .map(
        (r, i) =>
          i +
          1 +
          "\n" +
          stamp(r.t) +
          " --> " +
          stamp(r.end ?? (rows[i + 1]?.t > r.t ? rows[i + 1].t : r.t + 4)) +
          "\n" +
          joined[i],
      )
      .join("\n\n");
    return { text: srt, files: [output("subtitles.srt", srt)] };
  }
  return {
    text:
      id === 2
        ? summary(joined.join("\n"))
        : id === 8
          ? joined.join(" ")
          : text,
    files: id === 22 ? [output("transcript.txt", text)] : [],
  };
}
function cards(s) {
  return split(s)
    .slice(0, 32)
    .map((line) => {
      const parts = line.split(/\s*(?:\||:| — | = )\s*/);
      if (parts.length >= 2 && parts[1])
        return { q: parts[0], a: parts.slice(1).join(" ") };
      const term = keys(line)[0]?.[0] || words(line)[0];
      if (!term) return null;
      return { q: line.replace(new RegExp(term, "ig"), "_____"), a: term };
    })
    .filter(Boolean);
}
async function study(id, text) {
  const pairs = cards(text);
  if (!pairs.length)
    throw Error("Enter some notes or term and definition pairs.");
  const answer = pairs
    .map(({ q, a }, i) => i + 1 + ". " + q + "\nAnswer   " + a)
    .join("\n\n");
  if (id === 56) {
    const s =
      pairs
        .map(
          ({ q }, i) => i + 1 + ". " + q + "\n______________________________\n",
        )
        .join("\n") +
      "\nAnswer key\n" +
      pairs.map(({ a }, i) => i + 1 + ". " + a).join("\n");
    return {
      text: s,
      files: [await printPDF("Practice worksheet", s, "worksheet.pdf")],
    };
  }
  return { text: answer, cards: [46, 55].includes(id) ? pairs : null };
}
async function diagram(id, text) {
  let steps = text
    .split(/\n+|\s*->\s*|→|,|;/)
    .map(clean)
    .filter(Boolean);
  if (steps.length === 1)
    steps = [
      steps[0],
      ...keys(text)
        .slice(0, 5)
        .map((x) => x[0]),
    ];
  if (steps.length < 2) throw Error("Enter one step or topic per line.");
  const mind = id === 45,
    wide = id === 48;
  steps = steps.slice(0, mind ? 9 : 20);
  const c = canvas(
      1400,
      mind ? 980 : 160 + Math.ceil(steps.length / (wide ? 2 : 1)) * 153,
    ),
    g = c.getContext("2d");
  g.fillStyle = "#f5f5ff";
  g.fillRect(0, 0, c.width, c.height);
  const points = steps.map((s, i) => {
    let angle = (2 * Math.PI * (i - 1)) / (steps.length - 1);
    return mind
      ? i
        ? [700 + 475 * Math.cos(angle), 490 + 365 * Math.sin(angle)]
        : [700, 490]
      : [
          wide ? 380 + 640 * (i % 2) : 700,
          115 + Math.floor(i / (wide ? 2 : 1)) * 153,
        ];
  });
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[mind ? 0 : i - 1],
      [a, b] = points[i];
    g.strokeStyle = "#9390ce";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.stroke();
    if (!mind && !wide) {
      g.beginPath();
      g.moveTo(a - 10, b - 60);
      g.lineTo(a, b - 46);
      g.lineTo(a + 10, b - 60);
      g.stroke();
    }
  }
  points.forEach(([x, y], i) => {
    const w = mind ? 362 : wide ? 500 : 870;
    g.fillStyle = i ? "white" : "#6553e9";
    g.beginPath();
    g.roundRect(x - w / 2, y - 44, w, 88, 22);
    g.fill();
    g.strokeStyle = "#c9c8ee";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = i ? "#222142" : "white";
    g.font = "bold 26px Manrope, AiRonDeva, sans-serif";
    g.textAlign = "center";
    g.fillText(steps[i], x, y + 9, w - 42);
  });
  return { files: [await blob(c, "diagram.png")], text: steps.join(" → ") };
}
function writingStats(id, s) {
  const w = words(s),
    sent = split(s),
    n = w.length,
    v = new Set(w).size,
    mean = n / Math.max(1, sent.length);
  if (!n) throw Error("Add some words to analyze.");
  if (id === 101)
    return (
      n +
      " words\n" +
      Array.from(s).length +
      " characters\n" +
      sent.length +
      " sentences\n" +
      Math.ceil(n / 220) +
      " min reading time"
    );
  if (id === 17) {
    const grams = counts(w.slice(2).map((_, i) => w.slice(i, i + 3).join(" ")))
      .filter(([, n]) => n > 1)
      .slice(0, 12);
    return (
      "Repeated three-word phrases\n" +
      (grams.map(([x, n]) => n + " × " + x).join("\n") || "None") +
      "\n\nTransitions  " +
      (
        s.match(
          /\b(moreover|furthermore|in conclusion|additionally|delve|overall|therefore)\b/gi,
        ) || []
      ).length +
      "\nPatterns alone cannot establish authorship."
    );
  }
  const diversity = Math.round((100 * v) / n);
  if (id === 73) {
    const checks = [
      [n >= 200, "Develop the argument with additional examples."],
      [
        s.split(/\n\s*\n/).length >= 3,
        "Separate the introduction, body and conclusion.",
      ],
      [mean > 6 && mean < 26, "Review the length of each sentence."],
      [
        /\b(because|therefore|however|while|although)\b/i.test(s),
        "Show how claims follow from evidence.",
      ],
      [
        /\d{4}|for example|according to|for instance/i.test(s),
        "Give an example or cite a source.",
      ],
    ];
    return (
      "Structure checklist   " +
      checks.filter(([ok]) => ok).length +
      " / 5\n" +
      n +
      " words • " +
      mean.toFixed(1) +
      " words per sentence\n\n" +
      (checks
        .filter(([ok]) => !ok)
        .map(([, v]) => "• " + v)
        .join("\n") || "All five structure checks passed.") +
      "\n\nThis checklist does not verify facts or assess academic merit."
    );
  }
  return (
    n +
    " words   •   " +
    diversity +
    "% distinct vocabulary\nAverage sentence   " +
    mean.toFixed(1) +
    " words\nSentence length deviation   " +
    Math.sqrt(
      sent.reduce((s, l) => s + (words(l).length - mean) ** 2, 0) / sent.length,
    ).toFixed(1) +
    " words\n\nFrequent terms\n" +
    keys(s)
      .slice(0, 6)
      .map(([word, n]) => word + "   " + n)
      .join("\n") +
    "\n\nNo reliable AI or human verdict can be inferred from this sample."
  );
}
function citation(o) {
  const a = o.text.split("\n").map((s) => s.trim());
  let [title, author, year, url, site] = a;
  if (!title) throw Error("Add a title.");
  author = (author || "").replace(/\.$/, "");
  year = year || "n.d.";
  site = site || "";
  url = url || "";
  if (o.format === "BibTeX")
    return (
      "@misc{reference,\n  title={" +
      title +
      "},\n  author={" +
      (author || "") +
      "},\n  year={" +
      year +
      "},\n  url={" +
      url +
      "}\n}"
    );
  if (o.format === "MLA")
    return (
      (author ? author + ". " : "") +
      "“" +
      title +
      ".” " +
      [site, year, url].filter(Boolean).join(", ") +
      "."
    );
  if (o.format === "Chicago")
    return (
      (author ? author + ". " : "") +
      "“" +
      title +
      ".” " +
      [site, year, url].filter(Boolean).join(". ") +
      "."
    );
  return [
    (author || title) + ".",
    "(" + year + ").",
    author ? title + "." : "",
    site ? site + "." : "",
    url,
  ]
    .filter(Boolean)
    .join(" ");
}
async function utilities(id, o) {
  const s = o.text,
    decode = o.direction === "Decode";
  switch (id) {
    case 101:
      return { text: writingStats(id, s) };
    case 102:
      return { text: summary(s) };
    case 103:
      return {
        text: [
          s.toUpperCase(),
          s.toLowerCase(),
          s.toLowerCase().replace(/(^|\s)\p{L}/gu, (a) => a.toUpperCase()),
          s
            .toLowerCase()
            .replace(/(^|[.!?]\s+)\p{L}/gu, (a) => a.toUpperCase()),
          words(s).join("-"),
        ][Number(o.casing)],
      };
    case 104:
      return {
        text: [...new Set(s.split("\n").map(clean).filter(Boolean))].join("\n"),
      };
    case 105: {
      let v = JSON.parse(s);
      return {
        text: JSON.stringify(v, null, 2),
        files: [output("compact.json", JSON.stringify(v), "application/json")],
      };
    }
    case 106: {
      const qr = (await import("./vendor/qrcode.js")).default;
      return {
        files: [
          await blob(
            await qr.toCanvas(s, { width: 640, margin: 4 }),
            "code.png",
          ),
        ],
      };
    }
    case 107:
      return { text: decode ? decodeURIComponent(s) : encodeURIComponent(s) };
    case 108:
      return {
        text: decode
          ? new TextDecoder("utf-8", { fatal: true }).decode(
              Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
            )
          : btoa(
              Array.from(new TextEncoder().encode(s), (v) =>
                String.fromCharCode(v),
              ).join(""),
            ),
      };
    case 113:
    case 114: {
      const csv = (await import("./vendor/csv.js")).default;
      if (id === 113) {
        const a = csv.parse(s, { header: true, skipEmptyLines: true });
        if (a.errors.length) throw Error(a.errors[0].message);
        const text = JSON.stringify(a.data, null, 2);
        return {
          text,
          files: [output("table.json", text, "application/json")],
        };
      }
      const a = JSON.parse(s);
      if (
        !Array.isArray(a) ||
        !a.length ||
        !a.every((v) => v && typeof v === "object" && !Array.isArray(v))
      )
        throw Error("Enter a JSON array of objects.");
      const text = csv.unparse(a, { escapeFormulae: true });
      return { text, files: [output("table.csv", text, "text/csv")] };
    }
    case 116: {
      const a = s.split("\n"),
        b = o.other.split("\n");
      return {
        text:
          Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
            a[i] === b[i]
              ? null
              : "Line " +
                (i + 1) +
                "\n− " +
                (a[i] ?? "") +
                "\n+ " +
                (b[i] ?? ""),
          )
            .filter(Boolean)
            .join("\n\n") || "The texts match.",
      };
    }
    case 117: {
      const a = s
        .split("\n")
        .map(clean)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return {
        text: (o.order === "Ascending" ? a : a.reverse())
          .map((s, i) => i + 1 + ". " + s)
          .join("\n"),
      };
    }
    case 118: {
      const { marked } = await import("./vendor/marked.js"),
        { default: purify } = await import("./vendor/purify.js");
      const html = purify.sanitize(marked.parse(s), {
        ALLOWED_TAGS: [
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
          "p",
          "em",
          "strong",
          "del",
          "ul",
          "ol",
          "li",
          "pre",
          "code",
          "blockquote",
          "hr",
          "br",
          "table",
          "thead",
          "tr",
          "th",
          "td",
          "tbody",
        ],
        ALLOWED_ATTR: [],
      });
      return {
        html,
        files: [
          output(
            "preview.html",
            "<!doctype html><meta charset=utf-8><title>Notes</title>" + html,
            "text/html",
          ),
        ],
      };
    }
    case 119: {
      const date = /^-?\d+$/.test(s)
        ? new Date(+s * (s.length > 11 ? 1 : 1000))
        : new Date(s);
      if (!Number.isFinite(+date))
        throw Error("Enter Unix seconds, milliseconds or a date.");
      return {
        text:
          "Local   " +
          date.toLocaleString() +
          "\nUTC   " +
          date.toISOString() +
          "\nUnix seconds   " +
          Math.floor(+date / 1000) +
          "\nMilliseconds   " +
          +date,
      };
    }
    default:
      throw Error("This utility needs a different input.");
  }
}
const prompts = {
  4: "Rewrite this paragraph in natural plain English. Keep its meaning. Return only the rewrite.",
  11: "Give a hint and then show a short worked example for this homework problem.",
  16: "Answer the question directly.",
  30: "Summarize the book named below in a short paragraph. If unsure, ask for an excerpt.",
  38: "Reason carefully. Break this problem into steps and give the result.",
  39: "Review this code and describe one problem and how to fix it.",
  40: "Compare the options below. List pros and cons and give a recommendation.",
  41: "Answer in a single sentence.",
  42: "Suggest three distinct creative ideas for the following brief.",
  43: "Write a short research plan. Suggest questions without inventing sources.",
  44: "Edit this copy for grammar and clarity. Give the edited text.",
  49: "Write an original short story with a clear ending about this subject.",
  51: "Write original rap lyrics with two verses and a repeating hook about this topic.",
  53: "Answer the question clearly and give a concrete example.",
  61: "Write a visual design brief. Include a palette, composition and typography.",
  68: "Write a short working code example for this task.",
  69: "Write a concise professional email with a subject, greeting and sign-off.",
  70: "Write a short blog post with a title and practical advice.",
  71: "Draft an introduction, argument and conclusion. Do not invent sources.",
  95: "Offer constructive criticism. Identify strengths and specific ways to improve.",
};
export async function run(id, o, progress = () => {}) {
  if ([45, 47, 48, 58, 74, 98].includes(id)) {
    await document.fonts.load("24px Manrope");
    if (/[\u0900-\u097f]/.test(o.text || ""))
      await document.fonts.load("24px AiRonDeva", "अ");
  }
  const t = catalog[id - 1],
    s = String(o.text || "").trim();
  if (!t) throw Error("Select a tool.");
  if (t.fields.startsWith("captions") && o.files?.length)
    o.text = await o.files[0].text();
  if (
    /^(image|audio|video|pdf|pptx|docx|xlsx|mic)/.test(t.fields) &&
    !o.files?.length
  )
    throw Error("Choose a file or record something first.");
  if (
    /^(text|prompt|equation|outline|notes|time|citation|json|csv|chem|graph|resume)/.test(
      t.fields,
    ) &&
    !s
  )
    throw Error("Enter some text to continue.");
  if (o.files?.some((f) => !f.size)) throw Error("Choose a non-empty file.");
  const ask = (
    prompt,
    role = "You are a helpful assistant. Write clear, concise English.",
  ) => model("chat", prompt.slice(0, 3000), { role, max: 250 }, progress);
  const helpers = {
    ask,
    progress,
    summary,
    say: (text, opts) => say(text, opts, progress),
  };
  if (t.fields.startsWith("captions")) return captions(id, o.text || "");
  if ([66, 96, 98, 100].includes(id)) return artwork(id, o);
  if (t.fields.startsWith("image") && id !== 36) return photo(id, o, progress);
  if ([10, 19, 20, 58, 74].includes(id)) return maths(id, o);
  if (t.cat === "docs") return documents(id, o, helpers);
  if (t.cat === "media" || id === 120) return media(id, o, helpers);
  if (id === 115) return { text: await model(o.lang, s, {}, progress) };
  if (id > 100) return utilities(id, o);
  if ([45, 47, 48].includes(id)) return diagram(id, s);
  if ([46, 54, 55, 56].includes(id)) return study(id, s);
  if ([3, 17, 73].includes(id)) return { text: writingStats(id, s) };
  if (id === 72) return { text: citation(o) };
  if (id === 52)
    return {
      text:
        "Key ideas\n" +
        summary(s)
          .split("\n")
          .map((l) => "• " + l)
          .join("\n") +
        "\n\nTerms to review\n" +
        keys(s)
          .slice(0, 9)
          .map(([w]) => w)
          .join(", "),
    };
  if (id === 30 && s.split(/\s+/).length > 12) return { text: summary(s) };
  if ([11, 16, 38, 41, 53].includes(id) && arithmetic(s))
    return maths(10, { text: arithmetic(s) });
  if (id === 51) return { text: verse(s, random) };
  if (id === 68 && snippet(s)) return { text: snippet(s) };
  if (id === 39 && reviewCode(s)) return { text: reviewCode(s) };
  if (id === 44 || id === 4) {
    const changes = [
      [/\bin order to\b/gi, "to"],
      [/\bdue to the fact that\b/gi, "because"],
      [/\butilize\b/gi, "use"],
      [/\bin the event that\b/gi, "if"],
      [/\bat this point in time\b/gi, "now"],
      [/\bprior to\b/gi, "before"],
      [/\bin regards to\b/gi, "about"],
      [/\bvery unique\b/gi, "unique"],
      [/\bhas been completed by\b/gi, "was completed by"],
      [/\b(\w+) +\1\b/gi, "$1"],
      [/\b(teh)\b/gi, "the"],
      [/\s+([.,?!])/g, "$1"],
      [/ {2,}/g, " "],
      [/\b(he|she|it) (are|am)\b/gi, "$1 is"],
      [/\b(they|we|you) is\b/gi, "$1 are"],
    ];
    const polished = changes
      .reduce((v, [find, put]) => v.replace(find, put), s)
      .replace(/(^|[.!?]\s+)([a-z])/g, (v) => v.toUpperCase());
    if (polished !== s) return { text: polished };
  }
  if (id === 95 || id === 61) {
    const terms = keys(s)
      .slice(0, 5)
      .map(([w]) => w);
    if (id === 95) {
      const points = [
        "The leading idea is “" + split(s)[0].slice(0, 110) + "”.",
      ];
      if (!/audience|people|customer|students|users/i.test(s))
        points.push("Define your audience. Who needs this, and why?");
      if (!/\d/.test(s))
        points.push(
          "Include a measurable goal or deadline so the reader knows what success looks like.",
        );
      if (words(s).length < 25)
        points.push(
          "The brief is short. Add a concrete example and name one constraint.",
        );
      if (
        !/join|visit|register|contact|download|sign up|subscribe|reply/i.test(s)
      )
        points.push("End with one clear action for the reader.");
      return { text: points.join("\n\n") };
    }
    const colors = /blue|ocean|cool/i.test(s)
      ? ["#081c44", "#427bff", "#eff7ff"]
      : /sun|warm|orange|red/i.test(s)
        ? ["#361930", "#fc7944", "#ffeaca"]
        : ["#251b45", "#8565ea", "#dcf4dc"];
    return {
      text:
        "Design brief\n" +
        s +
        "\n\nHierarchy\nLead with “" +
        (terms[0] || s.slice(0, 36)) +
        "”. Give the subject the central two-thirds of the canvas. Reserve a quiet margin for a single action and supporting details.\n\nTypography\nSpace Grotesk Bold for the heading and Manrope Regular for labels. Keep the title three times the body size.\n\nPalette\n" +
        colors.join("  "),
      colors,
    };
  }
  if (prompts[id]) {
    if (s.length > 2600)
      throw Error(
        "Shorten this prompt to 2,600 characters for the bundled model.",
      );
    const text = await ask(prompts[id] + "\n\n" + s);
    if (!text)
      throw Error(
        "The model returned an empty response. Try a shorter English prompt.",
      );
    const files = [];
    if ([49, 70].includes(id))
      files.push(await printPDF(s.slice(0, 45), text, "draft.pdf"));
    if (id === 71) files.push(await wordFile(s + "\n\n" + text));
    return { text, files, ai: true };
  }
  throw Error("This tool is not registered.");
}
