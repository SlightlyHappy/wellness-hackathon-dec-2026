# Openwear metrics adjustments

## Demo outcome

Connect one phone through Open Wearables and show its latest synced steps on Carewell Home in **What your body is saying**. Show active calories when the source supplies them. A wearable is optional. The check-in remains available before a device is connected.

## What exists today

- The public Carewell provider list advertises Oura, Withings and WHOOP in mock mode. Apple Health and Health Connect are unavailable through that list.
- The Home card reads weekly trends from Carewell's `GET /api/biometrics`. Demo seeding can create provider rows, and Profile currently uses those rows to infer whether a provider is connected.
- The deployed Open Wearables API exposes user invitations, provider connections, activity summaries and time series. Its activity summary schema includes `steps`, `active_calories_kcal`, `distance_meters` and `active_minutes`. A field's presence in the schema does not guarantee the phone will send a reading.

## Implementation

1. **Link the account.** Store a server-side mapping between an authenticated Carewell user and their Open Wearables user ID. Generate a single-use invitation code with `POST /api/v1/users/{user_id}/invitation-code`. Redeem it in the Open Wearables Connect app, grant Apple Health or Health Connect permissions and complete the first sync. Keep the Open Wearables API key on the server.
2. **Read connection and sync status.** Query Open Wearables `GET /api/v1/users/{user_id}/connections` for the mapped user. Track whether the first data sync has succeeded and return the latest verified sync time. A demo row or an issued invitation alone does not establish a live connection.
3. **Read today's metrics.** Query `GET /api/v1/users/{user_id}/summaries/activity` with `start_date` and `end_date` for the carer's local day. Return a small dashboard payload through the Carewell API with connection status, source, last sync time, steps and active calories. Use a single source or a verified deduplicated total to avoid double-counting phone and watch steps.
4. **Update the Home card.** Show **Connect device**, **Waiting for first sync**, or readings with their source and last sync time. Keep synthetic values labelled **Demo** and display unavailable metrics as missing. A reported zero is a valid reading. Refresh after initial pairing and when the user returns to Home.
5. **Verify overnight intervals separately.** Query `GET /api/v1/users/{user_id}/timeseries` for a known overnight window using `start_time` and `end_time`. Check the returned timestamps, source, resolution and coverage. If only daily totals are available, ship today's totals and keep the overnight view in sample mode. See the [overnight activity data handoff](overnight-activity-data.md).

## Deployment checks

- Confirm the deployed Open Wearables instance has a working test invitation, the server-side API key and a physical iPhone or Android test phone with a completed sync.
- Use an authenticated test deployment for personal readings. The public Carewell demo session endpoint issues tokens for caller-selected personas, so the public environment should continue using synthetic data.
- Compare today's steps with the selected source on the test phone after a known walk and a fresh sync. Confirm the displayed source and sync time, then check that a missing calorie reading remains unavailable. Confirm the check-in still works with the device disconnected.
- Treat these metrics as context the carer can choose to discuss. Device readings alone should not produce a care-log factor, change the tier or trigger medical guidance.

[Deployed Open Wearables API schema](https://ow-api.bearsystems.co.uk/openapi.json) · [Public Carewell provider list](https://carewell-pwa.vercel.app/api/providers) · [Open Wearables Connect](https://openwearables.io/platform/connect-app)
