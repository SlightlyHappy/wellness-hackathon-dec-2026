# Smart Device Data Landscape

Research brief. Written 2026-12-05. Scope: what consumer and medical smart devices actually
provide, how a product can get it, and which signals are worth using in Carewell.

Tags follow the project convention: **[V]** verified against a primary source on 2026-12-05,
**[V-2nd]** secondary source, **[M]** background knowledge, **[A]** assumption, **[U]** unknown.

---

## 1. TL;DR

1. There are five families: **phone sensors**, **wearables**, **medical devices**, **home/ambient
   sensors**, and **context** (location, calendar).
2. The richest, most reliable signals are **sleep, heart rate/HRV, activity, blood pressure,
   glucose, and ambient bed/fall events**.
3. The biggest practical constraint is not the data — it is **access**. A PWA cannot read Apple
   HealthKit or Android Health Connect. Those are on-device stores with no cloud API.
4. **Live device data in the hackathon is a trap.** Use synthetic exports shaped like real
   payloads, and one adapter interface. Add OAuth later.
5. The **Fitbit Web API was switched off on 2 November 2026** and replaced by the Google Health
   API. Any tutorial or library older than that is dead. [V]
6. For a carer product, the **cared-for person's ambient sensors** (bed, fall, door, medication)
   are often more valuable than the carer's own wearable — but they are third-party data and need
   consent and a much stronger privacy story.

---

## 2. The five families

| Family | Examples | Typical data | Cadence |
|---|---|---|---|
| Phone | iPhone, Android | steps, activity class, sleep proxy, GPS, light, sound, screen state, camera PPG | continuous / on demand |
| Wearables | Apple Watch, Pixel Watch, Fitbit, Garmin, Oura, WHOOP, Samsung, Withings | HR, HRV, resting HR, SpO2, skin temp, sleep stages, respiratory rate, workouts, stress scores | seconds to nightly |
| Medical | BP cuffs, CGMs, ECG patches, pulse oximeters, smart scales, thermometers, sleep mats | BP, glucose, ECG, SpO2, weight/body composition, temperature, breathing | 1 min to daily |
| Home / ambient | PIR, door contacts, bed pressure, mmWave radar, smart pillbox, GPS tracker | occupancy, bed in/out, night wandering, falls, breathing, medication events, geofence | events |
| Context | calendar, weather, location | meeting load, commute, daylight, temperature | daily |

---

## 3. What each family actually gives

### 3.1 Phone

Phones are the most universal sensor and the weakest clinically.

- **Motion**: accelerometer, gyroscope, pedometer. Steps, activity class, fall/crash detection
  (OS-level). [V]
- **Environment**: ambient light, barometer, sound level (not content), battery/charging state. [V]
- **Location**: GPS, Wi-Fi, cell. Useful for wandering/geofence, not for health. [V]
- **Sleep proxy**: phone-on-mattress accelerometer, sonar, or screen/lock patterns. One 208-person
  study found ~89% accuracy for 10-minute sleep classification, rising to ~92% after cleaning,
  with ~36–38 min error on sleep start/end. [V-2nd]
- **Camera PPG**: finger-on-camera HR is accurate enough for wellness (one prospective study:
  1.6% MAPE, n=95). [V-2nd] Google's 2026 research system (PHRM) passively estimates HR and
  resting HR from selfie video, within 5 bpm of a wearable, but it is research, not a public API. [V]
- **No reliable phone-only SpO2 or BP.** Treat camera SpO2/BP claims as unvalidated. [A]

What a PWA can read: almost none of this. Browsers do not expose step counts, sleep, or health
stores. Chrome on Android exposes raw motion sensors; iOS Safari does not expose them in the same
way, and nothing runs in the background. [V]

### 3.2 Wearables

#### Apple Watch / HealthKit

- On-device iOS/watchOS framework. **No server-side API.** Data can only leave via an app on the
  phone. [V]
- ~184 data types. Relevant ones: heart rate, resting HR, HRV (SDNN), SpO2, respiratory rate,
  body temperature, blood pressure correlation, sleep stages (awake/core/deep/REM), ECG,
  AFib burden, walking HR, audio exposure. [V]
- Sleep: `HKCategoryValueSleepAnalysis` gives in-bed, awake, core, deep, REM. [V]
- Falls: HealthKit `numberOfTimesFallen` records only falls the wearer confirmed or the watch
  escalated; dismissed alerts are not recorded. Real-time events need Core Motion
  `CMFallDetectionManager` plus an Apple entitlement. [V]
- Practical: a web/PWA product cannot read any of this without a native iOS app or an aggregator. [V]

#### Android Health Connect

- On-device Android store, replacing Google Fit (supported to end of 2026). [V]
- Categories: activity, body measurements, cycle tracking, nutrition, sleep, vitals, medical
  records. [V]
