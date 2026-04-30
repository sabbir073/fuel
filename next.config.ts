import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      // Supabase storage — used for user-uploaded photo evidence
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default config;
