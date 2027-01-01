import prisma from './prisma.js';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_TIMEOUT_MS = 8000;
const EXPO_TOKEN_REGEX = /^(?:ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;

export async function sendPushNotificationToDriver(driverId, { title, body, data = {} }) {
  if (!driverId || !title || !body) return { sentCount: 0 };

  try {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT token
       FROM public.driver_push_tokens
       WHERE driver_id = $1::uuid AND active = true`,
      String(driverId)
    );

    const tokens = Array.from(
      new Set(
        (rows || [])
          .map((r) => (r?.token ? String(r.token).trim() : ''))
          .filter((t) => EXPO_TOKEN_REGEX.test(t))
      )
    );
    if (tokens.length === 0) return { sentCount: 0 };

    let sentCount = 0;
    const toDeactivate = [];

    for (let i = 0; i < tokens.length; i += 100) {
      const chunk = tokens.slice(i, i + 100);
      const messages = chunk.map((token) => ({
        to: token,
        sound: 'default',
        title,
        body,
        data,
        channelId: 'default',
        priority: 'high',
      }));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), EXPO_PUSH_TIMEOUT_MS);
      try {
        const res = await fetch(EXPO_PUSH_ENDPOINT, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-Encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(messages),
          signal: controller.signal,
        });
        if (!res.ok) continue;

        const payload = await res.json().catch(() => null);
        if (Array.isArray(payload?.data)) {
          payload.data.forEach((ticket, idx) => {
            if (ticket?.status === 'ok') {
              sentCount += 1;
            } else if (ticket?.details?.error === 'DeviceNotRegistered' && chunk[idx]) {
              toDeactivate.push(chunk[idx]);
            }
          });
        } else {
          sentCount += chunk.length;
        }
      } catch {
        // Non-fatal
      } finally {
        clearTimeout(timer);
      }
    }

    for (const staleToken of toDeactivate) {
      await prisma
        .$executeRawUnsafe(
          `UPDATE public.driver_push_tokens SET active = false, updated_at = NOW() WHERE token = $1`,
          staleToken
        )
        .catch(() => {});
    }

    return { sentCount };
  } catch {
    // Non-fatal (also safely handles DB environments before push migration is applied)
    return { sentCount: 0 };
  }
}
