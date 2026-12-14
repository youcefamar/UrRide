# Does UrRide solve a real problem?

**Partly.** UrRide demonstrates how a rider can search for a destination, compare options and reach checkout. The rider’s larger goal is to get somewhere at a predictable cost and time. The repository stops before a driver accepts or completes the journey. A payment confirmation cannot answer “Is someone coming?”

## The decision a rider needs to make

Imagine four people leaving a station. They have $12, one pickup entrance in mind and a train connection to catch. They need to agree on the pickup, find a car with enough passenger seats, understand the wait and fare, and know whether the driver has committed. A map full of cars is useful only if those cars can actually take the trip.

| Rider question | Evidence in this checkout | What the rider can rely on |
|---|---|---|
| Where am I going? | Google Places returns coordinates for a selected result. The rider can edit both endpoints. | A route can be prepared when search and directions work. The rider still has to verify the entrance. |
| Can we all fit? | Each driver card shows a seat count. | The display helps comparison. The data needs a clear definition of passenger seats and a party-size check. |
| Will I arrive in time? | The app places drivers randomly and combines pickup and trip durations. | These estimates demonstrate the interface. They cannot predict a real pickup. |
| What will I pay? | A time-based estimate appears before Stripe checkout. The conversion drops cents. | A rider cannot count on the displayed total matching checkout. |
| Is the car coming? | The app writes a booking and displays success. | There is no driver acknowledgment, dispatch event or live trip update. |

## Two different measures of success

**As a learning project**, UrRide connects mobile navigation, identity, maps, persistent data and checkout in a single example. A good demonstration uses labeled sample drivers and test payments, then shows a receipt that matches the quote.

**As a transport service**, success means a requested ride leads to an accepted pickup and a completed trip at the agreed fare, with a clear recovery path if supply disappears. This requires drivers or a dispatch partner. Software alone cannot supply vehicles.

## How to find out whether people need the proposed assistant

The repository contains no rider interviews, conversion data or demonstrated demand for AI. Start with a small usability study. Give participants the station scenario twice with different, equivalent offers. Alternate which interface they see first. One version has seat, budget and wait filters. The other also accepts a sentence. Ask each participant which car they chose, when it arrives, what they will pay and whether the driver accepted.

Record correct choices, time to choose, edits and mistaken beliefs about confirmation. Include a case where no car qualifies. If people mostly misunderstand the wait, fix the label first. If they struggle to express several constraints together, the [assistant experiment](ai-assistant.md) has a specific job. If the filters work equally well, keep them.

[Engineering priorities](roadmap.md) · [System walkthrough](REPOSITORY_REPORT.md)
