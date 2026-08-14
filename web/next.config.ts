import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Tencent's Node SDK uses CommonJS runtime checks that must not be bundled by Turbopack.
  serverExternalPackages: ['cos-nodejs-sdk-v5', 'tencentcloud-sdk-nodejs'],
};

export default nextConfig;
