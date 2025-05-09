/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  basePath: '/app',
  allowedDevOrigins: ['panel.furweb.com', '*'],
  experimental: {
    scrollRestoration: true,
  },
}

module.exports = nextConfig
