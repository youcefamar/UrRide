# 🤖 AI/ML Feature Ideas — Ryde (Uber Clone)

> **Purpose:** This document outlines concrete, implementable AI/ML features for the Ryde app.
> Each feature is designed around the **actual data, schema, and code** of this project — not generic ideas.
> Intended audience: ML engineers reviewing this project for a CV/portfolio.

---

## Codebase Context (Why These Features Are Well-Grounded)

Before reading the features, understand what real data and infrastructure this project **already has**:

| Asset | Detail |
|---|---|
| **`rides` table** | `origin_lat/lng`, `destination_lat/lng`, `ride_time` (minutes), `fare_price` (cents), `payment_status`, `driver_id`, `user_id`, `created_at` |
| **`drivers` table** | `rating` (numeric), `car_seats`, `profile_image_url`, `car_image_url` |
| **`users` table** | `clerk_id`, `name`, `email` |
| **Pricing logic** | Hardcoded in `lib/map.ts`: `price = totalMinutes × $0.50` — a flat rate with zero intelligence |
| **Driver placement** | Random ±0.005° offset around user — no real dispatch at all |
| **Chat screen** | `chat.tsx` is a complete stub: "No Messages Yet", zero functionality |
| **Ride history** | Per-user ride history fetched in `home.tsx` + `rides.tsx` but **never used for personalization** |
| **Payment** | Full Stripe PaymentIntent flow — but no anomaly detection, no fraud checks |
| **Driver rating** | Stored in DB, but `DriverCard.tsx` displays a hardcoded `"4"` instead of `item.rating` |

All features below **hook into this existing schema and architecture** with minimal schema migrations.

---

## Feature 1 — Intelligent Fare Prediction Engine

### The Problem
`lib/map.ts` → `calculateDriverTimes()` currently computes price as:
```ts
price = totalMinutes * 0.5   // line ~55 in lib/map.ts
```
This ignores distance, time of day, day of week, demand, driver rating, and car type.
A rider going 2 km in 6 minutes pays the same as one going 8 km in 6 minutes via a highway.

### What the AI/ML Does
Train a **gradient-boosted regression model** (XGBoost / LightGBM) that outputs a fare estimate given:

**Input Features:**
| Feature | Source |
|---|---|
| `ride_time` (minutes) | Google Directions API (already computed) |
| Haversine distance (km) | Derived from `origin_lat/lng` + `dest_lat/lng` |
| Hour of day | `new Date().getHours()` |
| Day of week | `new Date().getDay()` |
| `car_seats` | `drivers.car_seats` |
| `driver_rating` | `drivers.rating` |
| Origin geohash (H3 cell) | Encoded from `origin_latitude`, `origin_longitude` |
| Destination geohash | Encoded from `destination_latitude`, `destination_longitude` |

**Training Data:**
The `rides` table accumulates ground-truth `fare_price` + `ride_time` with every completed ride.
As usage grows, this self-trains on real customer behavior.

**Output:**
- `predicted_fare` (float, in USD)
- `fare_range` (e.g. `$12.40 – $15.20`) as a 90% prediction interval

**Model Serving:**
- Export model as ONNX or TFLite.
- Wrap in a new API route: `POST /api/ai/fare-estimate`
- Replace the hardcoded formula in `calculateDriverTimes()` with a call to this endpoint.

### Integration Point
**File:** `lib/map.ts` → `calculateDriverTimes()` function

Replace:
```ts
const price = (totalTime / 60).toFixed(2);  // current naive logic
```
With:
```ts
const { predicted_fare } = await fetchAPI("/api/ai/fare-estimate", {
  method: "POST",
  body: JSON.stringify({ ride_time, distance_km, hour, day_of_week, car_seats, driver_rating, origin_geohash, dest_geohash })
});
```

### CV / Portfolio Value
- **Classical supervised regression** on a real geospatial + temporal dataset
- Feature engineering: geohash encoding, cyclical time encoding (sin/cos of hour), haversine distance
- Model evaluation: MAE, RMSE, % within ±$1 of actual fare
- Production deployment: ONNX model served via serverless function

---

## Feature 2 — Conversational Ride Copilot (LLM Agent with Tool Calling)

### The Problem
`chat.tsx` is a complete stub — the Chat tab shows nothing but an image and "No Messages Yet".
It's the most obvious open feature slot in the entire app.

