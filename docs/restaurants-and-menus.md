# Drivers, vehicles and ride offers

A rider compares specific offers for a route. A driver profile alone tells the rider who might drive and what vehicle details are on file. A useful offer also needs current availability, seats, pickup wait, trip duration, price and expiry.

## How the list is assembled today

1. The [driver API](../app/(api)/driver+api.ts) selects every driver. It receives no pickup point, availability or passenger count.
2. [Map helpers](../lib/map.ts) add random latitude and longitude offsets around the pickup. The resulting pins can move when the map remounts.
3. For every driver, the app fetches two durations. The pickup-to-destination leg is repeated for every candidate. Ten drivers require twenty duration lookups per quote pass, excluding route drawing.
4. [DriverCard](../components/DriverCard.tsx) shows the profile rating, seats, price and combined time. The rider selects a numeric ID. The [booking screen](../app/(root)/book-ride.tsx) finds that ID in the latest list.

## A more useful comparison

These synthetic offers share a 16½-minute trip and the existing $0.50-per-minute tariff. Capacity means available passenger seats.

| Offer | Seats | Pickup wait | In car | Total fare |
|---|---:|---:|---:|---:|
| A | 4 | 4 min | 16½ min | $10.25 |
| B | 3 | 2 min | 16½ min | $9.25 |
| C | 6 | 8 min | 16½ min | $12.25 |

Four riders with a strict $12 budget can choose A. B is faster but too small. C fits everyone but exceeds the budget. Showing why alternatives fail helps riders check the recommendation.

## Proposed implementation

Use fixed, clearly labeled fixtures for repeatable demos. For live supply, filter by availability, location freshness, service area and passenger seats. Limit the candidate set, compute the shared trip leg once and request pickup estimates only for eligible drivers. Under the current two-leg formula this reduces ten drivers from twenty duration requests to eleven. If a pickup estimate fails, omit that offer and retain valid alternatives. If the common trip fails, offer a retry.

Generate stable offer IDs and return an expiry. Changing the route invalidates the previous selection. Recheck availability at confirmation. The [assistant](ai-assistant.md) and ordinary comparison controls must use the same offer set.
