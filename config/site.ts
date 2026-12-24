export const siteConfig = {
  name: "ChamNongDai",
  description: "Private bilingual wedding contribution ledger",
  version: "0.1.0",
  url: process.env.NEXT_PUBLIC_APP_BASE_URL || "http://localhost:3000",
  author: { name: "DataDropX", url: "https://datadropx.net", email: "hello@datadropx.net" },
  developer: { name: "DataDropX", url: "https://datadropx.net" },
  distributor: { name: "ThemeWagon", url: "https://themewagon.com" },
} as const;
