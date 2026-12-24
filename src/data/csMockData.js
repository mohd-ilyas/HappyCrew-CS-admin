// ============================================================================
// DATA CONTRACTS, ENUMS & CONSTANTS — Happy Ride | Portal (Customer Support)
// ============================================================================

export const NAV_ITEMS = [
  { id: 'overview', num: '00', label: 'Overview' },
  { id: 'ticket-tracker', num: '01', label: 'Ticket Tracker' },
  { id: 'ticket-history', num: '02', label: 'Ticket History' },
  { id: 'kyc-tracker', num: '03', label: 'KYC Tracker' },
  { id: 'kyc-history', num: '04', label: 'KYC History' },
  { id: 'user-data', num: '05', label: 'User Data' },
  { id: 'crew-data', num: '06', label: 'Crew Data' },
  { id: 'travels', num: '07', label: 'Travels' },
  { id: 'announcements', num: '08', label: 'Announcements' },
  { id: 'help', num: '09', label: 'Help' },
  { id: 'deleted-vehicles', num: '10', label: 'Deleted Vehicles' },
];

export const TICKET_SOURCE_ENUM = ['CREW', 'TRAVELS', 'USER'];
export const TICKET_STATUS_ENUM = ['OPEN', 'CLOSED'];
export const KYC_STATUS_ENUM = ['PENDING', 'APPROVED', 'REJECTED', 'BLOCKED'];
export const ACCOUNT_STATUS_ENUM = ['ACTIVE', 'BLOCKED'];
export const BUSINESS_TYPE_ENUM = ['LLP', 'SOLE', 'PVT'];

export const SESSION_STORAGE_KEY = 'happy_ride_cs_session';
