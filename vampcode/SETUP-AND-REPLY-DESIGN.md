# Vampcode setup and reply presentation

Setup: a Windows installer for existing Vampcode users, with an obsidian canvas and the existing crimson fang. Energy 2 / rhythm 2 / motion 2. The left rail holds the mark and a short orbit; it signals entry and completion without moving the controls. The main column separates install context from the primary action, and uses the native Windows UI font so small labels stay readable.

Chat: an answer-first developer timeline for Vampcode users, with no separate activity panel. Energy 1 / rhythm 2 / motion 1. The reply itself is the focal point. Motion shows when the reply starts, then leaves reading uninterrupted. Existing tool rows and inline failure or retry text remain useful without adding another card.

Both changes use the existing brand and real status text. Do not use motion alone to communicate an outcome. Setup animation follows Windows Animation effects; reply motion follows prefers-reduced-motion.

## Delivery check

- Readability and layout: PASS. The Windows QA finish screen showed both full option labels in off-white on obsidian. The welcome, extraction and finish screenshots showed no cropped content. The actual reply remains readable without a card or overlay.
- Controls and states: PASS. A disposable Windows QA payload exercised Install, real extraction progress, Show details, Finish with both default and opposite checkbox choices, and Cancel before extraction. The test never installed or launched the production application. The reply test used a local mock and retained the ordinary tool and error views.
- Motion: PASS. Window captures showed actual movement in the fang artwork. The production installer honors the Windows system motion setting and returns to a stable frame in under four seconds. The actual response uses a short arrival animation and the reply smoke verifies the explicit reduced-motion setting.
- Theme and typography: PASS. The fang, the crimson action accent, and the obsidian surface continue the existing Vampcode identity. Neutral native controls and the Windows UI font keep labels, focus and button states legible. The setup artwork reserves its space instead of shifting the content.
- Content and purpose: PASS. The setup explains what is installed and which data is untouched. The installer uses actual progress, not a simulated percentage. No unsupported features, fake claims, generic marketing labels, or new navigation were added. Existing chat answer text stays first.
- Scope: Windows Preview setup and the chat reply surface. Existing uninstall UI, provider routing, and ambient background behavior were not redesigned.

## Thinking tree direction

Energy 1 / rhythm 2 / motion 2. This is an activity trail in a coding transcript, not a new dashboard. Put one unboxed disclosure directly under its own prompt. A narrow branch rule and small status dots make work easy to scan; the answer still owns the reading area. Use the existing crimson accent for work in progress, not every row. Present observed steps and only summaries the provider explicitly makes available, with a clear no-summary state where needed. Markdown quotes keep the left rule but use no filled background. Animation is short and limited to opacity and transforms; reduced motion leaves everything fully readable.