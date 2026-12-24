import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The Content-Security-Policy carries a per-request nonce, so it is set in src/proxy.ts.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=(), payment=(self \"https://checkout.razorpay.com\" \"https://api.razorpay.com\")" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
  // Cache Components (PPR) is left off for now: several shadcn/Base UI primitives call
  // non-deterministic APIs (crypto.randomBytes for id generation, etc.) during SSR,
  // which Cache Components' stricter prerenderer treats as a hard build error. Revisit
  // once the component set is audited for cache-safety.
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