### What the AI/ML Does
Replace the stub with a **function-calling LLM agent** (e.g. Gemini Flash, GPT-4o-mini, or Claude Haiku) that acts as a personal ride assistant:

**Capabilities (via tool calls):**

| User Says | Agent Action |
|---|---|
| *"Take me to JFK Terminal 4"* | Calls `searchPlace("JFK Terminal 4")` → pre-fills destination |
| *"What did I spend on rides this week?"* | Calls `getUserRideHistory(userId, { since: "7d" })` → summarises from `rides` table |
| *"Book me a ride home"* | Calls `getLastKnownHomeAddress(userId)` from ride history → auto-fills origin/dest |
| *"How long until my driver arrives?"* | Calls `getDriverETA(selectedDriverId)` |
| *"I left my jacket in the car"* | Responds with last driver's name + contact info from `drivers` table |
| *"Find me the cheapest driver"* | Calls `listDriversWithFares()` → returns sorted list |

**Tools to implement (new API routes):**
```
POST /api/ai/chat            ← main chat endpoint, streams LLM response
GET  /api/ai/history-summary ← wraps GET /api/ride/:id with LLM summarisation
POST /api/ai/search-place    ← thin wrapper on Google Places API
```

**System Prompt Architecture:**
The system prompt injects:
- User's `clerk_id`, `name`
- Current GPS coordinates from `useLocationStore`
- Last 5 rides as context (from the `rides` + `drivers` join query already in `ride/[id]+api.ts`)

**Structured Output:**
The LLM returns a JSON `action` alongside its message:
```json
{
  "message": "Got it! Setting your destination to JFK Terminal 4.",
  "action": {
    "type": "SET_DESTINATION",
    "payload": { "latitude": 40.6413, "longitude": -73.7781, "address": "JFK Airport Terminal 4" }
  }
}
```
The React Native client reads `action` and dispatches to `useLocationStore` → seamlessly triggers navigation.

### Integration Point
**File:** `app/(root)/(tabs)/chat.tsx` — completely replace the stub.

New state: message history array. New component: `ChatBubble`. New hook: `useChat(userId)`.

### CV / Portfolio Value
- **Agentic AI / function-calling** with a real multi-tool system
- **Structured output + JSON schema enforcement** (critical production skill)
- Real-time streaming via Server-Sent Events or `ReadableStream` in the Expo API route
- Context injection and prompt engineering with user-specific ride history
- **Directly ties AI output to app state** via `useLocationStore` / `useDriverStore` actions

---

## Feature 3 — Contextual "Smart Suggestions" Destination Predictor

### The Problem
`home.tsx` has a `GoogleTextInput` for destination, but users must type every single time.
The `rides` table stores every user's full ride history with timestamps — this data is **fetched but never used for personalisation**.

### What the AI/ML Does
Show up to 3 predictive destination chips above the search bar on `home.tsx`, ranked by a **spatio-temporal pattern model**:

**Chip examples:**
```
[🏢 Office  •  ~14 min  •  ~$9.50]    [🏠 Home  •  ~8 min  •  ~$5.80]
```

**Model Logic:**
Build a **contextual frequency model** (no deep learning needed — this is practical ML):

1. **Extract patterns from `rides` history:**
   - Cluster destination coordinates with **DBSCAN** (ε=50m) → label each cluster (e.g. "Cluster A: Office area")
   - Count trips to each cluster by `(hour_bucket, day_of_week)` — e.g. Mon–Fri 8–9 AM → Cluster A has 23 visits

2. **At inference time** (when `home.tsx` loads):
   - Input: current `hour`, `day_of_week`, `user_id`
   - Score each cluster: `score = visit_count × recency_decay` where `recency_decay = e^(-days_since_last_visit / 7)`
   - Return top 3 clusters as suggestions

3. **Cold-start:** For new users with `< 3 rides`, fall back to Google Places "nearby popular places" API.

**New API Route:**
```
GET /api/ai/suggested-destinations?userId=:id&hour=:h&dow=:d
```
Returns:
```json
[
  { "label": "Office", "address": "...", "latitude": 51.5, "longitude": -0.12, "estimated_fare": "9.50", "estimated_time": 14 },
  { "label": "Home", ... }
]
```

### Integration Point
**File:** `app/(root)/(tabs)/home.tsx` — add a `SuggestedDestinations` component between the greeting and the `GoogleTextInput`.

