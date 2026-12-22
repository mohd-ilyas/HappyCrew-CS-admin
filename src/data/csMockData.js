// ============================================================================
// DATA CONTRACTS, ENUMS & CONSTANTS — Happy Ride | Portal (Customer Support)
// ============================================================================

export const NAV_ITEMS = [
  { id: 'overview', num: '00', label: 'Overview' },
  { id: 'ticket-tracker', num: '01', label: 'Ticket Tracker' },
  { id: 'ticket-history', num: '02', label: 'Ticket History' },
  { id: 'kyc-tracker', num: '03', label: 'KYC Tracker' },
  { id: 'kyc-history', num: '04', label: 'KYC History' },
  { id: 'blocked-at-kyc', num: '05', label: 'BLOCKED [At KYC]' },
  { id: 'user-data', num: '06', label: 'User Data' },
  { id: 'crew-data', num: '07', label: 'Crew Data' },
  { id: 'travels', num: '08', label: 'Travels' },
  { id: 'announcements', num: '09', label: 'Announcements' },
  { id: 'help', num: '10', label: 'Help' },
];

export const TICKET_SOURCE_ENUM = ['CREW', 'TRAVELS', 'USER'];
export const TICKET_STATUS_ENUM = ['OPEN', 'CLOSED'];
export const KYC_STATUS_ENUM = ['PENDING', 'APPROVED', 'REJECTED', 'BLOCKED'];
export const ACCOUNT_STATUS_ENUM = ['ACTIVE', 'BLOCKED'];
export const BUSINESS_TYPE_ENUM = ['LLP', 'SOLE', 'PVT'];

export const SESSION_STORAGE_KEY = 'happy_ride_cs_session';
