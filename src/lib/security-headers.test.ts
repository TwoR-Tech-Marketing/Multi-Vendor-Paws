import { afterEach, expect, it, vi } from "vitest";

import nextConfig from "../../next.config";

afterEach(() => vi.unstubAllEnvs());

it("serves the production security headers on every route", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const rules = await nextConfig.headers!();
  const headers = rules.find(({ source }) => source === "/:path*")?.headers;
  const csp = headers?.find(({ key }) => key === "Content-Security-Policy")?.value;
  const scripts = csp?.split("; ").find((rule) => rule.startsWith("script-src "))?.split(" ");

  expect(scripts).toEqual(expect.arrayContaining(["'self'", "https://maps.googleapis.com"]));
  expect(scripts).not.toContain("https:");
  expect(scripts).not.toContain("*");
  expect(csp).toBe([
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com https://*.ggpht.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.cloudfunctions.net wss://*.firebaseio.com https://maps.gstatic.com",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "));

  expect(headers).toEqual([
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "Content-Security-Policy", value: csp },
  ]);
  expect(rules).toContainEqual({
    source: "/.well-known/apple-app-site-association",
    headers: [{ key: "Content-Type", value: "application/json" }],
  });
});