On chip tap → call `handleDestinationPress()` (already exists in `home.tsx`) with the suggested coords.

### CV / Portfolio Value
- **Unsupervised learning:** DBSCAN clustering on geospatial coordinates
- **Recency-weighted frequency model** (a form of collaborative/content filtering without a rating matrix)
- **Cold-start problem** handling — demonstrates production awareness
- Real personalisation using live user data from the app's own DB

---

## Feature 4 — AI-Powered Dynamic Surge Pricing

### The Problem
The app has zero demand awareness. Price is the same at 2 AM on a Tuesday as it is on New Year's Eve.
Surge pricing is one of the most impactful and technically interesting problems in ride-hailing.

### What the AI/ML Does
Train a **demand forecasting model** that predicts request density per H3 hex cell per hour, then applies a **surge multiplier** to the base fare.

**Pipeline:**

```
Historical rides data (rides table)
        │
        ▼
Feature Engineering:
  - Bin rides by H3 geohex (resolution 7, ~161m cells)
  - Group by (cell, hour_of_day, day_of_week, month)
  - Compute demand = ride_count per cell per time bucket
        │
        ▼
Model: LightGBM or Prophet (time series variant)
  - Input: cell_id (embedded), hour, dow, month
  - Output: predicted_demand (float)
        │
        ▼
Surge multiplier: 
  surge = 1.0 + max(0, (predicted_demand - baseline) / baseline) × surge_factor
  Capped at 2.5× (Uber standard)
        │
        ▼
Applied to fare estimate before displaying on confirm-ride.tsx
```

**New API Route:**
```
GET /api/ai/surge?lat=:lat&lng=:lng&timestamp=:ts
```
Returns: `{ surge_multiplier: 1.4, zone_label: "High Demand" }`

**UI Display:**
In `confirm-ride.tsx` (driver selection screen), show a small badge on the fare:
```
$14.20  🔴 1.4× surge
```
Or if surge is low:
```
$10.50  🟢 Low demand
```

### Integration Point
**Files:**
- `lib/map.ts` → `calculateDriverTimes()` — multiply computed price by surge multiplier
- `app/(root)/confirm-ride.tsx` — display surge indicator badge

### CV / Portfolio Value
- **Time-series demand forecasting** (Prophet / LightGBM on temporal + spatial features)
- **H3 geospatial indexing** — industry-standard hexagonal grid (same tool Uber uses in prod)
- Business logic: surge cap, zone labelling, multiplier formula design
- Real economic impact: this is the primary revenue lever in actual ride-hailing

---

## Feature 5 — Real-Time Safety Anomaly Detector

### The Problem
Once a ride is booked in `book-ride.tsx`, the app has zero awareness of what happens during the trip.
No route monitoring, no unexpected stop detection, no deviation alerts.

### What the AI/ML Does
An **on-device trajectory anomaly detector** that runs during an active trip using `expo-location`'s continuous position tracking:

**Algorithm:**

```
On ride start:
  1. Fetch planned polyline from Google Directions API (already used in Map.tsx)
  2. Decode polyline into array of (lat, lng) waypoints
  3. Start expo-location watchPositionAsync() → stream of real coords

Every 15 seconds:
  4. Compute: min distance from current position to any planned waypoint
     (Fréchet distance or simple nearest-point check)
  5. Check: unexpected stop detector
     - If |speed| < 2 km/h for > 5 consecutive minutes AND
     - location is NOT near origin or destination → flag as anomaly

  6. If deviation > threshold (e.g. > 500m from polyline for > 2 minutes):
     → Trigger "Are you okay?" push notification + in-app modal
     with [I'm Safe 👍] and [SOS 🆘] buttons
```

**Model choice:** No heavy model needed here. The "ML" is:
- **Dynamic Time Warping (DTW)** distance between planned vs. actual trajectory
- Simple threshold-based stop detection (can be replaced with an Isolation Forest for anomaly scoring in a more advanced version)
- On-device — no server round trip, preserves privacy

**New component:** `SafetyMonitor.tsx` — a headless component mounted during active rides.

**New screen additions:** SOS modal in `book-ride.tsx` / a new `active-ride.tsx` screen.

### CV / Portfolio Value
- **Trajectory analysis + DTW** — a real sequence-similarity technique
- **On-device ML inference** — privacy-preserving, works offline
- **Real-world safety application** — high-stakes ML problem (not just classification accuracy)
- `expo-location` continuous tracking integration (production-grade mobile ML)

