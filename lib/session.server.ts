import { parsePublishableKey } from "@clerk/shared/keys";
import { createRemoteJWKSet, jwtVerify } from "jose";

// Only trust the instance configured on the server, never a token-supplied URL.
const instance = parsePublishableKey(
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY,
);
const issuer = instance && "https://" + instance.frontendApi;
const keys =
  issuer && createRemoteJWKSet(new URL("/.well-known/jwks.json", issuer));
const allowedOrigins =
  process.env.CLERK_AUTHORIZED_PARTIES?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) ?? [];

export async function requireSession(
  request: Request,
): Promise<string | Response> {
  const unauthorized = () =>
    Response.json({ error: "Sign in required" }, { status: 401 });
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return unauthorized();
  if (!keys || !issuer) {
    return Response.json(
      { error: "Authentication unavailable" },
      { status: 503 },
    );
  }

  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      algorithms: ["RS256"],
      requiredClaims: ["sub", "sid", "exp", "iat", "nbf"],
      clockTolerance: 5,
    });
    // Native Clerk sessions can omit the browser origin.
    if (
      payload.azp != null &&
      (typeof payload.azp !== "string" || !allowedOrigins.includes(payload.azp))
    )
      return unauthorized();
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.sid !== "string" ||
      !payload.sid ||
      (payload.sts !== undefined && payload.sts !== "active")
    )
      return unauthorized();
    return payload.sub;
  } catch (error) {
    if (error instanceof TypeError || (error as Error).name === "JWKSTimeout") {
      return Response.json(
        { error: "Authentication unavailable" },
        { status: 503 },
      );
    }
    return unauthorized();
  }
}