- Vitals include heart rate, resting HR, HRV, SpO2, respiratory rate, blood pressure, blood
  glucose, body temperature, skin temperature. [V]
- Sleep sessions include stages (deep/light/REM/awake) and can have HR/SpO2/respiratory rate
  attached to the session. [V]
- Limits: per-type permissions; by default only a limited history (about 30 days) unless the user
  grants the separate history permission; **no fall data type**. [V]
- Same PWA wall: an app on the phone must read it and upload it. [V]

#### Google Health API (Fitbit / Pixel Watch)

- Cloud REST API with Google OAuth. This is the successor to the Fitbit Web API, which was turned
  off on **2 November 2026** (HTTP 410 for old calls). [V]
- Data types include: heart rate (1-second storage resolution), daily resting HR, HRV (RMSSD,
  sample and daily), SpO2 (1-minute samples, validated readings only), respiratory rate, sleep
  sessions/stages, activity, body, nutrition, temperature, ECG, blood glucose. [V]
- This is the best "server can pull it" route for Fitbit/Pixel users. [V]

#### Garmin

- Health API, server-to-server, partner approval required (free starter up to ~1,000 users, then
  paid). Push or ping/pull; no polling-only mode. [V]
- Types: dailies, sleeps, HRV (overnight RMSSD + 5-min high), stress/Body Battery, pulse ox,
  respiration, body composition, blood pressure, skin temperature, health snapshot, beat-to-beat
  intervals. [V]
- Good coverage, but the partner approval and webhook plumbing make it a poor hackathon choice. [V]

#### Oura

- OAuth 2.0. Free for developers; more than 10 users needs Oura approval. [V]
- Daily summaries (sleep, readiness, activity, stress, resilience), sleep periods with stages,
  HR time series at 5-minute resolution, HRV average, SpO2 average, temperature deviation,
  respiratory rate. [V]
- No raw ECG. Sleep data only appears after the user opens the app and syncs. [V]

#### WHOOP

- OAuth 2.0. More than 10 members requires approval. [V]
- Recovery: recovery score, resting HR, HRV (RMSSD), SpO2 (4.0), skin temperature. [V]
- Sleep: stage summary, sleep needed, respiratory rate, performance/consistency/efficiency. [V]
- Strain/cycles and workouts. **No raw heart-rate stream and no ECG.** [V]

#### Withings

- OAuth 2.0, cloud API, EU (France) medical cloud, 88+ biomarkers across scales, sleep, BP,
  Thermo, BeamO and trackers. [V]
- Relevant: BP (systolic/diastolic/pulse), ECG/AFib, sleep stages and sleep score, overnight HRV
  (RMSSD/SDNN), SpO2, core/skin temperature, weight/body composition, bed-in/bed-out events from
  the Sleep mat. [V]
- Free basic plan, paid biomarkers for some metrics. This is the most "medical device" friendly
  consumer API, and the sleep mat's bed-in/out events are unusually useful for carer use cases. [V]

#### Samsung

- No open cloud API for third parties. Data reaches Health Connect, which is the route in. [V-2nd]

### 3.3 Medical devices

| Device | Data | Access | Notes |
|---|---|---|---|
| BP cuff (Withings, Omron) | systolic, diastolic, pulse | vendor cloud OAuth / partner | Withings is the clearest public API |
| CGM — Dexcom | estimated glucose values (~5 min), events, alerts, calibrations | Dexcom v3 API, OAuth, sandbox | 1 h delay in US, 3 h outside; not for real-time alerts [V] |
| CGM — Abbott Libre | glucose | no open public API | partnership, or phone health store [V-2nd] |
| ECG patch / watch | ECG waveform, AFib flags | vendor API or HealthKit/Health Connect | regulatory claims apply |
| Pulse oximeter | SpO2, pulse | vendor app / HealthKit / Health Connect | motion artefacts; not diagnostic |
| Smart scale | weight, body fat, muscle, water, bone | Withings, Health Connect | daily, high adherence if visible |
| Thermometer / patch | body/skin temperature | vendor app / Health Connect | fever/illness signals need baselines |
| Sleep mat | bed in/out, breathing, HR, sleep stages | Withings, Talius-type vendors | ballistocardiography; no wearable needed [V] |

**Regulatory line:** consumer wearables are wellness products. A product that says "you have
apnoea", "you are depressed", or "take your medication" is making a medical claim. Carewell's
intended purpose stays wellbeing/signposting. [see regulatory doc](../06-governance/regulatory-and-clinical-safety.md)

### 3.4 Home / ambient

This is the richest area for the **cared-for person**, and the area most carers actually need.