---

## Feature 6 — Intelligent Driver Matching (Replacing Random Placement)

### The Problem
`lib/map.ts` → `generateMarkersFromData()`:
```ts
// Current logic — completely random
latitude: data.latitude + (Math.random() - 0.5) * 0.01,
longitude: data.longitude + (Math.random() - 0.5) * 0.01,
```
Drivers are placed at random offsets near the user. There is no real matching, no driver history, no optimisation.

### What the AI/ML Does
Replace random placement with a **ranked driver matching model** that scores each driver for a given ride request:

**Scoring Formula (learned from ride history):**
```
match_score(driver, rider, context) =
  w1 × proximity_score           (inverse of actual distance)
+ w2 × rating_score              (drivers.rating / 5.0)
+ w3 × acceptance_rate           (historical: rides completed / rides offered)
+ w4 × car_seat_compatibility    (1 if car_seats >= requested_passengers)
+ w5 × past_driver_rider_score   (did this rider use this driver before and rate well?)
```

Weights `w1..w5` are learned via **logistic regression** on historical `(driver, rider, context) → accepted/completed` outcomes.

**For cold-start / no history:** Use rule-based scoring (proximity + rating) as fallback.

**New API Route:**
```
POST /api/ai/match-drivers
Body: { user_latitude, user_longitude, destination_latitude, destination_longitude, user_id }
Returns: Driver[] ordered by match_score (descending)
```

**Schema addition needed:**
```sql
ALTER TABLE rides ADD COLUMN user_rating_for_driver INTEGER; -- 1–5, submitted after ride
```
This closes the rating feedback loop (currently, `drivers.rating` is static and never updated).

### Integration Point
**File:** `lib/map.ts` → `generateMarkersFromData()` — replace random offset logic.
**File:** `app/(root)/confirm-ride.tsx` — drivers already rendered as a ranked list via `DriverCard`.

### CV / Portfolio Value
- **Learning-to-rank** problem (a real ML problem class used in search + recommendations)
- **Cold-start handling** in recommendation systems
- **Feature engineering** on relational DB data (joins across rides, drivers, users)
- Closes the **feedback loop**: AI decision → user rating → retraining data

---

---

## Feature 7 — Cancellation Prediction (Pre-Match Risk Scoring)

### The Problem
A driver accepts a ride, the rider waits 4 minutes watching the car on the map, then the driver cancels. The rider is frustrated, trust is lost, and the platform takes the hit. This happens at scale.

Currently the app has zero awareness this is about to happen — it assigns a driver and hopes for the best.

### What the AI/ML Does
**Before confirming a driver assignment**, run a **binary classification model** that predicts: *will this driver cancel on this rider?*

If predicted cancellation probability > 40%, the system either skips this driver or pre-queues a backup.

**Input Features:**

| Feature | Source |
|---|---|
| Distance from driver to pickup | Computed from marker coords |
| Driver's historical cancellation rate | Derived from `rides` table |
| Time of day / day of week | `new Date()` |
| Driver's last 5 ride outcomes | Rolling window from `rides` |
| Destination zone (dead zone for next ride?) | H3 cell of destination |
| Rider's historical cancellation rate | From `rides` table |

**Training Data:**
Every ride outcome (completed vs cancelled + who cancelled) becomes a training label.

**Model:** Logistic Regression or XGBoost. Simple, interpretable, fast at inference.

**New API Route:**
```
POST /api/ai/cancellation-risk
Body: { driver_id, user_id, pickup_lat, pickup_lng, destination_lat, destination_lng }
Returns: { cancellation_probability: 0.38, risk_level: "medium" }
```

### Integration Point
**File:** `app/(root)/confirm-ride.tsx` — call before finalising driver selection.
**File:** `lib/map.ts` → `calculateDriverTimes()` — reorder drivers by risk score.

### Schema Addition
```sql
ALTER TABLE rides ADD COLUMN cancelled_by TEXT CHECK (cancelled_by IN ('driver', 'rider', NULL));
ALTER TABLE rides ADD COLUMN cancellation_reason TEXT;
```

### Why This Is a Real Problem
Uber's key internal metric is **completion rate** — the % of accepted rides that finish. Every 1% improvement is worth millions in retained riders. This model is one of the most impactful in any ride-hailing platform.

