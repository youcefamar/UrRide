# Database schema and data quality

The current model below is inferred from SQL in [the handlers](../app/(api)/) and [migration script](../scripts/migrate.js). The repository lacks the original table definitions. Actual column types, foreign keys, indexes, constraints and deployed migration status require database inspection.

```mermaid
erDiagram
    USERS ||--o{ RIDES : "clerk_id matches user_id"
    DRIVERS ||--o{ RIDES : "id matches driver_id"
    USERS {
      string clerk_id
      string name
      string email
    }
    DRIVERS {
      int id
      string first_name
      string last_name
      string profile_image_url
      string car_image_url
      int car_seats
      decimal rating
    }
    RIDES {
      int ride_id
      string user_id
      int driver_id
      string origin_address
      string destination_address
      decimal origin_latitude
      decimal origin_longitude
      decimal destination_latitude
      decimal destination_longitude
      int ride_time
      int fare_price
      string payment_status
      timestamp created_at
    }
```

The diagram shows logical relationships and application-level types. Clerk supplies the rider identifier. The history query filters directly by `rides.user_id` and builds a nested driver object with an inner join. If a corresponding driver row disappears, that trip can disappear from the result. A profile edit can change what an older receipt displays.

## Meaning of the stored numbers

- `ride_time` is the rounded combined **estimate in minutes** sent by the phone. No observed journey duration is recorded by the booking flow.
- `fare_price` is treated as cents by RideCard. The checkout conversion loses fractions of a dollar. Compare legacy rows against provider records before attempting corrections. The missing cents cannot be reconstructed from an integer-dollar receipt alone.
- `payment_status` comes from the request body. It provides no evidence about pickup, completion or driver acceptance.
- `created_at` is used for ordering. It cannot establish the actual time the vehicle arrived.

## What the existing migration adds

The migration extends `rides` with two rating fields, cancellation actor and reason, Google ETA seconds, actual pickup timestamp, fraud score, flags and a review indicator. It creates `demand_forecasts` with a composite key of zone and forecast hour, plus demand score, surge multiplier and creation time. The booking path does not populate the observed pickup and outcome fields. Running the script on an empty database fails at `ALTER TABLE rides`.

## Proposed migration order

1. Capture the deployed schema, inspect duplicate Clerk IDs, unmatched driver references and money units, then create a reproducible baseline with synthetic seed data. Test both a clean install and an upgrade.
2. Enforce a unique Clerk identity and add a history index on `(user_id, created_at DESC, ride_id DESC)`. Preserve historical driver details with a booking snapshot or an archival policy.
3. Add expiring quotes with owner, route revision, passenger capacity, separate seconds, integer cents and currency. Store the accepted quote on a pending booking with a unique rider/retry-key pair.
4. Add payment attempts with unique provider intent IDs and a processed-event table with a unique provider event ID. Keep trip and payment states separate. Mark older rows with unknown fulfillment as unknown until evidence exists.
5. For live dispatch, record assignment, acceptance, arrival, pickup, completion and cancellation timestamps. Collect only what is needed for operations and evaluation. Define who can access location history and when to delete it.

A fare model trained on these existing receipts would mainly reproduce a formula and its rounding bug. ETA learning needs predictions paired with observed arrivals. The [first assistant experiment](ai-assistant.md) can use a synthetic quote set without training on travel history.
