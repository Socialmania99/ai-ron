import { catalog, groups, art } from "./catalog.js";
import { demo, hint, types } from "./fields.js";
import { stopModel } from "./ai.js";
const $ = (s) => document.querySelector(s);
const popup = document.body.classList.contains("popup"),
  panel = document.body.classList.contains("sidepanel"),
  mini = popup || panel;
const icon = (name, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85">' +
  (art[name] || art.Sparkles) +
  "</svg>";
const esc = (s) =>
  String(s ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const get = (id) => catalog[Number(id) - 1];
const hasChrome = !!globalThis.chrome?.runtime?.id,
  storage = hasChrome ? chrome.storage.local : null;
let prefs = {
  theme: "light",
  favs: [],
  recent: [],
  remember: true,
  reduce: false,
};
try {
  Object.assign(
    prefs,
    storage
      ? await storage.get(Object.keys(prefs))
      : JSON.parse(localStorage.getItem("airon") || "{}"),
  );
} catch {}
function save(key, value) {
  prefs[key] = value;
  if (storage) storage.set({ [key]: value });
  else localStorage.setItem("airon", JSON.stringify(prefs));
}
let view = "home",
  last = "home",
  filter = "all",
  search = "",
  urls = [],
  capture,
  record,
  active,
  seq = 0,
  toastClock,
  job;
let currentWindow;
if (popup && hasChrome) currentWindow = (await chrome.windows.getCurrent()).id;
const quick = [16, 81, 26, 5, 9, 4, 10, 14];
const top = [102, 9, 115, 101, 81, 106];
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").className = "on";
  clearTimeout(toastClock);
  toastClock = setTimeout(() => ($("#toast").className = ""), 3200);
}
function button(a, label, ico, cls = "quiet") {
  return (
    '<button type="button" data-go="' +
    a +
    '" class="' +
    cls +
    '">' +
    (ico ? icon(ico, 17) : "") +
    label +
    "</button>"
  );
}
function tiny(a, ico, title, cls = "") {
  return (
    '<button type="button" class="tiny ' +
    cls +
    '" data-go="' +
    a +
    '" title="' +
    title +
    '" aria-label="' +
    title +
    '">' +
    icon(ico, 19) +
    "</button>"
  );
}
const release = hasChrome ? "v" + chrome.runtime.getManifest().version : "v1.0.0";
const badge = '<span class="versionTag">' + release + '</span>';
const logo = '<button class="logo" data-go="home" aria-label="AiRon ' + release + ' home"><img src="logo.svg" width="36" height="36" alt="">AiRon' + badge + '</button>';
function apply() {
  document.documentElement.dataset.theme = prefs.theme;
  document.documentElement.classList.toggle("reduce", prefs.reduce);
  document.querySelectorAll('[data-go="theme"]').forEach((el) => {
    el.innerHTML = icon(prefs.theme === "dark" ? "Sun" : "Moon", 18);
    el.title =
      "Switch to " + (prefs.theme === "dark" ? "light" : "dark") + " theme";
  });
}
function star(id) {
  const yes = prefs.favs.includes(id);
  return tiny(
    "fav/" + id,
    "Star",
    yes ? "Remove from favorites" : "Add to favorites",
    "star" + (yes ? " filled" : ""),
  );
}
function symbol(t) {
  return (
    '<span class="symbol" style="--accent:' +
    ({
      16: "#7553e9",
      81: "#ed5492",
      26: "#f15e57",
      5: "#2189ed",
      9: "#0aae87",
      4: "#ed9426",
      10: "#5670ea",
      14: "#a950dd",
      102: "#7754e8",
      115: "#2a82de",
      101: "#e58b25",
      106: "#4868dd",
    }[t.id] || groups[t.cat][2]) +
    '">' +
    icon(t.icon, 23) +
    "</span>"
  );
}
const titles = {
  home: ["Overview", "LayoutDashboard"],
  all: ["All tools", "LayoutGrid"],
  favs: ["Favorites", "Star"],
  recent: ["Recent", "History"],
  ...groups,
  settings: ["Settings", "Settings"],
};
function nav(key) {
  const [label, ic, color] = titles[key];
  return (
    '<button data-go="' +
    key +
    '" class="nav ' +
    (view === key ? "selected" : "") +
    '"><span style="color:' +
    (color || "inherit") +
    '">' +
    icon(ic, 18) +
    "</span>" +
    label +
    (key === "all" ? "<small>" + catalog.length + "</small>" : "") +
    "</button>"
  );
}
function card(t, compact = false) {
  return (
    '<article class="tile ' +
    (compact ? "short" : "") +
    '"><button class="open" data-go="' +
    t.id +
    '">' +
    symbol(t) +
    '<span class="tileText"><b>' +
    t.name +
    "</b><span>" +
    t.desc +
    "</span></span></button>" +
    star(t.id) +
    "</article>"
  );
}
const grid = (items) =>
  '<div class="grid">' + items.map((t) => card(t)).join("") + "</div>";
const title = (label, action = "") =>
  '<div class="sectionTitle"><h2>' + label + "</h2>" + action + "</div>";
function searchBox() {
  return (
    '<label class="search">' +
    icon("Search", 19) +
    '<input id="search" type="search" autocomplete="off" placeholder="Search ' +
    catalog.length +
    ' tools…" aria-label="Search tools" value="' +
    esc(search) +
    '">' +
    (mini ? "" : "<kbd>Ctrl K</kbd>") +
    "</label>"
  );
}
function shell() {
  $("#app").innerHTML =
    (mini
      ? ""
      : '<div class="scrim" data-go="menu"></div><aside>' +
        logo +
        "<nav><em>Workspace</em>" +
        ["home", "all", "favs", "recent"].map(nav).join("") +
        "<em>Categories</em>" +
        Object.keys(groups).map(nav).join("") +
        '</nav><div class="foot">' +
        nav("settings") +
        '<div class="private">' +
        icon("ShieldCheck", 22) +
        "<span><b>Local processing</b><small>Files stay on this device</small></span></div></div></aside>") +
    '<div class="body"><header>' +
    (mini
      ? logo
      : tiny("menu", "Menu", "Navigation", "menuBtn") + searchBox() + badge) +
    '<div class="actions"><span class="online"><i></i>Offline ready</span>' +
    tiny("theme", "Moon", "Switch theme") +
    (mini
      ? tiny("settings", "Settings", "Settings") +
        tiny("expand", "ArrowUpRight", "Open dashboard")
      : "") +
    "</div></header>" +
    (mini ? '<div class="miniSearch">' + searchBox() + "</div>" : "") +
    "<main></main></div>";
  $("#search").oninput = (e) => {
    search = e.target.value;
    filter = "all";
    draw();
    scrollTo({ top: 0 });
  };
  $("#search").onkeydown = (e) => {
    if (e.key === "Enter" && search) $("main .open")?.click();
  };
  apply();
}
function miniHome() {
  let items = [...new Set([...prefs.favs, ...top])].slice(0, 6);
  return (
    '<div class="miniHero"><img alt="" src="star.png"><strong>Offline Studio</strong><span>' +
    catalog.length +
    ' tools on this device</span><button data-go="expand" class="primary">Open dashboard ' +
    icon("ArrowUpRight", 15) +
    "</button></div>" +
    title(
      "Quick tools",
      button("all", "All tools " + icon("ChevronRight", 15)),
    ) +
    '<div class="quickMini">' +
    items
      .map(get)
      .map(
        (t) =>
          '<button data-go="' +
          t.id +
          '">' +
          symbol(t) +
          "<b>" +
          t.name +
          "</b></button>",
      )
      .join("") +
    '</div><div class="miniBottom">' +
    button("page", "Page summary", "FileText", "secondary") +
    button(
      popup ? "panel" : "favs",
      popup ? "Side panel" : "Favorites",
      popup ? "PanelRightOpen" : "Star",
      "secondary",
    ) +
    "</div>" +
    (panel ? title("Categories") + categories() : "")
  );
}
function categories() {
  return (
    '<div class="categories">' +
    Object.entries(groups)
      .map(
        ([k, [label, ico, color]]) =>
          '<button data-go="' +
          k +
          '" style="--accent:' +
          color +
          '"><span>' +
          icon(ico, 21) +
          "</span><div><b>" +
          label +
          "</b><small>" +
          catalog.filter((t) => t.cat === k).length +
          " tools</small></div>" +
          icon("ChevronRight", 16) +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function home() {
  if (mini) return miniHome();
  const items = [...new Set([...prefs.favs, ...quick])].slice(0, 8);
  return (
    '<section class="hero"><div class="orbit"></div><div class="crystal"><img src="star.png" alt=""></div><div class="heroText"><div class="over">' +
    icon("Sparkles", 16) +
    ' Offline studio</div><h1>What will you <span>create?</span></h1><p>Write, design and work with files. All on your device.</p><button class="primary" data-go="all">Explore all ' +
    catalog.length +
    " tools " +
    icon("ArrowRight", 17) +
    "</button></div></section>" +
    title(
      "Quick access",
      button("favs", "Favorites " + icon("ChevronRight", 16)),
    ) +
    grid(items.map(get)) +
    (prefs.recent.length
      ? title(
          "Recently used",
          button("recent", "View all " + icon("ChevronRight", 16)),
        ) +
        '<div class="recents">' +
        prefs.recent
          .slice(0, 4)
          .map(get)
          .map((t) => card(t, true))
          .join("") +
        "</div>"
      : "") +
    title("Browse by category") +
    categories()
  );
}
function settings() {
  return (
    '<div class="heading">' +
    button("home", "Overview", "ArrowLeft") +
    '<h1>Settings</h1></div><section class="box settingsBox">' +
    [
      [
        "theme",
        "Color theme",
        "Switch between light and dark.",
        prefs.theme === "dark" ? "Light mode" : "Dark mode",
      ],
      [
        "motion",
        "Reduce motion",
        "Limit decorative movement.",
        prefs.reduce ? "On" : "Off",
      ],
      [
        "history",
        "Remember recent tools",
        "Only tool IDs are saved. Inputs and results stay in this tab.",
        prefs.remember ? "On" : "Off",
      ],
      [
        "clear",
        "Clear recent tools",
        prefs.recent.length + " recent tools",
        "Clear",
      ],
    ]
      .map(
        ([k, n, d, b]) =>
          "<div><section><b>" +
          n +
          "</b><p>" +
          d +
          "</p></section>" +
          button(k, b, null, "secondary") +
          "</div>",
      )
      .join("") +
    '</section><div class="box info">' +
    icon("ShieldCheck") +
    "<h2>Built for offline use</h2><p>AiRon " + release + " • " +
    catalog.length +
    " tools. Text generation uses SmolLM2 135M. English speech uses Whisper Tiny and Flite. MODNet separates portraits, Tesseract reads English and OPUS translates English into Hindi or Spanish.</p><p>Results can be inaccurate. Review generated text and translations before use. AiRon processes files here without an account, server or API key.</p><p>Open the side panel with Ctrl + Shift + Y, or Command + Shift + Y on Mac.</p></div>"
  );
}
function library() {
  const q = search.trim().toLowerCase(),
    scope = q ? "all" : view;
  let a =
    scope === "recent"
      ? prefs.recent.map(get)
      : scope === "favs"
        ? prefs.favs.map(get)
        : catalog.filter((t) => scope === "all" || scope === t.cat);
  if (q)
    a = a
      .filter((t) =>
        q
          .split(/\s+/)
          .every((s) =>
            [t.name, t.desc, t.legacy, groups[t.cat][0]]
              .join(" ")
              .toLowerCase()
              .includes(s),
          ),
      )
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().includes(q)) -
          Number(a.name.toLowerCase().includes(q)),
      );
  if (filter !== "all") a = a.filter((t) => t.cat === filter);
  return (
    '<section class="heading">' +
    (mini || q ? button("home", "Overview", "ArrowLeft") : "") +
    "<h1>" +
    (q ? "Search results" : titles[scope]?.[0] || "All tools") +
    " <small>" +
    a.length +
    "</small></h1></section>" +
    (scope === "all"
      ? '<div class="filters">' +
        ["all", ...Object.keys(groups)]
          .map((k) =>
            button(
              "filter/" + k,
              k === "all" ? "All" : groups[k][0],
              null,
              k === filter ? "chip on" : "chip",
            ),
          )
          .join("") +
        "</div>"
      : "") +
    (a.length
      ? grid(a)
      : '<section class="box empty">' +
        icon(
          scope === "favs" ? "Star" : scope === "recent" ? "Clock3" : "Search",
          32,
        ) +
        "<h2>" +
        (scope === "favs"
          ? "Star your favorite tools"
          : scope === "recent"
            ? "Your recent tools will appear here"
            : "No tools found") +
        "</h2><p>" +
        (scope === "favs"
          ? "The first favorites also appear in Quick access."
          : "Choose a tool from the library to get started.") +
        "</p>" +
        button("all", "Explore all tools", "LayoutGrid", "primary") +
        "</section>")
  );
}
function free() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  if (capture) {
    capture.getTracks().forEach((t) => t.stop());
    capture = null;
  }
  if (active) {
    stopModel();
    active = false;
  }
  seq++;
}
function objectURL(b) {
  const u = URL.createObjectURL(b);
  urls.push(u);
  return u;
}
function draw() {
  free();
  document.body.classList.remove("openMenu");
  document
    .querySelectorAll(".nav")
    .forEach((el) =>
      el.classList.toggle("selected", el.dataset.go === view && !search),
    );
  const tool = get(view);
  $("main").innerHTML = search
    ? library()
    : tool
      ? toolPage(tool)
      : view === "home"
        ? home()
        : view === "settings"
          ? settings()
          : library();
  if (tool && !search) bindTool(tool);
  document.title = (tool?.name || titles[view]?.[0] || "Studio") + " · AiRon " + release;
}
function go(v) {
  if (!titles[v] && !get(v)) v = "home";
  if (get(v) && !get(view)) last = view;
  view = v;
  filter = "all";
  search = "";
  if ($("#search")) $("#search").value = "";
  if (location.hash !== "#" + v) history.pushState(null, "", "#" + v);
  draw();
  scrollTo({ top: 0 });
}
function openTab(v) {
  const path = "dashboard.html#" + v;
  if (hasChrome) chrome.tabs.create({ url: chrome.runtime.getURL(path) });
  else window.open(path, "_blank", "noopener");
}
function favorite(id) {
  save(
    "favs",
    prefs.favs.includes(id)
      ? prefs.favs.filter((n) => n !== id)
      : [id, ...prefs.favs],
  );
  if ((view === "favs" || view === "home") && !search) draw();
  else
    document
      .querySelectorAll('[data-go="fav/' + id + '"]')
      .forEach((b) => (b.outerHTML = star(id)));
  toast(
    prefs.favs.includes(id) ? "Added to favorites" : "Removed from favorites",
  );
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-go]");
  if (!el) return;
  const [key, arg] = el.dataset.go.split("/");
  if (key === "menu") document.body.classList.toggle("openMenu");
  else if (key === "fav") favorite(+arg);
  else if (key === "filter") {
    filter = arg;
    draw();
  } else if (key === "theme") {
    save("theme", prefs.theme === "dark" ? "light" : "dark");
    apply();
    if (view === "settings") draw();
  } else if (key === "motion") {
    save("reduce", !prefs.reduce);
    apply();
    draw();
  } else if (key === "history") {
    save("remember", !prefs.remember);
    if (!prefs.remember) save("recent", []);
    draw();
  } else if (key === "clear") {
    save("recent", []);
    draw();
    toast("Recent tools cleared");
  } else if (key === "back") go(last);
  else if (key === "expand") openTab(get(view) ? view : "home");
  else if (key === "panel") {
    try {
      await chrome.sidePanel.open({ windowId: currentWindow });
      window.close();
    } catch {
      try {
        const w = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId: w.id });
        window.close();
      } catch {
        if (hasChrome) toast("Use Ctrl + Shift + Y to open the panel");
        else window.open("sidepanel.html");
      }
    }
  } else if (key === "page") {
    if (hasChrome) {
      try {
        const r = await chrome.runtime.sendMessage({ type: "page", id: 102 });
        if (!r?.ok) throw Error();
      } catch {
        go("102");
      }
    } else go("102");
  } else if (key === "cancel") {
    free();
    go(view);
  } else if (
    popup &&
    get(key) &&
    ![
      101, 102, 103, 104, 105, 106, 107, 108, 116, 117, 118, 119, 10, 19, 20, 3,
      17, 52, 72,
    ].includes(+key)
  )
    openTab(key);
  else go(key);
});
addEventListener("popstate", () => {
  view = location.hash.slice(1) || "home";
  search = "";
  filter = "all";
  $("#search").value = "";
  draw();
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    $("#search").focus();
    $("#search").select();
  }
  if (e.key === "Escape") {
    if (search || view !== "home") go("home");
    document.body.classList.remove("openMenu");
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && $("#tool") && !active)
    $("#tool").requestSubmit();
});
addEventListener("pointermove", (e) => {
  const s = $(".crystal");
  if (!s || prefs.reduce) return;
  s.style.transform =
    "translate(" +
    (e.clientX / innerWidth - 0.5) * 26 +
    "px," +
    (e.clientY / innerHeight - 0.5) * 18 +
    "px)";
});
function select(name, label, options) {
  return (
    "<label>" +
    label +
    '<select name="' +
    name +
    '">' +
    options
      .map(
        (v) =>
          '<option value="' +
          esc(Array.isArray(v) ? v[0] : v) +
          '">' +
          esc(Array.isArray(v) ? v[1] : v) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function field(t, kind) {
  const number = (k, title, n, min, max, step = 1) =>
    "<label>" +
    title +
    '<input required name="' +
    k +
    '" type="number" min="' +
    min +
    '" max="' +
    max +
    '" value="' +
    n +
    '" step="' +
    step +
    '"></label>';
  if (types[kind]) {
    const [label, accept] = types[kind];
    return (
      (kind === "mic"
        ? '<button class="secondary" type="button" id="record">' +
          icon("Mic", 16) +
          " Record microphone</button>"
        : "") +
      '<label class="drop" id="drop">' +
      icon("UploadCloud", 27) +
      "<b>Choose " +
      label.toLowerCase() +
      "</b><small>or drop " +
      (kind === "images" ? "files" : "a file") +
      ' here</small><input type="file" accept="' +
      accept +
      '" ' +
      (kind === "images" ? "multiple" : "") +
      ' id="file"></label><div id="preview"></div>' +
      (kind === "captions" ? field(t, "captionsText") : "")
    );
  }
  const choices = {
    lang: [
      "Translate English into",
      [
        ["hi", "Hindi"],
        ["es", "Spanish"],
      ],
    ],
    style: ["Photo style", ["Cartoon", "Sketch", "Vintage", "Vivid"]],
    scale: [
      "Scale",
      [
        [2, "2×"],
        [4, "4×"],
      ],
    ],
    formatImage: [
      "File format",
      [
        ["jpeg", "JPG"],
        ["png", "PNG"],
        ["webp", "WebP"],
      ],
    ],
    ratio: ["Aspect ratio", ["1:1", "16:9", "9:16", "4:5"]],
    format: ["Citation format", ["APA", "MLA", "Chicago", "BibTeX"]],
    cutout: ["Background method", ["Portrait", "Flat background"]],
    order: ["Order", ["Ascending", "Descending"]],
    direction: ["Action", ["Encode", "Decode"]],
    casing: [
      "Letter case",
      [
        "UPPERCASE",
        "lowercase",
        "Title Case",
        "Sentence case",
        "kebab-case",
      ].map((v, i) => [i, v]),
    ],
  };
  if (choices[kind]) return select(kind, ...choices[kind]);
  if (kind === "region")
    return '<p id="selection">Drag over the image to select an area.</p>';
  if (kind === "color")
    return '<label>Replacement color<input name="color" type="color" value="#7967e8"></label>';
  if (kind === "voice")
    return (
      select("voice", "English voice", [
        ["slt", "Sofia"],
        ["rms", "Rowan"],
        ["awb", "Ash"],
        ["kal", "Kai"],
      ]) +
      '<div class="row">' +
      number("rate", "Speed", 1, 0.5, 2, 0.1) +
      number("pitch", "Target pitch (Hz)", 135, 70, 240) +
      "</div>"
    );
  if (kind === "quality") return number("quality", "Quality (%)", 78, 1, 100);
  if (kind === "width") return number("width", "Width (px)", 1200, 1, 12000);
  if (kind === "tempo") return number("tempo", "Tempo (BPM)", 98, 60, 180);
  if (kind === "physics")
    return (
      select("phys", "Formula", [
        [0, "Force · F = ma"],
        [1, "Speed · v = d/t"],
        [2, "Kinetic energy · E = ½mv²"],
        [3, "Power · P = W/t"],
      ]) +
      '<div class="row">' +
      number("a", "Mass (kg)", 5, 0, 1e12, "any") +
      number("b", "Acceleration (m/s²)", 2, -1e12, 1e12, "any") +
      "</div>"
    );
  const title =
    {
      other: "Revised text",
      question: "Your question",
      edit: "Editing commands",
      chem: "Equation",
      equation: "Expression or equation",
      graph: "y =",
      time: "Timestamp or date",
      outline: "Outline",
      prompt: "Your prompt",
      citation: "Source details",
      captionsText: "Or paste captions",
      resume: "Resume details",
      notes: "Study notes",
    }[kind] || "Your text";
  return (
    "<label>" +
    title +
    '<textarea name="' +
    (kind === "other" || kind === "question" ? kind : "text") +
    '" rows="' +
    (["equation", "graph", "time", "question", "edit", "chem"].includes(kind)
      ? 2
      : 7) +
    '" ' +
    (kind === "captionsText" ? "" : "required") +
    ' placeholder="' +
    esc(
      kind === "other"
        ? "Paste the second version here…"
        : kind === "question"
          ? "What does the document say about…"
          : kind === "edit"
            ? customEdit
            : demo(t),
    ) +
    '"></textarea></label>'
  );
}
const customEdit = "brighten and increase contrast";
function toolPage(t) {
  return (
    '<div class="breadcrumb">' +
    button("back", "Back", "ArrowLeft") +
    "<span>/</span>" +
    button(t.cat, groups[t.cat][0]) +
    '</div><div class="intro">' +
    symbol(t) +
    "<section><h1>" +
    t.name +
    "</h1><p>" +
    t.desc +
    "</p></section>" +
    star(t.id) +
    "</div>" +
    '<div class="workspace"><form class="box" id="tool">' +
    title(
      "Input",
      !types[t.fields.split(" ")[0]] || t.fields === "captions"
        ? '<button type="button" class="quiet" id="sample">Try example</button>'
        : "",
    ) +
    (hint(t) ? '<p class="hint">' + hint(t) + "</p>" : "") +
    t.fields
      .split(" ")
      .map((k) => field(t, k))
      .join("") +
    '<p role="alert" id="error"></p><div class="runBar"><button class="primary" type="submit" id="run">' +
    icon("Sparkles", 17) +
    ' Run tool</button><button class="secondary" type="reset">Clear</button></div></form><section class="box out">' +
    title(
      "Result",
      '<span class="secure">' + icon("LockKeyhole", 14) + " Local</span>",
    ) +
    '<div id="output" aria-live="polite">' +
    emptyResult() +
    "</div></section></div>"
  );
}
const emptyResult = () =>
  '<div class="empty"><img width="74" src="star.png" alt=""><b>Your result will appear here</b><p>Run the tool to preview or save your work.</p></div>';
function showResult(r, t) {
  const el = $("#output");
  const list = [...(r.files || [])];
  if (r.text && !list.some((f) => f.name.endsWith(".txt")))
    list.push({
      name: "result.txt",
      blob: new Blob([r.text], { type: "text/plain" }),
    });
  const links = list.map((f) => ({ ...f, u: objectURL(f.blob) }));
  el.innerHTML =
    (r.ai
      ? '<p class="hint">Local AI draft · Check for mistakes before using.</p>'
      : "") +
    (r.colors
      ? '<div class="palette">' +
        r.colors
          .map((c) => '<span style="background:' + c + '"></span>')
          .join("") +
        "</div>"
      : "") +
    links
      .map(({ u, blob, name }) =>
        blob.type.startsWith("image/")
          ? '<img class="resultImage" src="' + u + '" alt="' + esc(name) + '">'
          : blob.type.startsWith("audio/")
            ? '<audio controls src="' + u + '"></audio>'
            : "",
      )
      .join("") +
    (r.cards ? '<div id="cards"></div>' : "") +
    (r.html ? '<div class="markdown">' + r.html + "</div>" : "") +
    '<div class="downloads">' +
    (r.text
      ? '<button id="copy" class="secondary">' +
        icon("Copy", 16) +
        " Copy</button>"
      : "") +
    links
      .map(
        ({ name, u }) =>
          '<a class="secondary" download="' +
          esc(name) +
          '" href="' +
          u +
          '">' +
          icon("Download", 16) +
          esc(name) +
          "</a>",
      )
      .join("") +
    "</div>" +
    (r.text
      ? "<pre " + (r.cards ? "hidden" : "") + ">" + esc(r.text) + "</pre>"
      : "");
  if ($("#copy"))
    $("#copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(r.text);
        toast("Copied to clipboard");
      } catch {
        const p = el.querySelector("pre");
        p.hidden = false;
        window.getSelection().selectAllChildren(p);
        toast("Text selected. Press Ctrl + C to copy.");
      }
    };
  if (r.cards) {
    const box = $("#cards"),
      quiz = t.id === 55;
    let i = 0,
      score = 0,
      flipped = false;
    function refresh() {
      if (i === r.cards.length) {
        box.innerHTML =
          "<h2>" +
          (quiz ? "Score " + score + " / " + i : "Deck complete") +
          '</h2><button class="secondary">Start again</button>';
        box.querySelector("button").onclick = () => {
          i = score = 0;
          refresh();
        };
        return;
      }
      const row = r.cards[i];
      box.innerHTML =
        "<small>Card " +
        (i + 1) +
        " of " +
        r.cards.length +
        '</small><button class="flash" type="button">' +
        esc(flipped ? row.a : row.q) +
        "</button>" +
        (quiz
          ? '<input placeholder="Type your answer" aria-label="Your answer"><div id="feedback"></div>'
          : "") +
        '<button id="flip" class="secondary">' +
        (quiz
          ? flipped
            ? "Next"
            : "Check"
          : flipped
            ? "Question"
            : "Reveal answer") +
        "</button>" +
        (!quiz ? '<button id="next" class="quiet">Next →</button>' : "");
      const next = () => {
        i++;
        flipped = false;
        refresh();
      };
      $("#flip").onclick = () => {
        if (quiz && flipped) return next();
        if (quiz) {
          const ok =
            box.querySelector("input").value.trim().toLowerCase() ===
            row.a.trim().toLowerCase();
          if (ok) score++;
          flipped = true;
          refresh();
          $("#feedback").textContent = ok
            ? "Correct!"
            : "The answer is shown above.";
          box.querySelector("input").hidden = true;
        } else {
          flipped = !flipped;
          refresh();
        }
      };
      if (!quiz) {
        box.querySelector(".flash").onclick = $("#flip").onclick;
        $("#next").onclick = next;
      }
    }
    refresh();
  }
  if (mini || innerWidth < 900)
    el.parentElement.scrollIntoView({
      block: "start",
      behavior: prefs.reduce ? "auto" : "smooth",
    });
}
function bindTool(t) {
  const form = $("#tool"),
    err = $("#error");
  let files = [],
    region = null;
  const loaded = (list) => {
    files = Array.from(list);
    const preview = $("#preview");
    if (!files.length) {
      preview.innerHTML = "";
      return;
    }
    preview.innerHTML =
      "<small>" + files.map((f) => esc(f.name)).join(", ") + "</small>";
    region = null;
    if (t.fields.startsWith("image")) {
      const slot = document.createElement("div");
      slot.className = "picture";
      const img = new Image();
      img.src = objectURL(files[0]);
      img.alt = "Image preview";
      img.draggable = false;
      slot.append(img);
      preview.append(slot);
      if (t.fields.includes("region")) {
        let origin = null;
        slot.classList.add("crop");
        const box = document.createElement("div");
        slot.append(box);
        function xy(e) {
          const b = img.getBoundingClientRect();
          return [
            ((e.clientX - b.x) / b.width) * 100,
            ((e.clientY - b.y) / b.height) * 100,
          ].map((v) => Math.max(0, Math.min(100, v)));
        }
        slot.onpointerdown = (e) => {
          origin = xy(e);
          slot.setPointerCapture(e.pointerId);
          e.preventDefault();
        };
        slot.onpointermove = (e) => {
          if (!origin) return;
          const [a, b] = origin,
            [x, y] = xy(e);
          region = [
            Math.min(a, x),
            Math.min(b, y),
            Math.abs(a - x),
            Math.abs(b - y),
          ];
          const [l, top, w, h] = region;
          Object.assign(box.style, {
            display: "block",
            left: l + "%",
            top: top + "%",
            width: w + "%",
            height: h + "%",
          });
          $("#selection").textContent =
            "Selected " +
            Math.round(w) +
            "% × " +
            Math.round(h) +
            "% of the image";
        };
        slot.onpointerup = slot.onpointercancel = () => (origin = null);
      }
    }
  };
  if ($("#sample"))
    $("#sample").onclick = () => {
      form.elements.text.value = demo(t);
      if (form.elements.other)
        form.elements.other.value = demo(t)
          .replace("Moon", "moon")
          .replace("gravity", "gravitational pull");
    };
  if ($("#file")) {
    $("#file").onchange = (e) => loaded(e.target.files);
    $("#drop").ondragover = (e) => {
      e.preventDefault();
      $("#drop").classList.add("drag");
    };
    $("#drop").ondragleave = () => $("#drop").classList.remove("drag");
    $("#drop").ondrop = (e) => {
      e.preventDefault();
      $("#drop").classList.remove("drag");
      loaded(e.dataTransfer.files);
    };
  }
  if ($("#record")) {
    const btn = $("#record");
    btn.onclick = async () => {
      if (record?.state === "recording") {
        record.stop();
        return;
      }
      try {
        capture = await navigator.mediaDevices.getUserMedia({ audio: true });
        const parts = [],
          stream = capture;
        record = new MediaRecorder(stream);
        record.ondataavailable = (e) => parts.push(e.data);
        record.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          if (form.isConnected) {
            loaded([
              new File(parts, "voice.webm", {
                type: parts[0]?.type || "audio/webm",
              }),
            ]);
            btn.textContent = "Record again";
            $("#run").disabled = false;
          }
        };
        record.start();
        btn.textContent = "Stop recording";
        $("#run").disabled = true;
      } catch {
        err.textContent =
          "Allow microphone access in the dashboard or choose an audio recording.";
      }
    };
  }
  if (form.elements.phys)
    form.elements.phys.onchange = (e) => {
      const labels = [
        ["Mass (kg)", "Acceleration (m/s²)"],
        ["Distance (m)", "Time (s)"],
        ["Mass (kg)", "Velocity (m/s)"],
        ["Work (J)", "Time (s)"],
      ][+e.target.value];
      for (const [i, k] of ["a", "b"].entries())
        form.elements[k].parentElement.firstChild.textContent = labels[i];
      form.elements.b.min = ["1", "3"].includes(e.target.value)
        ? "0.0000001"
        : "-1000000000000";
    };
  form.onreset = () => {
    if (active) {
      stopModel();
      active = false;
      seq++;
    }
    files = [];
    region = null;
    if ($("#preview")) $("#preview").innerHTML = "";
    err.textContent = "";
    $("#output").innerHTML = emptyResult();
    $("#run").disabled = false;
    if (form.elements.phys)
      setTimeout(
        () => form.elements.phys.dispatchEvent(new Event("change")),
        0,
      );
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (active) return;
    const opts = Object.fromEntries(new FormData(form));
    opts.files = files;
    opts.region = region;
    if (t.fields.includes("region") && !region) {
      err.textContent = "Choose a photo and drag over the area to edit.";
      return;
    }
    if (t.fields.includes("captions") && !files.length && !opts.text.trim()) {
      err.textContent = "Add captions or paste a transcript.";
      return;
    }
    const current = ++seq;
    active = true;
    err.textContent = "";
    $("#run").disabled = true;
    $("#output").innerHTML =
      '<div class="empty"><span class="spinner"></span><b id="progress">Working locally…</b><p>Keep this view open until the result is ready.</p>' +
      button("cancel", "Cancel", "X") +
      "</div>";
    if (panel) $("#output").scrollIntoView({ block: "nearest" });
    try {
      const { run } = await import("./engine.js");
      const r = await run(t.id, opts, (msg) => {
        if (seq === current && $("#progress")) $("#progress").textContent = msg;
      });
      if (current !== seq) return;
      showResult(r, t);
      if (prefs.remember)
        save(
          "recent",
          [t.id, ...prefs.recent.filter((id) => id !== t.id)].slice(0, 20),
        );
    } catch (error) {
      if (current !== seq) return;
      err.textContent = error.message || "Check your input and try again.";
      $("#output").innerHTML = emptyResult();
    } finally {
      if (current === seq) {
        $("#run").disabled = false;
        active = false;
      }
    }
  };
  if (job) {
    if (job.text && form.elements.text) form.elements.text.value = job.text;
    if (job.image) {
      const data = Uint8Array.from(atob(job.image.split(",")[1]), (c) =>
        c.charCodeAt(0),
      );
      loaded([new File([data], "selection.png", { type: "image/png" })]);
    }
    if (job.note) err.textContent = job.note;
    job = null;
  }
}
if (storage)
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let redraw = false;
    for (const [k, v] of Object.entries(changes)) {
      if (JSON.stringify(prefs[k]) === JSON.stringify(v.newValue)) continue;
      prefs[k] = v.newValue;
      redraw = true;
    }
    if (redraw) {
      apply();
      if (!get(view) && !search) draw();
    }
  });
view =
  location.hash.slice(1) ||
  (document.body.classList.contains("settings") ? "settings" : "home");
if (view.startsWith("job/") && hasChrome) {
  const key = view.split("/")[1];
  job = (await chrome.storage.session.get(key))[key];
  await chrome.storage.session.remove(key);
  view = String(job?.id || "home");
  history.replaceState(null, "", "#" + view);
}
if (!titles[view] && !get(view)) view = "home";
shell();
draw();
