import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/admin",
  transpilePackages: ["@repo/core", "@repo/ui"],
};

export default nextConfig;
