import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Storage drivers are loaded lazily and only for their EVENT_SOURCE — keep them external
  // so Next never tries to bundle them into the server build. @duckdb/node-api is a native
  // addon (EVENT_SOURCE=duckdb); pg is the Postgres driver (EVENT_SOURCE=postgres, v1.4).
  serverExternalPackages: ["@duckdb/node-api", "pg"],
  // The eight standalone pages are retired (FR-022); their value now lives in the five
  // workspaces. Old paths redirect into the corresponding workspace so deep links and
  // bookmarks keep working. API routes under /api/* are unchanged (reused).
  async redirects() {
    return [
      { source: "/prompts", destination: "/analytics?tab=prompt", permanent: false },
      { source: "/prompts/:id", destination: "/analytics?tab=prompt", permanent: false },
      { source: "/agents", destination: "/explorer?view=agent", permanent: false },
      { source: "/agents/:id", destination: "/explorer?view=agent", permanent: false },
      { source: "/workflows", destination: "/analytics?tab=workflow", permanent: false },
      { source: "/workflows/:id", destination: "/replay?type=workflow&id=:id", permanent: false },
      { source: "/sessions", destination: "/analytics?tab=session", permanent: false },
      { source: "/sessions/:id", destination: "/replay?type=session&id=:id", permanent: false },
      { source: "/models", destination: "/analytics?tab=model", permanent: false },
      { source: "/recommendations", destination: "/runtime", permanent: false },
      { source: "/alerts", destination: "/runtime", permanent: false },
    ];
  },
};

export default nextConfig;
