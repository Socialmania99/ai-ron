// Simulate only Chrome-owned events and state. These checks do not launch the Chrome toolbar.
const assert = require("node:assert/strict");
const path = require("node:path"),
  fs = require("node:fs");
const root = path.resolve(
  process.env.EXT || path.join(__dirname, "../extension"),
);
const man = JSON.parse(fs.readFileSync(root + "/manifest.json"));
assert.equal(man.manifest_version, 3);
assert.equal(man.version, "1.0.0");
assert.equal(man.version_name, "v" + man.version);
assert(man.action.default_title.includes(man.version_name));
assert(!man.host_permissions);
for (const f of [
  man.action.default_popup,
  man.options_page,
  man.side_panel.default_path,
  man.background.service_worker,
  ...Object.values(man.icons),
])
  assert(fs.existsSync(root + "/" + f));
const menus = [],
  store = {},
  tabs = [],
  opened = [],
  tab = { id: 5, windowId: 42, title: "Reading", url: "https://example.org" };
function event() {
  return {
    addListener(fn) {
      this.trigger = fn;
    },
  };
}
global.chrome = {
  runtime: {
    onInstalled: event(),
    onMessage: event(),
    getURL: (s) => "chrome-extension://test/" + s,
  },
  contextMenus: {
    removeAll: (f) => f(),
    create: (o) => menus.push(o),
    onClicked: event(),
  },
  commands: { onCommand: event() },
  storage: { session: { set: async (d) => Object.assign(store, d) } },
  tabs: { create: async (t) => tabs.push(t.url), query: async () => [tab] },
  sidePanel: { open: async (opt) => opened.push(opt.windowId) },
  scripting: {
    executeScript: async (req) => [
      {
        result: req.args[1]
          ? { data: "data:image/png;base64,AAAA" }
          : { title: tab.title, url: tab.url, text: "A short page." },
      },
    ],
  },
};
require(root + "/background.js");
(async () => {
  chrome.runtime.onInstalled.trigger();
  assert.equal(menus.length, 28);
  assert.equal(new Set(menus.map((m) => m.id)).size, 28);
  for (const menu of menus) {
    const { id } = menu;
    await chrome.contextMenus.onClicked.trigger(
      {
        menuItemId: id,
        selectionText: "selected text",
        linkUrl: "https://example.org",
        srcUrl: id.startsWith("image-")
          ? "https://example.org/local.png"
          : null,
      },
      tab,
    );
    const url = tabs.at(-1);
    if (id === "home") {
      assert(url.endsWith("dashboard.html#home"));
      continue;
    }
    const job = store[url.split("job/")[1]];
    assert(job);
    assert.equal(job.id, +id.split("-")[1]);
    if (id.startsWith("image-")) assert(job.image);
    if (id.startsWith("selection-")) assert.equal(job.text, "selected text");
  }
  chrome.commands.onCommand.trigger("open-panel", tab);
  assert.equal(opened[0], 42);
  const ok = await new Promise((resolve) =>
    chrome.runtime.onMessage.trigger(
      { type: "page", id: 102 },
      { url: chrome.runtime.getURL("popup.html") },
      resolve,
    ),
  );
  assert(ok.ok);
  assert.equal(store[tabs.at(-1).split("job/")[1]].text, "A short page.");
  chrome.scripting.executeScript = async () => {
    throw Error("Restricted");
  };
  await chrome.contextMenus.onClicked.trigger({ menuItemId: "page-102" }, tab);
  assert(store[tabs.at(-1).split("job/")[1]].note);
  console.log(
    "Manifest references, 28 simulated menu actions, keyboard dispatch, page request and restricted-page fallback passed.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
