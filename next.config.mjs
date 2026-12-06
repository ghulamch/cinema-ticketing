/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  serverExternalPackages: ["exceljs"],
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