### CV / Portfolio Value
- **Binary classification** with class imbalance handling (most rides complete — need to oversample cancellations)
- **Feedback loop design** — model improves as more rides accumulate
- **Real business metric**: directly tied to rider retention and driver quality scoring
- Threshold tuning for business risk tolerance (not just accuracy)

---

## Feature 8 — ETA Correction Model (Beyond Google Maps)

### The Problem
Google Maps gives a generic ETA based on average traffic. It doesn't know:
- That this specific driver is consistently 2 minutes faster than average
- That this pickup zone has a 90-second "find the rider" delay (lobby, parking lot)
- That this destination has a drop-off delay (airport, mall entrance)

The ETA shown in the app is Google's estimate. The actual wait time is different. Riders notice.

### What the AI/ML Does
Train a **residual correction model** — don't replace Google's ETA, just learn how much it's wrong by for each context:

```
actual_arrival_time = google_eta + correction(driver_id, pickup_zone, hour, day)
```

**Features:**
| Feature | Source |
|---|---|
| Google ETA (seconds) | Already in `duration.value` from Directions API |
| Driver ID (encoded) | `drivers` table |
| Pickup H3 zone | Encoded from pickup lat/lng |
| Hour of day | `new Date()` |
| Driver's mean historical ETA error | Derived from `rides` table |

**Training Data:**
Record `google_predicted_eta` at booking time and `actual_pickup_timestamp` when driver arrives.

```sql
ALTER TABLE rides ADD COLUMN google_eta_seconds INTEGER;
ALTER TABLE rides ADD COLUMN actual_pickup_at TIMESTAMP;
-- label = EXTRACT(EPOCH FROM actual_pickup_at - created_at) - google_eta_seconds
```

**Model:** Ridge Regression or LightGBM. Target: minimise MAE on ETA error in seconds.

### Integration Point
**File:** `lib/map.ts` → `calculateDriverTimes()` — apply correction to `timeToUser` before returning.
**File:** `components/DriverCard.tsx` — display corrected ETA.

### Why This Is a Real Problem
Uber's research team published papers specifically on ETA prediction. A 1-minute ETA improvement measurably reduces cancellations. Even a simple linear correction per driver significantly reduces error.

### CV / Portfolio Value
- **Residual modelling** — a production pattern (learn the error of another model)
- **Per-entity embeddings** (driver ID as a learnable embedding = collaborative filtering concept)
- **Offline evaluation**: MAE in seconds, % of ETAs within ±1 min of actual
- Uses data this app already nearly collects — just needs two extra timestamp columns

---

## Feature 9 — Demand Forecasting & Proactive Driver Positioning

### The Problem
Drivers sit idle in the wrong place. Riders in a nearby zone wait 8 minutes. Supply and demand are in the same city but misaligned. This is the core operational problem of every ride-hailing company.

### What the AI/ML Does
Two connected models:

**Part A — Demand Forecasting:**
Predict ride request volume per H3 zone for the next 30 and 60 minutes.

```
Input:  zone_id, hour, day_of_week, month, is_holiday
Output: predicted_demand — expected ride requests in next 30 min
```

Model: **Prophet** per zone, or a single **LightGBM** with zone as a categorical feature.

**Part B — Driver Nudging:**
When a driver completes a ride, show:
```
📍 High demand in 10 min: City Centre (Zone A4)  →  Head there now?
```
Scored by: `(predicted_demand - current_supply_in_zone) / distance_to_zone`

**Pipeline:**
```
rides table (historical)
    │
    ▼
Aggregate: rides per (H3 zone, hour bucket, day)
    │
    ▼
Train Prophet/LightGBM per zone
    │
    ▼
Cron job: refresh forecasts every 15 min
    │
    ▼
GET /api/ai/demand-zones → top 3 high-demand zones near driver
```

### Integration Point
**New API:** `GET /api/ai/demand-zones?lat=:lat&lng=:lng`
**New screen:** `app/(root)/driver-home.tsx` (driver-facing, currently missing from the app)

### Why This Is a Real Problem (Yassir-Specific)
In Algerian cities, demand spikes are highly predictable: Friday prayer time, end of school hours, Ramadan iftar. A model trained on local data vastly outperforms a generic global model. This is where local apps have a structural advantage over Uber.

### CV / Portfolio Value
- **Time-series forecasting** with seasonality (daily, weekly, holiday)
- **Spatial ML** — H3 grid indexing, zone-level aggregation
- **Operations Research meets ML** — supply/demand balancing is a classic hard problem
- Mirrors exactly what Uber's Surge Team and Yassir's data teams work on

