# AiRon data handling

Applies to AiRon Offline Studio v1.0.0.

AiRon processes chosen files, prompts, page selections and recordings inside the extension. It makes no remote inference requests, loads no third-party executable code at runtime, and uses no external analytics, advertising or user accounts. Models and local libraries are included in the distribution. The public documentation site is separate from the extension.

## Permissions

| Permission | Purpose |
| --- | --- |
| activeTab and scripting | Read a selection, visible transcript, page text or allowed image pixels when a user invokes a relevant toolbar or context action. |
| contextMenus | Offer shortcuts for selected text, pages, images and links. |
| sidePanel | Show the compact workspace beside an open page. |
| storage | Remember preferences, favorites and up to 20 recent tool IDs. Pass one-time context data to the dashboard in session storage. |

Microphone access is requested when the user starts recording. Recording stops on the stop action or when leaving the tool. Chrome controls availability and consent. There are no persistent host permissions.

## Retention

Tool inputs, model state and results may remain in memory while the tool is open. Page information passed to a dashboard is removed from session storage when the dashboard retrieves it. If the tab fails to open, the temporary handoff can remain until the browser session ends. Recent tools store IDs and exclude the source content. Users may disable history or clear it in Settings. Local settings are removed when the extension is uninstalled. Downloaded files and copied text remain under the control of the operating system and browser.

The extension does not control other sites, browser sync, clipboard managers or the destination folder used by the browser for downloads.
