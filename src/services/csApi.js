// src/services/csApi.js
import { SESSION_STORAGE_KEY } from '../data/csMockData';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const SESSION_EXPIRED_EVENT = 'admin-session-expired';

function getAuthHeader() {
  try {
    const token = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY))?.token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Non-JSON response (${res.status}) from ${path}`);
  }

  const data = await res.json();
  if (res.status === 401 && path !== '/api/auth/login') {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

// ============================================================================
// 0. DIRECT DRIVER DATA (Prisma DriverProfile + KYC + Bank + Vehicles + Docs)
// ============================================================================
export async function getDrivers(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const data = await apiRequest(`/api/drivers${qs ? `?${qs}` : ''}`);
  return data.drivers || [];
}

export async function getDriverById(idOrCrewId) {
  const data = await apiRequest(`/api/drivers/${encodeURIComponent(idOrCrewId)}`);
  return data.driver;
}

// ============================================================================
// 0B. AUTH & MASTER ADMIN — MANAGE ADMINS
// ============================================================================
export async function loginAdmin({ username, password, role }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password, role }),
  });
  return data.user;
}

export async function getCsAdmins() {
  const data = await apiRequest('/api/master/admins');
  return data.admins || [];
}

export async function createCsAdmin(payload) {
  const data = await apiRequest('/api/master/admins', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.admin;
}

export async function toggleCsAdminStatus(id) {
  const data = await apiRequest('/api/master/admins', {
    method: 'PATCH',
    body: JSON.stringify({ id }),
  });
  return data.admin;
}

export async function getCsAdminPassword(id) {
  const data = await apiRequest(`/api/master/admins?scope=password&id=${encodeURIComponent(id)}`);
  return data.password;
}

export async function changeCsAdminPassword(id, password) {
  await apiRequest('/api/master/admins', {
    method: 'PATCH',
    body: JSON.stringify({ id, password }),
  });
}

export async function getAdminLogs({ admin = '', crew = '' } = {}) {
  const qs = new URLSearchParams({ scope: 'logs', admin, crew }).toString();
  const data = await apiRequest(`/api/master/admins?${qs}`);
  return data.logs || [];
}

export async function deleteCsAdmin(id) {
  const data = await apiRequest(`/api/master/admins?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return data;
}

// ============================================================================
// 1. TICKETS (01 Ticket Tracker & 02 Ticket History)
// ============================================================================
export async function getTickets() {
  try {
    const data = await apiRequest('/api/cs/tickets');
    return data.tickets || [];
  } catch {
    return [];
  }
}

export async function replyTicket(ticketId, text, sender = 'SUPPORT') {
  const data = await apiRequest(`/api/cs/tickets/${encodeURIComponent(ticketId)}/reply`, {
    method: 'POST',
    body: JSON.stringify({ text, sender }),
  });
  return data.ticket;
}

export async function closeTicket(ticketId) {
  const data = await apiRequest(`/api/cs/tickets/${encodeURIComponent(ticketId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'CLOSED' }),
  });
  return data.ticket;
}

export async function updateTicketStatus(id, status) {
  const data = await apiRequest(`/api/cs/tickets/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return data.ticket;
}

// ============================================================================
// 2. KYC (03 KYC Tracker & 04 KYC History) — keyed by crewId
// ============================================================================
export async function getKycQueue() {
  const data = await apiRequest('/api/cs/kyc');
  return data.records || [];
}

export async function getKycHistory() {
  const data = await apiRequest('/api/cs/kyc?scope=history');
  return data.records || [];
}

export async function getFullKycRecordByCrewId(crewId) {
  const data = await apiRequest(`/api/cs/kyc/${encodeURIComponent(crewId)}`);
  return data.record;
}

export async function fetchPersonalKycByCrewId(crewId) {
  const data = await apiRequest(`/api/cs/kyc/${encodeURIComponent(crewId)}`);
  return { ...data.record, ...(data.record.personalKyc || {}), personalStatus: data.record.personalStatus };
}

export async function fetchBankKycByCrewId(crewId) {
  const data = await apiRequest(`/api/cs/kyc/${encodeURIComponent(crewId)}`);
  return { ...data.record, ...(data.record.bankKyc || {}), bankStatus: data.record.bankStatus };
}

export async function fetchVehicleKycByCrewId(crewId) {
  const data = await apiRequest(`/api/cs/kyc/${encodeURIComponent(crewId)}`);
  return { ...data.record, ...(data.record.vehicleKyc || {}), vehicleStatus: data.record.vehicleStatus };
}

export async function updateKycStatusByCrewId(
  crewId,
  { section, status, reason = '', reviewedBy = 'CS_ADMIN', vehicleId }
) {
  const data = await apiRequest(`/api/cs/kyc/${encodeURIComponent(crewId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ section, status, reason, reviewedBy, vehicleId }),
  });
  return data.record;
}

export async function submitKycDecision(
  id,
  { status, rejectionReason = '', reviewedBy = 'CS_ADMIN' }
) {
  const data = await apiRequest(`/api/cs/kyc/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reason: rejectionReason, reviewedBy }),
  });
  return data.record;
}

// ============================================================================
// 3. CREW (06 Crew Data)
// ============================================================================
export async function getCrew() {
  const data = await apiRequest('/api/cs/crew');
  return data.crew || [];
}

export async function toggleCrewStatus(crewId, payload = {}) {
  const data = await apiRequest(`/api/cs/crew/${encodeURIComponent(crewId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data.crew;
}

export async function fetchVehiclesByCrewId(crewId) {
  const data = await apiRequest(`/api/cs/crew/${encodeURIComponent(crewId)}/vehicles`);
  return data.vehicles || [];
}

export async function updateCrewVehicleStatus(crewId, vehicleId, { status, reason = '' }) {
  const data = await apiRequest(`/api/cs/crew/${encodeURIComponent(crewId)}/vehicles`, {
    method: 'PATCH',
    body: JSON.stringify({ vehicleId, status, reason }),
  });
  return data.vehicle;
}

// ============================================================================
// 4. TRAVELS (07 Travels)
// ============================================================================
export async function getTravels() {
  try {
    const data = await apiRequest('/api/cs/travels');
    return data.travels || [];
  } catch {
    return [];
  }
}

export async function createTravel(payload) {
  const data = await apiRequest('/api/cs/travels', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.travel;
}

export async function toggleTravelStatus(travelId) {
  const data = await apiRequest(`/api/cs/travels/${encodeURIComponent(travelId)}/status`, {
    method: 'PATCH',
  });
  return data.travel;
}

export async function reviewTravelPackage(travelId, packageId, status, rejectionReason = '') {
  const data = await apiRequest(
    `/api/cs/travels/${encodeURIComponent(travelId)}/packages/${encodeURIComponent(packageId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, rejectionReason }),
    }
  );
  return data.package;
}

export async function reviewTravelKyc(travelId, status, rejectionReason = '') {
  const data = await apiRequest(`/api/cs/travels/${encodeURIComponent(travelId)}/kyc`, {
    method: 'PATCH',
    body: JSON.stringify({ status, rejectionReason }),
  });
  return data.kyc;
}

// ============================================================================
// 5. DELETED RECORDS (10 Deleted Accounts & Deleted Vehicles)
// ============================================================================
export async function getDeletedRecords() {
  try {
    const data = await apiRequest('/api/cs/deleted-vehicles');
    return {
      vehicles: data.records || [],
      accounts: data.deletedAccounts || [],
    };
  } catch {
    return { vehicles: [], accounts: [] };
  }
}

export async function getDeletedVehicles() {
  const { vehicles } = await getDeletedRecords();
  return vehicles;
}