---

## Feature 10 — GPS Fraud Detection (Trip Spoofing)

### The Problem
Drivers use GPS spoofing apps to simulate a full ride without moving. The platform pays out, no real trip happened. Signals that a trip is fake:
- GPS says 60 km/h but trip completed in implausibly short time
- Route taken doesn't match any real road
- Driver completes 8 rides per hour (physically impossible)
- Same fake coordinates reused across multiple trips

### What the AI/ML Does
An **anomaly detection model** that scores every completed ride for fraud probability:

**Features:**
| Feature | How to Detect |
|---|---|
| Speed consistency | `distance / time` vs Google Maps expected time |
| Route plausibility | Does the path match a real road? (Snap to Roads API) |
| Rides per hour rate | Count driver's completed rides in rolling 1h window |
| Trip time vs Google ETA ratio | Spoofed trips are suspiciously fast |
| Pickup/dropoff coordinate clustering | Fraudsters reuse same fake coords |
| Payment method | Cash rides have higher fraud rate |

**Model:** **Isolation Forest** (unsupervised) — no labelled fraud data needed to start. As confirmed fraud cases accumulate, graduate to supervised XGBoost classifier.

**New API Route:**
```
POST /api/ai/fraud-score
Body: { ride_id, driver_id, actual_time_seconds, distance_metres }
Returns: { fraud_score: 0.87, flags: ["speed_anomaly", "route_invalid"] }
```

**Action on high score:** Auto-hold payout, flag for human review, increment driver's fraud risk score.

### Schema Addition
```sql
ALTER TABLE rides ADD COLUMN fraud_score NUMERIC(4,3);
ALTER TABLE rides ADD COLUMN fraud_flags TEXT[];
ALTER TABLE rides ADD COLUMN flagged_for_review BOOLEAN DEFAULT FALSE;
```

### Why This Is a Real Problem
GPS fraud is documented across Africa, the Middle East, and South/Southeast Asia — exactly where Yassir operates. It's direct revenue loss and undermines driver trust.

### CV / Portfolio Value
- **Unsupervised anomaly detection** (Isolation Forest) — rare in portfolios, extremely relevant in fintech/mobility
- **Cold-start fraud detection** — works without labelled data from day one
- **Progressive supervision** — shows how ML systems evolve in production
- High-stakes domain: security + financial integrity

---

## Implementation Priority & Effort

| # | Feature | ML Domain | Effort | CV Impact | Start Here? |
|---|---|---|---|---|---|
| **1** | Fare Prediction Engine | Supervised Regression (XGBoost) | Medium | ⭐⭐⭐⭐⭐ | ✅ Yes |
| **2** | Conversational Ride Copilot | LLM Agent + Tool Calling | Low–Medium | ⭐⭐⭐⭐⭐ | ✅ Yes (chat.tsx is empty) |
| **3** | Smart Destination Suggestions | Clustering (DBSCAN) + Recency Model | Low | ⭐⭐⭐⭐ | ✅ Yes (quick win) |
| **4** | Dynamic Surge Pricing | Demand Forecasting (Prophet/LightGBM) | High | ⭐⭐⭐⭐⭐ | Later |
| **5** | Safety Anomaly Detector | Trajectory Analysis (DTW) | Medium | ⭐⭐⭐⭐ | Later |
| **6** | Intelligent Driver Matching | Learning-to-Rank (Logistic Regression) | Medium–High | ⭐⭐⭐⭐⭐ | Later |
| **7** | Cancellation Prediction | Binary Classification (XGBoost) | Medium | ⭐⭐⭐⭐⭐ | ✅ Yes (most buildable real ML) |
| **8** | ETA Correction Model | Residual Regression (LightGBM) | Low–Medium | ⭐⭐⭐⭐ | ✅ Yes (2 columns away from training data) |
| **9** | Demand Forecasting & Driver Positioning | Time-Series (Prophet/LightGBM) + Spatial ML | High | ⭐⭐⭐⭐⭐ | Later |
| **10** | GPS Fraud Detection | Anomaly Detection (Isolation Forest → XGBoost) | Medium | ⭐⭐⭐⭐⭐ | Later |

---

## Recommended Starting Order

