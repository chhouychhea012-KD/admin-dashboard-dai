import type { NextConfig } from "next";
const api = process.env.NEXT_SERVER_API_BASE_URL || "http://127.0.0.1:8080";
const legacy = [
  "app",
  "components",
  "modules",
  "utilities",
  "layouts",
  "pages",
  "errors",
  "dashboard/:path+",
];
const config: NextConfig = {
  output: "standalone",
  productionBrowserSourceMaps: false,
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: api + "/api/v1/:path*" }];
  },
  async redirects() {
    return [
      ...legacy.flatMap((p) =>
        p.includes(":")
          ? [{ source: "/" + p, destination: "/dashboard", permanent: false }]
          : [
              { source: "/" + p, destination: "/dashboard", permanent: false },
              { source: "/" + p + "/:path+", destination: "/dashboard", permanent: false },
            ],
      ),
      { source: "/auth/simple/:path+", destination: "/auth/card/login", permanent: false },
      { source: "/auth/split/:path+", destination: "/auth/card/login", permanent: false },
      {
        source: "/auth/card/:slug((?!login$).*)",
        destination: "/auth/card/login",
        permanent: false,
      },
    ];
  },
};
export default config;
