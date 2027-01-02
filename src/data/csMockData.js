// ============================================================================
// DATA CONTRACTS, ENUMS & CONSTANTS — Happy Ride | Portal (Master & CS Admin)
// ============================================================================

export const CS_ADMIN_NAV_ITEMS = [
  { id: 'overview', num: '00', label: 'Overview' },
  { id: 'ticket-tracker', num: '01', label: 'Ticket Tracker' },
  { id: 'ticket-history', num: '02', label: 'Ticket History' },
  { id: 'kyc-tracker', num: '03', label: 'KYC Tracker' },
  { id: 'kyc-history', num: '04', label: 'KYC History' },
  { id: 'crew-data', num: '05', label: 'Crew Data' },
  { id: 'user-data', num: '06', label: 'User Data' },
  { id: 'track-ride', num: '07', label: 'Track Ride' },
  { id: 'deleted-vehicles', num: '08', label: 'Deleted' },
];

export const MASTER_ADMIN_NAV_ITEMS = [
  { id: 'overview', num: '00', label: 'Overview' },
  { id: 'maps-services', num: '01', label: "Map's Along Services" },
  { id: 'wallet', num: '02', label: 'Wallet' },
  { id: 'ride-history', num: '03', label: 'Ride History' },
  { id: 'user-data', num: '04', label: 'User Data' },
  { id: 'crew-data', num: '05', label: 'Crew Data' },
  { id: 'travels', num: '06', label: 'Travels' },
  { id: 'manage-admins', num: '07', label: 'Manage Admins' },
  { id: 'admin-logs', num: '08', label: 'Admin Logs' },
  { id: 'track-ride', num: '09', label: 'Track Ride' },
  { id: 'announcements', num: '10', label: 'Announcements' },
];

export const NAV_ITEMS = CS_ADMIN_NAV_ITEMS;

export const TICKET_SOURCE_ENUM = ['CREW', 'TRAVELS', 'USER'];
export const TICKET_STATUS_ENUM = ['OPEN', 'CLOSED'];
export const KYC_STATUS_ENUM = ['PENDING', 'APPROVED', 'REJECTED', 'BLOCKED'];
export const ACCOUNT_STATUS_ENUM = ['ACTIVE', 'BLOCKED'];
export const BUSINESS_TYPE_ENUM = ['LLP', 'SOLE', 'PVT'];

export const SESSION_STORAGE_KEY = 'happy_ride_cs_session';
