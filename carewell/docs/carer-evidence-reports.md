# Carer evidence reports

## UK routes

The reviewed national guidance does not specify a universal NHS report for paying a family carer. The diary is supporting evidence. Each recipient uses its own assessment, care-planning or claim process.

| Route | Recipient and decision | Evidence to bring |
| --- | --- | --- |
| Carer’s assessment in England | Council adult social care considers the carer’s needs and the effect of caring on their life. | Responsibilities, willingness and ability to continue, effects on physical and mental health, work, relationships and breaks, and the support sought. [NHS guidance](https://www.nhs.uk/social-care-and-support/support-and-benefits-for-carers/carer-assessments/) |
| Council direct payment in England | The council considers assessed needs and agreed outcomes. Paying a close relative in the same household for care requires a council determination that it is necessary. | Care provided, outcomes, available alternatives, backup support, and why a proposed arrangement is necessary. [Care and support statutory guidance, chapter 12](https://www.gov.uk/government/publications/care-act-2014-supporting-implementation/care-and-support-statutory-guidance#chapter-12-direct-payments) |
| NHS Continuing Healthcare in England | The assessment team considers the cared-for person’s needs. The multidisciplinary team completes the Decision Support Tool and makes an eligibility recommendation. | Dated examples of the nature, intensity, complexity and unpredictability of needs, including frequency, duration, interacting needs and the person’s or representative’s views. [Decision Support Tool guidance](https://www.gov.uk/government/publications/nhs-continuing-healthcare-decision-support-tool/nhs-continuing-healthcare-decision-support-tool-guidance) |
| NHS personal health budget in England | The integrated care board considers the personalised care and support plan. A healthcare direct payment can pay a family member or friend in the same household only where the ICB is satisfied that the arrangement is necessary to meet the need for that service or to promote the welfare of a child for whom payments are made. | Agreed care needs and outcomes, tasks and support arrangements, why the proposed person is needed, and cover when they are unavailable. [NHS England direct payments guidance](https://www.england.nhs.uk/long-read/guidance-on-direct-payments-for-healthcare-understanding-the-regulations/) |
| Carer’s Allowance in England and Wales | DWP administers the benefit. The claim has a 35-hour-per-week care requirement among other criteria. | Care tasks and verified hours for one care recipient. The official claim separately requests personal, work and benefit information. [Eligibility](https://www.gov.uk/carers-allowance/eligibility) · [Claim process](https://www.gov.uk/carers-allowance/how-to-claim) |

Scotland uses [Carer Support Payment](https://www.mygov.scot/carer-support-payment). Northern Ireland has its own [Carer’s Allowance process](https://www.nidirect.gov.uk/articles/carers-allowance). The current templates cover the jurisdictions shown in the table. Confirm any local evidence or submission requirements with the intended recipient.

## Integration with the care log

The PWA calls `readLogs()` from `storage.mjs` to read the existing IndexedDB `carewell` database, version 1, and its `logs` store. Storage is scoped to the browser and app origin. A different deployment hostname cannot access the original hostname’s diary. The report can run alongside the check-in agent without a database migration or a shared backend database.

1. Open **Care history → Prepare a care evidence report**. Pick a recipient, narrow the dates, review and select entries for one person, and add any sharing details as a carer’s statement.
2. The intake stage reads `care`, optional `context`, and the date fields from the selected records. It treats `occurredOn` as the date of care, keeps undated events visibly undated, and uses `capturedOn` or the older record’s UTC `savedAt` date only as the recording date. There are no structured durations or care-recipient IDs in the current diary. The carer can add verified hours and identify the care recipient in their statement.
3. **Build report on this device** assembles the source diary and route guidance on the device and works offline once the app shell has been cached. **Group entries with AI** is available when configured and sends the selected care and context text, dates, route and temporary references to the report server. User-entered statements, original record IDs, profile information, conversation turns, and the app’s wellbeing tier and flags are omitted as separate fields. Free text may itself contain identifying or health information.
4. The optional model maps source-field references to route topics. Both server and browser validate the response against the same contract. The preview renders the original fields and references under those topics, followed by the complete selected diary. The model does not supply rendered prose, duration totals, clinical assessments or benefit decisions. Invalid output, timeouts and oversized requests fall back to the on-device diary.
5. The carer reviews the result and uses **Print or save as PDF** through the device’s print dialog. The app does not persist a second copy of the report or submit it to any recipient.

## Hosting and model handoff

The browser uses `GET /api/report` for availability and `POST /api/report` for grouping. Version 1 accepts `{ version: 1, route, evidence }`, where each evidence entry has `ref`, `care`, `context`, `occurredOn` and `capturedOn`. Dates use YYYY-MM-DD or null. A successful response contains `{ version: 1, grouping }`, where the keys are the route topics and the values are arrays of up to four source-field references. The server accepts up to 100 entries, 36,000 combined text characters and a 180,000-byte JSON body. On-device reports have no model limits.

- **Static PWA:** the existing Python server works as before and reports are assembled locally.
- **Local Node:** run `node carewell/openai/server.mjs` and open the origin printed by the server. The report API has independent model settings.
- **Vercel:** use the existing `carewell/pwa` project root and the Node function in `api/report.mjs`. Serve it on the PWA’s origin. Deploy previews with access protection before enabling AI grouping.
- **Coworker’s server:** mount `configuredReportHandler(env, browserOrigin)` or `createReportHandler({ groupEvidence, origin })` at the same-origin route. The injected function receives `{ route, evidence, signal }` and returns the grouping object. A reverse proxy can keep the API on the PWA origin while the app server calls the model over the private network.

Set these on the server to enable the OpenAI-compatible adapter:

| Environment variable | Value |
| --- | --- |
| `CAREWELL_REPORT_BASE_URL` | OpenAI-compatible base URI including the API prefix, for example `http://127.0.0.1:11434/v1` (falls back to `https://openrouter.ai/api/v1` when `OPENROUTER_API_KEY` is set) |
| `CAREWELL_REPORT_MODEL` | The model ID on the configured service (falls back to `OPENROUTER_MODEL` or `google/gemini-2.5-flash-lite`) |
| `CAREWELL_REPORT_API_KEY` | Optional server-side bearer key for the model service (falls back to `OPENROUTER_API_KEY`) |

When an active device session exists (`storedBiometrics()`), `/report.html` also offers an opt-in **Include device signals** checkbox that renders a `Device signals (synthetic demo data)` summary in the screen and print report with an explicit non-clinical/non-statutory caveat; device signals are never included in the `/api/report` grouping payload.

The adapter appends `/chat/completions`. From a Vercel function, use a model endpoint reachable by that function. Loopback refers to the function’s own runtime. The report API checks browser origin, uses a 20-second model deadline and sends no-store responses. Origin checks do not provide user authentication. Before use with real care data, put model access behind authenticated deployment or app infrastructure, apply rate limits, and complete the repository’s privacy and clinical-safety review. Keep request bodies out of infrastructure logs and agree the model provider’s processing and retention terms.
