import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/talent",
  assetPrefix: "/talent",
  transpilePackages: ["@repo/core", "@repo/ui"],
};

export default nextConfig;
