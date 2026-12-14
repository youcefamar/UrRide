# Dispatch, pickup and trip fulfillment

**The largest product gap is fulfillment.** UrRide can show drivers and record a payment, but the repository has no channel through which a driver can receive the request. A passenger waiting at a station needs an acknowledgment, a pickup point and a way to recover if the driver never arrives.

## Minimum operating loop for a real ride

| Stage | Responsible party | Evidence the rider should see |
|---|---|---|
| Available | Driver app or transport partner reports capacity, position and last update | Eligible options based on fresh supply, or an explicit no-service message |
| Requested | Server sends a time-limited request to eligible drivers | Searching, with an option to withdraw |
| Accepted | Driver acknowledges and the server assigns one driver atomically | Driver and vehicle details plus a pickup estimate |
| Arrived | Assigned driver confirms arrival at the agreed point | Pickup instructions and a way to contact support |
| In progress | Driver confirms pickup for the assigned booking | Active trip state and destination |
| Completed | Driver or partner confirms drop-off | Final receipt and any outstanding payment status |

For a demo, use deterministic events labeled “Simulated trip.” For live operation, choose a driver interface or an integration with an operator who can provide these events. Both approaches need durable booking IDs and the same [transition rules](order-lifecycle.md).

## Failures to design before launch

- **No response.** End the search at a defined deadline, tell the rider no driver accepted and resolve any payment authorization or refund.
- **Driver cancels.** Ask whether to search again, disclose revised terms and require confirmation if price changes.
- **Location goes stale.** Show when it was last received and withhold an unsupported arrival estimate.
- **Phone disconnects.** Restore the assignment from the server when the app reopens. Never create a second request merely because the status screen reloaded.

A live pilot should track requests, accepted assignments, actual pickups, completions, cancellations by actor and time to resolve unfulfilled payments. Measuring only checkout success hides failures after payment.
