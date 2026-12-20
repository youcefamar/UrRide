import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { generateKeyPair, exportJWK, SignJWT } from "jose";

process.env.EXPO_PUBLIC_GOOGLE_API_KEY = "mock";
const { priceRoute, fareDzd } = await import("../lib/fares.server.ts");
const { formatDzd } = await import("../lib/utils.ts");
test("DZD rounding, minimum and invalid distances", () => {
  assert.equal(fareDzd(1000, 300), 200);
  assert.equal(fareDzd(5000, 900), 330);
  assert.equal(fareDzd(12000, 1500), 590);
  assert.equal(formatDzd(fareDzd(50000, 3600)), "1,900 DZD");
  for (const m of [0, -1, NaN, undefined]) assert.throws(() => fareDzd(m, 60));
});
function calculateDriverTimes(trip) {
  return priceRoute(
    { latitude: trip.userLatitude, longitude: trip.userLongitude },
    {
      latitude: trip.destinationLatitude,
      longitude: trip.destinationLongitude,
    },
    trip.markers,
  );
}
const trip = {
  userLatitude: 0,
  userLongitude: 1,
  destinationLatitude: 2,
  destinationLongitude: 3,
  markers: [
    { id: 1, latitude: 4, longitude: 5 },
    { id: 2, latitude: 6, longitude: 7 },
  ],
};
const route = (value) =>
  Response.json({
    status: "OK",
    routes: [{ legs: [{ duration: { value }, distance: { value: 5000 } }] }],
  });

test("an unavailable trip never gets a quote", async (t) => {
  for (const response of [
    new Response(null, { status: 503 }),
    Response.json({ status: "ZERO_RESULTS" }),
    route(0),
    route(-1),
    route(null),
    route("90"),
  ]) {
    t.mock.method(globalThis, "fetch", async () => response);
    await assert.rejects(calculateDriverTimes(trip));
    t.mock.restoreAll();
  }
});

test("request the trip once, skip failed pickups and preserve a valid fare", async (t) => {
  const responses = [
    route(120),
    Response.json({ status: "REQUEST_DENIED" }),
    route(60),
  ];
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    responses.shift(),
  );
  const fares = await calculateDriverTimes(trip);
  assert.equal(fetch.mock.callCount(), 3);
  assert.equal(fares.fare, 260);
  assert.deepEqual(fares.available, [{ ...trip.markers[1], pickupMinutes: 1 }]);
});

test("all failed pickups leave no drivers", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    new URL(url).searchParams.get("origin") === "0,1" ? route(120) : route(0),
  );
  assert.deepEqual((await calculateDriverTimes(trip)).available, []);
});

test("signed sessions, identity binding and invalid fares", async (t) => {
  const host = "example.clerk.accounts.dev";
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY =
    "pk_test_" + Buffer.from(host + "$").toString("base64url");
  process.env.CLERK_AUTHORIZED_PARTIES = "https://example.org";
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const key = await exportJWK(publicKey);
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), "https://" + host + "/.well-known/jwks.json");
    return Response.json({ keys: [{ ...key, kid: "test" }] });
  });
  const { requireSession } = await import("../lib/session.server.ts");
  const now = Math.floor(Date.now() / 1000);
  async function request(overrides = {}, body = {}) {
    const token = await new SignJWT({
      sub: "user_test",
      sid: "sess_test",
      iss: "https://" + host,
      iat: now,
      nbf: now,
      exp: now + 60,
      ...overrides,
    })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .sign(privateKey);
    return new Request("http://localhost/", {
      method: "POST",
      headers: { authorization: "Bearer " + token },
      body: JSON.stringify(body),
    });
  }
  assert.equal(await requireSession(await request()), "user_test");
  assert.equal(
    await requireSession(await request({ azp: "https://example.org" })),
    "user_test",
  );
  for (const claims of [
    { iss: "https://example.org" },
    { azp: "https://untrusted.test" },
    { sts: "pending" },
    { exp: now - 30 },
    { nbf: now + 30 },
    { sid: null },
  ]) {
    assert.equal((await requireSession(await request(claims))).status, 401);
  }
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "@/lib/database")
        return next(
          "data:text/javascript,export function getSql(){throw Error('unexpected database access')}",
          context,
        );
      if (specifier.startsWith("@/lib/"))
        return next(
          new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href,
          context,
        );
      return next(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const receipt = await import("../app/(api)/ride/receipt+api.ts");
  const anonymous = new Request("http://localhost/ride/receipt", {
    method: "POST",
    body: JSON.stringify({ rideId: 1, action: "rate", rating: 5 }),
  });
  assert.equal((await receipt.POST(anonymous)).status, 401);
  const favorites = await import("../app/(api)/saved-places+api.ts");
  for (const method of ["GET", "POST", "DELETE"]) {
    assert.equal(
      (
        await favorites[method](
          new Request("http://localhost/saved-places", { method }),
        )
      ).status,
      401,
    );
  }
  const history = await import("../app/(api)/ride/[id]+api.ts");
  const create = await import("../app/(api)/ride/create+api.ts");
  assert.equal(
    (await history.GET(await request(), { id: "user_other" })).status,
    403,
  );
  assert.equal(
    (await create.POST(await request({}, { user_id: "user_other" }))).status,
    403,
  );
  const ride = {
    origin_address: "A",
    destination_address: "B",
    origin_latitude: 1,
    origin_longitude: 2,
    destination_latitude: 3,
    destination_longitude: 4,
    driver_id: 1,
    ride_time: 3,
    payment_status: "test",
  };
  for (const fare_price of [0, -1, "0.00", "NaN"]) {
    assert.equal(
      (await create.POST(await request({}, { ...ride, fare_price }))).status,
      400,
    );
  }
});