| Sensor | What it measures | Care use |
|---|---|---|
| PIR motion | presence, room transitions, inactivity | night wandering, routine deviation, "no movement today" |
| Door/window contact | door open/close | exit/wandering, bathroom use, front-door events |
| Bed pressure / bed sensor | in bed/out of bed, restless sleep, HR/breathing (BCG) | night exits, sleep disruption, falls risk |
| Chair/floor pressure | sit-to-stand, falls | mobility decline |
| mmWave radar | presence, breathing, heart rate, falls | contactless monitoring, bathroom/bedroom, no camera |
| Light/temperature/humidity | environment | sleep quality, bathroom use proxy |
| Water/electric | kettle, shower, appliance use | routine, self-care, cooking |
| Smart pillbox / dispenser | dose taken/missed | medication adherence |
| GPS tracker / pendant | location, SOS, geofence | wandering, emergency |
| Camera (depth/thermal) | posture, falls | highest utility, highest privacy cost — avoid |

Research evidence: a scoping review found PIR and contact sensors dominate home monitoring;
pressure sensors cover bed/chair occupancy; mmWave radar can measure breathing and heart rate
without contact. [V-2nd] Radar studies report heart-rate error of a few bpm in controlled
conditions, not clinical-grade. [V-2nd]

**Privacy:** ambient sensors in the cared-for person's home are third-party data. Consent, a DPIA,
and a "no cameras in private spaces" default are non-negotiable. [see privacy doc](../06-governance/privacy-and-data-protection.md)

### 3.5 Context

- Calendar: meeting load, free/busy, travel time. Available via Google/Microsoft APIs with user
  consent. Useful for "unplanned work impact".
- Weather/daylight: seasonal effects on mood and activity; weak, use with care.
- Location: commute, time away from home, geofence. Useful for working carers, but high privacy
  cost.

---

## 4. Access routes and the PWA wall

| Route | Works from a PWA? | What it gets | Cost |
|---|---|---|---|
| Apple HealthKit | **No** | Apple Watch, iPhone, Health app | native app required |
| Android Health Connect | **No** | Android device + apps that write to it | native app required |
| Google Health API | Yes (backend OAuth) | Fitbit/Pixel data in Google cloud | free, OAuth review |
| Oura / WHOOP / Withings / Garmin | Yes (backend OAuth) | their cloud data | vendor approval at scale |
| Dexcom | Yes (backend OAuth) | CGM, delayed | partner access |
| Web Bluetooth | Android Chrome only | HR straps, some scales | no iOS Safari, no background |
| CSV/JSON export | Yes (upload) | Apple Health export, Google Takeout, vendor exports | manual, good for pilots |
| Aggregator (Terra, Junction, ROOK, Sahha, Thryve) | Yes | many vendors, one API | ~$300–500/month entry |
| Synthetic data | Yes | anything | free, and correct for the hackathon |

**The wall in one sentence:** a browser cannot read the phone's health store, and iOS Safari has no
Web Bluetooth, so a PWA must either call a cloud API, accept an uploaded export, or use a native
shell. [V]

Aggregator entry prices as of late 2026: Terra from $399/mo, Junction $300/mo (≤500 users), ROOK
$399/mo (≤750 users), Sahha from $299/mo, Thryve €499/mo, and Open Health Sync is AGPL
self-hosted. [V-2nd] None of these is a hackathon purchase; they are a roadmap decision.

---

## 5. Data quality: what not to claim

1. **Sleep staging is not polysomnography.** Consumer stage estimates are useful for trends, not
   diagnosis. [M]
2. **PPG is sensitive to motion, fit, skin tone, and temperature.** Missing SpO2 often means "bad
   reading", not "low oxygen". [V]
3. **HRV methods differ.** Apple reports SDNN; Oura/Fitbit/WHOOP report RMSSD. Do not compare
   numbers across devices. [V]
4. **Baselines are personal.** A resting HR of 70 may be high for one person and normal for
   another. Compare to the person's own 28-day baseline. [M]
5. **Missing data is not random.** People take watches off, phones die, rings need charging. A gap
   is a data point about adherence, not health. [M]
6. **Device choice changes the answer.** The same night can be "7h 10m" on one platform and
   "6h 40m" on another. Normalise and label the source. [M]
7. **No diagnosis.** These are load and trend signals. Any clinical interpretation needs a
   validated instrument and a clinician. [see ethics doc](../06-governance/ethics-and-responsible-ai.md)

---

## 6. Signal → feature → insight, for Carewell

Only these device signals map cleanly onto the existing strain drivers:

