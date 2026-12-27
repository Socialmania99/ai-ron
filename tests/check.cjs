// Browser-level tool tests. Packaged code runs under the extension CSP and cross-origin isolation.
const fs = require("fs"),
  path = require("path"),
  { chromium } = require("playwright");
const root = path.resolve(
  process.env.EXT || path.join(__dirname, "../extension"),
);
const results = path.resolve(__dirname, "results");
const reports = path.resolve(
  __dirname,
  process.env.UI ? "ui-reports" : "reports",
);
for (let p of [results, reports]) fs.mkdirSync(p, { recursive: true });
const manifest = JSON.parse(fs.readFileSync(root + "/manifest.json"));
const requested = process.argv.slice(2).map(Number);
const ext = "https://airon.test/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    headless: true,
    args: [
      "--disable-dev-shm-usage",
      ...(process.env.SINGLE ? ["--single-process", "--no-zygote"] : []),
    ],
  });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1370, height: 970 },
    });
    const p = await ctx.newPage(),
      external = [];
    p.on("pageerror", (e) => console.error("Error on page", e.message));
    p.on("console", (m) => {
      if (m.type() === "error")
        console.error("Runtime", m.text().slice(0, 300));
    });
    await ctx.route("**/*", async (r) => {
      let url = r.request().url();
      if (!url.startsWith(ext)) {
        external.push(url);
        return r.abort();
      }
      let name = decodeURI(new URL(url).pathname);
      let f = name.startsWith("/fixtures/") ? __dirname + name : root + name;
      if (!fs.existsSync(f)) {
        console.log("Missing", name);
        return r.fulfill({ status: 404 });
      }
      return r.fulfill({
        path: f,
        headers: {
          "Content-Security-Policy":
            manifest.content_security_policy.extension_pages,
          "Cross-Origin-Embedder-Policy": "require-corp",
          "Cross-Origin-Opener-Policy": "same-origin",
        },
      });
    });
    await p.goto(ext + "dashboard.html");
    console.log(await p.evaluate(() => navigator.userAgent));
    await p.waitForSelector(".logo .versionTag");
    if ((await p.locator(".logo .versionTag").innerText()) !== manifest.version_name)
      throw new Error("Dashboard and manifest versions differ");
    await p.exposeFunction("saveFile", (name, data) => {
      fs.writeFileSync(
        results + "/" + path.basename(name),
        Buffer.from(data, "base64"),
      );
    });
    await p.evaluate(async (ui) => {
      const { catalog } = await import("./catalog.js"),
        { run } = await import("./engine.js");
      const make = async (name, type) =>
        new File([await (await fetch("/fixtures/" + name)).blob()], name, {
          type,
        });
      const c = document.createElement("canvas");
      c.width = 650;
      c.height = 260;
      const g = c.getContext("2d");
      g.fillStyle = "white";
      g.fillRect(0, 0, 650, 260);
      g.fillStyle = "#142455";
      // Load a bundled typeface so the OCR fixtures also render on minimal Linux hosts.
      await document.fonts.load("700 68px Manrope");
      g.font = "700 68px Manrope";
      g.fillText("Hello world", 90, 150);
      const png = () =>
        new Promise((r) =>
          c.toBlob((b) => r(new File([b], "test.png", { type: "image/png" }))),
        );
      const image = await png();
      g.fillStyle = "white";
      g.fillRect(0, 0, 650, 260);
      g.fillStyle = "#000";
      g.fillText("12 + 5", 130, 150);
      const eq = await png();
      const file = {
        image,
        images: image,
        pdf: await make("sample.pdf", "application/pdf"),
        audio: await make("speech.wav", "audio/wav"),
        video: await make("clip.webm", "video/webm"),
      };
      file.mic = file.audio;
      for (const e of ["xlsx", "docx", "pptx"])
        file[e] = await make("sample." + e, "application/octet-stream");
      const fact =
        "Paris is the capital of France. The city lies on the Seine. Many people visit the Eiffel Tower in Paris. It opened in 1889.";
      const samples = {
        1: "0:01 Hello world\n0:04 It is time to learn.",
        2: "0:01 Hello world\n0:04 It is time to learn.",
        8: "0:01 Hello world\n0:04 It is time to learn.",
        10: "2x + 5 = 13",
        11: "How do I calculate the area of a rectangle?",
        14: "Our city\nTransport | Local trains\nParks | The new central park",
        15: "Weekly report\nRevenue | 200 units",
        16: "What is the capital of France?",
        19: "Fe + O2 -> Fe2O3",
        21: "0:01 Hello world\n0:04 It is time to learn.",
        22: "0:01 Hello world\n0:04 It is time to learn.",
        23: "Welcome to our studio.",
        24: "Good morning",
        38: "What is 3 plus 5?",
        39: "function sum(a,b){return a-b}",
        40: "Should I walk or take a bus to work?",
        41: "What is the capital of Spain?",
        42: "Ways to decorate a small office",
        43: "Measure noise levels near schools",
        44: "The cat wear a hat yesterday.",
        45: "Travel\nRail\nBoat\nAir",
        46: "Paris: France\nMadrid: Spain",
        47: "Plan -> Build -> Test",
        48: "App\nStorage\nInterface",
        49: "A bird finds a hidden island.",
        50: "A quiet walk",
        51: "morning coffee",
        53: "What is a triangle?",
        54: "Paris: France\nMadrid: Spain",
        55: "Paris: France\nMadrid: Spain",
        56: "Paris: France\nMadrid: Spain",
        58: "x^2-4",
        60: "Design\nColor\nShape",
        61: "A blue poster for a cycling club",
        66: "purple geometry",
        68: "JavaScript function to add two numbers",
        69: "Thank a colleague for sharing notes",
        70: "How to organize a desk",
        71: "Urban trees and shade",
        72: "City atlas\nSmith, J.\n2025\nhttps://example.org\nMuseum",
        74: "2x + 5 = 13",
        78: "The sun is bright.",
        79: "Sample Name\nWork experience\nDesigner",
        80: "warm and vivid",
        95: "A cycling event with a green theme.",
        96: "orange sunset",
        98: "Hello world",
        100: "blue sea",
        105: '{"b":true}',
        113: "name,age\nAlice,28",
        114: '[{"name":"Alice","age":28}]',
        115: "Hello, how are you today?",
        118: "# Welcome\n**Clear** <script>alert(1)</script>",
        119: "1700000000",
      };
      window.options = (i) => {
        const t = catalog[i - 1],
          kind = t.fields.split(" ")[0];
        return {
          text: samples[i] || fact,
          files: [18, 57].includes(i) ? [eq] : file[kind] ? [file[kind]] : [],
          lang: [82, 115].includes(i) ? "es" : "hi",
          question: "What is the capital of France?",
          a: "2",
          b: "10",
          phys: "0",
          voice: i === 24 ? "rms" : "slt",
          rate: 1,
          pitch: 145,
          tempo: 96,
          quality: 80,
          width: 480,
          scale: 2,
          ratio: i === 100 ? "16:9" : "1:1",
          region: [10, 25, 46, 25],
          cutout: i === 81 ? "Portrait" : "Flat",
          color: "#55cc84",
          formatImage: "jpeg",
          style: "Cartoon",
          format: "APA",
          casing: 0,
          direction: "Encode",
          order: "Ascending",
          other: "Hello world",
        };
      };
      window.exercise = async (id) => {
        const o = window.options(id),
          t = catalog[id - 1];
        let r;
        if (ui) {
          const $ = (s) => document.querySelector(s);
          $('[data-go="all"]').click();
          const tile = $('main .open[data-go="' + id + '"]');
          if (!tile) throw Error("Tool not in the All tools list");
          tile.click();
          const form = $("#tool");
          if (!form) throw Error("Form was not rendered");
          for (const [k, v] of Object.entries(o)) {
            const field = form.elements.namedItem(k);
            if (!field || k === "files") continue;
            field.value = v;
            field.dispatchEvent(new Event("change", { bubbles: true }));
          }
          if (o.files.length) {
            const dt = new DataTransfer();
            o.files.forEach((f) => dt.items.add(f));
            $("#file").files = dt.files;
            $("#file").dispatchEvent(new Event("change", { bubbles: true }));
            if (t.fields.includes("region")) {
              const slot = $(".picture");
              await slot.querySelector("img").decode();
              const rect = slot.getBoundingClientRect();
              for (let [type, x, y] of [
                ["pointerdown", 0.1, 0.25],
                ["pointermove", 0.56, 0.5],
                ["pointerup", 0.56, 0.5],
              ]) {
                slot.dispatchEvent(
                  new PointerEvent(type, {
                    clientX: rect.left + rect.width * x,
                    clientY: rect.top + rect.height * y,
                    pointerId: 1,
                    bubbles: true,
                  }),
                );
              }
            }
          }
          if (!form.checkValidity())
            throw Error(
              "Invalid form " +
                Array.from(form.querySelectorAll(":invalid"))
                  .map((el) => el.name)
                  .join(", "),
            );
          $("#run").click();
          const until = Date.now() + 160000;
          while ($("#run").disabled && Date.now() < until)
            await new Promise((r) => setTimeout(r, 55));
          if ($("#run").disabled) throw Error("Run timed out");
          if ($("#error").textContent) throw Error($("#error").textContent);
          const files = [];
          for (let a of document.querySelectorAll("#output a[download]"))
            if (a.download !== "result.txt")
              files.push({
                name: a.download,
                blob: await (await fetch(a.href)).blob(),
              });
          r = {
            text: $("#output pre")?.textContent,
            files,
            html: $("#output .markdown")?.innerHTML,
            cards: $("#cards")
              ? [...document.querySelectorAll("#cards .flash")]
              : null,
          };
          if (id === 55) {
            $("#cards input").value = "France";
            $("#flip").click();
            if (!$("#feedback").textContent.includes("Correct"))
              throw Error("Quiz not scored");
          }
          if (id === 46) {
            $("#flip").click();
            if (!$(".flash").textContent.includes("France"))
              throw Error("Flashcard was not flipped");
          }
          if (document.documentElement.scrollWidth > innerWidth + 1)
            throw Error("Horizontal overflow");
        } else r = await run(id, o);
        const result = {
          id,
          name: t.name,
          text: r.text?.slice(0, 170),
          cards: r.cards?.length,
          files: [],
        };
        if (r.warning || (!r.text && !r.files?.length && !r.html))
          throw Error("No usable result");
        for (const f of r.files || []) {
          if (!f.blob?.size) throw Error("Empty file " + f.name);
          if (f.blob.type.startsWith("image/")) {
            const img = await createImageBitmap(f.blob);
            if (!img.width) throw Error("Invalid image");
            img.close();
          }
          const data = await new Promise((resolve) => {
            let reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(",")[1]);
            reader.readAsDataURL(f.blob);
          });
          await saveFile(id + "-" + f.name, data);
          result.files.push(f.name);
        }
        const expected = {
          8: /Hello world/,
          9: /Hello/i,
          10: /x = 4/,
          12: /Paris/,
          13: /[\u0900-\u097f]/,
          16: /Paris/,
          18: /17/,
          19: /4Fe \+ 3O2 → 2Fe2O3/,
          20: /20 N/,
          21: /-->/,
          26: /Paris/,
          29: /Paris/,
          32: /Paris/,
          46: /France/,
          57: /17/,
          58: /-2, 2/,
          74: /x = 4/,
          75: /[\u0900-\u097f]/,
          82: /hola/i,
          103: /PARIS/,
          113: /Alice/,
          114: /Alice/,
          115: /hola/i,
          119: /2023/,
        };
        if (expected[id] && !expected[id].test(r.text))
          throw Error("Unexpected result " + r.text?.slice(0, 150));
        if ([5, 6, 7, 28, 31].includes(id) && !/Paris|France/i.test(r.text))
          throw Error("Speech mismatch " + r.text);
        if (id === 38 && !/8/.test(r.text)) throw Error("Arithmetic check");
        if (id === 68 && !/return a \+ b/.test(r.text))
          throw Error("Code example");
        if (id === 51 && !/Hook/.test(r.text)) throw Error("Verse check");
        if (id === 118 && (/script/.test(r.html) || !r.html.includes("strong")))
          throw Error("Markdown sanitization failed");
        return result;
      };
    }, !!process.env.UI);
    for (const id of requested.length
      ? requested
      : Array.from({ length: 120 }, (_, i) => i + 1)) {
      let record;
      const now = Date.now();
      try {
        record = await p.evaluate((id) => window.exercise(id), id);
        record.pass = true;
      } catch (e) {
        record = { id, pass: false, error: e.message.slice(0, 540) };
      }
      record.ms = Date.now() - now;
      console.log(JSON.stringify(record));
      fs.writeFileSync(reports + "/" + id + ".json", JSON.stringify(record));
      if (!record.pass) process.exitCode = 1;
    }
    if (external.length) throw Error("Unexpected network requests " + external);
    console.log("External requests:", external.length);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
