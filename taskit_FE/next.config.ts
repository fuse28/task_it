import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a second dev server (e.g. for end-to-end tests) run beside the normal one without both
  // writing to .next: NEXT_DIST_DIR=.next-e2e next dev -p 3100
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
