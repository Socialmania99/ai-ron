import { canvas, blob, loadImage } from "./visual.js";
import { model } from "./ai.js";
import { zipSync, unzipSync, strFromU8 } from "./vendor/zip.js";
export const output = (name, bytes, type = "text/plain;charset=utf-8") => ({
  name,
  blob: new Blob([bytes], { type }),
});
async function writer() {
  const { PDFDocument } = (await import("./vendor/pdf-lib.js")).default;
  return PDFDocument.create();
}
export async function printPDF(title, body, name = "airon.pdf") {
  const doc = await writer(),
    font = await doc.embedFont("Helvetica"),
    bold = await doc.embedFont("Helvetica-Bold");
  const ascii =
    /^[\x09\x0a\x0d\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018-\u201d\u2022\u2026]*$/.test(
      title + body,
    );
  if (!ascii) {
    // Canvas needs the font to be ready before it rasterizes the PDF page.
    await document.fonts.load("24px Manrope");
    if (/[\u0900-\u097f]/.test(title + body))
      await document.fonts.load("24px AiRonDeva", "अ");
  }
  const c = canvas(1190, 1684),
    g = c.getContext("2d");
  let y = 0,
    page;
  async function start() {
    if (page && !ascii) await flush();
    page = doc.addPage([595, 842]);
    y = 739;
    if (ascii) {
      page.drawText(title.slice(0, 44), {
        x: 45,
        y: 778,
        font: bold,
        size: 20,
      });
      page.drawText(String(doc.getPageCount()), {
        x: 530,
        y: 30,
        font,
        size: 10,
      });
    } else {
      g.fillStyle = "white";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#161932";
      g.font = "bold 40px Manrope, AiRonDeva, sans-serif";
      g.fillText(title, 90, 120, 1010);
      g.font = "24px Manrope, AiRonDeva, sans-serif";
    }
  }
  async function flush() {
    const img = await doc.embedPng(await (await blob(c)).blob.arrayBuffer());
    page.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
  }
  await start();
  for (let paragraph of body
    .replaceAll("\t", "    ")
    .replaceAll("\r", "")
    .split("\n")) {
    let line = "";
    const place = async (l) => {
      if (y < 54) await start();
      if (ascii) page.drawText(l, { x: 45, y, size: 11, font });
      else g.fillText(l, 90, 2 * (842 - y), 1010);
      y -= 17;
    };
    for (const word of paragraph.match(/\S{1,55}\s*|\s+/gu) || []) {
      const full = line + word;
      if (
        line &&
        (ascii
          ? font.widthOfTextAtSize(full, 11)
          : g.measureText(full).width / 2) > 505
      ) {
        await place(line);
        line = word;
      } else line = full;
    }
    await place(line);
  }
  if (!ascii) await flush();
  return output(name, await doc.save(), "application/pdf");
}
async function getPDF(file) {
  const pdf = await import("./vendor/pdf.min.mjs");
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    "./vendor/pdf.worker.min.mjs",
    import.meta.url,
  ).href;
  return pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    useWorkerFetch: false,
    standardFontDataUrl: new URL("./vendor/standard_fonts/", import.meta.url)
      .href,
    useSystemFonts: true,
  }).promise;
}
async function parsePDF(file, render, progress) {
  const pdf = await getPDF(file),
    pages = [],
    pngs = {},
    table = [];
  try {
    if (pdf.numPages > 200 && render)
      throw Error("Export up to 200 pages to images per file.");
    for (let i = 1; i <= pdf.numPages; i++) {
      progress("Reading page " + i + " of " + pdf.numPages);
      const page = await pdf.getPage(i);
      if (render) {
        const viewport = page.getViewport({ scale: 1.6 }),
          c = canvas(viewport.width, viewport.height);
        await page.render({ canvasContext: c.getContext("2d"), viewport })
          .promise;
        pngs["page-" + String(i).padStart(3, "0") + ".png"] = new Uint8Array(
          await (await blob(c)).blob.arrayBuffer(),
        );
      } else {
        const raw = await page.getTextContent(),
          rows = [];
        for (const item of raw.items) {
          if (!item.str?.trim()) continue;
          let [, , , , x, y] = item.transform,
            row = rows.find((r) => Math.abs(r.y - y) < 3);
          if (!row) {
            row = { y, items: [] };
            rows.push(row);
          }
          row.items.push({ x, end: x + item.width, text: item.str.trim() });
        }
        const lines = [];
        for (const r of rows.sort((a, b) => b.y - a.y)) {
          const cells = [];
          let end = -100;
          for (const item of r.items.sort((a, b) => a.x - b.x)) {
            if (item.x - end > 11 || !cells.length) cells.push(item.text);
            else cells[cells.length - 1] += " " + item.text;
            end = item.end;
          }
          lines.push(cells.join("   "));
          table.push([i, ...cells]);
        }
        pages.push(lines.join("\n"));
      }
      page.cleanup();
    }
  } finally {
    await pdf.destroy();
  }
  if (!render && !pages.join("").trim())
    throw Error(
      "There is no selectable text here. Use PDF to PNG, then Image to text on a scanned page.",
    );
  return { pages, pngs, table };
}
export async function wordFile(text) {
  const { Document, Packer, Paragraph, HeadingLevel } =
    await import("./vendor/docx.js");
  const doc = new Document({
    sections: [
      {
        children: text
          .split("\n")
          .map(
            (s, i) =>
              new Paragraph({
                text: s,
                heading: i ? undefined : HeadingLevel.TITLE,
                spacing: { after: 160 },
              }),
          ),
      },
    ],
  });
  return { name: "draft.docx", blob: await Packer.toBlob(doc) };
}
function officeText(buffer, slides) {
  let total = 0;
  const files = unzipSync(new Uint8Array(buffer), {
    filter: (entry) => {
      const use = slides
        ? /^ppt\/slides\/slide\d+\.xml$/.test(entry.name)
        : entry.name === "word/document.xml";
      if (use && (total += entry.originalSize) > 25000000)
        throw Error("This file contains too much text to process safely.");
      return use;
    },
  });
  const result = Object.keys(files)
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((k) => {
      const doc = new DOMParser().parseFromString(
        strFromU8(files[k]),
        "application/xml",
      );
      return [...doc.getElementsByTagNameNS("*", "p")]
        .map((p) =>
          [...p.getElementsByTagNameNS("*", "t")]
            .map((t) => t.textContent)
            .join(""),
        )
        .join("\n");
    })
    .join("\n\n");
  if (!result.trim()) throw Error("No editable text found in this document.");
  return result;
}
async function slideDeck(id, o, ask) {
  const { default: Presentation } = await import("./vendor/pptxgenjs.js"),
    ppt = new Presentation();
  ppt.layout = "LAYOUT_WIDE";
  ppt.author = "AiRon";
  let lines = o.text
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    title = lines.shift();
  if (!lines.length && id !== 15) {
    const generated = await ask(
      "Create a presentation about " +
        title +
        ". Write four concise sentences with useful facts, one per line.",
    );
    lines = generated.split(/\n+|(?<=[.!?])\s+/).filter(Boolean);
  }
  if (!lines.length && id === 15)
    throw Error("Add one line per slide below the deck title.");
  lines.unshift(title);
  lines.slice(0, 32).forEach((line, i) => {
    const slide = ppt.addSlide(),
      dark = id === 60 || i === 0,
      ink = dark ? "FFFFFF" : "181731",
      accent = id === 60 ? "51DABC" : "A49BFF";
    slide.background = { color: dark ? "161633" : "F5F5FF" };
    const [heading, ...body] = line.split("|");
    slide.addShape(ppt.ShapeType.ellipse, {
      x: 10.65,
      y: -0.9,
      w: 4,
      h: 4,
      fill: { color: accent, transparency: 14 },
      line: { transparency: 100 },
    });
    slide.addShape(ppt.ShapeType.ellipse, {
      x: 11.45,
      y: 0.1,
      w: 1.9,
      h: 1.9,
      fill: { color: "5952DB" },
      line: { transparency: 100 },
    });
    slide.addText(i ? title.slice(0, 66) : "01   /   PRESENTATION", {
      x: 0.8,
      y: 0.6,
      w: 9,
      h: 0.5,
      fontSize: 15,
      bold: true,
      color: dark ? accent : "6255DE",
    });
    slide.addText(heading, {
      x: 0.8,
      y: 1.65,
      w: 9.7,
      h: 2.7,
      fontSize: i ? 38 : 48,
      bold: true,
      color: ink,
      fit: "shrink",
    });
    if (body.length)
      slide.addText(body.join("\n"), {
        x: 0.8,
        y: 4.6,
        w: 10.4,
        h: 1.65,
        fontSize: 22,
        color: ink,
        fit: "shrink",
      });
    slide.addText(String(i + 1).padStart(2, "0"), {
      x: 11.6,
      y: 6.5,
      w: 1,
      h: 0.5,
      color: ink,
      fontSize: 15,
    });
  });
  return {
    files: [
      {
        name: "presentation.pptx",
        blob: await ppt.write({ outputType: "blob", compression: true }),
      },
    ],
    text:
      Math.min(lines.length, 32) +
      " editable slides" +
      (lines.length > 32 ? " • First 32 lines used" : ""),
  };
}
export async function documents(id, o, { progress, ask, summary, say }) {
  const f = o.files?.[0];
  if ([14, 15, 60].includes(id)) return slideDeck(id, o, ask);
  if (id === 79) {
    let [title, ...body] = o.text.split("\n");
    return { files: [await printPDF(title, body.join("\n"), "resume.pdf")] };
  }
  if (id === 29 || id === 35) {
    const s = officeText(await f.arrayBuffer(), id === 29);
    return id === 29
      ? { text: summary(s) }
      : {
          files: [
            await printPDF(f.name.replace(/\.docx$/i, ""), s, "document.pdf"),
          ],
        };
  }
  if (id === 36) {
    const doc = await writer();
    for (const file of o.files) {
      const c = await loadImage(file),
        img = await doc.embedPng(await (await blob(c)).blob.arrayBuffer()),
        w = c.width,
        h = c.height,
        scale = 800 / Math.max(w, h);
      doc
        .addPage([w * scale, h * scale])
        .drawImage(img, { x: 0, y: 0, width: w * scale, height: h * scale });
    }
    return {
      files: [output("images.pdf", await doc.save(), "application/pdf")],
    };
  }
  if (id === 37 || id === 34) await import("./vendor/excel.js");
  if (id === 37) {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await f.arrayBuffer());
    let text = "";
    book.eachSheet((s) => {
      text += s.name + "\n";
      s.eachRow((r) => {
        const line = [];
        r.eachCell({ includeEmpty: true }, (c) => line.push(c.text));
        text += line.join("  |  ") + "\n";
      });
      text += "\n";
    });
    return {
      files: [
        await printPDF(f.name.replace(/\.xlsx$/i, ""), text, "workbook.pdf"),
      ],
    };
  }
  const { pages, pngs, table } = await parsePDF(f, id === 33, progress),
    text = pages.join("\n\n");
  if (id === 33)
    return {
      files: [
        output("pages.zip", zipSync(pngs, { level: 0 }), "application/zip"),
      ],
    };
  if (id === 34) {
    const book = new ExcelJS.Workbook(),
      s = book.addWorksheet("PDF text");
    s.addRow(["Page", "Extracted cells"]);
    s.addRows(table);
    s.getRow(1).font = { bold: true, color: { argb: "FF7050E1" } };
    s.columns.forEach((c) => (c.width = 30));
    return {
      files: [
        output(
          "rows.xlsx",
          await book.xlsx.writeBuffer(),
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ),
      ],
    };
  }
  if (id === 32) {
    const md = pages
      .map((p, i) => "## Page " + (i + 1) + "\n\n" + p)
      .join("\n\n");
    return { text: md, files: [output("document.md", md)] };
  }
  if (id === 26) return { text: summary(text) };
  if (id === 76) return say(text, o);
  if (id === 13) {
    const translation = await model(o.lang, text, {}, progress);
    return {
      text: translation,
      files: [
        output("translation.txt", translation),
        await printPDF("Translation", translation, "translation.pdf"),
      ],
    };
  }
  if (id === 12) {
    const words =
      o.question
        .toLowerCase()
        .match(/[\p{L}\p{N}]{3,}/gu)
        ?.filter(
          (w) =>
            ![
              "the",
              "what",
              "are",
              "does",
              "when",
              "how",
              "and",
              "did",
              "who",
              "this",
              "which",
              "where",
              "was",
              "for",
              "from",
            ].includes(w),
        ) || [];
    const results = pages
      .flatMap((p, i) =>
        p
          .split(/\n|(?<=[.?!])\s+/)
          .filter(Boolean)
          .map((line) => ({
            i,
            line,
            score: words.filter((w) => line.toLowerCase().includes(w)).length,
          })),
      )
      .sort((a, b) => b.score - a.score);
    const top = results.filter((r) => r.score).slice(0, 6);
    return {
      text: top.length
        ? "Matching passages\n\n" +
          top.map((r) => "Page " + (r.i + 1) + "   " + r.line).join("\n\n")
        : "No matching terms. Try a word from the PDF.\n\n" + summary(text),
    };
  }
  throw Error("Unsupported document");
}