import { road, position, playback, clockText } from "../lib/tracking.ts";
import demoLegs from "../lib/algiers-demo.json" with { type: "json" };
test("Algiers road geometry, continuous pickup and distance-weighted motion", () => {
  const [approach, ride] = demoLegs.map(road);
  assert.ok(approach.total > 1100 && approach.total < 1400);
  assert.ok(ride.total > 3800 && ride.total < 4300);
  assert.deepEqual(position(approach, 1), position(ride, 0));
  assert.deepEqual(position(ride, -1), ride.points[0]);
  assert.deepEqual(position(ride, 2), ride.points.at(-1));
  const first = position(ride, 0),
    mid = position(ride, 0.5);
  assert.notEqual(first.latitude, mid.latitude);
  const uneven = {
    points: [0, 1, 10].map((latitude) => ({ latitude, longitude: 0 })),
    lengths: [0, 1, 10],
    total: 10,
  };
  assert.equal(position(uneven, 0.5).latitude, 5);
  for (const bad of [null, [], [""], "fake", "??", "_"])
    assert.equal(road(bad), null);
});
test("tracking resumes from the leg clock and refuses stale samples", () => {
  assert.equal(playback("accepted", 0, 240, 3000).advance, "arriving");
  assert.equal(playback("arriving", 10, 240, 0).fraction, 0.5);
  assert.equal(playback("arriving", 0, 240, 10000).remaining, 120);
  assert.equal(playback("arriving", 20, 240, 0).advance, "arrived");
  assert.equal(playback("arrived", 0, 240, 0).remaining, 0);
  assert.equal(playback("inProgress", 75, 900, 0).advance, "completed");
  assert.equal(playback("inProgress", 50, 900, 18001), null);
  assert.equal(playback("accepted", 0, 0, 0), null);
  assert.equal(clockText(240), "04:00");
});

import { hasReceipt } from "../lib/receipt.ts";
import { watchTrips } from "../lib/trip.ts";

test("only completed DZD cash rides have receipts and due receipts refresh", () => {
  const ride = {
    ride_status: "completed",
    fare_dzd: 330,
    payment_method: "cash",
    payment_status: "due",
  };
  assert.ok(hasReceipt(ride));
  assert.ok(watchTrips([ride]));
  const paid = { ...ride, payment_status: "paid" };
  assert.ok(hasReceipt(paid));
  assert.equal(watchTrips([paid]), false);
  for (const patch of [
    { ride_status: "cancelled" },
    { ride_status: "inProgress" },
    { payment_status: "void" },
    { fare_dzd: null },
    { payment_method: null },
  ]) {
    assert.equal(hasReceipt({ ...paid, ...patch }), false);
  }
});
