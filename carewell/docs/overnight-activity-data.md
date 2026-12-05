# Overnight activity data handoff

Carewell currently stores one `biometric_daily` row per user, source, and date. `GET /api/biometrics` exposes daily `steps`, `active_minutes`, and weekly trends. Those fields answer how much activity was recorded that day. An overnight timeline needs intervals from the source.

| Source | Data to look for | How Carewell could use it |
| --- | --- | --- |
| iPhone without a wearable | Apple HealthKit step-count samples with start and end dates, filtered to the phone source | Show walking intervals after consent through a native bridge |
| Android without a wearable | Health Connect `StepsRecord` aggregated into time buckets, scoped to the phone source where possible | Same timeline on supported devices with a native bridge and step permissions |
| Withings | `Measure v2` → `getintradayactivity` for timestamped intraday records and steps where provided | Check whether the existing OAuth connection can supply movement intervals at the available granularity |
| Oura | Daily activity `met` series with `timestamp` and `interval`, and `class_5_min` | Show activity intensity after validating alignment and non-wear semantics against real responses |
| Logged workouts | HealthKit workout activity or Android `ExerciseSessionRecord` with start and end times | Label an exercise session when present. Household movement can occur outside a workout. |
| Optional wearable sleep | Sleep-session start/end and available awake segments or awake minutes | Add device-estimated sleep context alongside the carer's own account |

For whoever picks this up, check whether the Open Wearables bridge exposes timestamped phone step data and retains source attribution. If it only returns daily totals, check the native HealthKit/Health Connect query path. For wearables, start by checking a scoped Withings intraday response against the current adapter. Record which permissions are needed, the actual time resolution, sync delay, and what missing buckets mean.

Keep intervals alongside the daily aggregation. The PWA needs `startAt`, `endAt`, source, metric and value, plus coverage and last sync time. Store interval boundaries as UTC instants and display them in the carer's local time. Use the provider's deduplicated aggregate or select a single source for each view. A daily total or a missing interval should never become a synthetic zero.

For the manual morning check-in, show the observed interval and ask if the carer wants to add context. With confirmed coverage and no steps, say “No phone steps were recorded in this window.” With missing coverage, say step data is unavailable. Phone steps describe movement picked up by the device. The carer supplies what happened and whether it affected their rest. The check-in works without a data connection, and device signals alone never create care-log factors or change the tier.

- [Apple HealthKit sample timestamps](https://developer.apple.com/documentation/healthkit/hksample/startdate)
- [Android Health Connect step sources and aggregation](https://developer.android.com/health-and-fitness/health-connect/read-data)
- [Withings intraday activity](https://developer.withings.com/api-reference/#operation/measurev2-getintradayactivity)
- [Oura v2 API](https://api.ouraring.com/v2/docs)
