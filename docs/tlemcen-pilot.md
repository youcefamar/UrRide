# Tlemcen cash ride pilot

The city is the field test location. The app still accepts routes across Algeria. The rider selects one available driver, and the booked DZD amount stays fixed.

## Pair two phones

1. Start Docker Desktop and run `npm run db:up` and `npm run iphone`. Use the same Expo server, Wi-Fi network and Clerk instance on both phones. Keep PostgreSQL on the development computer. Both phones need internet for authentication and routing.
2. Sign in with two different email accounts and reach Home on each to sync the local users. Skip demo accounts. Verify the driver and vehicle in person. Copy the driver's user ID from Clerk.
3. From the repository, replace every example value below and run the command against the local database. It grants the driver role to that account. An approved driver starts offline. The first approval disables fictional drivers in signed-in searches on this database.

```sh
npm run driver:add -- user_REPLACE "First" "Last" "Vehicle" "Plate" 4
```

4. Reopen Profile on the driver's phone. Choose **Driver mode**, tap **Go online** and grant foreground location permission. Keep this screen open. Changing apps, opening external directions or leaving driver mode stops sharing. Tap **Go online** again on return. A disconnected driver drops out of new searches after 45 seconds without a position.
5. On the rider's phone select a pickup and destination, choose the driver and confirm. Accept within two minutes. Exchange a message each way. Mark the driver on the way, then at pickup. Keep the rider app open for the in-app arrival alert and allow at least one six-second refresh before starting the ride. For background alerts, use the native build described below.
6. Start and finish the trip. Compare the booked fare, rider receipt and driving history. After receiving the full amount the assigned driver confirms cash twice in the UI. Refresh both phones and check that the amount and paid status agree. Chat and live location should be closed.

## Test push notifications

1. Run `npm run db:up` for the local database or `npm run migrate` against the intended server database. Deploy the updated API with the app. If Expo push security is enabled, set `EXPO_ACCESS_TOKEN` on the API server only.
2. Use the existing EAS project in app.json. Follow [Expo's credential setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) for each target platform. For Android, register `com.urride.app` with Firebase, set the EAS file variable `GOOGLE_SERVICES_JSON` to the Firebase client configuration file and upload the FCM v1 service account key to EAS credentials. For iOS, set `IOS_BUNDLE_IDENTIFIER` to your registered app ID in the build environment and configure APNs with EAS. Keep private keys out of the repository.
3. Build with `npx eas-cli build --profile development --platform android` or use `--platform ios`. Install the build and run `npx expo start --dev-client --lan` instead of the Expo Go command. Web, Expo Go and demo accounts skip push registration.
4. On both phones, sign in and tap **Profile → Ride notifications** to grant permission. Tap again to manage permissions in system settings. Keep the driver online in the foreground for booking. Backgrounding Driver mode still stops availability and location sharing.
5. Lock the rider phone. Accept the request, send a chat message and mark arrival. Verify language, privacy and tap navigation. Complete the trip and confirm cash twice. Expect a single payment alert. Repeat with cancellation and sign-out.

Delivery is best effort. The API checks Expo's immediate response, with no retry queue or later receipt polling. Registrations expire after 30 days without a refresh. Automatic request expiry has no push event.

## Compare fares with local drivers

Start near the [Great Mosque of Tlemcen](https://en.wikipedia.org/wiki/Great_Mosque_of_Tlemcen) at 34.8837, -1.3105. These estimates use the trial formula with sample OSRM driving routes. Confirm the actual roadside pickup and drop-off before comparing prices. The airport pin snapped about 227 m to the road.

| Destination | Driving route | Trial DZD | Local cash quotes in DZD | Date and conditions |
| --- | --- | ---: | --- | --- |
| [Railway station](https://mapcarta.com/fr/N9369856848) | [1.23 km, 151 s](https://router.project-osrm.org/route/v1/driving/-1.3105,34.8837;-1.30114,34.88509?overview=false) | 200 | Pending | |
| [Bus station](https://mapcarta.com/fr/W480451406) | [4.26 km, 472 s](https://router.project-osrm.org/route/v1/driving/-1.3105,34.8837;-1.33367,34.90701?overview=false) | 270 | Pending | |
| [Zenata airport](https://mapcarta.com/fr/24938440) | [24.31 km, 1594 s](https://router.project-osrm.org/route/v1/driving/-1.3105,34.8837;-1.4588,35.01277?overview=false) | 960 | Pending | |

Ask local drivers for their usual whole-ride cash price before showing the estimate. Record time of day, traffic and any airport supplement. Compare quotes before changing rates for future bookings.

## Field sign-off

Run the paired test in both directions with light and dark appearance. Record device models, OS versions and any issues in the table.

| Driver / rider | Arabic | French | English | Poor connection |
| --- | --- | --- | --- | --- |
| iOS / Android | Pending | Pending | Pending | Pending |
| Android / iOS | Pending | Pending | Pending | Pending |

- [ ] Check mixed Arabic and Latin addresses, chat, plate, numbers and DZD order.
- [ ] Decline one request, let another time out and cancel a third as rider. Verify no payment is due.
- [ ] Interrupt connectivity during pickup. Check that a stale position disappears after 30 seconds, then verify recovery and the same ride ID after reconnecting.
- [ ] Retry a cash confirmation after losing connectivity. Check that the first collection timestamp and original fare remain unchanged.
- [ ] Confirm the final paid trip in both histories without demo or simulator controls.
