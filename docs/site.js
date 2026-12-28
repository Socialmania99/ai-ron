const $ = (s) => document.querySelector(s);
const icon = (name, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" viewBox="0 0 24 24">' +
  (art[name] || art.Sparkles) +
  "</svg>";
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
let mode = "light";
try {
  mode = localStorage.aironMode || mode;
} catch {}
function theme() {
  document.body.dataset.mode = mode;
  $("#mode").innerHTML = icon(mode === "light" ? "Moon" : "Sun");
}
$("#mode").onclick = () => {
  mode = mode === "light" ? "dark" : "light";
  theme();
  try {
    localStorage.aironMode = mode;
  } catch {}
};
theme();
const labels = { ...groups };
const featured = [16, 81, 26, 5, 9, 14, 46, 10];
const ordered = [
  ...featured.map((id) => catalog[id - 1]),
  ...catalog.filter((t) => !featured.includes(t.id)),
];
let selected = "all",
  limit = 8;
const chip = (cat, label, ico) =>
  '<button data-cat="' +
  cat +
  '">' +
  (ico ? icon(ico, 17) : "") +
  label +
  "</button>";
$("#shortcuts").innerHTML = Object.entries(groups)
  .map(
    ([k, [label, ic, col]]) =>
      '<button data-select="' +
      k +
      '" style="--tone:' +
      col +
      '">' +
      icon(ic, 21) +
      label +
      "</button>",
  )
  .join("");
$("#filters").innerHTML =
  chip("all", "All tools") +
  Object.entries(groups)
    .map(([k, [label, ic]]) => chip(k, label, ic))
    .join("");
function render() {
  const q = $("#search").value.trim().toLowerCase();
  const a = ordered.filter(
    (t) =>
      (selected === "all" || t.cat === selected) &&
      q
        .split(/\s+/)
        .every((k) =>
          (t.name + " " + t.desc + " " + t.legacy).toLowerCase().includes(k),
        ),
  );
  document
    .querySelectorAll("[data-cat]")
    .forEach((el) =>
      el.classList.toggle("active", el.dataset.cat === selected),
    );
  $("#list").innerHTML = a
    .slice(0, limit)
    .map(
      (t) =>
        '<button class="tool" data-tool="' +
        t.id +
        '" style="--tone:' +
        groups[t.cat][2] +
        '"><div><span class="symbol">' +
        icon(t.icon, 23) +
        "</span>" +
        icon("ArrowUpRight", 18) +
        "</div><strong>" +
        t.name +
        "</strong><small>" +
        t.desc +
        "</small></button>",
    )
    .join("");
  $("#total").textContent = a.length
    ? "Showing " + Math.min(a.length, limit) + " of " + a.length + " tools"
    : "No results. Try another search.";
  $("#more").hidden = limit >= a.length;
}
$("#search").oninput = () => {
  limit = 8;
  render();
};
$("#more").onclick = () => {
  limit += 16;
  render();
};
render();
const tools = {
  101: "Word counter",
  103: "Title case",
  104: "Clean text",
  117: "Sort lines",
};
let demo = 101;
$("#demos").innerHTML = Object.entries(tools)
  .map(
    ([k, v]) =>
      '<button data-demo="' +
      k +
      '">' +
      icon(catalog[k - 1].icon, 18) +
      v +
      "</button>",
  )
  .join("");
function update() {
  document
    .querySelectorAll("[data-demo]")
    .forEach((el) => el.classList.toggle("active", +el.dataset.demo === demo));
  const entry = $("#entry").value;
  const w = entry.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) || [],
    lines = entry
      .split("\n")
      .map((s) => s.trim().replace(/\s+/g, " "))
      .filter(Boolean);
  $("#current").textContent = tools[demo];
  $("#answer").textContent =
    demo === 101
      ? w.length +
        " words    •    " +
        Array.from(entry.trim()).length +
        " characters\n" +
        Math.ceil(w.length / 220) +
        " min reading time"
      : demo === 103
        ? entry.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase())
        : demo === 104
          ? [...new Set(lines)].join("\n")
          : lines
              .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
              .map((s, i) => i + 1 + ". " + s)
              .join("\n");
}
$("#entry").oninput = update;
update();
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("#answer").textContent);
    $("#copy").textContent = "Copied";
  } catch {
    window.getSelection().selectAllChildren($("#answer"));
    $("#copy").textContent = "Press Ctrl + C";
  }
  setTimeout(
    () => ($("#copy").innerHTML = icon("Copy", 17) + " Copy result"),
    2000,
  );
};
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.select || btn.dataset.cat) {
    selected = btn.dataset.select || btn.dataset.cat;
    limit = 8;
    $("#search").value = "";
    render();
    if (btn.dataset.select) $("#tools").scrollIntoView();
  }
  if (btn.dataset.demo) {
    demo = +btn.dataset.demo;
    update();
  }
  if (btn.dataset.tool) {
    const t = catalog[+btn.dataset.tool - 1],
      g = groups[t.cat],
      details = $("#details");
    const src = t.fields.split(" ")[0];
    const req =
      {
        image: "a photo",
        images: "a set of images",
        audio: "an audio file",
        video: "a video with English speech",
        pptx: "an editable PPTX file",
        pdf: "a PDF",
        docx: "a Word DOCX file",
        xlsx: "an Excel XLSX file",
        mic: "your microphone or an audio file",
        captions: "a transcript or subtitle file",
        physics: "two numeric values",
        prompt: "a brief",
        json: "JSON data",
        csv: "CSV text",
        time: "a date or timestamp",
        chem: "a chemical equation",
      }[src] || "your own text";
    $("#detail").innerHTML =
      '<span style="--tone:' +
      g[2] +
      '" class="symbol">' +
      icon(t.icon, 26) +
      "</span><small>" +
      g[0] +
      "</small><h3>" +
      t.name +
      "</h3><p>" +
      t.desc +
      "</p><p>In the extension, choose " +
      t.name +
      " and start with " +
      req +
      '.</p><a class="btn primary" href="' +
      (tools[t.id] ? "#demo" : "#install") +
      '">' +
      (tools[t.id] ? "Try this tool" : "Get AiRon") +
      icon("ArrowRight") +
      "</a>";
    $("#detail a").onclick = () => {
      if (tools[t.id]) {
        demo = t.id;
        update();
      }
      details.close();
    };
    details.showModal();
  }
});
$(".close").onclick = () => $("#details").close();
$("#details").onclick = (e) => {
  if (e.target === $("#details")) $("#details").close();
};
let repo = window.aironProject;
const owner = location.hostname.match(/^([\w-]+)\.github\.io$/i);
if (!repo && owner)
  repo =
    owner[1] +
    "/" +
    (location.pathname.split("/").filter((c) => c && !c.endsWith(".html"))[0] ||
      location.hostname);
