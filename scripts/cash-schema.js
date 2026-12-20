// Shared by db:up (including fresh installations) and the migration checks.
module.exports = async function migrateCash(sql) {
  await sql`CREATE TABLE IF NOT EXISTS saved_places(
    user_id text NOT NULL,
    label text NOT NULL CHECK (label IN ('residence','work','university')),
    address text NOT NULL CHECK (char_length(address) BETWEEN 1 AND 512),
    latitude double precision NOT NULL, longitude double precision NOT NULL,
    PRIMARY KEY (user_id,label)
  )`;
  await sql`CREATE TABLE IF NOT EXISTS push_devices(
    token text PRIMARY KEY, user_id text NOT NULL,
    lang text NOT NULL CHECK (lang IN ('en','fr','ar')),
    refreshed_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS push_devices_user ON push_devices(user_id, refreshed_at DESC)`;
  await sql`ALTER TABLE drivers ADD COLUMN IF NOT EXISTS is_available boolean NOT NULL DEFAULT true`;
  await sql`ALTER TABLE drivers
    ADD COLUMN IF NOT EXISTS clerk_id text UNIQUE,
    ADD COLUMN IF NOT EXISTS vehicle text,
    ADD COLUMN IF NOT EXISTS plate text,
    ADD COLUMN IF NOT EXISTS latitude double precision,
    ADD COLUMN IF NOT EXISTS longitude double precision,
    ADD COLUMN IF NOT EXISTS position_at timestamptz`;
  await sql`CREATE TABLE IF NOT EXISTS ride_messages(
    id serial PRIMARY KEY,ride_id integer NOT NULL REFERENCES rides(ride_id),
    sender text NOT NULL, body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS messages_per_trip ON ride_messages(ride_id,id)`;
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
  await sql`ALTER TABLE rides ADD COLUMN IF NOT EXISTS cancellation_reason text,
    ADD COLUMN IF NOT EXISTS cash_collected_at timestamptz,
    ADD COLUMN IF NOT EXISTS cash_collected_by integer REFERENCES drivers(id),
    ADD COLUMN IF NOT EXISTS user_rating_for_driver integer CHECK (user_rating_for_driver BETWEEN 1 AND 5),
    ADD COLUMN IF NOT EXISTS simulated_leg_start timestamptz,
    ADD COLUMN IF NOT EXISTS cancelled_by text`;
  await sql`CREATE OR REPLACE FUNCTION expire_requests() RETURNS void LANGUAGE sql AS $expire$
    UPDATE rides SET ride_status='cancelled',payment_status='void',
    cancellation_reason=CASE WHEN created_at<=now()-interval '2 minutes'
      THEN 'timeout' ELSE 'noDriver' END,cancelled_by='system'
    WHERE ride_status='requested' AND (created_at<=now()-interval '2 minutes' OR
      EXISTS (SELECT 1 FROM drivers d WHERE d.id=rides.driver_id AND NOT d.is_available))
  $expire$`;
  await sql`SELECT expire_requests()`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS rides_active_rider ON rides(user_id)
    WHERE ride_status IN ('requested','accepted','arriving','arrived','inProgress')`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS rides_active_driver ON rides(driver_id)
    WHERE ride_status IN ('requested','accepted','arriving','arrived','inProgress')`;
};
