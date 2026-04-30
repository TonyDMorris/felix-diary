/** @type {import('next').NextConfig} */
// Default points at the docker-compose api on its remapped host port so a
// fresh `npm run dev` works without any extra env setup.
const apiTarget = process.env.API_INTERNAL_URL || "http://localhost:58080";

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiTarget}/api/:path*`,
      },
    ];
  },
  webpack: (config) => {
    // Konva (used inside react-filerobot-image-editor) does `require("canvas")` for
    // its Node code path. The Filerobot editor runs only in the browser, but Next's
    // module graph still resolves the import. Aliasing to false stubs it out.
    config.resolve.alias = { ...(config.resolve.alias || {}), canvas: false };
    return config;
  },
};

export default nextConfig;
