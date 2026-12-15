// Operator-only onboarding. The client cannot assign itself a driver role.
process.env.NODE_ENV ||= "development";
require("@expo/env").loadProjectEnv(process.cwd());
const [account, first, last, vehicle, plate, seats] = process.argv.slice(2);
if (
  !/^user_[A-Za-z0-9]+$/.test(account || "") ||
  ![first, last, vehicle, plate].every((x) => x?.trim() && x.length <= 80) ||
  !/^[1-8]$/.test(seats)
) {
  throw Error(
    'Usage: npm run driver:add -- user_... "First" "Last" "Vehicle" "Plate" 4',
  );
}
const sql = require("../lib/database").getSql();
async function run() {
  const [row] =
    await sql`INSERT INTO drivers(clerk_id,first_name,last_name,vehicle,plate,car_seats,rating,is_available)
 SELECT clerk_id,${first},${last},${vehicle},${plate},${Number(seats)},0,false FROM users WHERE clerk_id=${account}
 ON CONFLICT (clerk_id) DO NOTHING RETURNING id`;
  if (!row)
    throw Error(
      "Account missing or already approved. Check the Clerk ID after first sign-in.",
    );
  console.log("Driver approved offline", row.id);
}
run()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => sql.end?.());
