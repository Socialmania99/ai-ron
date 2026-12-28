# AiRon Offline Studio v1.0.0

AiRon v1.0.0 is a Manifest V3 extension for desktop Chrome 138 and later. The 120 tools are available from a full dashboard, a toolbar launcher and the side panel. The extension includes model weights, JavaScript, WebAssembly, icons and fonts. It has no runtime installer, server process, API key, telemetry, remote host permissions or account.

## Download and install

[Download **AiRon-v1.0.0.zip**](https://github.com/Socialmania99/ai-ron/releases/download/v1.0.0/AiRon-v1.0.0.zip) from **Releases → v1.0.0 → Assets**. This is the complete offline build. GitHub’s automatic source archives can omit the bundled models and libraries. The website and extension code are included here for development.

[Release notes](RELEASE.md) · [Privacy](PRIVACY.md) · [Test results](tests/qa-summary.csv)


1. Extract the release ZIP into a permanent folder. Keep all 110 files together.
2. Visit `chrome://extensions`, enable **Developer mode** and choose **Load unpacked**.
3. Choose the extracted folder containing `manifest.json`. For a development checkout, restore the local assets first as described below.
4. Pin **AiRon**. Open its toolbar popup and select **Open dashboard**. Use **Ctrl + Shift + Y** or **Command + Shift + Y** on macOS for the side panel. Change conflicting keys in `chrome://extensions/shortcuts`.

The 305 MiB compressed release expands to about 440 MiB. Models load from the installation folder when first used. Keep the tool open while it runs. Large files and long prompts need more RAM and time. The small English language model works best with specific, short requests. Local CPU speed will affect latency.

## Working with AiRon

- Type a tool name or an original tool name. Press **Ctrl + K** or **Command + K** to search. Star a tool to move it into Quick access. Up to six favorites appear in the popup.
- Run simple text tools inside the popup. Media and heavier tasks open in the dashboard to prevent work from being interrupted when the popup closes.
- Use the page or selection context menu to prefill a tool. Review the input and select **Run tool**. Protected pages and cross-origin images can require a manual paste or file selection.
- Drag over the image to set a rectangle for clothing, teeth and eraser tools. Flat background removal samples the upper-left pixel. Use Portrait for people.
- For slides, use the first line as the title. Add one line per slide. Separate the heading from the body with a vertical bar. The first 32 slides are exported.
- For flashcards or a quiz, enter one term and definition per line, separated by a colon.
- Settings control theme, reduced motion and tool history. Clear history or disable it at any time. Download important results before closing a tab.

## Offline scope

The [QA report](QA.html) maps all 100 original entries to the current tools and identifies the 20 additions. Each entry has a working local action. Several original labels described a cloud service or an identity the original code did not actually provide.

| Area | Local implementation and limits |
| --- | --- |
| Writing and reasoning | SmolLM2 135M Q4, focused prompts, deterministic helpers and templates. Proprietary assistant names are search aliases only. Drafts can change meaning, make mistakes or give invalid code. Review before use. |
| Speech | Whisper Tiny English performs local transcription. Microphone recording requires permission. Choose Chrome-decodable media such as WAV or WebM with Opus, up to 30 minutes. Flite provides English WAV speech. Voice analysis estimates pitch and volume without imitating an individual. |
| Translation | The two OPUS-MT models translate English into Hindi or Spanish. English OCR and a Devanagari font for Hindi PDF exports are bundled. Short, clean sentences work best. |
| YouTube | Work with pasted transcripts, SRT, VTT, TXT or visible transcript segments on an open video page. Network fetching of arbitrary video URLs is removed. Untimed lines receive four-second intervals. |
| Documents | PDF search returns passages with page numbers. Use selectable text. Export scanned pages to PNG for OCR. DOCX and XLSX exports reflow text or values. Complex formatting, formulas, embedded objects and image-only PDFs need review. PDF-to-Excel groups text by coordinates. |
| Images | MODNet portrait masks, pixel filters, rectangular interpolation, mirrored borders and color transforms. Text-driven designs are procedural landscapes, posters and patterns. No cloud diffusion or brand-specific generation. ID layouts are drafts, with no official acceptance guarantee. |
| Study | Arithmetic, linear and quadratic equations, four common physics formulas, basic chemical balancing, keyword notes, cloze questions, quiz cards and diagrams. Graph zeros are sampled. |
| Detection | Writing, metadata and texture statistics describe patterns. They cannot prove authorship or establish whether AI was used. |

## Repository layout

| Path | Contents |
| --- | --- |
| `extension/` | AiRon source, manifest, icons and UI. Restore the two asset folders before loading a source checkout. |
| `extension/models/` | Provided in the release ZIP. Local weights and the chunk index. Files ending in .part0, .part1 and so on are read automatically. Never join or rename them. |
| `extension/vendor/` | Provided in the release ZIP. Browser libraries, fonts, speech synthesizer, OCR assets and WASM. See `extension/THIRD-PARTY-NOTICES.txt` for notices and modifications. |
| `docs/` | Responsive, static GitHub Pages site with a searchable directory, light and dark modes, local assets and four live text demos. |
| `tests/` | Development-only fixture tests, simulated Chrome event checks and exported file validation. |
| `QA.html` | Standalone, searchable results and compatibility notes. |

## Publish with a browser

1. Extract the small Browser-Upload ZIP on your computer. Open the extracted folder and select its contents, including `docs/`, `extension/`, `tests/`, `tools/` and the root files. Drag that selection into **Add file → Upload files** at the repository root, then commit. Check that `docs/index.html` and `README.md` are in place. Keep ZIP files and the outer folder off the upload screen.
2. Open **Releases → Draft a new release** or edit the existing release for **v1.0.0**. Attach the complete **AiRon-v1.0.0.zip** as one intact release asset. Publish the release. The website uses this exact tag and filename.
3. Under **Settings → Pages**, select **Deploy from a branch**, your published branch, and **/docs**. Save. For a custom domain set `window.aironProject` in `docs/release.js` to your actual `owner/repository` before publishing. Project sites on github.io detect the repository automatically.
4. Check the site download. The extension ZIP has 320,044,852 bytes. Its SHA-256 is in [RELEASE.md](RELEASE.md). Once installed, the extension uses local files only.

The complete extension download already includes all 85 model and vendor files. If you also want them in the Git branch, merge the two folders from the release into `extension/` through a local clone, or use the optional asset batches. For each batch drag its inner `extension/` folder to the repository root, keeping all existing files. Commit each batch separately. Skip this step if the release alone should host those assets.

## Restore a development checkout

Users installing the release can skip this section. For local development, use Python 3.10 or newer and the original release ZIP. Place the ZIP in the parent directory of the checkout, open a terminal at the repository root, then run

```sh
python tools/restore_assets.py ../AiRon-v1.0.0.zip
python tools/restore_assets.py --check
python tests/check_release.py ../AiRon-v1.0.0.zip
```

The first command verifies the original ZIP and fills in missing files under `extension/models/` and `extension/vendor/`. It uses no network and leaves existing files untouched. The second checks the 85 asset hashes and the third compares an unmodified checkout with the official release. To restore by hand, copy those two folders out of the release into `extension/`. You can then load `extension/` unpacked or run the tests. With the optional asset batches fully committed, you can proceed directly to verification.

## Rebuild and test

Run `python tests/check_release.py` to check the version across the extension, release notes, QA report and GitHub Pages site. To verify the original release ZIP against this checkout and its recorded SHA-256, append the path to `AiRon-v1.0.0.zip`. The local packaging script uses `AiRon-v1.0.0-Extension.zip`; the published release asset is named `AiRon-v1.0.0.zip`. Rebuilt ZIPs may have different timestamps and checksums.

To repackage an assembled checkout, run `python tools/package.py` with Python 3.10 or later. This developer command only builds a ZIP. No Python components ship in the extension.

For browser tests, install Node.js 22+, Playwright and its Chromium browser in a development environment. Run the following from the root. Set the environment variable `CHROME` to a Chromium executable to override the default. Use `UI=1` for actual dashboard forms and omit it for direct engine tests. Optional numeric arguments select individual tool IDs.

```sh
npm install --no-save playwright
npx playwright install chromium
node tests/bridge.cjs
UI=1 node tests/check.cjs
python -m pip install Pillow pymupdf python-pptx python-docx openpyxl
python tests/validate_exports.py
```

The tests serve files from memory with Playwright request interception, apply the manifest CSP and isolation headers, and reject any external URL. Synthetic fixtures are included. The bridge test uses API doubles. Real Chrome toolbar, permissions and native menu behavior still require manual inspection. See the checklist in QA.html.
