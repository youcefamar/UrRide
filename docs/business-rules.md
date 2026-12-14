# Business rules for a ride

These proposed rules give the UI, server and assistant one definition of a valid offer. They also identify where the demo currently takes shortcuts.

| Decision | Rule to enforce | Current behavior |
|---|---|---|
| Who owns the ride? | Derive the rider from a verified session on the server. Check ownership on every read and write. | History accepts a URL identifier. Creation accepts a submitted user ID. |
| Is the route valid? | Require selected places and finite coordinates in range. Zero is valid. Missing directions make the affected estimate unavailable. | Several checks treat zero as missing. A missing duration can become zero. |
| Can everyone fit? | Define capacity as seats available to passengers. Require capacity at least equal to rider party size. Ask about unknown capacity. | Cards display `car_seats` without validating the party. |
| What is the wait? | Pickup wait covers driver to pickup. Trip duration covers pickup to destination. Total elapsed time is their sum. | Book Ride labels the sum “Pickup Time.” |
| What does it cost? | If retaining the demo tariff, compute `round((pickupSeconds + tripSeconds) × 50 / 60)` once in USD cents. Round once at the end. | The map uses $0.50 per combined minute. Payment code truncates decimal dollars. |
| When is a price binding? | A server quote binds owner, route, offer, amount, currency and expiry. Route changes and expiry require review. | The selected driver ID points into a replaceable list. |
| What does paid mean? | A verified payment result matches the booking, amount and currency. Repeated events have one effect. | The client posts `paid` after receiving a client secret. |
| What does accepted mean? | The assigned driver or dispatch partner acknowledges the request. | The code contains no acceptance event. |
| What can AI decide? | It may interpret preferences. Application code checks eligibility. Only the rider confirms a booking. | No assistant runs today. |

## Boundary examples

Four seats satisfy a party of four. A $12.00 offer fails “under $12” and passes “at most $12.” A car with unknown wait cannot win “fastest pickup.” If no option fits, ask whether the rider wants to revise a preference. Never quietly relax capacity or budget.

The tariff is a demonstration policy. Before a live launch, decide whether the rider should pay for a driver’s approach, how long a quote lasts, and what happens to funds when a driver cancels. Those decisions belong to the operator.

[Ride offers](restaurants-and-menus.md) · [Payment states](order-lifecycle.md)
