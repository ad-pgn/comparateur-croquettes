import path from 'node:path';

// Root of the repository: the web application also builds the shared modules of `shared/`.
const repositoryRoot = path.join(import.meta.dirname, '..');

// API address used by the server (server-side rendering) and by the development proxy below.
const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Do not advertise the framework in the response headers.
  poweredByHeader: false,
  // The build also writes a standalone server with only the files it needs (.next/standalone), which
  // the production image runs without the development dependencies (web/Dockerfile, issue #140).
  output: 'standalone',
  // `next dev` would otherwise write an AGENTS.md file (instructions for AI coding assistants) in the project.
  agentRules: false,
  // Lets the application import `shared/` (rules shared with the API), outside the `web` folder.
  turbopack: { root: repositoryRoot },
  outputFileTracingRoot: repositoryRoot,
  sassOptions: {
    // Lets style modules write `@use 'breakpoints'` instead of a relative path.
    loadPaths: [path.join(import.meta.dirname, 'src/styles')],
  },
  // Same origin for the browser: /api/* is forwarded to the API. In production the reverse proxy
  // sends /api/* to the API before it reaches Next.js (docs/architecture.md, section 2).
  // The new password page holds the reset token in its address: never sent to other sites (screen E5d).
  async headers() {
    return [{ source: '/nouveau-mot-de-passe', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] }];
  },
  // The back office opens on its first section, the products (screen E7).
  async redirects() {
    return [
      { source: '/back-office', destination: '/back-office/produits', permanent: false },
      // The reference lists open on the first one, the ingredients (US-18).
      { source: '/back-office/referentiels', destination: '/back-office/referentiels/ingredients', permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiInternalUrl}/api/:path*` }];
  },
};

export default nextConfig;
