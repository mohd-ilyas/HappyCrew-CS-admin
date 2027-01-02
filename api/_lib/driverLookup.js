import prisma from './prisma.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const DRIVER_FULL_INCLUDE = {
  kyc: true,
  bank: true,
  vehicles: {
    orderBy: [{ vehicleNumber: 'asc' }, { createdAt: 'asc' }],
  },
  documents: {
    orderBy: { createdAt: 'asc' },
  },
};

export async function findDriverByIdOrCrewId(key) {
  if (!key) return null;
  if (UUID_REGEX.test(key)) {
    const byId = await prisma.driverProfile.findUnique({
      where: { id: key },
      include: DRIVER_FULL_INCLUDE,
    });
    if (byId) return byId;
  }

  return prisma.driverProfile.findUnique({
    where: { crewId: key },
    include: DRIVER_FULL_INCLUDE,
  });
}

// Returns (driver) => { referredBy, referredPersonStatus } for a list of drivers.
// Referral codes can be a crew ID, username or 10-digit mobile (same rule as app sign-up).
export async function buildReferralLookup(drivers, reviewsMap) {
  const byKey = new Map();
  if (drivers.some((d) => d.referralCode?.trim())) {
    const candidates = await prisma.driverProfile.findMany({
      select: { id: true, crewId: true, fullName: true, username: true, mobile: true },
    });
    for (const c of candidates) {
      for (const key of [c.mobile, c.username, c.crewId]) {
        if (key) byKey.set(key.trim().toLowerCase(), c);
      }
    }
  }

  return (driver) => {
    const code = (driver.referralCode || '').trim();
    const digits = code.replace(/\D/g, '');
    const referrer =
      byKey.get(code.toLowerCase()) || (digits.length === 10 ? byKey.get(digits) : null);
    if (!referrer || referrer.id === driver.id) {
      return { referredBy: code, referredPersonStatus: '' };
    }
    const details = reviewsMap[referrer.id]?.rejectionDetails || {};
    return {
      referredBy: `${referrer.crewId || referrer.id} (${(referrer.fullName || '').toUpperCase()})`,
      referredPersonStatus: details.accountDeleted
        ? 'DELETED'
        : details.blocked
          ? 'BLOCKED'
          : 'ACTIVE',
    };
  };
}
