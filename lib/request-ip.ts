import "server-only";

// Vercel's edge network sets x-forwarded-for to the real client IP and
// strips any client-supplied value first, so this is trustworthy when
// deployed there (the project's target host per REQUIREMENTS.md).
// Running locally or behind anything else without a trusted proxy in
// front, a client could set this header itself - IP-based rate limiting
// is only ever as trustworthy as whatever sits in front of this server.
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}
