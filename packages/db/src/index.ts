import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
import path from 'node:path';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

function getDatasourceUrl(): string | undefined {
  // En Vercel (serverless), el sistema de archivos es de solo lectura excepto /tmp
  if (process.env.VERCEL && (!process.env.DATABASE_URL || process.env.DATABASE_URL.startsWith('file:'))) {
    const tmpDbPath = '/tmp/dev.db';
    if (!fs.existsSync(tmpDbPath)) {
      const candidates = [
        path.resolve(process.cwd(), 'prisma/dev.db'),
        path.resolve(process.cwd(), '../../packages/db/prisma/dev.db'),
        path.resolve(process.cwd(), 'packages/db/prisma/dev.db'),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          fs.copyFileSync(candidate, tmpDbPath);
          break;
        }
      }
    }
    return `file:${tmpDbPath}`;
  }
  return process.env.DATABASE_URL;
}

const datasourceUrl = getDatasourceUrl();

export const prisma =
  globalThis.prismaGlobal ??
  new PrismaClient({
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

export * from '@prisma/client';
