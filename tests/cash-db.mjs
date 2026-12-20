import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import postgres from "postgres";
import migrate from "../scripts/cash-schema.js";
import seed from "../scripts/seed.js";

// A disposable schema with the original local table definitions. Never access public tables.
test("cash booking, migration, repeat seeds and concurrent retries", async (t) => {
  const schema = "test_cash_" + crypto.randomUUID().replaceAll("-", "");
  const sql = postgres("postgresql://uber:localdev@127.0.0.1:5433/uber", {
    connection: { search_path: schema },
    onnotice: () => {},
  });
  await sql`CREATE SCHEMA ${sql(schema)}`;
  t.after(async () => {
    try {
      await sql`DROP SCHEMA ${sql(schema)} CASCADE`;
    } finally {
      await sql.end();
    }
  });
  await sql.unsafe(
    readFileSync(new URL("../db/init.sql", import.meta.url), "utf8"),
  );
  await sql`INSERT INTO rides(origin_address,destination_address,origin_latitude,origin_longitude,
    destination_latitude,destination_longitude,ride_time,fare_price,payment_status,driver_id,user_id)
    VALUES ('A','B',1,2,3,4,5,1250,'paid',1,'old')`;
  for (let i = 0; i < 2; i++) {
    await migrate(sql);
    await sql.begin(seed);
  }
  const [old] =
    await sql`SELECT fare_price,fare_dzd FROM rides WHERE user_id='old'`;
  assert.equal(Number(old.fare_price), 1250);
  assert.equal(old.fare_dzd, null);
  assert.equal((await sql`SELECT id FROM drivers`).length, 6);
  assert.equal(
    (await sql`SELECT ride_id FROM rides WHERE user_id='dev_seed_algiers'`)
      .length,
    3,
  );

  globalThis.cashTestSql = sql;
  const hooks = registerHooks({
    resolve(name, ctx, next) {
      if (name === "@/lib/session.server")
        return next(
          'data:text/javascript,export async function requireSession(r){return r.headers.get("test-user")}',
          ctx,
        );
      if (name === "@/lib/database")
        return next(
          "data:text/javascript,export function getSql(){return globalThis.cashTestSql}",
          ctx,
        );
      if (name.startsWith("@/lib/"))
        return next(
          new URL("../" + name.slice(2) + ".ts", import.meta.url).href,
          ctx,
        );
      return next(name, ctx);
    },
  });
  t.after(() => {
    hooks.deregister();
    delete globalThis.cashTestSql;
  });
  process.env.DATABASE_URL = "postgresql://127.0.0.1:5433/uber";
  process.env.NODE_ENV = "development";
  process.env.GOOGLE_DIRECTIONS_KEY = "mock";
  const pushes = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "https://exp.host/--/api/v2/push/send") {
      const batch = JSON.parse(options.body);
      pushes.push(...batch);
      return Response.json({ data: batch.map(() => ({ status: "ok" })) });
    }
    return Response.json({
      status: "OK",
      routes: [
        {
          overview_polyline: {
            points:
              new URL(url).searchParams.get("origin") === "36.77,3.06"
                ? "ride-leg"
                : "pickup-leg",
          },
          legs: [{ duration: { value: 900 }, distance: { value: 5000 } }],
        },
      ],
    });
  });
  const { POST: quote } = await import("../app/(api)/ride/quote+api.ts");
  const { POST: create } = await import("../app/(api)/ride/create+api.ts");
  const { GET: history } = await import("../app/(api)/ride/[id]+api.ts");
  const req = (body, user = "rider") =>
    new Request("http://localhost/", {
      method: "POST",
      headers: { "test-user": user },
      body: JSON.stringify(body),
    });
  const { POST: search } = await import("../app/(api)/places+api.ts");
  const favorites = await import("../app/(api)/saved-places+api.ts");
  const point = { latitude: 34.8837, longitude: -1.3105, address: "تلمسان" };
  const readPlaces = async (user = "rider") => {
    const result = await favorites.GET(req({}, user));
    assert.equal(result.headers.get("Cache-Control"), "private, no-store");
    return (await result.json()).data;
  };
  for (const body of [
    { label: "invalid", place: point },
    { label: "work", place: { ...point, address: " " } },
    { label: "work", place: { ...point, latitude: 48.85, longitude: 2.35 } },
    { label: "residence", place: null },
  ])
    assert.equal((await favorites.POST(req(body))).status, 400);
  for (const label of ["residence", "work", "university"]) {
    assert.equal(
      (await favorites.POST(req({ label, place: point, user_id: "other" })))
        .status,
      200,
    );
  }
  assert.deepEqual(await readPlaces("other"), []);
  const updatedPoint = { latitude: 36.77, longitude: 3.06, address: "Alger" };
  await favorites.POST(req({ label: "work", place: updatedPoint }));
  await favorites.DELETE(req({ label: "work" }, "other"));
  const shortcuts = await readPlaces();
  assert.equal(shortcuts.length, 3);
  assert.deepEqual(
    shortcuts.find((p) => p.label === "work"),
    { label: "work", ...updatedPoint },
  );
  await favorites.DELETE(req({ label: "work" }));
  assert.deepEqual((await readPlaces()).map((p) => p.label).sort(), [
    "residence",
    "university",
  ]);
  process.env.GOOGLE_PLACES_KEY = "test";
  for (const lang of ["ar", "fr", "en"]) {
    let params;
    fetch.mock.mockImplementationOnce(async (url) => {
      params = new URL(url).searchParams;
      return Response.json({ status: "ZERO_RESULTS" });
    });
    assert.equal((await search(req({ lang, input: "Alger" }))).status, 200);
    assert.equal(params.get("language"), lang);
    assert.equal(params.get("components"), "country:dz");
  }
  fetch.mock.mockImplementationOnce(async () =>
    Response.json({
      status: "OK",
      result: {
        geometry: { location: { lat: 36.8, lng: 10.18 } },
        formatted_address: "Tunis",
      },
    }),
  );
  assert.equal((await search(req({ id: "outside", lang: "ar" }))).status, 400);
  const route = {
    pickup: { latitude: 36.77, longitude: 3.06, address: "Alger" },
    destination: { latitude: 36.74, longitude: 3.08, address: "Kouba" },
  };
  for (const field of ["pickup", "destination"]) {
    const outside = { latitude: 36.8, longitude: 10.18, address: "Tunis" };
    assert.equal(
      (await quote(req({ ...route, [field]: outside }))).status,
      400,
    );
  }
  const { data } = await (await quote(req(route))).json();
  assert.equal(data.length, 6);
  assert.ok(data.every((d) => d.fareDzd === 330 && d.pickupMinutes === 15));
  const { quoteId, requestId, id: driverId } = data[0];
  const body = {
    quoteId,
    requestId,
    driverId,
    fare_dzd: 1,
    payment_status: "paid",
  };
  assert.equal((await create(req(body, "other"))).status, 409);
  await sql`UPDATE drivers SET is_available=false WHERE id=${driverId}`;
  assert.equal((await create(req(body))).status, 409);
  await sql`UPDATE drivers SET is_available=true WHERE id=${driverId}`;
  const responses = await Promise.all([create(req(body)), create(req(body))]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 201]);
  assert.equal(
    (await create(req({ ...body, requestId: crypto.randomUUID() }))).status,
    409,
  );
  const { data: rides } = await (
    await history(req({}), { id: "rider" })
  ).json();
  assert.equal(rides.length, 1);
  assert.equal(rides[0].fare_dzd, 330);
  assert.equal(rides[0].payment_status, "due");
  assert.equal(rides[0].payment_method, "cash");
  assert.equal(rides[0].ride_status, "requested");
  const second = (await (await quote(req(route))).json()).data[0];
  await sql`UPDATE ride_quotes SET expires_at=now()-interval '2 days'`;
  assert.equal(
    (
      await create(
        req({ ...body, quoteId: second.quoteId, requestId: second.requestId }),
      )
    ).status,
    409,
  );
  assert.equal((await create(req(body))).status, 200);

  const { POST: status } = await import("../app/(api)/ride/status+api.ts");
  let rideId = rides[0].ride_id;
  const { POST: receipt } = await import("../app/(api)/ride/receipt+api.ts");
  const collect = (user = "rider") =>
    receipt(
      req({ rideId, action: "collect", driverId: 888, fare_dzd: 1 }, user),
    );
  const rate = (rating, user = "rider") =>
    receipt(req({ rideId, action: "rate", rating }, user));
  const update = (expected, next, reason, user) =>
    status(req({ rideId, expected, next, reason }, user));
  async function book(user = "rider") {
    const result = await (await quote(req(route, user))).json();
    const { id: driverId, requestId, quoteId } = result.data[0];
    return create(req({ driverId, requestId, quoteId }, user));
  }
  assert.equal((await book()).status, 409);
  process.env.DATABASE_URL = "postgresql://127.0.0.1:5433/uber";
  process.env.NODE_ENV = "production";
  assert.equal((await update("requested", "accepted")).status, 409);
  assert.equal(
    (await update("requested", "cancelled", "plansChanged", "other")).status,
    404,
  );
  assert.equal((await update("requested", "cancelled", "fake")).status, 409);
  process.env.NODE_ENV = "development";
  assert.equal((await collect()).status, 404);
  assert.equal((await rate(5)).status, 404);
  assert.equal((await update("requested", "completed")).status, 409);
  const race = await Promise.all([
    update("requested", "accepted"),
    update("requested", "accepted"),
  ]);
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 409]);
  assert.equal((await update("accepted", "arriving")).status, 200);
  assert.equal((await update("arriving", "arrived")).status, 200);
  const restored = await (await history(req({}), { id: "rider" })).json();
  assert.equal(restored.data[0].ride_status, "arrived");
  assert.equal(restored.data[0].simulation.line, "pickup-leg");
  assert.equal(restored.data[0].simulation.seconds, 900);
  assert.equal((await update("arrived", "inProgress")).status, 200);
  assert.equal(
    (await update("inProgress", "cancelled", "waitTooLong")).status,
    409,
  );
  const underway = await (await history(req({}), { id: "rider" })).json();
  assert.equal(underway.data[0].simulation.line, "ride-leg");
  assert.ok(underway.data[0].simulation.elapsed >= 0);
  const completed = await (await update("inProgress", "completed")).json();
  assert.equal(completed.data.payment_status, "due");
  assert.equal(
    (await (await history(req({}), { id: "rider" })).json()).data[0].simulation,
    null,
  );
  assert.equal((await update("completed", "accepted")).status, 409);
  process.env.NODE_ENV = "production";
  assert.equal((await collect()).status, 403);
  assert.equal((await rate(5, "other")).status, 404);
  for (const invalid of [0, 6, 3.5, "4", null])
    assert.equal((await rate(invalid)).status, 400);
  const votes = await Promise.all([rate(4), rate(5)]);
  assert.deepEqual(votes.map((r) => r.status).sort(), [200, 409]);
  const voted = (await votes.find((r) => r.ok).json()).data;
  assert.equal(voted.payment_status, "due");
  assert.equal((await rate(voted.user_rating_for_driver)).status, 200);
  process.env.NODE_ENV = "development";
  assert.equal((await collect("other")).status, 404);
  const confirmations = await Promise.all([collect(), collect()]);
  const entries = await Promise.all(
    confirmations.map(async (r) => (await r.json()).data),
  );
  assert.deepEqual(entries[0], entries[1]);
  assert.equal(entries[0].fare_dzd, 330);
  assert.equal(entries[0].cash_collected_by, driverId);
  assert.ok(Date.parse(entries[0].cash_collected_at));
  assert.equal(entries[0].payment_status, "paid");
  assert.deepEqual((await (await collect()).json()).data, entries[0]);
  const filter = new Request("http://localhost/ride/rider?rideId=" + rideId, {
    headers: { "test-user": "rider" },
  });
  const saved = (await (await history(filter, { id: "rider" })).json()).data;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].simulator_enabled, true);
  assert.equal((await history(filter, { id: "other" })).status, 403);
  assert.equal(saved[0].cash_collected_at, entries[0].cash_collected_at);
  assert.equal(saved[0].user_rating_for_driver, voted.user_rating_for_driver);
  process.env.DATABASE_URL = "postgresql://remote.example.invalid/uber";
  assert.equal((await collect()).status, 403);
  process.env.DATABASE_URL = "postgresql://127.0.0.1:5433/uber";
  const concurrent = await Promise.all([book(), book()]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
  rideId = (await concurrent.find((r) => r.status === 201).json()).data.ride_id;
  assert.equal((await update("requested", "accepted")).status, 200);
  const cancelled = await (
    await update("accepted", "cancelled", "plansChanged")
  ).json();
  assert.equal(cancelled.data.payment_status, "void");
  assert.equal(cancelled.data.cancellation_reason, "plansChanged");
  assert.equal((await collect()).status, 404);
  assert.equal((await rate(4)).status, 404);
  rideId = (await (await book()).json()).data.ride_id;
  assert.equal(
    (await update("requested", "cancelled", "noDriver")).status,
    200,
  );
  rideId = (await (await book()).json()).data.ride_id;
  await sql`UPDATE rides SET created_at=now()-interval '3 minutes' WHERE ride_id=${rideId}`;
  assert.equal((await update("requested", "accepted")).status, 409);
  const [expired] = await sql`SELECT * FROM rides WHERE ride_id=${rideId}`;
  assert.equal(expired.cancellation_reason, "timeout");
  assert.equal(expired.payment_status, "void");
  rideId = (await (await book()).json()).data.ride_id;
  await sql`UPDATE drivers SET is_available=false`;
  assert.equal((await quote(req(route))).status, 404);
  const [unavailable] = await sql`SELECT * FROM rides WHERE ride_id=${rideId}`;
  assert.equal(unavailable.cancellation_reason, "noDriver");
  assert.equal(unavailable.payment_status, "void");

  // Two Clerk drivers, a passenger and an unrelated session, using real SQL.
  const pilot = await import("../app/(api)/pilot+api.ts");
  const push = await import("../app/(api)/push+api.ts");
  assert.equal(
    (await push.POST(req({ token: "bad", lang: "en" }))).status,
    400,
  );
  const device = (user) => ({
    token: "ExpoPushToken[" + user + "]",
    lang: user === "rider" ? "ar" : "fr",
  });
  for (const user of ["rider", "driver", "otherDriver"]) {
    assert.equal((await push.POST(req(device(user), user))).status, 200);
  }
  await push.DELETE(req(device("rider"), "otherDriver"));
  const messages = await import("../app/(api)/messages+api.ts");
  const send = (user, action, fields = {}) =>
    pilot.POST(req({ action, rideId, ...fields }, user));
  const dashboard = async (user) =>
    (await (await pilot.GET(req({}, user))).json()).data;
  const chat = (user, text) =>
    messages[text ? "POST" : "GET"](
      new Request("http://localhost/messages?rideId=" + rideId, {
        method: text ? "POST" : "GET",
        headers: { "test-user": user },
        body: text ? JSON.stringify({ text }) : undefined,
      }),
    );
  await sql`INSERT INTO drivers (first_name,last_name,car_seats,rating,clerk_id,vehicle,plate,is_available) VALUES
 ('Amine','Test',4,4.5,'driver','Clio','12345 123 13',false),('B','Test',4,4.5,'otherDriver','Logan','22222 123 13',false)`;
  const coords = { latitude: 34.8837, longitude: -1.3105 };
  assert.equal((await send("rider", "online", coords)).status, 403);
  assert.equal(
    (await send("driver", "online", { latitude: 48, longitude: 2 })).status,
    400,
  );
  assert.equal((await send("driver", "online", coords)).status, 200);
  const tlemcen = {
    pickup: { ...coords, address: "تلمسان" },
    destination: {
      latitude: 34.90701,
      longitude: -1.33367,
      address: "Gare routière",
    },
  };
  assert.equal((await quote(req(tlemcen, "driver"))).status, 404);
  await sql`UPDATE drivers SET position_at=now()-interval '46 seconds' WHERE clerk_id='driver'`;
  assert.equal((await quote(req(tlemcen))).status, 404);
  assert.equal((await send("driver", "position", coords)).status, 200);
  const offers = (await (await quote(req(tlemcen))).json()).data;
  assert.equal(offers.length, 1);
  const chosen = offers[0];
  assert.notEqual(chosen.longitude, coords.longitude);
  const reserve = await create(
    req({
      driverId: chosen.id,
      requestId: chosen.requestId,
      quoteId: chosen.quoteId,
    }),
  );
  assert.equal(reserve.status, 201);
  rideId = (await reserve.json()).data.ride_id;
  assert.equal((await dashboard("driver")).rides[0].ride_id, rideId);
  assert.equal((await dashboard("otherDriver")).rides.length, 0);
  assert.equal((await update("requested", "accepted")).status, 409);
  assert.equal((await chat("rider", "hello")).status, 403);
  const step = (expected, user = "driver") =>
    send(user, "advance", { expected });
  assert.equal((await step("requested", "otherDriver")).status, 409);
  assert.deepEqual(
    (await Promise.all([step("requested"), step("requested")]))
      .map((r) => r.status)
      .sort(),
    [200, 409],
  );
  const current = async () =>
    (await (await history(req({}), { id: "rider" })).json()).data.find(
      (r) => r.ride_id === rideId,
    );
  assert.equal((await current()).simulator_enabled, false);
  assert.equal((await current()).live.vehicle, "Clio");
  await sql`UPDATE drivers SET position_at=now()-interval '31 seconds' WHERE clerk_id='driver'`;
  assert.equal((await current()).live.latitude, null);
  assert.equal((await current()).live.longitude, null);
  assert.equal(
    (await send("driver", "position", { ...coords, latitude: 34.885 })).status,
    200,
  );
  assert.equal((await current()).live.latitude, 34.885);
  assert.equal((await chat("rider", "أمام المحطة 2")).status, 200);
  assert.equal((await chat("driver", "Bien reçu")).status, 200);
  assert.equal((await chat("otherDriver")).status, 403);
  assert.equal((await chat("other", "spam")).status, 403);
  assert.equal((await chat("rider", "x".repeat(501))).status, 400);
  assert.deepEqual(
    (await (await chat("driver")).json()).data.map((m) => m.mine),
    [false, true],
  );
  assert.equal((await send("driver", "collect")).status, 409);
  const arrival = async (user) =>
    (
      await (
        await messages.GET(
          new Request("http://localhost/messages?arrival=1", {
            headers: { "test-user": user },
          }),
        )
      ).json()
    ).data;
  for (const stage of ["accepted", "arriving", "arrived", "inProgress"]) {
    assert.equal((await step(stage)).status, 200);
    assert.equal(await arrival("rider"), stage === "arriving" ? rideId : null);
    assert.equal(await arrival("other"), null);
  }
  assert.equal((await chat("driver")).status, 403);
  assert.equal((await current()).live, null);
  assert.equal((await collect()).status, 403);
  process.env.NODE_ENV = "production";
  assert.equal((await send("otherDriver", "collect")).status, 409);
  const first = (await (await send("driver", "collect")).json()).data;
  assert.equal(first.payment_status, "paid");
  assert.deepEqual(
    (await (await send("driver", "collect")).json()).data,
    first,
  );
  assert.equal((await current()).fare_dzd, first.fare_dzd);
  assert.equal((await current()).cash_collected_by, chosen.id);
  assert.deepEqual(
    pushes.map((p) => [p.data.event, p.to]),
    [
      ["requested", "driver"],
      ["accepted", "rider"],
      ["message", "driver"],
      ["message", "rider"],
      ["arriving", "rider"],
      ["arrived", "rider"],
      ["completed", "rider"],
      ["paid", "rider"],
    ].map(([event, user]) => [event, device(user).token]),
  );
  assert.equal(pushes[0].body, "Nouvelle demande de course");
  assert.equal(pushes[1].body, "قبل السائق طلبك");
  assert.ok(!JSON.stringify(pushes).includes("Bien reçu"));
  const [declineOffer] = (await (await quote(req(tlemcen))).json()).data;
  rideId = (
    await (
      await create(
        req({
          driverId: declineOffer.id,
          requestId: declineOffer.requestId,
          quoteId: declineOffer.quoteId,
        }),
      )
    ).json()
  ).data.ride_id;
  assert.equal((await current()).live, null);
  assert.equal(
    (await send("otherDriver", "decline", { expected: "requested" })).status,
    409,
  );
  assert.equal(
    (await send("driver", "decline", { expected: "requested" })).status,
    200,
  );
  assert.equal((await current()).payment_status, "void");
  assert.equal(pushes.at(-1).data.event, "declined");
  const [retryOffer] = (await (await quote(req(tlemcen))).json()).data;
  const booking = {
    driverId: retryOffer.id,
    requestId: retryOffer.requestId,
    quoteId: retryOffer.quoteId,
  };
  const count = pushes.length;
  rideId = (await (await create(req(booking))).json()).data.ride_id;
  assert.equal((await create(req(booking))).status, 200);
  assert.equal(pushes.length, count + 1);
  fetch.mock.mockImplementationOnce(async (_, options) => {
    pushes.push(...JSON.parse(options.body));
    return new Response(null, { status: 503 });
  });
  assert.equal(
    (await update("requested", "cancelled", "plansChanged")).status,
    200,
  );
  assert.equal(pushes.at(-1).data.event, "cancelled");
  assert.equal(pushes.at(-1).to, device("driver").token);
  await push.DELETE(req(device("rider")));
  assert.equal(
    (await sql`SELECT token FROM push_devices WHERE user_id='rider'`).length,
    0,
  );
  assert.equal((await step("requested")).status, 409);
  assert.equal((await send("driver", "offline")).status, 200);
  assert.equal((await send("driver", "position", coords)).status, 409);
  assert.equal((await quote(req(tlemcen))).status, 404);
});
