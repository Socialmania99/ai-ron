// Every capture is initiated by a toolbar or context-menu action on the active tab.
const menus = {
  selection: [
    [102, "Summarize selection"],
    [4, "Rewrite naturally"],
    [3, "Check writing signals"],
    [23, "Read aloud"],
    [46, "Make flashcards"],
    [45, "Create mind map"],
    [52, "Create notes"],
    [10, "Solve math"],
    [115, "Translate selection"],
    [101, "Count words"],
  ],
  image: [
    [81, "Remove background"],
    [90, "Upscale"],
    [63, "Sharpen"],
    [91, "Restore photo"],
    [67, "Cartoon filter"],
    [99, "Pencil sketch"],
    [9, "Extract text"],
    [27, "Image summary"],
    [59, "Check image signals"],
  ],
  page: [
    [102, "Summarize this page"],
    [72, "Cite this page"],
    [45, "Create mind map"],
    [25, "Create podcast"],
    [1, "Read visible YouTube transcript"],
    [2, "Summarize visible captions"],
  ],
  link: [
    [106, "Make QR code for link"],
    [72, "Cite link"],
  ],
};
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    for (const [context, items] of Object.entries(menus))
      for (const [id, title] of items) {
        const item = { id: context + "-" + id, title, contexts: [context] };
        if ([1, 2].includes(id))
          item.documentUrlPatterns = ["https://*.youtube.com/*"];
        chrome.contextMenus.create(item);
      }
    chrome.contextMenus.create({
      id: "home",
      title: "Open AiRon v1.0.0 dashboard",
      contexts: ["all"],
    });
  });
});
async function dashboard(job) {
  let hash = "home";
  if (job) {
    const key = crypto.randomUUID();
    await chrome.storage.session.set({ [key]: job });
    hash = "job/" + key;
  }
  return chrome.tabs.create({
    url: chrome.runtime.getURL("dashboard.html#" + hash),
  });
}
async function extract(tab, id, src) {
  try {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [id, src || null],
      func: (id, src) => {
        if (src) {
          const im = [...document.images].find(
            (el) => el.currentSrc === src || el.src === src,
          );
          if (
            !im ||
            !im.naturalWidth ||
            im.naturalWidth * im.naturalHeight > 12000000
          )
            return {};
          const c = document.createElement("canvas");
          c.width = im.naturalWidth;
          c.height = im.naturalHeight;
          c.getContext("2d").drawImage(im, 0, 0);
          try {
            const data = c.toDataURL();
            if (data.length < 7000000) return { data };
          } catch {}
          return {};
        }
        if (id === 1 || id === 2)
          return {
            text: [
              ...document.querySelectorAll(
                "ytd-transcript-segment-renderer, transcript-segment-view-model",
              ),
            ]
              .map((x) => x.innerText)
              .join("\n"),
          };
        const selected = String(getSelection()).trim();
        return {
          text: (
            selected ||
            (document.querySelector("article,main") || document.body).innerText
          ).slice(0, 70000),
          title: document.title,
          url: location.href,
        };
      },
    });
    return r.result || {};
  } catch {
    return {};
  }
}
async function openContext(info, tab) {
  if (info.menuItemId === "home") return dashboard();
  const [context, value] = String(info.menuItemId).split("-"),
    id = +value;
  let job = { id };
  if (context === "selection") job.text = info.selectionText;
  else if (context === "link")
    job.text =
      id === 72
        ? [info.linkUrl, "", "n.d.", info.linkUrl].join("\n")
        : info.linkUrl;
  else {
    const pg = await extract(tab, id, info.srcUrl);
    if (context === "image") {
      if (pg.data) job.image = pg.data;
      else
        job.note =
          "Chrome could not copy these pixels locally. Save the image and choose it here.";
    } else if (id === 72)
      job.text = [pg.title || tab.title, "", "n.d.", pg.url || tab.url].join(
        "\n",
      );
    else if (pg.text?.trim()) job.text = pg.text.trim();
    else
      job.note = [1, 2].includes(id)
        ? "Open the transcript on the video page first, or paste the captions here."
        : "Chrome could not read this page. Paste the text to continue.";
  }
  await dashboard(job);
}
chrome.contextMenus.onClicked.addListener((info, tab) =>
  openContext(info, tab).catch(() => dashboard()),
);
chrome.commands.onCommand.addListener((name, tab) => {
  if (name === "open-dashboard") dashboard();
  if (name === "open-panel" && tab?.windowId != null)
    chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => dashboard());
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (
    msg?.type !== "page" ||
    !sender.url?.startsWith(chrome.runtime.getURL(""))
  )
    return;
  chrome.tabs
    .query({ active: true, currentWindow: true })
    .then(async ([tab]) => {
      const pg = await extract(tab, msg.id);
      const result = {
        id: msg.id,
        text: pg.text || "",
        note: pg.text
          ? ""
          : "Chrome could not access this page. Paste your text below.",
      };
      await dashboard(result);
      reply({ ok: true });
    })
    .catch(() => reply({ ok: false }));
  return true;
});
