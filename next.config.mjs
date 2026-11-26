/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // Required to prevent double PeerJS connections in dev
  transpilePackages: ['three'],
};

export default nextConfig;
