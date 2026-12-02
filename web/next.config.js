import path from 'node:path';

// API address used by the server (server-side rendering) and by the development proxy below.
const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Do not advertise the framework in the response headers.
  poweredByHeader: false,
  // `next dev` would otherwise write an AGENTS.md file (instructions for AI coding assistants) in the project.
  agentRules: false,
  sassOptions: {
    // Lets style modules write `@use 'breakpoints'` instead of a relative path.
    loadPaths: [path.join(import.meta.dirname, 'src/styles')],
  },
  // Same origin for the browser: /api/* is forwarded to the API. In production the reverse proxy
  // sends /api/* to the API before it reaches Next.js (docs/architecture.md, section 2).
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiInternalUrl}/api/:path*` }];
  },
};

export default nextConfig;
