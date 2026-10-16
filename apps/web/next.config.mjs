import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@verificador/core', '@verificador/banks', '@verificador/db'],
  experimental: {
    outputFileTracingRoot: path.join(__dirname, '../../'),
    outputFileTracingIncludes: {
      '/api/**/*': ['../../node_modules/.pnpm/@prisma+client*/node_modules/.prisma/client/**/*'],
      '/*': ['../../node_modules/.pnpm/@prisma+client*/node_modules/.prisma/client/**/*'],
    },
  },
};

export default nextConfig;
