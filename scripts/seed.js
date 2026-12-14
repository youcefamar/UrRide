// Development fixtures only. No Clerk accounts are created.
async function seed(sql) {
  await sql`INSERT INTO users(name,email,clerk_id)
    VALUES ('Yasmine Test','yasmine@seed.invalid','dev_seed_algiers')
    ON CONFLICT (clerk_id) DO NOTHING`;
  for (const [first, last, seats, rating] of [
    ["Lina", "Mansouri", 4, 4.9],
    ["Riad", "Benali", 4, 4.8],
    ["Anis", "Haddad", 6, 4.7],
  ]) {
    await sql`INSERT INTO drivers(first_name,last_name,car_seats,rating)
      SELECT ${first}::text,${last}::text,${seats}::int,${rating}::numeric
      WHERE NOT EXISTS (SELECT 1 FROM drivers WHERE first_name=${first} AND last_name=${last})`;
  }
  const routes = [
    [
      "Grande Poste",
      "Jardin d’Essai",
      36.7723,
      3.0598,
      36.748,
      3.074,
      15,
      330,
      "Lina",
      "Mansouri",
    ],
    [
      "Kouba",
      "Bab Ezzouar",
      36.725,
      3.088,
      36.72,
      3.18,
      25,
      590,
      "Riad",
      "Benali",
    ],
    [
      "Place des Martyrs",
      "Port d’Alger",
      36.785,
      3.063,
      36.777,
      3.065,
      5,
      200,
      "Anis",
      "Haddad",
    ],
  ];
  for (const [
    i,
    [from, to, lat, lng, lat2, lng2, min, fare, first, last],
  ] of routes.entries()) {
    const request = "00000000-0000-4000-8000-00000000000" + i;
    await sql`INSERT INTO rides(origin_address,destination_address,origin_latitude,origin_longitude,
      destination_latitude,destination_longitude,ride_time,fare_dzd,payment_method,payment_status,
      ride_status,driver_id,user_id,request_id,created_at)
      SELECT ${from},${to},${lat},${lng},${lat2},${lng2},${min},${fare},'cash','paid','completed',
      id,'dev_seed_algiers',${request},now()-${i + 1}::int * interval '1 day'
      FROM drivers WHERE first_name=${first} AND last_name=${last} ORDER BY id LIMIT 1
      ON CONFLICT (user_id,request_id) DO NOTHING`;
  }
}
module.exports = seed;

if (require.main === module) {
  process.env.NODE_ENV ||= "development";
  require("@expo/env").loadProjectEnv(process.cwd());
  const url = new URL(process.env.DATABASE_URL);
  if (
    process.env.NODE_ENV !== "development" ||
    url.host !== "127.0.0.1:5433" ||
    url.pathname !== "/uber" ||
    url.search
  ) {
    throw new Error("Seeding is restricted to the local development database.");
  }
  const sql = require("../lib/database").getSql();
  sql
    .begin(seed)
    .then(() => console.log("Algiers sample data ready."))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => sql.end());
}
