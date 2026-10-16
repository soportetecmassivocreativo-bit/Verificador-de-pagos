import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@verificador/core', '@verificador/banks', '@verificador/db'],
  experimental: {
    outputFileTracingRoot: path.join(__dirname, '../../'),
    outputFileTracingIncludes: {
      '/api/**/*': ['../../packages/db/prisma/dev.db'],
      '/*': ['../../packages/db/prisma/dev.db'],
    },
  },
};

export default nextConfig;
