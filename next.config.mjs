/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'upkbwcynhcuurczjvjqo.supabase.co', pathname: '/storage/v1/object/public/**' },
      { protocol: 'https', hostname: 'uykor.uz', pathname: '/media/**' },
    ],
  },
};

export default nextConfig;