if (/^[\w.-]+\/[\w.-]+$/.test(repo || "")) {
  const home = "https://github.com/" + repo;
  $("#get").href =
    home + "/releases/download/v1.0.0/AiRon-v1.0.0.zip";
  $("#get").innerHTML = icon("Download") + " Download v1.0.0 ZIP";
  $("#releaseNote").innerHTML =
    'AiRon-v1.0.0.zip · 305 MiB · <a href="' + home + '/releases/tag/v1.0.0">View v1.0.0 on GitHub ↗</a>';
  $("#repo").href = home;
  $("#repo").textContent = "GitHub";
}
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const stage = $(".stage"),
    wrap = $(".art");
  document.addEventListener("pointermove", (e) => {
    stage.style.transform =
      "translate3d(" +
      (e.clientX / innerWidth - 0.5) * 35 +
      "px," +
      (e.clientY / innerHeight - 0.5) * 28 +
      "px,0)";
  });
  const scroll = () => {
    wrap.style.setProperty("--shift", Math.min(scrollY * 0.125, 85) + "px");
  };
  scroll();
  addEventListener("scroll", scroll, { passive: true });
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.animate(
            [
              { transform: "translateY(22px)", opacity: 0.25 },
              { transform: "none", opacity: 1 },
            ],
            { duration: 650, easing: "cubic-bezier(.2,.7,.2,1)" },
          );
          observer.unobserve(e.target);
        }
      }),
    { threshold: 0.06 },
  );
  document
    .querySelectorAll(".block,.install")
    .forEach((el) => observer.observe(el));
}
