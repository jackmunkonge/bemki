import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ['@mantine/core', '@mantine/hooks', '@mantine/dates', 'lucide-react'],
  },
  serverExternalPackages: ['pg', 'ws'],
};

export default nextConfig;
