# Carewell PWA

Enter a fictional care note and answer any follow-up. When Carewell has enough detail, it asks once if you want to add anything. Choose **End check-in** at any time, or reply that you are done after the invitation, to see the recap. Choose **Change something** to edit the log before saving, or review a possible safety concern if the app flags one. Start a second check-in on the same device and mention the same person or topic to exercise local history. **About you** saves an optional preferred name and background on this device. It does not create an account.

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

## Test OpenAI locally

Run this from the repository root. Carewell reads `OPENAI_API_KEY` from the existing local `carewell/api/.env`, or from your terminal if the file has no key. Open **http://127.0.0.1:8001** for the live test.

```powershell
node carewell/openai/server.mjs
```

Use fictional details. OpenAI receives the current dialogue, the optional profile, and up to two selected 500-character history excerpts with available dates. It writes the follow-up and summarises the check-in, while medical requests and possible safety concerns use fixed support messages. The PWA validates the response, saves only after the carer approves, and evaluates the tier locally. The local server only listens on this computer. The static Vercel PWA uses the built-in responder.

**OpenAI used** appears beside a reply after a successful OpenAI call. The voice comes from the device. Where the browser exposes a suitable local voice, Carewell prefers a woman's voice and offers **Voice settings** when multiple options are available.
