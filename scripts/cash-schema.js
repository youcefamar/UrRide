// Shared by db:up (including fresh installations) and the migration checks.
module.exports = async function migrateCash(sql) {
  await sql`ALTER TABLE drivers ADD COLUMN IF NOT EXISTS is_available boolean NOT NULL DEFAULT true`;
  await sql`CREATE TABLE IF NOT EXISTS ride_quotes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL,
    route jsonb NOT NULL,
    driver_ids jsonb NOT NULL,
    fare_dzd integer NOT NULL CHECK (fare_dzd > 0),
    distance_m integer NOT NULL CHECK (distance_m > 0),
    duration_s integer NOT NULL CHECK (duration_s > 0),
    rate_version text NOT NULL,
    expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes'
  )`;
  // Existing fare_price values are legacy cents. Never reinterpret them as DZD.
  await sql`ALTER TABLE rides
    ALTER COLUMN fare_price DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS fare_dzd integer CHECK (fare_dzd > 0),
    ADD COLUMN IF NOT EXISTS payment_method text CHECK (payment_method = 'cash'),
    ADD COLUMN IF NOT EXISTS ride_status text,
    ADD COLUMN IF NOT EXISTS quote_id uuid REFERENCES ride_quotes(id),
    ADD COLUMN IF NOT EXISTS request_id uuid`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS rides_one_quote ON rides(quote_id)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS rides_one_request ON rides(user_id,request_id)`;
};
