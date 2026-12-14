# API design

## Current client requests

Paths below reproduce the strings passed to [fetchAPI](../lib/fetch.ts). Parenthesized folders are Expo route groups. Verify the resolved URL on the target build. The helper forwards relative paths to `fetch`, throws a generic HTTP status for non-success responses and parses JSON. The `useFetch` hook unwraps `data` for list screens.

| Method and client path | Input | Handler behavior |
|---|---|---|
| `POST /(api)/user` | `name`, `email`, `clerkId` | Looks up the Clerk ID. Returns an existing user with 200 or inserts one with 201. |
| `GET /(api)/driver` | None | Selects every driver and returns `{data: rows}`. |
| `POST /(api)/(stripe)/create` | Name, email, amount in dollars | Finds or creates a customer by email. Returns customer ID, ephemeral key and PaymentIntent. |
| `POST /(api)/(stripe)/pay` | Method, intent and customer IDs | Attaches the method and confirms the intent. Returns the Stripe result. The supplied client secret is unused in the handler. |
| `POST /(api)/ride/create` | Addresses, coordinates, time, fare, status, driver and user IDs | Inserts submitted values and returns the row with 201. |
| `GET /(api)/ride/<id>` | Clerk user ID | Intended to return joined history newest first. The installed runtime passes a flat parameter object. The handler expects a nested one. |

The six handlers lack a shared server identity check. The client’s signed-in redirect controls navigation. Database access needs its own authorization decision.

## Proposed contracts

All rider endpoints below require a verified session. The server derives ownership from it. Use stable machine-readable error codes alongside helpful messages. Keep the existing app and server compatible during rollout by updating them together or versioning the new endpoints.

| Operation | Request | Result |
|---|---|---|
| `POST /v1/quotes` | Selected pickup, destination, passenger count | Quote set with expiry, offer IDs, passenger seats, pickup seconds, trip seconds, amount in cents, currency and simulation flag. |
| `POST /v1/bookings` | Quote ID and an idempotency key, a unique value reused for retries of the same action | One pending booking and the payment setup needed by the native sheet. Replays return the same booking. |
| `GET /v1/bookings/{id}` | Booking ID | Only the owner can retrieve payment and trip state. |
| `GET /v1/me/rides` | Optional cursor and bounded limit | Current rider’s history and next cursor. Home requests five. |
| `POST /v1/payments/events` | Provider event with a verified signature | Check event identity, expected intent, amount and currency. Apply each valid transition once. This endpoint uses provider authentication. |
| `POST /v1/assistant/compare` | Quote-set ID and short rider request | Validate ownership and expiry, interpret preferences and return matching offer IDs with reasons. No payment or booking operation. |

Example proposed offer for the [assistant exercise](ai-assistant.md)

```json
{
  "quoteId": "offer_A",
  "passengerSeats": 4,
  "pickupSeconds": 240,
  "tripSeconds": 990,
  "amountCents": 1025,
  "currency": "USD",
  "simulated": true,
  "expiresAt": "2030-01-01T12:05:00Z"
}
```

Reject invalid fields with 400, missing identity with 401 and inaccessible bookings with 404. Return 409 for expired quotes or reuse of a retry key with different inputs. If directions are unavailable, show a retryable error and keep checkout disabled for that offer. If comparison is unavailable, keep the original cards visible.

[Booking lifecycle](order-lifecycle.md) · [Engineering review](roadmap.md)
