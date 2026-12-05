# Carewell PWA

The prototype uses a built-in conversational responder. Enter a fictional care note, answer the follow-up, review the draft, and save it. Start a second check-in on the same device and mention the same person or topic to exercise local history.

The carer confirms factors and safety flags on the draft. The rules in `tier.mjs` use distinct factors from Monday-based weeks and apply R1–R6 in order. Safety flags apply to the check-in that recorded them. The saved tier is a snapshot. The prototype relies on the carer to flag safety concerns and never infers that silence means safety.

## Run locally

From the repository root:

```powershell
python -m http.server 8000 --directory carewell/pwa
```

Open http://localhost:8000. Use the Vercel HTTPS URL for testing on another device.

Try “I was up twice with Dad last night”, answer “Three nights this week”, then edit and save the draft. Reload and enter “Dad needed help again” to see the link to the saved log.

## Run the tests

From the repository root in a separate terminal:

```powershell
npm.cmd --prefix carewell/tests test
npm.cmd --prefix carewell/tests ci
npm.cmd --prefix carewell/tests run test:e2e
```

The end-to-end suite uses installed Microsoft Edge and starts its own local Python server. Its phone-sized viewports cover the web flow. Check home-screen installation, keyboard dictation, and audible playback on physical phones.

## Preview on Vercel

Set the project Root Directory to `carewell/pwa`, Framework Preset to **Other**, and serve the root directory as static files. Use the same preview URL when testing saved history. A different browser, device, or preview hostname has its own storage.

- On iPhone, open the URL in Safari and use **Share → Add to Home Screen**.
- On Android, open the URL in Chrome and use the browser menu to install.

Check that the app launches from the home screen, keyboard dictation enters editable text, a local English voice reads replies when available, and a saved log remains visible after closing and reopening. The service worker caches app files. Care logs are stored in IndexedDB until deleted or cleared by the browser.

## Connect a backend later

The responder entry point is `advance` in `conversation.mjs`. It receives the current check-in and the logs already saved on the phone. An API integration can send the current check-in and only the selected history excerpts. Keep model credentials on the server.
