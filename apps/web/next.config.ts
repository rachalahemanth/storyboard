import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/core", "@repo/ui"],
  // Rewrites moved to middleware for proper header/cookie forwarding
};

export default nextConfig;
