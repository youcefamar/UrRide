// Server only. Reuse the connection pool across API requests.
let sql;

function getSql() {
  if (sql) return sql;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Missing DATABASE_URL");
  const host = new URL(url).hostname;
  if (["localhost", "127.0.0.1", "[::1]"].includes(host)) {
    sql = require("postgres")(url, { max: 4, idle_timeout: 15 });
  } else {
    sql = require("@neondatabase/serverless").neon(url);
  }
  return sql;
}

module.exports = { getSql };
