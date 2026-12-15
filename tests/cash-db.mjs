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
  process.env.GOOGLE_DIRECTIONS_KEY = "mock";
  t.mock.method(globalThis, "fetch", async (url) =>
    Response.json({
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
    }),
  );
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
  const concurrent = await Promise.all([book(), book()]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
  rideId = (await concurrent.find((r) => r.status === 201).json()).data.ride_id;
  assert.equal((await update("requested", "accepted")).status, 200);
  const cancelled = await (
    await update("accepted", "cancelled", "plansChanged")
  ).json();
  assert.equal(cancelled.data.payment_status, "void");
  assert.equal(cancelled.data.cancellation_reason, "plansChanged");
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
});
