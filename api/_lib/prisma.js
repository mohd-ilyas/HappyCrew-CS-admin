import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

// Vercel runs many copies of this API at once. Without a cap, each copy opens several
// connections and together they exhaust the database's shared limit (200).
function getDatasourceOptions() {
  const url = process.env.DATABASE_URL;
  if (!process.env.VERCEL || !url || url.includes('connection_limit=')) return {};
  const separator = url.includes('?') ? '&' : '?';
  return { datasourceUrl: `${url}${separator}connection_limit=1&pool_timeout=20` };
}

export const prisma =
  globalForPrisma.__prisma ||
  new PrismaClient({
    ...getDatasourceOptions(),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__prisma = prisma;
}

// Runs table setup once per server, shared by requests that arrive at the same time
export function runOnce(setup) {
  let pending = null;
  return () => {
    pending ??= setup().catch((err) => {
      pending = null;
      throw err;
    });
    return pending;
  };
}

export default prisma;
