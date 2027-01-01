const isStaticExport = 'false';
const disableTrailingSlashRedirects = process.env.E2E_DISABLE_TRAILING_SLASH === '1';

const nextConfig = {
  productionBrowserSourceMaps: false,

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
        ],
      },
    ];
  },

  // Local browser automation can resolve localhost through the loopback host.
  // Allow that development origin so Auth.js session requests and HMR are not
  // rejected by Next.js while testing the authenticated application locally.
  allowedDevOrigins: ['127.0.0.1'],

  trailingSlash: !disableTrailingSlashRedirects,
  skipTrailingSlashRedirect: true,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH,

  env: {
    BUILD_STATIC_EXPORT: isStaticExport,
  },

  // Let Next.js optimize @mui/material using its exports, including chipClasses.
  modularizeImports: {
    '@mui/icons-material': {
      transform: '@mui/icons-material/{{member}}',
    },
    '@mui/lab': {
      transform: '@mui/lab/{{member}}',
    },
  },

  reactStrictMode: false,

  webpack(config, { dev, isServer }) {
    if (!dev && !isServer) {
      // The root layout already ships on every route. Keep its shared dependencies
      // together so hydration doesn't queue behind dozens of small script requests.
      config.optimization.splitChunks.cacheGroups.rootLayout = {
        name: 'root-layout',
        priority: 35,
        enforce: true,
        test(module, { chunkGraph }) {
          if (!module.type.startsWith('javascript/')) return false;
          const chunks = Array.from(chunkGraph.getModuleChunksIterable(module));
          return (
            chunks.some((chunk) => chunk.name === 'app/layout') &&
            !chunks.some((chunk) => chunk.name === 'main-app')
          );
        },
      };
    }
    return config;
  },

  distDir: process.env.NEXT_DIST_DIR || 'build',

  output: isStaticExport === 'true' ? 'export' : 'standalone',

  transpilePackages: ['mui-tel-input'],

  typescript: {
    ignoreBuildErrors: true,
  },

  experimental: {
    // Avoid competing with the first document for CPU while loading every page.
    preloadEntriesOnStart: false,
    webpackBuildWorker: true,
    workerThreads: false,
    // On Windows, persistent dev-cache compaction can compete with the local API
    // for disk and CPU during navigation. Allow opting back in for faster restarts.
    turbopackFileSystemCacheForDev:
      process.platform !== 'win32' || process.env.NEXT_TURBOPACK_DEV_FS_CACHE === '1',
  },
};

export default nextConfig;
