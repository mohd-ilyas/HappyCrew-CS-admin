import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';

let travelTablesEnsured = false;
async function ensureTravelTables() {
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
      incorporation_cert TEXT,
      business_pan TEXT,
      gstin_number TEXT,
      gst_cert TEXT,
      services TEXT[] NOT NULL DEFAULT ARRAY['INTERCITY 4W']::TEXT[],
      status "TravelStatus" NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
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

function formatTravel(t) {
  return {
    id: t.id,
    travelId: t.travelId,
    joinedOn: new Date(t.createdAt).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    travelName: (t.travelName || '').toUpperCase(),
    cityTown: (t.cityTown || '—').toUpperCase(),
    email: t.email || '—',
    mobileNumber: t.mobileNumber || '',
    managerName: (t.managerName || '—').toUpperCase(),
    managerMobile: t.managerMobile || '—',
    username: t.username || '',
    businessType: t.businessType || 'PVT',
    incorporationCert: t.incorporationCert || 'PENDING UPLOAD',
    businessPan: t.businessPan || 'PENDING UPLOAD',
    gstinNumber: t.gstinNumber || 'PENDING UPLOAD',
    gstCert: t.gstCert || 'PENDING UPLOAD',
    services: Array.isArray(t.services) && t.services.length > 0 ? t.services : ['INTERCITY 4W'],
    packages: (t.packages || []).map((p, idx) => ({
      id: p.id,
      serial: p.serial || String(idx + 1).padStart(2, '0'),
      name: p.name,
      description: p.description || '',
      price: p.price,
      status: p.status || 'PENDING',
    })),
    status: t.status || 'ACTIVE',
  };
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  try {
    await ensureTravelTables();
    if (req.method === 'GET') {
      const rows = await prisma.travelPartner.findMany({
        include: { packages: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json({ ok: true, travels: rows.map(formatTravel) });
    }

    if (req.method === 'POST') {
      const {
        travelName,
        cityTown,
        mobileNumber,
        email,
        managerName,
        managerMobile,
        username,
        password,
        businessType,
        services,
      } = req.body || {};

      if (!String(travelName || '').trim() || !String(mobileNumber || '').trim()) {
        return sendError(res, 400, 'Travel Name and Mobile Number are required.');
      }

      const count = await prisma.travelPartner.count();
      const nextNum = String(count + 1).padStart(4, '0');
      const travelId = `TRV${nextNum}`;
      const cleanUsername = String(username || `trv_${nextNum}`).trim();

      const created = await prisma.travelPartner.create({
        data: {
          travelId,
          travelName: String(travelName).trim().toUpperCase(),
          cityTown: cityTown ? String(cityTown).trim().toUpperCase() : null,
          mobileNumber: String(mobileNumber).trim(),
          email: email ? String(email).trim() : null,
          managerName: managerName ? String(managerName).trim().toUpperCase() : null,
          managerMobile: managerMobile ? String(managerMobile).trim() : null,
          username: cleanUsername,
          passwordHash: password ? String(password) : null,
          businessType: businessType || 'PVT',
          services: Array.isArray(services) && services.length > 0 ? services : ['INTERCITY 4W'],
          status: 'ACTIVE',
        },
        include: { packages: true },
      });

      return res.status(201).json({ ok: true, travel: formatTravel(created) });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    return sendError(res, 500, 'Travels endpoint error', err.message);
  }
}
