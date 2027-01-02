import { PrismaClient } from '@prisma/travels-client';

function withTravelsSchema(rawUrl) {
  if (!rawUrl) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.set('schema', 'travels');
    return parsed.toString();
  } catch {
    const sep = rawUrl.includes('?') ? '&' : '?';
    return `${rawUrl}${sep}schema=travels`;
  }
}

const globalForTravelsPrisma = globalThis;

const travelsPrisma =
  globalForTravelsPrisma.__travelsPrisma ||
  new PrismaClient({
    datasources: {
      db: {
        url: withTravelsSchema(process.env.DATABASE_URL),
      },
    },
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForTravelsPrisma.__travelsPrisma = travelsPrisma;
}

export default travelsPrisma;