| Device signal | Feature | Carewell driver | Plain-English output |
|---|---|---|---|
| Sleep duration | 7-day sleep debt vs own baseline | sleep disruption | "You have slept about 4 hours less than usual this week" |
| Sleep mid-point / variance | sleep regularity (SD) | sleep disruption | "Your sleep times have been less regular" |
| Awakenings / bed exits | night waking count | sleep disruption | "You were up 3 times last night" |
| Resting HR | 7-day mean vs 28-day baseline | load / recovery | "Your resting heart rate is 6 bpm above your usual" |
| HRV (RMSSD or SDNN, same device) | 7-day mean vs baseline | load / recovery | "Your recovery signal is lower than usual" |
| Steps / active minutes | 7-day mean vs baseline | activity / withdrawal | "You have been less active than usual" |
| SpO2 | nightly average vs baseline | sleep quality | "Your overnight oxygen was lower than usual" — with caution |
| Falls / near-falls | event count | incident count | feeds the incident log and tier |
| Medication events | taken/missed | incident/adherence | "2 doses were missed this week" |
| Bed occupancy (cared-for) | night exits, time in bed | carer sleep disruption | "Your mum was out of bed 4 times" |
| Door/geofence | exits, wandering | incident | "The front door opened at 03:10" |

Signals that **do not** map and must stay self-reported: unplanned work impact, time since last
break, help-seeking, social isolation, financial strain. Do not pretend a wearable measures them.

---

## 7. What to build for R0 vs the roadmap

**R0 (today): synthetic only.**
- One `biometric_daily` table (already in the schema) with: `date, source, sleep_minutes,
  awakenings, resting_hr, hrv_ms, steps, active_minutes`.
- A `features.js` that computes rolling baselines (7/28 days) and z-scores.
- One adapter interface: `normalise(sourcePayload) -> dailyRows`. Implement it for a fake
  "Apple Health export" or "Oura" JSON, not for a live API.
- A "Connect a device" screen that is visibly a stub. Judges care that the data path is designed,
  not that OAuth was completed in five hours.

**R1: one real cloud integration.**
- Withings is the strongest first choice: OAuth, BP + sleep + HRV + SpO2 + temperature, free basic
  tier, EU cloud.
- Google Health API second, for Fitbit/Pixel reach.
- Aggregator only if you need many vendors quickly and can pay the entry price.

**R2+: native shell (Capacitor/React Native) if Apple Health/Health Connect is essential.**
- That is the only way to read the phone stores, and it costs App Store review and entitlements.

---

## 8. Open questions

1. Which device does the target carer actually own? Ask in interviews before building an adapter. [U]
2. Is the product monitoring the **carer**, the **cared-for person**, or both? The data model and
   consent story differ sharply. [U]
3. Does the buyer (council/employer) accept ambient sensors in the home, or only wearable data? [U]
4. Who is the data controller for ambient data in a cared-for person's home? [U]
5. Do we need a native app for v1, or is "upload your export" enough for a pilot? [U]

---

## 9. Sources (checked 2026-12-05)

Primary:
- Apple HealthKit data types — https://developer.apple.com/documentation/healthkit/data-types
- Apple HRV SDNN — https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/heartratevariabilitysdnn
- Apple sleep analysis — https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis
- Apple fall detection — https://developer.apple.com/documentation/coremotion/cmfalldetectionmanager
- Apple `numberOfTimesFallen` — https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/numberoftimesfallen
- Android Health Connect data types — https://developer.android.com/health-and-fitness/health-connect/data-types
- Android Health Connect sleep — https://developer.android.com/health-and-fitness/health-connect/experiences/sleep
- Google Health API (Fitbit successor) — https://developers.google.com/health/about
- Google Health API vitals — https://developers.google.com/health/data-types/vitals
- Garmin Health API — https://developer.garmin.com/health-api/overview
- Garmin Health API PDF — https://developerportal.garmin.com/sites/default/files/Health_API_2.1.pdf
- Oura API v2 — https://api.ouraring.com/v2/docs
- WHOOP API — https://developer.whoop.com/docs/developing/user-data/recovery
- Withings available data — https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/data-api/all-available-health-data/
- Dexcom API — https://developer.dexcom.com/docs/dexcomv3/endpoint-overview
- Dexcom scopes/access — https://developer.dexcom.com/docs/dexcom/scopes-access

Secondary / research:
- JMIR phone sleep monitoring — https://www.jmir.org/2017/4/e118
- Smartphone camera HR/RR validation — https://www.nature.com/articles/s43856-022-00102-x
- Google PHRM research — https://www.research.google/blog/towards-passive-heart-health-monitoring-via-smartphone-camera
- In-home monitoring scoping review — https://www.i-jmr.org/2022/2/e39005
- Ambient sensors survey — https://www.mdpi.com/1424-8220/18/7/2027
- Falls in aged care, passive sensors — https://www.sciencedirect.com/science/article/pii/S0531556525003420
- mmWave vital signs dataset — https://www.nature.com/articles/s41597-026-07172-9
- PWA cannot read HealthKit — https://sahha.ai/blog/can-a-web-app-read-apple-health/
- Health data aggregator pricing — https://aifitnessapi.com/pricing/health-data-aggregator-pricing
