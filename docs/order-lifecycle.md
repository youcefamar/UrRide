# Ride and payment lifecycle

## What exists now

The screen flow is Home → Find Ride → Confirm Ride → Book Ride → PaymentSheet → success modal → Home. Most of the journey exists in client memory. The server receives a ride insert near the end. The SQL shown in the repository tracks payment status, with no operational state machine for a trip.

## Proposed live trip lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Quoted: Valid route and eligible supply
    Quoted --> Draft: Edit or expiry
    Quoted --> Pending: Rider confirms
    Pending --> Searching: Payment prerequisite met
    Pending --> Cancelled: Rider withdraws
    Searching --> Assigned: Driver accepts
    Searching --> Unfulfilled: Search expires
    Searching --> Cancelled: Rider withdraws
    Assigned --> Searching: Driver withdraws and rider agrees
    Assigned --> Cancelled: Cancel before pickup
    Assigned --> Arrived: Driver reaches pickup
    Arrived --> InTrip: Pickup confirmed
    Arrived --> Cancelled: No pickup
    InTrip --> Completed: Drop-off confirmed
    Completed --> [*]
    Cancelled --> [*]
    Unfulfilled --> [*]
```

The server owns transitions. Associate each change with the booking, actor, timestamp and revision. Reject stale updates. If two drivers accept simultaneously, one atomic assignment wins. A reconnect reads the latest stored state. The first demo can stop at a labeled simulated reservation.

## Independent payment lifecycle

| Provider outcome | Rider-facing message | Required action |
|---|---|---|
| Awaiting confirmation or unknown | Checking payment | Retrieve the existing attempt and block duplicate submission. |
| Authorized | Funds reserved | Follow the chosen capture policy. Release the authorization if fulfillment fails. |
| Succeeded | Payment received | Record the matched amount once. Read pickup state independently. |
| Failed | Payment failed | Allow another attempt once the failure is final. |
| Refund requested | Refund pending | Track the provider response before reporting a refund. |
| Refunded | Refunded | Preserve the original payment and refund references. |

A paid booking can still be unfulfilled. A cancelled trip may have a pending refund. Show both facts together. An assistant answering “Is my car coming?” needs an assignment event. A receipt cannot answer that question.

[Dispatch responsibilities](deliveries.md) · [Payment recovery](orders.md)
