CREATE TABLE users (
  id serial PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  clerk_id text NOT NULL UNIQUE
);

CREATE TABLE drivers (
  id serial PRIMARY KEY,
  first_name text NOT NULL,
  last_name text NOT NULL,
  profile_image_url text,
  car_image_url text,
  car_seats integer NOT NULL,
  rating numeric(3,2) NOT NULL
);

INSERT INTO drivers (first_name, last_name, car_seats, rating) VALUES
  ('Samir', 'Ali', 4, 4.8),
  ('Nadia', 'Karim', 4, 4.9),
  ('Amine', 'Said', 6, 4.7);

CREATE TABLE rides (
  ride_id serial PRIMARY KEY,
  origin_address text NOT NULL,
  destination_address text NOT NULL,
  origin_latitude double precision NOT NULL,
  origin_longitude double precision NOT NULL,
  destination_latitude double precision NOT NULL,
  destination_longitude double precision NOT NULL,
  ride_time integer NOT NULL,
  fare_price numeric(12,2) NOT NULL,
  payment_status text NOT NULL,
  driver_id integer NOT NULL REFERENCES drivers(id),
  user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rides_history ON rides (user_id, created_at DESC);
