process.env.NODE_ENV ||= "development";
require("@expo/env").loadProjectEnv(process.cwd());
const { getSql } = require("../lib/database");
if (process.argv.includes("--local") &&
    new URL(process.env.DATABASE_URL).host !== "127.0.0.1:5433") {
  throw new Error("Expected the Docker database on 127.0.0.1:5433. Check .env.local.");
}
const sql = getSql();

async function runMigrations() {
  console.log("🚀 Starting database schema migrations for AI features...");

  try {
    await require("./cash-schema")(sql);
    console.log("Checking and updating 'rides' table columns...");
    await sql`
      ALTER TABLE rides 
      ADD COLUMN IF NOT EXISTS user_rating_for_driver INTEGER,
      ADD COLUMN IF NOT EXISTS user_rating_for_app INTEGER,
      ADD COLUMN IF NOT EXISTS cancelled_by TEXT,
      ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
      ADD COLUMN IF NOT EXISTS google_eta_seconds INTEGER,
      ADD COLUMN IF NOT EXISTS actual_pickup_at TIMESTAMP,
      ADD COLUMN IF NOT EXISTS fraud_score NUMERIC(4,3),
      ADD COLUMN IF NOT EXISTS fraud_flags TEXT[],
      ADD COLUMN IF NOT EXISTS flagged_for_review BOOLEAN DEFAULT FALSE;
    `;
    console.log("✅ Rides table columns updated successfully.");

    console.log("Checking and creating 'demand_forecasts' table...");
    await sql`
      CREATE TABLE IF NOT EXISTS demand_forecasts (
        zone_id          TEXT NOT NULL,
        forecast_hour    TIMESTAMP NOT NULL,
        demand_score     NUMERIC NOT NULL,
        surge_multiplier NUMERIC NOT NULL,
        created_at       TIMESTAMP DEFAULT NOW(),
        PRIMARY KEY (zone_id, forecast_hour)
      );
    `;
    console.log("✅ 'demand_forecasts' table created / verified.");

    console.log("🎉 All migrations applied successfully! The database is now ready for AI features.");
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  }
}

runMigrations().finally(() => sql.end?.());
