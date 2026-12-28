# AiRon Offline Studio v1.0.0

The release brings the original 100 tool entries into a self-contained Chrome extension and adds 20 utilities for working with text, images, dates, code and audio. Open the full dashboard, star frequently used tools and use them from the toolbar or side panel.

## Installation

Download the extension asset below, extract it and use **Load unpacked** at `chrome://extensions` with Developer mode enabled. Select the folder containing `manifest.json`. Desktop Chrome 138 or newer is required. Keep all model files and the installation folder in place.

## Changes

- Replaced the Python server and cloud API setup with packaged local models and browser processing.
- Added full-tab tools, six popup shortcuts, quick search, favorites, recent tools, dark mode, reduced motion and a docked panel.
- Added local OCR, English transcription, English narration, English-to-Hindi and English-to-Spanish translation, and portrait segmentation. A bundled Devanagari font keeps Hindi translation PDFs readable offline.
- Added download support for PDF, PPTX, DOCX, XLSX, WAV, GIF, PNG, SRT and other local formats.
- Included a searchable feature map and reproducible QA fixtures in the repository.

## Known limits

Cloud-branded assistants are replaced by local workflows. Caption tools use visible or supplied transcripts. The artwork tools generate procedural graphics. Image repair uses selected regions and pixel operations. Document layout can change during conversion. Review all generated text and translations. The QA report identifies simulated browser checks and the remaining native Chrome checklist.

## Release asset

[AiRon-v1.0.0.zip](https://github.com/Socialmania99/ai-ron/releases/download/v1.0.0/AiRon-v1.0.0.zip) · 320,044,852 bytes

SHA-256 `703a15463c4beb9dc88bd3d28f565bdc75bf740f40024e88f56a1dfdfa04b4b8`
