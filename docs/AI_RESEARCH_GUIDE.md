# 🧠 UrRide — AI/ML Research Guide for Kaggle & Production

> **Audience:** You as the ML engineer building these features. This document is your complete research reference — every feature has its own section covering the **exact use cases**, **what datasets to find on Kaggle**, **which model families to benchmark**, **evaluation metrics**, and **mobile-first constraints** for React Native (Expo).
>
> **App:** UrRide — a React Native (Expo) ride-hailing app with Neon PostgreSQL, Stripe, Clerk Auth, and Google Maps. Stack: TypeScript / Expo SDK 51 / Zustand / NativeWind.

----

## 📋 Table of Contents

1. [Feature 1 — Intelligent Fare Prediction Engine](#feature-1--intelligent-fare-prediction-engine)
2. [Feature 2 — Conversational Ride Copilot (LLM Agent)](#feature-2--conversational-ride-copilot-llm-agent)
3. [Feature 3 — Smart Destination Suggestions](#feature-3--smart-destination-suggestions)
4. [Feature 4 — Dynamic Surge Pricing](#feature-4--dynamic-surge-pricing)
5. [Feature 5 — Real-Time Safety Anomaly Detector](#feature-5--real-time-safety-anomaly-detector)
6. [Feature 6 — Intelligent Driver Matching](#feature-6--intelligent-driver-matching)
7. [Feature 7 — Cancellation Prediction](#feature-7--cancellation-prediction)
8. [Feature 8 — ETA Residual Correction Model](#feature-8--eta-residual-correction-model)
9. [Feature 9 — Demand Forecasting & Driver Positioning](#feature-9--demand-forecasting--driver-positioning)
10. [Feature 10 — GPS Fraud Detection](#feature-10--gps-fraud-detection)
11. [Mobile Inference Constraints & Model Size Guide](#mobile-inference-constraints--model-size-guide)
12. [Kaggle Dataset Master Index](#kaggle-dataset-master-index)

---

## Feature 1 — Intelligent Fare Prediction Engine

### The Problem in This Codebase

In [`lib/map.ts`](file:///D:/Projects/uber-clone/lib/map.ts#L113) line 113:

```ts
const price = (totalTime * 0.5).toFixed(2); // £0.50 per minute flat rate
```

A rider going 1.5 km in 6 minutes pays the same as one going 15 km in 6 minutes via a motorway. The model replaces this one line.

-----

### All Use Cases This Solves

| Use Case | Description | User Impact |
|---|---|---|
| **Distance-aware pricing** | Short slow urban trips priced differently than fast motorway runs of same duration | Rider pays fair price for distance |
| **Peak-hour surge awareness** | Friday evening at 6 PM priced differently than Tuesday at 2 PM | Revenue optimisation |
| **Driver-tier pricing** | Higher-rated drivers or larger cars can command a premium | Rider understands value |
| **Geographic zone awareness** | Airport pickups, event venues, tourist areas command different rates | Location-sensitive pricing |
| **Fare range / uncertainty** | Show rider `$12–$15` instead of a fake-precise `$13.00` | Trust and transparency |
| **Price comparison across drivers** | Different drivers get different fares based on their car type | Enables fair competition |
| **Seasonal patterns** | Ramadan iftar, Christmas, New Year's Eve spikes in any city | Long-term demand awareness |

---

### Kaggle Datasets to Research

| Dataset | Link | Why Relevant |
|---|---|---|
| **NYC Taxi Trip Duration** | `kaggle.com/competitions/nyc-taxi-trip-duration` | Gold standard: `pickup_datetime`, `passenger_count`, pickup/dropoff lat/lng, trip duration |
| **NYC Yellow Cab Fare Amount** | `kaggle.com/competitions/new-york-city-taxi-fare-prediction` | Direct fare regression target, geospatial features, timestamp |
| **Uber Pickups in NYC** | `kaggle.com/datasets/fivethirtyeight/uber-pickups-in-new-york-city` | Temporal demand patterns, pickup density by hour |
| **Chicago Taxi Trips** | `kaggle.com/datasets/chicago/chicago-taxi-trips-bq` | Alternative city dataset with fare, tip, and trip speed |
| **Yassir ETA Prediction** | `kaggle.com/competitions/yassir-eta-forecasting` | 🌟 Most relevant — African ride-hailing ETA data, real sparse road networks |

**Primary recommendation:** Start with the NYC Taxi Fare dataset (clean, well-documented) then validate generalisation on Yassir ETA data since that's the closest to UrRide's real-world market.

---

### Feature Engineering You Must Build

```python
import pandas as pd
import numpy as np
from math import radians, sin, cos, sqrt, atan2

# 1. Haversine Distance (km) — the most important single feature
def haversine(lat1, lon1, lat2, lon2):
    R = 6371
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
    return 2 * R * atan2(sqrt(a), sqrt(1-a))

# 2. Cyclical time encoding (critical — do NOT use raw hour as int)
df['hour_sin'] = np.sin(2 * np.pi * df['hour'] / 24)
df['hour_cos'] = np.cos(2 * np.pi * df['hour'] / 24)
df['dow_sin']  = np.sin(2 * np.pi * df['day_of_week'] / 7)
df['dow_cos']  = np.cos(2 * np.pi * df['day_of_week'] / 7)

# 3. H3 Geohash Encoding (resolution 7 = ~161m cells)
import h3
df['origin_h3']      = df.apply(lambda r: h3.geo_to_h3(r.pickup_lat, r.pickup_lon, 7), axis=1)
df['destination_h3'] = df.apply(lambda r: h3.geo_to_h3(r.dropoff_lat, r.dropoff_lon, 7), axis=1)

# 4. Speed proxy
df['speed_kmh'] = df['distance_km'] / (df['ride_time_min'] / 60)

# 5. Binary flags
df['is_weekend']  = df['day_of_week'].isin([5, 6]).astype(int)
df['is_rush_hour'] = df['hour'].isin([7,8,9,17,18,19]).astype(int)
df['is_night']    = df['hour'].isin(range(22, 24)).astype(int)
```

---

### Models to Benchmark (in Order)

| Model | Library | Why Test It | Expected MAE |
|---|---|---|---|
| **Linear Regression (baseline)** | `sklearn` | Establish floor. If XGBoost doesn't beat this, your features are wrong | ~$3–5 |
| **Ridge / Lasso Regression** | `sklearn` | Regularised linear — often competitive on small datasets | ~$2.5–4 |
| **Random Forest Regressor** | `sklearn` | Robust, no tuning needed, good baseline for tree models | ~$1.8–2.5 |
| **XGBoost Regressor** ⭐ | `xgboost` | Industry standard, handles missing values, feature importance | ~$1.2–1.8 |
| **LightGBM Regressor** ⭐ | `lightgbm` | Faster than XGBoost, better on categorical H3 features | ~$1.0–1.6 |
| **CatBoost Regressor** | `catboost` | Native categorical handling (no need to encode H3 hex IDs) | ~$1.0–1.5 |
| **MLP Neural Network** | `sklearn` / `torch` | Test if deep learning helps; usually doesn't beat GBDT on tabular | ~$1.5–2.2 |
| **TabNet** | `pytorch-tabnet` | Attention-based tabular NN — worth one run | ~$1.3–2.0 |

**Winner:** LightGBM or CatBoost in 95% of tabular fare prediction cases.

---

### Evaluation Metrics

```python
from sklearn.metrics import mean_absolute_error, mean_squared_error
import numpy as np

mae  = mean_absolute_error(y_true, y_pred)
rmse = np.sqrt(mean_squared_error(y_true, y_pred))
mape = np.mean(np.abs((y_true - y_pred) / y_true)) * 100

# Business metric: % predictions within $1 of actual
within_1_dollar = np.mean(np.abs(y_true - y_pred) <= 1.0) * 100

print(f"MAE:  ${mae:.2f}")
print(f"RMSE: ${rmse:.2f}")
print(f"MAPE: {mape:.1f}%")
print(f"Within $1: {within_1_dollar:.1f}%")
```

**Target:** MAE < $1.50, Within-$1: > 65%.

---

### Mobile Deployment

```
Training (offline, Python):
  LightGBM → export to ONNX via sklearn-onnx or lightgbm native converter

Serving (serverless API route in Expo):
  POST /api/ai/fare-estimate
  ↓
  onnxruntime-node (runs in Node.js Expo API route)
  ↓
  Returns { predicted_fare: 12.40, fare_low: 11.20, fare_high: 13.80 }

Model size target: < 2 MB (LightGBM ONNX with 200 trees = ~800 KB ✅)
Inference time: < 50ms on Neon serverless
```

---

## Feature 2 — Conversational Ride Copilot (LLM Agent)

### The Problem in This Codebase

`app/(root)/(tabs)/chat.tsx` is a complete stub — empty screen with no functionality. This is the highest-visibility, lowest-infrastructure-cost AI feature to ship.

---

### All Use Cases This Solves

| User Message | What the Agent Does | Tools Called |
|---|---|---|
| *"Take me to Victoria Station"* | Pre-fills destination in the ride flow | `searchPlace(query)` → Google Places |
| *"Book me home"* | Finds most frequent home address from ride history | `getUserTopDestinations(userId)` → DB query |
| *"What did I spend on rides this month?"* | Summarises spending from rides table | `getRideHistory(userId, since="30d")` → DB |
| *"How long until my driver arrives?"* | Fetches current ETA for booked driver | `getDriverETA(driverId)` → directions API |
| *"I left my bag in the last car"* | Returns last driver name + contact info | `getLastRide(userId)` → DB query |
| *"Who was my driver on Wednesday?"* | Queries rides table by date | `getRideByDate(userId, date)` → DB |
| *"Find me the cheapest driver"* | Returns sorted driver list by fare | `listDriversWithFares()` → driver store |
| *"Cancel my ride"* | Triggers ride cancellation flow | `cancelRide(rideId)` → API |
| *"Is there surge pricing right now?"* | Calls surge API for current location | `getSurgeMultiplier(lat, lng)` → AI API |
| *"Add my office address"* | Saves a labelled favourite location | `saveFavouritePlace(userId, label, coords)` → DB |
| *"Show me rides near me"* | Opens map view with nearby drivers | `openMapView()` → UI action |
| *"I need a car with 6 seats"* | Filters drivers by car_seats | `filterDriversBySeats(minSeats=6)` → driver store |

---

### Kaggle / Research Resources

This feature doesn't need a Kaggle dataset for training — you're using a pre-trained LLM. Research focus is on:

| Area | What to Study | Resource |
|---|---|---|
| **Function Calling / Tool Calling** | Gemini/OpenAI tool calling spec | Google AI Studio docs, OpenAI function calling cookbook |
| **Structured Output / JSON Schema** | Enforcing JSON response from LLM | Pydantic + Instructor library, OpenAI response_format |
| **Prompt Engineering** | System prompt design with context injection | Anthropic Prompt Engineering Guide |
| **Streaming LLM responses** | SSE / ReadableStream in Expo API routes | Vercel AI SDK docs |
| **Conversation memory** | Managing message history without context overflow | LangChain ConversationBufferWindowMemory |

---

### LLM Model Benchmarks (for React Native / Mobile Backend)

| Model | Provider | Cost / 1M tokens | Latency (p50) | Tool Calling | Recommendation |
|---|---|---|---|---|---|
| **Gemini 1.5 Flash** ⭐ | Google | $0.075 in / $0.30 out | ~400ms | ✅ Native | **Best for this app** — free tier generous, fast, multimodal |
| **GPT-4o-mini** | OpenAI | $0.15 in / $0.60 out | ~500ms | ✅ Native | Excellent quality, affordable |
| **Claude 3 Haiku** | Anthropic | $0.25 in / $1.25 out | ~350ms | ✅ Native | Fastest Claude, good instruction following |
| **Llama 3.1 8B** (Groq) | Groq | Free / very cheap | ~150ms | ⚠️ Limited | Fastest inference, tool calling less reliable |
| **Mixtral 8x7B** (Groq) | Groq | ~$0.27 | ~300ms | ⚠️ Moderate | Good open-source option via Groq |

**Winner for UrRide:** `Gemini 1.5 Flash` — Google API key already used for Maps in this project, generous free tier, native tool calling, streaming support, and multimodal (can read receipt photos in future).

---

### System Prompt Architecture

```
SYSTEM:
  You are UrRide Copilot, a personal ride assistant for {userName}.
  Current time: {ISO timestamp}
  User location: {latitude}, {longitude} ({reverse_geocoded_address})
  Recent rides (last 5):
    - {ride_summary_1}
    - {ride_summary_2}
    ...
  Available tools: [searchPlace, getRideHistory, getDriverETA, cancelRide, ...]
  
  Rules:
  - Always respond in the user's language
  - If booking a ride, confirm with user before calling any booking tool
  - If you cannot help, say so clearly and offer alternatives
  - Never hallucinate ride details — only use data returned by tools
```

---

### Structured Action Protocol (React Native Integration)

Every LLM response must include an optional `action` field:

```typescript
interface CopilotResponse {
  message: string;          // Human-readable reply
  action?: {
    type:
      | "SET_DESTINATION"
      | "SET_ORIGIN"
      | "OPEN_RIDE_FLOW"
      | "CANCEL_RIDE"
      | "OPEN_RIDES_TAB"
      | "SHOW_DRIVER_LIST";
    payload: Record<string, unknown>;
  };
}
```

The React Native client reads `action` and dispatches to `useLocationStore` / `useDriverStore` (Zustand) — AI output directly drives app navigation.

---

## Feature 3 — Smart Destination Suggestions

### The Problem in This Codebase

`app/(root)/(tabs)/home.tsx` fetches ride history for the logged-in user but **never uses it for personalisation**. The destination search box is completely cold every session.

---

### All Use Cases This Solves

| Use Case | Description |
|---|---|
| **Commute prediction** | Mon–Fri 8 AM → user's office address surfaces automatically |
| **Home return** | Any evening → "Home" chip appears since most evening rides go home |
| **Gym / recurring habit** | Tuesday & Thursday 6 PM → gym address from cluster |
| **Airport pattern** | User travels every 2 months — surfaces 3 days before typical travel date |
| **Weekend leisure** | Sat/Sun afternoons → restaurants and leisure spots from history |
| **Friend's address** | Frequent non-home non-work destination labelled as "Frequent" |
| **Cold start (< 3 rides)** | Falls back to Google Places "nearby popular" to avoid empty chips |
| **After a ride** | Suggest the return journey immediately after drop-off |

---

### Kaggle Datasets

| Dataset | Link | Why Relevant |
|---|---|---|
| **Geolife GPS Trajectories** | `kaggle.com/datasets/arashnic/the-geolife-gps-trajectories-dataset` | Real human GPS traces with home/work POI detection |
| **NYC Taxi Trip Duration** | (same as Feature 1) | Pickup/dropoff clusters reveal common destinations |
| **Foursquare NYC Check-ins** | `kaggle.com/datasets/chetanism/foursquare-nyc-and-tokyo-checkin-dataset` | User POI visit patterns with timestamps and categories |
| **Place2vec / Location History** | Various POI clustering papers | Background research for H3 + DBSCAN spatial clustering |

---

### Algorithm Deep Dive

**Step 1: Cluster Historical Destinations (run nightly)**

```python
from sklearn.cluster import DBSCAN
import numpy as np

# User's ride history from rides table
coords = np.array([[r['destination_latitude'], r['destination_longitude']] for r in user_rides])

# DBSCAN: epsilon = 50m in radians, min_samples = 2 visits to form a cluster
epsilon_rad = 50 / 6371000  # 50 metres in radians
db = DBSCAN(eps=epsilon_rad, min_samples=2, algorithm='ball_tree', metric='haversine')
db.fit(coords)

labels = db.labels_  # -1 = noise (one-off trips), 0,1,2... = clusters
```

**Step 2: Score Clusters by Spatio-Temporal Context**

```python
import math
from datetime import datetime

def score_cluster(cluster_rides, current_hour, current_dow):
    score = 0
    now = datetime.utcnow()
    for ride in cluster_rides:
        # Temporal match: same hour bucket and same day-of-week bucket
        hour_match = abs(ride['hour'] - current_hour) <= 2
        dow_match  = ride['day_of_week'] == current_dow
        temporal_boost = (1.5 if dow_match else 1.0) * (1.3 if hour_match else 1.0)
        
        # Recency decay: visits from last week score higher
        days_ago = (now - ride['created_at']).days
        recency  = math.exp(-days_ago / 7.0)  # half-life = 7 days
        
        score += recency * temporal_boost
    return score
```

**Step 3: Return Top 3 Sorted by Score**

---

### Models to Benchmark

| Approach | Complexity | Accuracy | Notes |
|---|---|---|---|
| **Raw frequency count** | Trivial | Low | Baseline: always suggest top 3 most-visited |
| **Frequency + recency decay** ⭐ | Low | High | Sweet spot — no training needed, works with 5+ rides |
| **DBSCAN + recency score** ⭐⭐ | Low-Med | Very High | Handles nearby variants of same place (e.g. multiple office entrances) |
| **Markov Chain (last-location → next)** | Medium | High | Predicts next destination given current location |
| **LSTM Sequence Model** | High | High | Overkill for MVP; revisit if you have 1000+ rides/user |
| **Neural Collaborative Filtering** | High | High | Better for multi-user recommendation; not needed here |

**Recommendation:** Ship `DBSCAN + recency decay` first. It requires zero model training, is explainable, and works with as few as 5 historical rides.

---

### Cold Start Handling

```typescript
// GET /api/ai/suggested-destinations?userId=:id&hour=:h&dow=:d
if (rideCount < 3) {
  // Fall back to Google Places Nearby API
  const nearby = await fetch(
    `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=5000&type=transit_station|airport|shopping_mall&key=${API_KEY}`
  );
  return nearby.results.slice(0, 3).map(formatAsChip);
}
```

---

## Feature 4 — Dynamic Surge Pricing

### The Problem in This Codebase

Pricing in `lib/map.ts` is a flat `totalTime × 0.50`. Zero demand awareness. Surge pricing is the primary revenue lever in every ride-hailing company.

---

### All Use Cases This Solves

| Event / Context | Expected Surge | Business Reason |
|---|---|---|
| Friday evening 5–8 PM citywide | 1.3–1.8× | After-work demand spike |
| Saturday night 11 PM–2 AM | 1.5–2.5× | Nightlife, bar closing time |
| Stadium event (concert, football) | 2.0–2.5× | Predictable demand spike with known end time |
| Heavy rain / bad weather | 1.2–1.6× | Demand up, drivers reluctant |
| New Year's Eve midnight | 2.0–2.5× | Maximum demand spike of year |
| Ramadan iftar time | 1.4–2.0× | Highly predictable in MENA markets |
| Airport peak hours (6–9 AM, 4–7 PM) | 1.2–1.5× | Flight patterns, business travel |
| Low demand (2–5 AM Tuesday) | 0.9× | Discount to incentivise rides |
| Post-event dispersal | 1.8–2.2× | 50,000 people leaving stadium simultaneously |
| Driver shortage zone | 1.3–1.7× | Supply-demand imbalance in specific H3 zone |

---

### Kaggle Datasets

| Dataset | Link | Why Relevant |
|---|---|---|
| **Uber/Lyft Boston Prices** | `kaggle.com/datasets/brllrb/uber-and-lyft-dataset-boston-ma` | Real surge multipliers recorded alongside conditions |
| **NYC Taxi + Weather** | `kaggle.com/datasets/mathematicalmichael/nyc-taxi-weather` | Rain/snow effect on demand quantified |
| **Taxi Demand Forecasting (Porto)** | `kaggle.com/competitions/pkdd-15-predict-taxi-service-trajectory` | Full trajectory data for demand heatmaps |
| **Facebook Prophet Docs** | Meta / PyPI | Time-series forecasting with seasonal decomposition |

---

### H3 Geospatial Indexing (Industry Standard — Uber's Own Tool)

```python
import h3

# Resolution 7 = hexagons of ~161m diameter — ideal for urban ride demand
def get_h3_zone(lat, lng, resolution=7):
    return h3.geo_to_h3(lat, lng, resolution)

# Aggregate historical rides by zone + time bucket
rides_df['h3_zone'] = rides_df.apply(
    lambda r: get_h3_zone(r.origin_lat, r.origin_lng), axis=1
)
demand = rides_df.groupby(['h3_zone', 'hour', 'day_of_week']).size().reset_index(name='demand')
```

---

### Models to Benchmark

| Model | Pros | Cons | Best For |
|---|---|---|---|
| **Moving Average Baseline** | Trivial | No seasonality | Floor benchmark |
| **Prophet (Meta)** ⭐ | Handles daily/weekly/annual seasonality, holidays, missing data | Slow to train per zone | Per-zone forecasting when you have 6+ months of data |
| **LightGBM (single model)** ⭐⭐ | One model for all zones (zone as cat feature), fast, accurate | Less interpretable | **Best for MVP** — trains once on all zones |
| **ARIMA / SARIMA** | Classic, well understood | Manual parameter tuning per zone | Academic benchmark only |
| **LSTM / Transformer** | Captures complex patterns | Needs lots of data, slow inference | Worth trying with 1+ year of data |
| **Gaussian Process** | Uncertainty quantification | Scales poorly (O(n³)) | Research / uncertainty-aware pricing |

**Surge Formula:**
```python
baseline_demand = demand_df.groupby(['h3_zone', 'hour', 'dow'])['demand'].mean()

def compute_surge(predicted_demand, h3_zone, hour, dow, surge_factor=0.8, cap=2.5):
    baseline = baseline_demand.get((h3_zone, hour, dow), 1)
    ratio    = predicted_demand / max(baseline, 1)
    surge    = 1.0 + max(0, (ratio - 1.0)) * surge_factor
    return min(surge, cap)
```

---

### Evaluation Metrics

```python
# Demand forecasting
mae_demand  = mean_absolute_error(actual_demand, predicted_demand)
smape       = 2 * np.mean(np.abs(actual - pred) / (np.abs(actual) + np.abs(pred))) * 100

# Business metrics
revenue_uplift_pct = (surge_revenue - flat_revenue) / flat_revenue * 100
demand_reduction   = (base_requests - surge_requests) / base_requests * 100  # elasticity
```

---

## Feature 5 — Real-Time Safety Anomaly Detector

### The Problem in This Codebase

Once a ride is booked in `book-ride.tsx`, the app has zero awareness of the trip. No route monitoring, no unexpected stop detection, no SOS capability.

---

### All Use Cases This Solves

| Scenario | Detection Method | User Action |
|---|---|---|
| **Driver takes wrong route** | GPS trajectory deviates > 500m from polyline for 2+ minutes | "Your driver is off-route — are you okay?" modal |
| **Unexpected stop in remote area** | Speed < 2 km/h for > 5 min, NOT near pickup/dropoff | In-app alert with SOS button |
| **Trip takes 3× longer than ETA** | `actual_time / google_eta > 3.0` | Safety check notification |
| **Phone motion stops during ride** | Accelerometer flatlines (suggests phone placed down) | Passive monitoring |
| **SOS manual trigger** | User holds button for 3 seconds | Sends GPS coords + driver info to emergency contact |
| **Driver never starts moving** | Speed near-zero for 10 min post-booking | Offer to find a new driver |
| **Night-time extra sensitivity** | 11 PM–4 AM: lower thresholds for alerts | Context-aware safety |
| **Ride ends in unexpected zone** | Dropoff coords > 300m from requested destination | Post-ride alert + refund flow |

---

### Research Reference Datasets

| Dataset | Why Relevant |
|---|---|
| **Microsoft GeoLife** | Real GPS traces with labelled modes (walking, driving, cycling) — use to calibrate stop detection thresholds |
| **Porto Taxi Trajectories** | `kaggle.com/competitions/pkdd-15-predict-taxi-service-trajectory` — real taxi GPS streams to test anomaly detection |
| **OpenStreetMap Road Network** | Validate that GPS points snap to real roads (key for fraud + safety) |

---

### Algorithm: Dynamic Time Warping (DTW) for Trajectory Comparison

```python
from dtaidistance import dtw
import numpy as np

# planned_path: list of (lat, lng) from Google Directions polyline decode
# actual_path:  list of (lat, lng) from expo-location watchPositionAsync

planned = np.array(planned_path)
actual  = np.array(actual_path[:len(planned_path)])  # align lengths

distance = dtw.distance(planned.flatten(), actual.flatten())

ANOMALY_THRESHOLD = 0.005  # ~500m in lat/lng units
if distance > ANOMALY_THRESHOLD:
    trigger_safety_alert()
```

**On-Device Implementation (React Native):**

```typescript
// components/SafetyMonitor.tsx — headless component
import * as Location from 'expo-location';
import polyline from '@mapbox/polyline';

const DEVIATION_THRESHOLD_METRES = 500;
const STOP_DURATION_SECONDS = 300; // 5 minutes

export function useSafetyMonitor(plannedPolyline: string) {
  const [stopStartTime, setStopStartTime] = useState<number | null>(null);

  useEffect(() => {
    const subscription = Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 50 },
      (location) => {
        const { latitude, longitude, speed } = location.coords;
        
        // 1. Check route deviation
        const minDist = getMinDistanceToPolyline(latitude, longitude, plannedPolyline);
        if (minDist > DEVIATION_THRESHOLD_METRES) triggerDeviationAlert();
        
        // 2. Check unexpected stop
        if ((speed ?? 0) < 0.5) { // < 2 km/h
          if (!stopStartTime) setStopStartTime(Date.now());
          else if (Date.now() - stopStartTime > STOP_DURATION_SECONDS * 1000) {
            triggerStopAlert();
          }
        } else {
          setStopStartTime(null);
        }
      }
    );
    return () => subscription.then(s => s.remove());
  }, [plannedPolyline]);
}
```

---

### Models to Benchmark

| Approach | Inference Location | Latency | Notes |
|---|---|---|---|
| **Rule-based threshold** ⭐ | On-device | ~0ms | Ship first. Distance check + speed check. No model needed |
| **DTW distance scoring** ⭐ | On-device | ~5ms | Classic sequence anomaly — no training data needed |
| **Isolation Forest** | Server | ~10ms | Train on normal trips; flag outlier trajectories |
| **One-Class SVM** | Server | ~20ms | Good for anomaly without labelled negatives |
| **LSTM Autoencoder** | Server | ~50ms | Learns "normal trip" sequence; reconstructs; flags high reconstruction error |
| **GNN (road graph network)** | Server | ~100ms+ | Research-grade — treats road network as graph |

---

## Feature 6 — Intelligent Driver Matching

### The Problem in This Codebase

In `lib/map.ts` `generateMarkersFromData()`:
```ts
const latOffset = (Math.random() - 0.5) * 0.01;  // literally random
```

Drivers are placed randomly. No proximity optimisation, no preference learning.

---

### All Use Cases This Solves

| Scenario | Current Behaviour | AI Behaviour |
|---|---|---|
| **Nearest driver first** | Random order | Sort by real proximity using distance matrix |
| **High-rated driver preference** | Ignored | Users who prefer 4.9+ drivers get them ranked first |
| **Repeat driver preference** | Never | "Your usual driver Ahmed is nearby" |
| **Group ride (6 seats needed)** | Random | Filter by `car_seats >= requested`, then rank |
| **Driver acceptance rate** | Not tracked | Penalise drivers who accept then cancel |
| **Dead zone avoidance** | Never | Drivers avoid destinations far from next rides |
| **Rider-Driver affinity** | Never | Past positive interactions boost driver rank |
| **New driver boost** | Never | New drivers get a promotion multiplier to build rating |

---

### Kaggle Datasets

| Dataset | Why Relevant |
|---|---|
| **NYC Taxi + Driver ID** | Can proxy driver-level behaviour patterns |
| **Movielens (for L2R intuition)** | Learning-to-rank with collaborative signals |
| **Microsoft LETOR** | Classic learning-to-rank dataset for methodology |
| **Yassir ETA Competition** | Driver + zone features for matching signal |

---

### Scoring Formula & Model

```python
# Logistic regression weights (learned from historical rides)
# Target: did the rider complete the ride with this driver? (1 = yes, 0 = cancel/switch)

from sklearn.linear_model import LogisticRegression

FEATURES = [
    'proximity_score',        # 1 / (distance_km + 0.1)
    'driver_rating_norm',     # driver.rating / 5.0
    'acceptance_rate',        # completed / offered in last 30 days
    'seat_compatibility',     # 1 if car_seats >= requested else 0
    'affinity_score',         # past_rides_together / total_user_rides
    'time_to_pickup_min',     # ETA from Google Directions
    'hour_of_day_sin',
    'is_rush_hour',
]

model = LogisticRegression(class_weight='balanced')
model.fit(X_train, y_train)  # y = 1 if ride completed with this driver

# At inference time: rank all available drivers by predicted completion probability
scores = model.predict_proba(driver_features)[:, 1]
ranked_drivers = sorted(zip(drivers, scores), key=lambda x: -x[1])
```

---

### Models to Benchmark

| Model | Type | Pros | Cons |
|---|---|---|---|
| **Rule-based (proximity + rating)** | Deterministic | Instant, no data needed | No learning |
| **Logistic Regression** ⭐ | Pointwise L2R | Interpretable, fast, works with 500+ rides | Assumes feature linearity |
| **LambdaMART / LightGBM Ranker** ⭐⭐ | Listwise L2R | Industry standard for ranking | Needs more training data |
| **Matrix Factorisation** | Collaborative | Learns latent rider-driver affinity | Cold start problem |
| **BPR (Bayesian Personalised Ranking)** | Pairwise L2R | Good implicit feedback handling | Complex to implement |
| **Two-Tower Neural Network** | Deep L2R | State of the art | Needs 10k+ rides per user |

**Recommendation:** Start with `logistic regression` (interpretable, works from day 1 with real ride data), graduate to `LightGBM Ranker` at 10k+ completed rides.

---

## Feature 7 — Cancellation Prediction

### The Problem in This Codebase

After a driver is assigned (in `confirm-ride.tsx`), there is zero awareness of cancellation risk. The rider might wait 4 minutes only for the driver to cancel.

---

### All Use Cases This Solves

| Scenario | Impact Without AI | Impact With AI |
|---|---|---|
| **High-risk driver about to be assigned** | Rider waits 5 min then driver cancels | System assigns backup driver proactively |
| **Long-distance pickup (driver far)** | Driver cancels to take closer ride | Flag: `distance > 3km` = elevated risk |
| **Dead zone destination** | Driver cancels because destination is bad for next ride | Flag: destination H3 zone has low reride density |
| **Driver with 40%+ cancel rate** | Assigned to rider anyway | Deprioritised; only assigned if no better option |
| **Late night (2–4 AM)** | Drivers cancel more; riders stranded | Higher threshold → pre-queue 2 drivers |
| **High-value rider (frequent user)** | Treats same as any rider | Lower cancel risk tolerance for VIP users |
| **Event dispersal (stadium ends)** | Mass cancellation as drivers overwhelmed | Pre-assign early; brief driver that it's high-demand |

---

### Kaggle Datasets

| Dataset | Why Relevant |
|---|---|
| **Uber Driver Cancellation Patterns (public analysis)** | Look for EDA notebooks on Kaggle on NYC taxi cancellation proxies |
| **Credit Card Fraud (for class imbalance techniques)** | `kaggle.com/datasets/mlg-ulb/creditcardfraud` — same problem: rare event prediction with severe class imbalance |
| **Hotel Cancellation Prediction** | `kaggle.com/datasets/jessemostipak/hotel-booking-demand` — booking cancellation ML with excellent EDA notebooks |

---

### Feature Engineering

```python
# Schema additions needed:
# ALTER TABLE rides ADD COLUMN cancelled_by TEXT; -- 'driver' | 'rider' | NULL
# ALTER TABLE rides ADD COLUMN cancellation_reason TEXT;

# Derived features from rides table
def build_driver_cancel_features(driver_id, rides_df, window_days=30):
    driver_rides = rides_df[
        (rides_df['driver_id'] == driver_id) &
        (rides_df['created_at'] > datetime.now() - timedelta(days=window_days))
    ]
    total      = len(driver_rides)
    cancelled  = (driver_rides['cancelled_by'] == 'driver').sum()
    return {
        'driver_cancel_rate':      cancelled / max(total, 1),
        'driver_total_rides_30d':  total,
        'driver_last_cancel_days': days_since_last_cancel(driver_id, rides_df),
    }

FEATURES = [
    'driver_cancel_rate',          # Primary signal
    'distance_driver_to_pickup_km',
    'destination_h3_driver_density',  # Are many drivers going there? Good sign.
    'hour_sin', 'hour_cos',
    'is_weekend',
    'rider_cancel_rate',           # Riders who cancel a lot attract bad matches
    'driver_last_cancel_days',
    'driver_rating',
    'time_to_pickup_min',          # Long ETA = more likely cancel
]
```

---

### Class Imbalance Handling (Critical)

```python
from imblearn.over_sampling import SMOTE
from sklearn.utils.class_weight import compute_class_weight

# Most rides complete (95%+), cancellation is rare
# Without handling: model predicts "never cancels" and gets 95% accuracy but is useless

# Option 1: SMOTE oversampling
X_res, y_res = SMOTE(sampling_strategy=0.3, random_state=42).fit_resample(X_train, y_train)

# Option 2: class_weight in XGBoost
model = XGBClassifier(
    scale_pos_weight = (y_train == 0).sum() / (y_train == 1).sum(),
    eval_metric = 'aucpr'  # Use PR-AUC not ROC-AUC for imbalanced data
)
```

---

### Models to Benchmark

| Model | PR-AUC Target | Notes |
|---|---|---|
| **Logistic Regression** | 0.45–0.55 | Baseline; interpretable |
| **Random Forest** | 0.55–0.65 | Handles non-linearity |
| **XGBoost** ⭐ | 0.65–0.75 | Industry standard for tabular classification |
| **LightGBM** ⭐⭐ | 0.67–0.77 | Faster, better categorical handling |
| **CatBoost** | 0.65–0.76 | Strong on categorical features |
| **Neural Network (MLP)** | 0.60–0.70 | Generally outperformed by GBDT on small tabular data |

**Evaluation:** Use **PR-AUC** (Precision-Recall), NOT accuracy or ROC-AUC. With 95% completion rate, accuracy is useless. A model that predicts "never cancel" gets 95% accuracy but 0% business value.

```python
from sklearn.metrics import precision_recall_curve, average_precision_score

ap = average_precision_score(y_test, y_prob)
precision, recall, thresholds = precision_recall_curve(y_test, y_prob)

# Business threshold: at cancel_prob > 0.35, skip this driver
BUSINESS_THRESHOLD = 0.35
```

---

## Feature 8 — ETA Residual Correction Model

### The Problem in This Codebase

The `calculateDriverTimes()` function in `lib/map.ts` uses `duration.value` from Google Directions API as the ETA. Google doesn't know:
- This driver is consistently 2 min faster than average
- This pickup zone (a mall car park) always adds 90 seconds
- This dropoff has a traffic light issue that adds 3 minutes

---

### All Use Cases This Solves

| Systematic Error | Source | Correction |
|---|---|---|
| **Driver speed habits** | Some drivers are consistently fast/slow | Per-driver bias term |
| **Pickup zone delay** | Mall entrance, airport arrivals, busy street | Per-zone additive correction |
| **Rush hour Google ETA underestimate** | Google uses average; peak is worse | Time-of-day multiplicative correction |
| **Rain / weather effect** | Google Maps doesn't know it's raining | Weather feature (if you integrate a weather API) |
| **Construction or temporary closures** | Google may lag real road changes | Zone-specific time period correction |
| **New driver learning curve** | First 50 rides = slower due to unfamiliarity | New driver flag |

---

### Training Data Schema Additions

```sql
-- These two columns are all you need to start training
ALTER TABLE rides ADD COLUMN google_eta_seconds INTEGER;   -- Record at booking time
ALTER TABLE rides ADD COLUMN actual_pickup_at   TIMESTAMP; -- Record when driver arrives

-- Label for training:
-- eta_error_seconds = EXTRACT(EPOCH FROM actual_pickup_at - created_at) - google_eta_seconds
```

---

### Kaggle Datasets

| Dataset | Why Relevant |
|---|---|
| **Yassir ETA Forecasting** | `kaggle.com/competitions/yassir-eta-forecasting` 🌟 — predicting actual ETA from trip features, real Africa data |
| **DiDi GAIA Open Dataset** | Real ride-hailing GPS traces with ETA data from China's largest ride-hailing company |
| **Porto Taxi Trajectories** | Ground-truth trip durations vs route-estimated durations |

---

### Model Architecture: Residual Correction

```python
# The key insight: don't REPLACE Google ETA, CORRECT it
# corrected_eta = google_eta + f(driver_id, pickup_zone, hour, dow)

# Target variable
rides_df['eta_error'] = (
    (rides_df['actual_pickup_at'] - rides_df['created_at']).dt.total_seconds()
    - rides_df['google_eta_seconds']
)

FEATURES = [
    'google_eta_seconds',      # Include Google's estimate as a feature!
    'driver_id_encoded',       # Target-encode driver ID
    'pickup_h3_zone',          # Target-encode zone
    'hour_sin', 'hour_cos',
    'dow_sin', 'dow_cos',
    'driver_mean_eta_error',   # Rolling mean of this driver's historical error
    'zone_mean_eta_error',     # Rolling mean of this zone's historical error
    'is_rush_hour',
    'driver_total_trips',      # Experience proxy
]

# Target-encode driver and zone (prevents high cardinality explosion)
from category_encoders import TargetEncoder
encoder = TargetEncoder(cols=['driver_id_encoded', 'pickup_h3_zone'])
X_encoded = encoder.fit_transform(X_train, y_train)
```

---

### Models to Benchmark

| Model | MAE Target (seconds) | Notes |
|---|---|---|
| **Google ETA as-is (baseline)** | ~180s | Your floor — must beat this |
| **Per-driver mean correction** | ~120s | Simply add avg driver bias. Surprisingly effective |
| **Ridge Regression** | ~90s | Linear residual correction |
| **LightGBM** ⭐⭐ | ~60–70s | Captures non-linear interactions between zone + hour + driver |
| **Quantile Regression** | N/A (uncertainty) | Gives ETA range, not point estimate — shows range to rider |

**Evaluation:**
```python
mae_seconds = mean_absolute_error(y_test, corrections)
within_1min = np.mean(np.abs(y_test - corrections) < 60) * 100
within_2min = np.mean(np.abs(y_test - corrections) < 120) * 100
print(f"MAE: {mae_seconds:.0f}s | Within 1min: {within_1min:.1f}% | Within 2min: {within_2min:.1f}%")
```

---

## Feature 9 — Demand Forecasting & Driver Positioning

### The Problem in This Codebase

Drivers have no screen in this app. They sit idle. Riders in a nearby zone wait 8 minutes. Supply and demand are in the same city but misaligned in space and time.

---

### All Use Cases This Solves

| Scenario | AI Action |
|---|---|
| **Pre-event spike (stadium, concert)** | Alert idle drivers 30 min before demand peak in venue zone |
| **Friday prayer surge (MENA markets)** | Predictable weekly pattern — push drivers to dense residential zones |
| **Airport morning rush** | Position drivers near terminal at 6:30 AM automatically |
| **School pickup time (3–4 PM)** | Residential suburban zones spike — nudge suburban drivers |
| **Iftar time (Ramadan)** | Entire city demand pattern shifts — model learns per city |
| **Post-shift factory workers** | Recurring weekday demand from industrial zones |
| **Driver idle time optimisation** | Show driver "Move 1.2 km north — 4 rides expected in 15 min" |
| **Zone saturation detection** | Too many drivers in city centre — push some to adjacent zones |

---

### Kaggle Datasets

| Dataset | Why Relevant |
|---|---|
| **NYC Taxi Demand Prediction** | `kaggle.com/competitions/nyc-taxi-trip-duration` — hourly demand by zone |
| **Bike Sharing Demand** | `kaggle.com/competitions/bike-sharing-demand` — 🌟 Best proxy for ride demand forecasting with seasonality |
| **Store Sales Forecasting** | `kaggle.com/competitions/store-sales-time-series-forecasting` — time series with multiple seasonalities |
| **Web Traffic Time Series** | `kaggle.com/competitions/web-traffic-time-series-forecasting` — multi-series forecasting at scale |

---

### Two-Stage Pipeline

```python
# STAGE 1: Demand Forecasting per H3 Zone

from prophet import Prophet
import pandas as pd

# For each H3 zone with enough data (> 30 data points):
def train_zone_model(zone_id, rides_df):
    zone_rides = rides_df[rides_df['origin_h3'] == zone_id]
    hourly = zone_rides.resample('H', on='created_at').size().reset_index()
    hourly.columns = ['ds', 'y']
    
    model = Prophet(
        seasonality_mode='multiplicative',
        daily_seasonality=True,
        weekly_seasonality=True,
        yearly_seasonality=False  # Need 1+ year of data for this
    )
    model.add_seasonality(name='ramadan', period=354.37, fourier_order=5)
    model.fit(hourly)
    return model

# STAGE 2: Driver Nudging Score
def nudge_score(zone_id, predicted_demand, current_driver_count, driver_location):
    supply_gap      = max(0, predicted_demand - current_driver_count)
    dist_to_zone_km = haversine(driver_location, zone_centroid[zone_id])
    return supply_gap / (dist_to_zone_km + 0.5)  # Higher = better to go there
```

---

### Models to Benchmark

| Model | MAPE Target | Notes |
|---|---|---|
| **Naive (same hour last week)** | 30–40% | Baseline — simple but surprisingly tough to beat |
| **Prophet** ⭐ | 18–25% | Best for interpretability and holiday handling |
| **ARIMA/SARIMA** | 20–28% | Classic, manual parameter tuning |
| **LightGBM (all zones, single model)** ⭐⭐ | 15–22% | Best accuracy; zones as categorical feature |
| **N-BEATS** | 13–18% | Deep learning for time series; needs more data |
| **Temporal Fusion Transformer (TFT)** | 12–17% | State of the art multi-horizon forecasting |

---

## Feature 10 — GPS Fraud Detection

### The Problem in This Codebase

Drivers can use GPS spoofing apps to simulate completed rides without moving. With Stripe already integrated, real money is flowing — fraud means direct financial loss.

---

### All Use Cases This Solves

| Fraud Pattern | Detection Signal |
|---|---|
| **Full GPS spoof** | Trip distance/time contradicts physics (`speed = distance/time > 200 km/h`) |
| **Route manipulation** | GPS points don't snap to real road network (Google Snap to Roads API) |
| **Ride farm** | Driver completes 8+ rides per hour (physically impossible) |
| **Coordinate reuse** | Same pickup/dropoff coordinates used across multiple distinct rides |
| **Instant completion** | Ride marked complete in < 30 seconds of start |
| **Fake idle spoofing** | Driver GPS moves constantly but at exact intervals (spoofer artifact) |
| **Payment status mismatch** | `payment_status = paid` but ride_time = 0 |
| **Night-time fake cluster** | Many fake rides completed between 2–4 AM (when monitoring is low) |

---

### Kaggle Datasets

| Dataset | Why Relevant |
|---|---|
| **Credit Card Fraud** | `kaggle.com/datasets/mlg-ulb/creditcardfraud` 🌟 — unsupervised + supervised fraud detection, class imbalance techniques |
| **IEEE-CIS Fraud Detection** | `kaggle.com/competitions/ieee-fraud-detection` — transaction-level fraud with behaviour features |
| **Synthetic GPS Spoofing Datasets** | Generate your own using `gpsfake` library to create labelled anomalies |

---

### Feature Engineering

```python
import numpy as np

def extract_fraud_features(ride):
    # 1. Speed plausibility
    haversine_dist  = haversine(ride.origin_lat, ride.origin_lng,
                                ride.destination_lat, ride.destination_lng)
    actual_duration = (ride.completed_at - ride.started_at).total_seconds()
    implied_speed   = (haversine_dist / max(actual_duration / 3600, 0.001))  # km/h
    
    # 2. Time ratio vs Google ETA
    eta_ratio = actual_duration / max(ride.google_eta_seconds, 1)
    
    # 3. Rides per hour for this driver
    rides_per_hour = count_rides_in_window(ride.driver_id, window_hours=1)
    
    # 4. Coordinate uniqueness
    coord_hash = f"{ride.origin_lat:.3f},{ride.origin_lng:.3f}_{ride.dest_lat:.3f},{ride.dest_lng:.3f}"
    coord_reuse_count = coord_hash_frequency[coord_hash]
    
    return {
        'implied_speed_kmh':   implied_speed,
        'eta_ratio':           eta_ratio,
        'rides_per_hour':      rides_per_hour,
        'coord_reuse_count':   coord_reuse_count,
        'is_night':            ride.hour in range(1, 5),
        'haversine_dist_km':   haversine_dist,
        'trip_duration_sec':   actual_duration,
        'distance_time_ratio': haversine_dist / max(actual_duration / 3600, 0.001),
    }
```

---

### Models to Benchmark

| Model | Approach | Pros | Cons |
|---|---|---|---|
| **Rule-based thresholds** ⭐ | Deterministic | Zero training data needed, immediate | Rigid, easy to game |
| **Isolation Forest** ⭐⭐ | Unsupervised | No labels needed, learns "normal trip" shape | No probability output |
| **One-Class SVM** | Unsupervised | Good decision boundary | Slow on large datasets |
| **Local Outlier Factor (LOF)** | Unsupervised | Distance-based anomaly | Memory-intensive at scale |
| **XGBoost (supervised)** ⭐⭐⭐ | Supervised | Best accuracy once you have confirmed fraud labels | Needs labelled data (build over time) |
| **AutoEncoder (Neural)** | Semi-supervised | Learns reconstruction of normal rides | Needs more data, harder to tune |

**Progressive strategy:**
```
Phase 1 (Day 1): Rule-based thresholds
  - implied_speed > 150 km/h → auto-flag
  - trips_per_hour > 5 → auto-flag
  
Phase 2 (Month 1+): Isolation Forest on all completed rides
  - contamination = 0.02 (assume 2% fraud rate)
  
Phase 3 (Month 3+): XGBoost classifier
  - Use Phase 2 flags + human review as training labels
  - Graduate from unsupervised to supervised
```

---

## Mobile Inference Constraints & Model Size Guide

> This is the most critical section for React Native (Expo) production deployment. Every model decision must account for mobile constraints.

### Architecture Decision: On-Device vs Server-Side

| Feature | Inference Location | Reason |
|---|---|---|
| Fare Prediction (F1) | 🖥️ **Serverless API** | Model too large; needs fresh DB features |
| Ride Copilot (F2) | 🖥️ **Serverless API** | LLM cannot run on device |
| Destination Suggestions (F3) | 🖥️ **Serverless API** | Requires DB query for ride history |
| Surge Pricing (F4) | 🖥️ **Serverless API** | Requires real-time zone demand data |
| Safety Monitor (F5) | 📱 **On-Device** | Privacy, real-time, works offline |
| Driver Matching (F6) | 🖥️ **Serverless API** | Requires full driver list from DB |
| Cancellation Risk (F7) | 🖥️ **Serverless API** | Requires historical driver data |
| ETA Correction (F8) | 🖥️ **Serverless API** | Requires driver history from DB |
| Demand Forecasting (F9) | 🖥️ **Serverless API** | Batch job; serve from cache |
| Fraud Detection (F10) | 🖥️ **Serverless API** | Needs full trip data post-ride |

---

### Model Size & Latency Budget (Serverless Neon + Expo API Routes)

| Model Type | Typical Size | Cold Start | Warm Latency | Fits Serverless? |
|---|---|---|---|---|
| **LightGBM (200 trees)** | ~500 KB – 2 MB | ~200ms | ~10–30ms | ✅ Yes |
| **XGBoost (300 estimators)** | ~1–5 MB | ~300ms | ~15–40ms | ✅ Yes |
| **Isolation Forest (100 trees)** | ~1–3 MB | ~200ms | ~10–20ms | ✅ Yes |
| **ONNX-exported sklearn model** | ~100–500 KB | ~100ms | ~5–15ms | ✅ Yes |
| **LLM (Gemini Flash, GPT-4o-mini)** | External API | ~300ms | ~300–800ms | ✅ Yes (API call) |
| **Prophet (per zone)** | ~2–10 MB per zone | N/A (batch) | N/A | Pre-compute & cache |
| **LSTM / TFT** | ~10–100 MB | ~1–2s | ~50–200ms | ⚠️ Only with warm GPU |
| **Transformer (on-device)** | ~100MB+ | N/A | N/A | ❌ Not on mobile |

**Rule:** Every synchronous inference call in the booking flow must complete in **< 500ms** (total, including network). Batch/background jobs can take longer.

---

### Serving Architecture for This App

```
React Native (Expo)
     │
     │  POST /api/ai/fare-estimate     (< 200ms target)
     │  POST /api/ai/cancellation-risk (< 150ms target)
     │  GET  /api/ai/suggested-destinations (< 300ms)
     │  POST /api/ai/chat (streaming)
     ▼
Expo API Routes (Node.js, serverless)
     │
     ├── onnxruntime-node   ← ONNX models for tabular ML (F1, F7, F8)
     ├── Gemini/OpenAI SDK  ← LLM calls (F2)
     ├── @neondatabase/serverless ← DB queries for features
     └── Pre-computed cache (Redis or Neon table) ← Surge & demand zones (F4, F9)
```

---

### ONNX Export Cheat Sheet

```python
# LightGBM → ONNX (for Node.js serving)
import lightgbm as lgb
from skl2onnx import to_onnx
from skl2onnx.common.data_types import FloatTensorType

booster = lgb.Booster(model_file='fare_model.txt')

# Convert via sklearn wrapper
from lightgbm import LGBMRegressor
sklearn_model = LGBMRegressor()
sklearn_model._Booster = booster

onnx_model = to_onnx(
    sklearn_model,
    initial_types=[('float_input', FloatTensorType([None, len(FEATURES)]))],
    target_opset=12
)
with open('fare_model.onnx', 'wb') as f:
    f.write(onnx_model.SerializeToString())

# Size check: target < 5 MB for serverless cold start efficiency
import os
print(f"Model size: {os.path.getsize('fare_model.onnx') / 1024:.0f} KB")
```

---

## Kaggle Dataset Master Index

> One-stop reference for all datasets mentioned across all features.

| Dataset | Kaggle URL | Features | Primary Use |
|---|---|---|---|
| **NYC Taxi Fare Prediction** | `kaggle.com/competitions/new-york-city-taxi-fare-prediction` | pickup/dropoff lat/lng, datetime, passenger count, fare | F1: Fare Prediction |
| **NYC Taxi Trip Duration** | `kaggle.com/competitions/nyc-taxi-trip-duration` | pickup/dropoff coords, duration, vendor | F1, F3, F4 |
| **Uber/Lyft Boston Prices** | `kaggle.com/datasets/brllrb/uber-and-lyft-dataset-boston-ma` | Real surge multipliers, weather, conditions | F4: Surge Pricing |
| **Yassir ETA Forecasting** 🌟 | `kaggle.com/competitions/yassir-eta-forecasting` | Africa ride-hailing, GPS, road networks | F1, F8 |
| **Bike Sharing Demand** | `kaggle.com/competitions/bike-sharing-demand` | Hourly demand, weather, season, holiday | F4, F9 |
| **Porto Taxi Trajectories** | `kaggle.com/competitions/pkdd-15-predict-taxi-service-trajectory` | Full GPS trajectories, trip duration | F5, F8, F9 |
| **Foursquare NYC Check-ins** | `kaggle.com/datasets/chetanism/foursquare-nyc-and-tokyo-checkin-dataset` | User POI visit patterns, timestamps | F3: Smart Suggestions |
| **GeoLife GPS Trajectories** | `kaggle.com/datasets/arashnic/the-geolife-gps-trajectories-dataset` | Real human GPS traces, home/work labels | F3, F5 |
| **Credit Card Fraud** | `kaggle.com/datasets/mlg-ulb/creditcardfraud` | Imbalanced fraud labels, anonymised features | F7, F10 |
| **IEEE-CIS Fraud Detection** | `kaggle.com/competitions/ieee-fraud-detection` | Transaction fraud, behaviour features | F10: GPS Fraud |
| **Hotel Booking Cancellation** | `kaggle.com/datasets/jessemostipak/hotel-booking-demand` | Booking cancellation patterns | F7: Cancellation |
| **NYC Taxi + Weather** | `kaggle.com/datasets/mathematicalmichael/nyc-taxi-weather` | Weather impact on ride demand | F4, F9 |
| **Store Sales Time Series** | `kaggle.com/competitions/store-sales-time-series-forecasting` | Multi-series time series with seasonality | F9: Demand Forecasting |
| **Movielens** | `kaggle.com/datasets/grouplens/movielens-20m-dataset` | Collaborative filtering, L2R methodology | F6: Driver Matching |

---

## Research Priority Order

```
WEEK 1-2 (Quick research wins):
  ├── F3: Smart Suggestions
  │     Kaggle: NYC Taxi + GeoLife → study DBSCAN on GPS coords
  │     Model:  No training; frequency + DBSCAN + recency scoring
  │     Output: Working endpoint in 3 days
  │
  └── F8: ETA Correction
        Kaggle: Yassir ETA Competition → read top notebooks
        Model:  LightGBM residual regression
        Output: 2 schema columns + LightGBM = 1 week

WEEK 3-4 (Core ML engineering):
  ├── F1: Fare Prediction
  │     Kaggle: NYC Taxi Fare → full EDA + feature engineering study
  │     Model:  LightGBM → ONNX → onnxruntime-node
  │     Output: Replace the single hardcoded line in lib/map.ts
  │
  └── F7: Cancellation Prediction
        Kaggle: Credit Card Fraud → study SMOTE + PR-AUC
        Model:  XGBoost with scale_pos_weight
        Output: POST /api/ai/cancellation-risk endpoint

WEEK 5-6 (GenAI showcase):
  └── F2: Ride Copilot
        No Kaggle needed — LLM API + tool calling
        Study:  Google AI Studio (Gemini function calling guide)
        Output: Replace chat.tsx stub with full agent

MONTH 2+ (Advanced ML systems):
  ├── F4: Surge Pricing     → Bike Sharing + Prophet/LightGBM
  ├── F5: Safety Monitor    → Porto Trajectories + DTW
  ├── F6: Driver Matching   → LightGBM Ranker (needs 1k+ rides)
  ├── F9: Demand Forecasting → Time-series stack
  └── F10: Fraud Detection  → Isolation Forest → XGBoost
```

---

*Generated: October 2026 — UrRide AI Research Guide v1.0*
*Acting as: Senior ML Engineer / AI Product Architect*
*Stack: React Native (Expo 51) · Neon PostgreSQL · Stripe · Clerk · Google Maps APIs*
