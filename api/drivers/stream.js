import prisma from '../_lib/prisma.js';
import { setCors } from '../_lib/cors.js';
import { DRIVER_FULL_INCLUDE } from '../_lib/driverLookup.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  let closed = false;
  req.on('close', () => {
    closed = true;
  });

  const sendEvent = (event, payload) => {
    if (closed) return;
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const drivers = await prisma.driverProfile.findMany({
      include: DRIVER_FULL_INCLUDE,
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });

    sendEvent('snapshot', {
      ok: true,
      count: drivers.length,
      timestamp: new Date().toISOString(),
      drivers,
    });
  } catch (err) {
    sendEvent('error', { ok: false, error: err.message });
  }

  // Keep stream alive briefly within serverless window; client EventSource auto-reconnects
  const interval = setInterval(async () => {
    if (closed) {
      clearInterval(interval);
      return;
    }
    try {
      const latest = await prisma.driverProfile.findFirst({
        orderBy: { updatedAt: 'desc' },
        select: { id: true, updatedAt: true },
      });
      sendEvent('heartbeat', {
        timestamp: new Date().toISOString(),
        latestUpdatedAt: latest?.updatedAt || null,
      });
    } catch {
      // ignore transient heartbeat errors
    }
  }, 5000);

  setTimeout(() => {
    clearInterval(interval);
    if (!closed) res.end();
  }, 25000);
}
