/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["@prisma/client", "mocha", "chai", "fsevents", "chokidar"],
  },
  webpack: (config, { isServer }) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      child_process: false,
      fsevents: false,
    }

    // Exclude problematic modules from client-side bundling
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        mocha: false,
        chai: false,
        fsevents: false,
        chokidar: false,
      }
    }

    // External modules for server-side only
    config.externals = config.externals || []
    if (isServer) {
      config.externals.push("mocha", "chai", "fsevents", "chokidar")
    }

    return config
  },
  api: {
    bodyParser: {
      sizeLimit: "50mb",
    },
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

module.exports = nextConfig
