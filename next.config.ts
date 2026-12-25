import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The e2e dev server builds into its own folder so it can run beside `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: {
    optimizePackageImports: ['@mantine/core', '@mantine/hooks', '@mantine/dates', 'lucide-react'],
  },
  serverExternalPackages: ['pg', 'ws'],
};

export default nextConfig;
