# 🚗 UrRide — Comprehensive Application Feature Guide

> **UrRide** is a full-featured, production-ready mobile ride-hailing application built with **React Native (Expo)**, **TypeScript**, **TailwindCSS (NativeWind)**, **Clerk Authentication**, **Neon PostgreSQL**, and **Stripe Payments**.
> 
> This document provides an exhaustive breakdown of all active features, architecture components, and planned AI/ML integrations in the UrRide platform.

---

## 📱 Core Application Modules & Features

```
                                    ┌───────────────────────┐
                                    │    UrRide Platform    │
                                    └──────────┬────────────┘
         ┌───────────────────┬─────────────────┼──────────────────┬─────────────────┐
         ▼                   ▼                 ▼                  ▼                 ▼
   👤 Auth & Profile   🗺️ Maps & Geo    🚗 Ride Booking     💳 Payments       📊 History & AI
```

---

### 1. 👤 User Authentication & Identity (Powered by Clerk)

| Feature | Description | File Reference |
|---|---|---|
| **Welcome / Onboarding Swiper** | Interactive 3-slide visual onboarding showcasing UrRide's core value proposition with custom illustrations. | [`app/(auth)/welcome.tsx`](file:///D:/Projects/uber-clone/app/(auth)/welcome.tsx) |
| **Email & Password Sign-Up** | New user registration capturing full name, email, and password with automatic name separation (`firstName`, `lastName`). | [`app/(auth)/sign-up.tsx`](file:///D:/Projects/uber-clone/app/(auth)/sign-up.tsx) |
| **Two-Factor Email OTP Verification** | Secure 6-digit email verification modal verifying the account before creating user session. | [`app/(auth)/sign-up.tsx`](file:///D:/Projects/uber-clone/app/(auth)/sign-up.tsx) |
| **Google Social OAuth Sign-In** | One-tap Google authentication with deep linking redirect (`urride://`) and automatic account creation. | [`components/OAuth.tsx`](file:///D:/Projects/uber-clone/components/OAuth.tsx), [`lib/auth.ts`](file:///D:/Projects/uber-clone/lib/auth.ts) |
| **Secure Token Storage** | Hardware-backed encrypted session token storage using `expo-secure-store`. | [`lib/auth.ts`](file:///D:/Projects/uber-clone/lib/auth.ts) |
| **Automatic Database Sync** | Auto-inserts or updates verified users in the Neon PostgreSQL `users` table via `/api/user`. | [`app/(api)/user+api.ts`](file:///D:/Projects/uber-clone/app/(api)/user+api.ts) |
| **Sign-In with Error Feedback** | Direct sign-in handling credential validation and displaying user-friendly native alert popups on failure. | [`app/(auth)/sign-in.tsx`](file:///D:/Projects/uber-clone/app/(auth)/sign-in.tsx) |
| **Instant Header Sign-Out** | One-tap logout button in the home screen header with asynchronous session invalidation. | [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx) |

---

### 2. 🗺️ Location, Mapping & Directions

| Feature | Description | File Reference |
|---|---|---|
| **Live GPS Location Tracking** | Automatically requests foreground location permissions and retrieves current latitude/longitude coordinates via `expo-location`. | [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx) |
| **Reverse Geocoding** | Translates raw GPS coordinates into human-readable street, neighborhood, and city names. | [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx) |
| **Google Places Autocomplete** | Dynamic place search input with real-time suggestions for pickups and drop-offs. | [`components/GoogleTextInput.tsx`](file:///D:/Projects/uber-clone/components/GoogleTextInput.tsx) |
| **Interactive Map View** | High-performance map rendered with `react-native-maps`, showing user location, driver markers, and destination pins. | [`components/Map.tsx`](file:///D:/Projects/uber-clone/components/Map.tsx) |
| **Live Turn-by-Turn Route Polylines** | Visual road routes computed via Google Directions API and drawn using `react-native-maps-directions`. | [`components/Map.tsx`](file:///D:/Projects/uber-clone/components/Map.tsx) |
| **Automatic Map Region Framing** | Computes optimal zoom bounding box (`calculateRegion`) with padding to fit both user and destination. | [`lib/map.ts`](file:///D:/Projects/uber-clone/lib/map.ts) |

---

### 3. 🚗 Ride Discovery, Driver Selection & Pricing

| Feature | Description | File Reference |
|---|---|---|
| **Origin & Destination Search** | "Ride" search screen validating that both pickup and destination are provided before proceeding. | [`app/(root)/find-ride.tsx`](file:///D:/Projects/uber-clone/app/(root)/find-ride.tsx) |
| **Nearby Driver Ingestion** | Fetches active drivers from the database (`/api/driver`) and renders driver markers on the map. | [`app/(api)/driver+api.ts`](file:///D:/Projects/uber-clone/app/(api)/driver+api.ts), [`components/Map.tsx`](file:///D:/Projects/uber-clone/components/Map.tsx) |
| **ETA & Duration Computation** | Calculates driver arrival times to user, and journey duration from user to destination via Directions API. | [`lib/map.ts`](file:///D:/Projects/uber-clone/lib/map.ts) |
| **Driver Selection Bottom Sheet** | Expandable bottom sheet (`@gorhom/bottom-sheet`) displaying ranked list of available drivers. | [`app/(root)/confirm-ride.tsx`](file:///D:/Projects/uber-clone/app/(root)/confirm-ride.tsx) |
| **Driver Detail Cards** | Displays driver profile picture, car photo, verified rating (`item.rating`), car seats, estimated fare, and ETA. | [`components/DriverCard.tsx`](file:///D:/Projects/uber-clone/components/DriverCard.tsx) |
| **Selected Driver Highlighting** | Dynamic visual styling highlighting the chosen driver on the list and marking their car on the map with a custom selected icon. | [`components/DriverCard.tsx`](file:///D:/Projects/uber-clone/components/DriverCard.tsx), [`components/Map.tsx`](file:///D:/Projects/uber-clone/components/Map.tsx) |
| **Driver Selection Validation** | Prevents advancing to booking without choosing an active driver. | [`app/(root)/confirm-ride.tsx`](file:///D:/Projects/uber-clone/app/(root)/confirm-ride.tsx) |

---

### 4. 💳 In-App Payment Processing (Stripe Integration)

| Feature | Description | File Reference |
|---|---|---|
| **Ride Summary & Overview** | Comprehensive pre-payment review displaying driver details, car capacity, fare price, pickup time, and full addresses. | [`app/(root)/book-ride.tsx`](file:///D:/Projects/uber-clone/app/(root)/book-ride.tsx) |
| **Stripe Payment Sheet** | Native Stripe sheet supporting credit/debit cards and digital wallets with `urride` merchant configuration. | [`components/Payment.tsx`](file:///D:/Projects/uber-clone/components/Payment.tsx) |
| **Customer & Ephemeral Key Creation** | Automatic Stripe customer registration and ephemeral key issuance via serverless API route. | [`app/(api)/(stripe)/create+api.ts`](file:///D:/Projects/uber-clone/app/(api)/(stripe)/create+api.ts) |
| **Payment Confirmation** | Authorizes and confirms PaymentIntent with attached payment method securely. | [`app/(api)/(stripe)/pay+api.ts`](file:///D:/Projects/uber-clone/app/(api)/(stripe)/pay+api.ts) |
| **Database Ride Creation** | Automatically inserts completed trip into the Neon PostgreSQL `rides` table with `payment_status: "paid"`. | [`app/(api)/ride/create+api.ts`](file:///D:/Projects/uber-clone/app/(api)/ride/create+api.ts) |
| **Success Modal & State Reset** | Displays booking confirmation modal; tapping "Back Home" clears destination coordinates and selected driver to reset booking state. | [`components/Payment.tsx`](file:///D:/Projects/uber-clone/components/Payment.tsx) |

---

### 5. 📜 Ride History & Past Trips

| Feature | Description | File Reference |
|---|---|---|
| **Recent Rides Widget** | Displays the user's latest 5 rides directly on the Home dashboard. | [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx) |
| **Full Rides History Screen** | Dedicated "Rides" tab listing all historical trips ordered by timestamp descending. | [`app/(root)/(tabs)/rides.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/rides.tsx) |
| **Static Map Preview** | Visual route snapshot for every trip rendered via Geoapify Static Map API. | [`components/RideCard.tsx`](file:///D:/Projects/uber-clone/components/RideCard.tsx) |
| **Comprehensive Trip Card** | Displays pickup address, destination, date & time, driver full name, passenger seats, formatted fare price (e.g. `$14.50`), and payment status badge. | [`components/RideCard.tsx`](file:///D:/Projects/uber-clone/components/RideCard.tsx) |
| **Native Pull-to-Refresh** | Native `RefreshControl` integration on both Home and Rides lists to fetch latest rides on demand. | [`app/(root)/(tabs)/home.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/home.tsx), [`app/(root)/(tabs)/rides.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/rides.tsx) |

---

### 6. ⚙️ User Profile & Navigation

| Feature | Description | File Reference |
|---|---|---|
| **Profile Screen** | Displays user avatar (with fallback to Google account photo), first name, last name, primary email address, and phone number. | [`app/(root)/(tabs)/profile.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/profile.tsx) |
| **Persistent Bottom Tab Navigator** | Custom styled floating bottom tab bar providing access to **Home**, **Rides**, **Chat**, and **Profile**. | [`app/(root)/(tabs)/_layout.tsx`](file:///D:/Projects/uber-clone/app/(root)/(tabs)/_layout.tsx) |
| **Global State Management (Zustand)** | Centralized stores for user location, destination, and driver selection (`useLocationStore`, `useDriverStore`). | [`store/index.ts`](file:///D:/Projects/uber-clone/store/index.ts) |
| **Error Screen Handling** | Custom styled `+not-found.tsx` screen handling unmatched deep links or route navigation errors. | [`app/+not-found.tsx`](file:///D:/Projects/uber-clone/app/+not-found.tsx) |

---

## 🤖 Planned AI / Machine Learning Features (Roadmap)

The database schema and API routes have already been migrated to support the 10 AI features outlined in [`docs/ai-ideas.md`](file:///D:/Projects/uber-clone/docs/ai-ideas.md):

| # | Feature | ML Technique | Description |
|---|---|---|---|
| **1** | **Intelligent Fare Prediction Engine** | Supervised Regression (XGBoost/LightGBM) | Replaces flat rate formula with a model factoring distance, hour, day, geohashes, and driver rating. |
| **2** | **Conversational Ride Copilot** | LLM Agent with Tool Calling (GenAI) | Replaces the Chat tab stub with an AI assistant that can book rides, search places, and answer ride history queries. |
| **3** | **Smart Destination Suggestions** | Spatio-Temporal Clustering (DBSCAN) | Displays personalized destination chips above the search bar based on user habits (e.g. "🏢 Office ~14 min"). |
| **4** | **Dynamic Surge Pricing** | Time-Series Forecasting (Prophet/LightGBM) | Predicts demand per H3 hexagon cell and dynamically applies surge pricing multipliers. |
| **5** | **Real-Time Safety Anomaly Detector** | Trajectory Analysis (DTW) | Detects route deviations and unexpected stops during active trips, triggering an "Are you safe?" prompt. |
| **6** | **Intelligent Driver Matching** | Learning-to-Rank (Logistic Regression) | Replaces random driver placement with ranked driver matching based on proximity, rating, and acceptance. |
| **7** | **Pre-Match Cancellation Prediction** | Binary Classification (XGBoost) | Predicts the probability of driver cancellation prior to assignment to protect rider trust. |
| **8** | **ETA Residual Correction Model** | Residual Regression (LightGBM) | Learns systematic Google Maps ETA errors per driver and pickup zone to provide accurate wait times. |
| **9** | **Proactive Driver Positioning** | Spatial Time-Series Forecasting | Directs idle drivers towards high-demand zones before ride spikes happen. |
| **10** | **GPS Fraud & Trip Spoofing Detection** | Unsupervised Anomaly Detection (Isolation Forest) | Detects spoofed trips and artificial mileage claims based on speed plausibility and road snapping. |

---

## 🛠️ Technology Stack Summary

* **Frontend:** React Native 0.74.5, Expo SDK 51, Expo Router v3
* **Styling:** TailwindCSS 3.3.2, NativeWind v2
* **Authentication:** Clerk Expo SDK (`@clerk/clerk-expo`)
* **Database:** Neon Serverless PostgreSQL (`@neondatabase/serverless`)
* **Payments:** Stripe React Native (`@stripe/stripe-react-native`)
* **State Management:** Zustand
* **Geospatial & Maps:** `react-native-maps`, `react-native-maps-directions`, Google Directions API, Google Places API, Geoapify Static Maps
* **Gestures & UI:** `@gorhom/bottom-sheet`, `react-native-gesture-handler`, `react-native-reanimated`

---

*Document updated: October 2026 — UrRide Core Platform*
