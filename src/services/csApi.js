import {
  INITIAL_CREW,
  INITIAL_KYC_QUEUE,
  INITIAL_TICKETS,
  INITIAL_TRAVELS,
} from '../data/csMockData';

// Simulated network latency — swap implementation with fetch() or Supabase client
const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

let mockTicketStore = INITIAL_TICKETS.map((t) => ({
  ...t,
  messages: [...t.messages],
}));

let mockKycStore = INITIAL_KYC_QUEUE.map((k) => ({
  ...k,
  personalKyc: { ...k.personalKyc },
  vehicleKyc: { ...k.vehicleKyc },
}));

let mockCrewStore = INITIAL_CREW.map((c) => ({ ...c }));

let mockTravelsStore = INITIAL_TRAVELS.map((tr) => ({
  ...tr,
  services: [...tr.services],
}));

function formatNow() {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatTimeNow() {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// ============================================================================
// TICKETS API
// ============================================================================

/** GET /api/cs/tickets */
export async function getTickets() {
  await delay();
  return mockTicketStore.map((t) => ({ ...t, messages: [...t.messages] }));
}

/** POST /api/cs/tickets/:id/reply */
export async function replyTicket(id, text, sender = 'SUPPORT') {
  await delay();
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Reply message cannot be empty');

  const ticket = mockTicketStore.find((t) => t.id === id);
  if (!ticket) throw new Error('Ticket not found');

  const message = {
    sender,
    text: trimmed,
    time: formatTimeNow(),
  };

  ticket.messages = [...ticket.messages, message];
  return { ...ticket, messages: [...ticket.messages] };
}

/** PATCH /api/cs/tickets/:id/close */
export async function closeTicket(id) {
  await delay();
  const ticket = mockTicketStore.find((t) => t.id === id);
  if (!ticket) throw new Error('Ticket not found');

  ticket.status = 'CLOSED';
  ticket.closedAt = formatNow();
  return { ...ticket, messages: [...ticket.messages] };
}

// ============================================================================
// KYC API
// ============================================================================

/** GET /api/cs/kyc */
export async function getKycQueue() {
  await delay();
  return mockKycStore.map((k) => ({
    ...k,
    personalKyc: { ...k.personalKyc },
    vehicleKyc: { ...k.vehicleKyc },
  }));
}

/** PATCH /api/cs/kyc/:id/decision */
export async function submitKycDecision(
  id,
  { status, reason = '', reviewedBy = 'CS ADMIN' }
) {
  await delay();
  const record = mockKycStore.find((item) => item.id === id);
  if (!record) throw new Error('KYC record not found');

  if ((status === 'REJECTED' || status === 'BLOCKED') && !reason.trim()) {
    throw new Error('Audit log reason is required for Reject/Block decisions');
  }

  Object.assign(record, {
    status, // 'APPROVED' | 'REJECTED' | 'BLOCKED'
    reason: reason.trim() || 'Approved after document verification.',
    reviewedBy,
    reviewedAt: formatNow(),
  });

  return {
    ...record,
    personalKyc: { ...record.personalKyc },
    vehicleKyc: { ...record.vehicleKyc },
  };
}

// ============================================================================
// CREW DATA API
// ============================================================================

/** GET /api/cs/crew */
export async function getCrew() {
  await delay();
  return mockCrewStore.map((c) => ({ ...c }));
}

/** PATCH /api/cs/crew/:crewId/status */
export async function toggleCrewStatus(crewId) {
  await delay();
  const crew = mockCrewStore.find((c) => c.crewId === crewId);
  if (!crew) throw new Error('Crew record not found');

  crew.status = crew.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
  return { ...crew };
}

// ============================================================================
// TRAVELS API
// ============================================================================

/** GET /api/cs/travels */
export async function getTravels() {
  await delay();
  return mockTravelsStore.map((tr) => ({ ...tr, services: [...tr.services] }));
}

/** POST /api/cs/travels */
export async function createTravel(payload) {
  await delay();
  const travelName = (payload.travelName || '').trim().toUpperCase();
  const mobileNumber = (payload.mobileNumber || '').trim();

  if (!travelName || !mobileNumber) {
    throw new Error('Travels Name and Mobile Number are required');
  }

  const nextNum = String(mockTravelsStore.length + 1).padStart(4, '0');
  const created = {
    travelId: `TRV${nextNum}`,
    joinedOn: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    travelName,
    mobileNumber,
    managerName: (payload.managerName || '').trim().toUpperCase() || '—',
    managerMobile: (payload.managerMobile || '').trim() || '—',
    username: (payload.username || '').trim() || `trv_${nextNum}`,
    businessType: 'PVT',
    incorporationCert: 'PENDING UPLOAD',
    businessPan: 'PENDING UPLOAD',
    gstinNumber: 'PENDING UPLOAD',
    gstCert: 'PENDING UPLOAD',
    services: ['INTERCITY 4W'],
    status: 'ACTIVE',
  };

  mockTravelsStore = [created, ...mockTravelsStore];
  return { ...created, services: [...created.services] };
}

/** PATCH /api/cs/travels/:travelId/status */
export async function toggleTravelStatus(travelId) {
  await delay();
  const travel = mockTravelsStore.find((tr) => tr.travelId === travelId);
  if (!travel) throw new Error('Travel agency not found');

  travel.status = travel.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
  return { ...travel, services: [...travel.services] };
}
