import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/templates", destination: "/console/templates", permanent: false },
      { source: "/issue", destination: "/console/issue", permanent: false },
      { source: "/verify", destination: "/console/verify", permanent: false },
      {
        source: "/verify/results",
        destination: "/console/verify/results",
        permanent: false,
      },
      { source: "/history", destination: "/console/history", permanent: false },
      { source: "/settings", destination: "/console/settings", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
