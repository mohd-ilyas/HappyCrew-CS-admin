// src/services/csApi.js
import {
  INITIAL_KYC_QUEUE,
  INITIAL_TICKETS,
  INITIAL_CREW,
  INITIAL_TRAVELS,
  INITIAL_CREW_VEHICLES,
} from '../data/csMockData';

const delay = (ms = 150) => new Promise((res) => setTimeout(res, ms));

// In-memory mock stores (backend team replaces these with DB/REST calls)
let mockKycStore = [...INITIAL_KYC_QUEUE];
let mockTicketStore = [...INITIAL_TICKETS];
let mockCrewStore = [...INITIAL_CREW];
let mockTravelsStore = [...INITIAL_TRAVELS];
let mockCrewVehiclesStore = JSON.parse(JSON.stringify(INITIAL_CREW_VEHICLES));

// ============================================================================
// 1. TICKETS (01 Ticket Tracker & 02 Ticket History)
// ============================================================================
export async function getTickets() {
  await delay();
  return [...mockTicketStore];
}

export async function replyTicket(ticketId, text, sender = 'SUPPORT') {
  await delay();
  const ticket = mockTicketStore.find((t) => t.id === ticketId || t.ticketId === ticketId);
  if (!ticket) throw new Error('Ticket not found');
  const message = {
    sender,
    text,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  ticket.messages = [...(ticket.messages || []), message];
  return { ...ticket };
}

export async function closeTicket(ticketId) {
  await delay();
  const ticket = mockTicketStore.find((t) => t.id === ticketId || t.ticketId === ticketId);
  if (!ticket) throw new Error('Ticket not found');
  ticket.status = 'CLOSED';
  return { ...ticket };
}

export async function updateTicketStatus(id, status) {
  await delay();
  const ticket = mockTicketStore.find((t) => t.id === id);
  if (!ticket) throw new Error('Ticket not found');
  ticket.status = status;
  return { ...ticket };
}

// ============================================================================
// 2. KYC (03 KYC Tracker & 04 KYC History) — keyed by crewId
// ============================================================================
export async function getKycQueue() {
  await delay();
  return mockKycStore.filter(
    (item) =>
      item.status === 'PENDING' ||
      item.personalStatus === 'PENDING' ||
      item.bankStatus === 'PENDING' ||
      item.vehicleStatus === 'PENDING'
  );
}

export async function getKycHistory() {
  await delay();
  return mockKycStore.filter(
    (item) =>
      (item.status && item.status !== 'PENDING') ||
      (item.personalStatus &&
        item.personalStatus !== 'PENDING' &&
        item.bankStatus !== 'PENDING' &&
        item.vehicleStatus !== 'PENDING')
  );
}

export async function fetchPersonalKycByCrewId(crewId) {
  await delay();
  const record = mockKycStore.find((r) => r.crewId === crewId);
  if (!record) throw new Error(`Personal KYC not found for ${crewId}`);
  return { ...record.personalKyc, personalStatus: record.personalStatus };
}

export async function fetchBankKycByCrewId(crewId) {
  await delay();
  const record = mockKycStore.find((r) => r.crewId === crewId);
  if (!record) throw new Error(`Bank KYC not found for ${crewId}`);
  return { ...record.bankKyc, bankStatus: record.bankStatus };
}

export async function fetchVehicleKycByCrewId(crewId) {
  await delay();
  const record = mockKycStore.find((r) => r.crewId === crewId);
  if (!record) throw new Error(`Vehicle KYC not found for ${crewId}`);
  return { ...record.vehicleKyc, vehicleStatus: record.vehicleStatus };
}

export async function updateKycStatusByCrewId(
  crewId,
  { section, status, reason = '', reviewedBy = 'CS_ADMIN' }
) {
  await delay();
  const record = mockKycStore.find((r) => r.crewId === crewId);
  if (!record) throw new Error(`KYC record not found for ${crewId}`);

  if (section === 'personal') record.personalStatus = status;
  if (section === 'bank') record.bankStatus = status;
  if (section === 'vehicle') record.vehicleStatus = status;

  record.rejectionReasons = {
    ...(record.rejectionReasons || {}),
    [section]: status === 'REJECTED' ? reason : '',
  };
  record.reviewedBy = reviewedBy;
  record.reviewedAt = new Date().toISOString();

  return { ...record };
}

export async function submitKycDecision(
  id,
  { status, rejectionReason = '', reviewedBy = 'CS_ADMIN' }
) {
  await delay();
  const updated = mockKycStore.find((item) => item.id === id || item.crewId === id);
  if (!updated) throw new Error('KYC record not found');

  Object.assign(updated, {
    status,
    rejectionReason,
    reviewedBy,
    reviewedAt: new Date().toISOString(),
  });

  return { ...updated };
}

// ============================================================================
// 3. CREW (06 Crew Data)
// ============================================================================
export async function getCrew() {
  await delay();
  return [...mockCrewStore];
}

export async function toggleCrewStatus(crewId) {
  await delay();
  const crew = mockCrewStore.find((c) => c.crewId === crewId);
  if (!crew) throw new Error('Crew member not found');
  crew.status = crew.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
  return { ...crew };
}

export async function fetchVehiclesByCrewId(crewId) {
  await delay();
  return [...(mockCrewVehiclesStore[crewId] || [])];
}

export async function updateCrewVehicleStatus(crewId, vehicleId, { status, reason = '' }) {
  await delay();
  const list = mockCrewVehiclesStore[crewId] || [];
  const vehicle = list.find((v) => v.vehicleId === vehicleId);
  if (!vehicle) throw new Error('Vehicle not found');
  vehicle.status = status; // 'APPROVED' | 'REJECTED' | 'BLOCKED'
  vehicle.reason = reason;
  return { ...vehicle };
}

// ============================================================================
// 4. TRAVELS (07 Travels)
// ============================================================================
export async function getTravels() {
  await delay();
  return [...mockTravelsStore];
}

export async function createTravel(payload) {
  await delay();
  const nextNum = String(mockTravelsStore.length + 1).padStart(4, '0');
  const newRecord = {
    travelId: `TRV${nextNum}`,
    joinedOn: new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    travelName: (payload.travelName || '').toUpperCase(),
    cityTown: (payload.cityTown || '—').toUpperCase(),
    email: payload.email || '—',
    mobileNumber: payload.mobileNumber || '',
    managerName: (payload.managerName || '—').toUpperCase(),
    managerMobile: payload.managerMobile || '—',
    username: payload.username || `trv_${nextNum}`,
    businessType: payload.businessType || 'PVT',
    incorporationCert: 'PENDING UPLOAD',
    businessPan: 'PENDING UPLOAD',
    gstinNumber: 'PENDING UPLOAD',
    gstCert: 'PENDING UPLOAD',
    services: ['INTERCITY 4W'],
    status: 'ACTIVE',
  };
  mockTravelsStore = [newRecord, ...mockTravelsStore];
  return newRecord;
}

export async function toggleTravelStatus(travelId) {
  await delay();
  const travel = mockTravelsStore.find((t) => t.travelId === travelId);
  if (!travel) throw new Error('Travel agency not found');
  travel.status = travel.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
  return { ...travel };
}