```
Phase 1 (Quick wins, high visibility):
  └─► Feature 3: Smart Destination Suggestions
        - Uses existing ride history data already in DB
        - No model training needed initially (frequency counting)
        - Visible to user immediately on home screen

Phase 2 (Core ML engineering):
  └─► Feature 1: Fare Prediction Engine
        - Replaces the most embarrassing hardcoded line in the codebase
        - Teaches: regression, feature engineering, ONNX deployment
        - Directly improves UX (more accurate pricing)

Phase 3 (GenAI showcase):
  └─► Feature 2: Conversational Ride Copilot
        - Most visually impressive demo
        - Fills the completely empty chat.tsx
        - Teaches: LLM agents, tool calling, streaming, structured output

Phase 4 (Advanced ML systems):
  └─► Features 4, 5, 6 (Surge, Safety, Matching)
        - More complex, require more data + infrastructure
        - Highest technical depth for a senior ML engineer portfolio
```

---

## New API Routes Summary

All new AI routes should live under `/api/ai/` to keep them clearly separated from business logic routes:

| Method | Route | Feature |
|---|---|---|
| `POST` | `/api/ai/fare-estimate` | Feature 1 — Fare Prediction |
| `POST` | `/api/ai/chat` | Feature 2 — Ride Copilot |
| `GET` | `/api/ai/history-summary` | Feature 2 — Chat context |
| `GET` | `/api/ai/suggested-destinations` | Feature 3 — Destination Suggestions |
| `GET` | `/api/ai/surge` | Feature 4 — Surge Pricing |
| `POST` | `/api/ai/match-drivers` | Feature 6 — Driver Matching |
| `POST` | `/api/ai/cancellation-risk` | Feature 7 — Cancellation Prediction |
| `GET` | `/api/ai/demand-zones` | Feature 9 — Driver Positioning |
| `POST` | `/api/ai/fraud-score` | Feature 10 — GPS Fraud Detection |

---

## Schema Additions Needed

```sql
-- Feature 6: close the rating feedback loop
ALTER TABLE rides ADD COLUMN user_rating_for_driver INTEGER CHECK (user_rating_for_driver BETWEEN 1 AND 5);
ALTER TABLE rides ADD COLUMN user_rating_for_app   INTEGER CHECK (user_rating_for_app BETWEEN 1 AND 5);

-- Feature 4: demand zone caching (optional, can be in-memory)
CREATE TABLE demand_forecasts (
  zone_id       TEXT NOT NULL,        -- H3 hex cell ID
  forecast_hour TIMESTAMP NOT NULL,   -- hour bucket
  demand_score  NUMERIC NOT NULL,
  surge_multiplier NUMERIC NOT NULL,
  created_at    TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (zone_id, forecast_hour)
);

-- Feature 7: cancellation tracking (needed for training data)
ALTER TABLE rides ADD COLUMN cancelled_by TEXT CHECK (cancelled_by IN ('driver', 'rider', NULL));
ALTER TABLE rides ADD COLUMN cancellation_reason TEXT;

-- Feature 8: ETA correction training data
ALTER TABLE rides ADD COLUMN google_eta_seconds INTEGER;      -- ETA at booking time
ALTER TABLE rides ADD COLUMN actual_pickup_at TIMESTAMP;      -- when driver actually arrived

-- Feature 10: fraud scoring
ALTER TABLE rides ADD COLUMN fraud_score NUMERIC(4,3);
ALTER TABLE rides ADD COLUMN fraud_flags TEXT[];
ALTER TABLE rides ADD COLUMN flagged_for_review BOOLEAN DEFAULT FALSE;
```

---

## Tech Stack Additions

| Tool | Purpose | Feature |
|---|---|---|
| `@google/generative-ai` or `openai` | LLM for chat agent | Feature 2 |
| `h3-js` | H3 geospatial indexing | Features 3, 4, 9 |
| `onnxruntime-node` | ONNX model serving in API route | Feature 1 |
| Python (offline, training only) | XGBoost / LightGBM / Prophet model training | Features 1, 4, 7, 8, 9, 10 |
| `expo-location` (watchPositionAsync) | Continuous GPS for safety monitor | Feature 5 |
| `scikit-learn` (Python, offline) | Isolation Forest for fraud detection | Feature 10 |
| Google Snap to Roads API | Validate GPS route plausibility | Feature 10 |

None of these break the existing Expo / Neon / Clerk / Stripe stack.

---

*Last updated: October 2026 — for CV/portfolio use*
