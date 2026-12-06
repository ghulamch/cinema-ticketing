/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  serverExternalPackages: ["exceljs"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.webly.my.id" },
      { protocol: "http", hostname: "cdn.webly.my.id" },
    ],
  },
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ['cinema.webly.my.id'],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
