import prisma from './prisma.js';

let travelTablesEnsured = false;

export async function ensureTravelTables() {
  if (travelTablesEnsured) return;
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "TravelStatus" AS ENUM ('ACTIVE', 'BLOCKED');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS travel_partners (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      travel_id TEXT UNIQUE NOT NULL,
      travel_name TEXT NOT NULL,
      city_town TEXT,
      email TEXT,
      mobile_number TEXT NOT NULL,
      manager_name TEXT,
      manager_mobile TEXT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      business_type TEXT NOT NULL DEFAULT 'PVT',
      other_business_type TEXT,
      incorporation_cert TEXT,
      business_pan TEXT,
      gstin_number TEXT,
      gst_cert TEXT,
      travels_location TEXT,
      kyc_status TEXT NOT NULL DEFAULT 'pending',
      services TEXT[] NOT NULL DEFAULT ARRAY['INTERCITY 4W']::TEXT[],
      vehicle_pricing JSONB,
      status "TravelStatus" NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE travel_partners
      ADD COLUMN IF NOT EXISTS other_business_type TEXT,
      ADD COLUMN IF NOT EXISTS travels_location TEXT,
      ADD COLUMN IF NOT EXISTS kyc_status TEXT NOT NULL DEFAULT 'pending',
      ADD COLUMN IF NOT EXISTS vehicle_pricing JSONB
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS travel_packages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      travel_id UUID NOT NULL REFERENCES travel_partners(id) ON DELETE CASCADE,
      serial TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  travelTablesEnsured = true;
}

export function formatTravelProfile(partner) {
  return {
    id: partner.id,
    travelId: partner.travelId,
    travelsName: partner.travelName || '',
    city: partner.cityTown || '',
    location: partner.travelsLocation || partner.cityTown || '',
    joinedOn: new Date(partner.createdAt).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    rating: '0.0',
    ratingCount: 0,
    username: partner.username,
    mobileNumber: partner.mobileNumber,
    email: partner.email || '',
    managerName: partner.managerName || '',
    managerMobile: partner.managerMobile || '',
    services: Array.isArray(partner.services) ? partner.services : [],
    kycStatus: partner.kycStatus || 'pending',
    status: partner.status || 'ACTIVE',
  };
}
