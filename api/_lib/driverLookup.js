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
