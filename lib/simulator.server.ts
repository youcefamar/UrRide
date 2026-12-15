export function localDriverSimulator() {
  const url = process.env.DATABASE_URL;
  return (
    process.env.NODE_ENV === "development" &&
    !!url &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)
  );
}
