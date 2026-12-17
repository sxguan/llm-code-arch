/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  ...(process.env.ARCHLENS_STATIC === '1' && {
    output: 'export',
    images: { unoptimized: true },
    env: { NEXT_PUBLIC_ARCHLENS_AGENT: '1' },
  }),
};

export default nextConfig;
