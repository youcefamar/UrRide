# System architecture

UrRide uses one Expo Router project with two execution environments. The mobile app renders screens and currently coordinates the booking. The server handles database and Stripe requests. A mobile build needs a reachable API host even though both sets of files live under `app/`.

```mermaid
flowchart TD
    Rider[Rider] --> Screens[Expo Router screens]
    Screens <--> Store[Zustand locations and driver selection]
    Screens <--> Clerk[Clerk and SecureStore]
    Screens --> Map[Map and Places input]
    Map --> Google[Google Places and Directions]
    Map --> Store
    Screens --> Sheet[Stripe PaymentSheet]
    Screens --> Fetch[lib/fetch.ts]
    Map --> Fetch
    Sheet -->|App confirmation callback| Fetch
    Fetch --> API[Expo server handlers]
    API --> DB[(Neon PostgreSQL)]
    API --> Stripe[Stripe API]
    Screens --> Geo[Geoapify history thumbnails]
```

## Why a quote can change between screens

Home and each booking layout mount a [Map](../components/Map.tsx). Each instance can fetch drivers, generate fresh random positions, request durations and write the resulting offers to the same [driver store](../store/index.ts). The selected ID survives when another result replaces the list. The booking screen looks up that ID again. A rider can see the same person with a different price, even without editing the route.

Move quoting into one operation for a specific route revision. Make the map render the returned points. Keep selected quote ID, expiry and amount together. When the rider edits the route, invalidate that selection and ignore previous requests that finish late.

## Proposed server responsibilities

Keep the existing Expo project while the product is small. Put shared rules behind the handlers so the screens and assistant use the same data.

| Responsibility | Input and output | Why it belongs there |
|---|---|---|
| Identity | Session → verified rider | Every caller gets the same ownership checks. |
| Quotes | Route, party size, eligible supply → expiring offers | Price, units, seat semantics and route validity have one owner. |
| Bookings | Chosen quote and retry key → durable booking | The app can resume after closing or losing a response. |
| Payments | Booking and verified provider events → payment state | A phone disconnect cannot decide the final result. |
| Assistant | Rider request and limited offer fields → suggested constraints | A model can interpret language while ordinary code filters offers. |
| Dispatch, later | Booking and driver updates → accepted assignment and progress | Only a driver or partner can confirm pickup. |

Start with modules and PostgreSQL transactions. A separate service becomes worthwhile when measured workload or independent operation calls for it. See the [API contracts](api-design.md), [schema](database-schema.md) and [original code walkthrough](REPOSITORY_REPORT.md).
