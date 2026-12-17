// ============================================================================
// DATA CONTRACTS, ENUMS & MOCK RECORDS — Happy Ride | Portal (Customer Support)
// Ready for backend team review (Supabase / REST API alignment)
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
];

export const TICKET_SOURCE_ENUM = ['CREW', 'TRAVELS', 'USER'];
export const TICKET_STATUS_ENUM = ['OPEN', 'CLOSED'];
export const KYC_STATUS_ENUM = ['PENDING', 'APPROVED', 'REJECTED', 'BLOCKED'];
export const ACCOUNT_STATUS_ENUM = ['ACTIVE', 'BLOCKED'];
export const BUSINESS_TYPE_ENUM = ['LLP', 'SOLE', 'PVT'];

export const SESSION_STORAGE_KEY = 'happy_ride_cs_session';

// Crisp monochrome SVG data-URI generator for offline-safe document previews
function createDocPlaceholderSvg(title, subtitle) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340">
    <rect width="600" height="340" fill="#ffffff" stroke="#000000" stroke-width="4"/>
    <rect x="0" y="0" width="600" height="44" fill="#000000"/>
    <text x="20" y="28" font-family="monospace" font-size="16" font-weight="bold" fill="#ffffff">${title}</text>
    <rect x="24" y="72" width="120" height="140" fill="#f5f5f5" stroke="#000000" stroke-width="2"/>
    <line x1="24" y1="72" x2="144" y2="212" stroke="#000000" stroke-width="1"/>
    <line x1="144" y1="72" x2="24" y2="212" stroke="#000000" stroke-width="1"/>
    <rect x="168" y="80" width="390" height="18" fill="#000000"/>
    <rect x="168" y="116" width="300" height="12" fill="#d4d4d4"/>
    <rect x="168" y="142" width="340" height="12" fill="#d4d4d4"/>
    <rect x="168" y="168" width="240" height="12" fill="#d4d4d4"/>
    <text x="24" y="275" font-family="monospace" font-size="14" font-weight="bold" fill="#000000">${subtitle}</text>
    <text x="24" y="305" font-family="monospace" font-size="11" fill="#525252">HAPPY RIDE PORTAL // DOCUMENT PREVIEW PLACEHOLDER</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INITIAL_TICKETS = [
  {
    id: 'tkt-001',
    ticketId: 'TKT0001',
    openedOn: '17 Dec 2026, 09:40 AM',
    ticketBy: 'CREW',
    raisedByName: 'PRANAY SWAROOP (HC00000001)',
    subject: 'Fare mismatch on Vijayawada-Guntur route',
    status: 'OPEN',
    closedAt: null,
    messages: [
      {
        sender: 'CREW',
        text: 'Trip ended at Benz Circle but fare showed base charge only.',
        time: '09:40 AM',
      },
      {
        sender: 'SUPPORT',
        text: 'Checking GPS log and distance calculation now.',
        time: '09:44 AM',
      },
    ],
  },
  {
    id: 'tkt-002',
    ticketId: 'TKT0002',
    openedOn: '17 Dec 2026, 10:15 AM',
    ticketBy: 'TRAVELS',
    raisedByName: 'SRI BALAJI TRAVELS (TRV0001)',
    subject: 'Need to update GST certificate document',
    status: 'OPEN',
    closedAt: null,
    messages: [
      {
        sender: 'TRAVELS',
        text: 'Uploaded renewed GST file, please verify.',
        time: '10:15 AM',
      },
    ],
  },
  {
    id: 'tkt-003',
    ticketId: 'TKT0003',
    openedOn: '17 Dec 2026, 11:02 AM',
    ticketBy: 'USER',
    raisedByName: 'ANANYA RAO (USR1042)',
    subject: 'Left umbrella inside 3W Auto',
    status: 'OPEN',
    closedAt: null,
    messages: [
      {
        sender: 'USER',
        text: 'Forgot my black umbrella during the 10:30 AM ride.',
        time: '11:02 AM',
      },
    ],
  },
  {
    id: 'tkt-000',
    ticketId: 'TKT0000',
    openedOn: '16 Dec 2026, 04:20 PM',
    ticketBy: 'CREW',
    raisedByName: 'LAKSHMI NARAYANA (HC00000003)',
    subject: 'Payout bank verification delay',
    status: 'CLOSED',
    closedAt: '16 Dec 2026, 05:05 PM',
    messages: [
      {
        sender: 'CREW',
        text: 'Penny drop verification completed, waiting for payout unlock.',
        time: '04:20 PM',
      },
      {
        sender: 'SUPPORT',
        text: 'Account verified and settlement cycle resumed.',
        time: '05:05 PM',
      },
    ],
  },
];

export const INITIAL_KYC_QUEUE = [
  {
    id: 'kyc-001',
    kycId: 'KYC000000001',
    crewId: 'HC00000001',
    fullName: 'PRANAY SWAROOP',
    mobile: '9177180250',
    status: 'PENDING',
    reason: '',
    reviewedBy: '',
    reviewedAt: null,
    personalKyc: {
      aadhaarNumber: 'XXXX-XXXX-4921',
      panNumber: 'ABCDE1234F',
      dlNumber: 'AP1620230004812',
      policeNocStatus: 'VERIFIED',
      aadhaarFrontUrl: createDocPlaceholderSvg('AADHAAR CARD — FRONT', 'PRANAY SWAROOP // XXXX-XXXX-4921'),
      aadhaarBackUrl: createDocPlaceholderSvg('AADHAAR CARD — BACK', 'ADDRESS VERIFIED // VIJAYAWADA, AP'),
    },
    vehicleKyc: {
      vehicleType: '2 Wheeler',
      regNumber: 'AP 16 DV 4421',
      model: 'Honda Activa 6G',
      fitnessCertStatus: 'VALID UNTIL 2028',
      insuranceStatus: 'ACTIVE (2027)',
      rcUrl: createDocPlaceholderSvg('REGISTRATION CERTIFICATE (RC)', 'AP 16 DV 4421 // HONDA ACTIVA 6G'),
    },
  },
  {
    id: 'kyc-002',
    kycId: 'KYC000000002',
    crewId: 'HC00000002',
    fullName: 'BHAVANI SHANKAR',
    mobile: '9848012345',
    status: 'PENDING',
    reason: '',
    reviewedBy: '',
    reviewedAt: null,
    personalKyc: {
      aadhaarNumber: 'XXXX-XXXX-7810',
      panNumber: 'FGHIJ5678K',
      dlNumber: 'AP1620210009123',
      policeNocStatus: 'PENDING CHECK',
      aadhaarFrontUrl: createDocPlaceholderSvg('AADHAAR CARD — FRONT', 'BHAVANI SHANKAR // XXXX-XXXX-7810'),
      aadhaarBackUrl: createDocPlaceholderSvg('AADHAAR CARD — BACK', 'ADDRESS VERIFIED // GUNTUR, AP'),
    },
    vehicleKyc: {
      vehicleType: '3 Wheeler',
      regNumber: 'AP 16 TX 8810',
      model: 'Bajaj RE Auto',
      fitnessCertStatus: 'VALID UNTIL 2027',
      insuranceStatus: 'EXPIRES SOON',
      rcUrl: createDocPlaceholderSvg('REGISTRATION CERTIFICATE (RC)', 'AP 16 TX 8810 // BAJAJ RE AUTO'),
    },
  },
  {
    id: 'kyc-003',
    kycId: 'KYC000000003',
    crewId: 'HC00000004',
    fullName: 'VENKATESH NAIDU',
    mobile: '9701122334',
    status: 'PENDING',
    reason: '',
    reviewedBy: '',
    reviewedAt: null,
    personalKyc: {
      aadhaarNumber: 'XXXX-XXXX-3309',
      panNumber: 'LMNOP9012Q',
      dlNumber: 'AP3920220011245',
      policeNocStatus: 'VERIFIED',
      aadhaarFrontUrl: createDocPlaceholderSvg('AADHAAR CARD — FRONT', 'VENKATESH NAIDU // XXXX-XXXX-3309'),
      aadhaarBackUrl: createDocPlaceholderSvg('AADHAAR CARD — BACK', 'ADDRESS VERIFIED // VISAKHAPATNAM, AP'),
    },
    vehicleKyc: {
      vehicleType: '4 Wheeler',
      regNumber: 'AP 39 UB 2290',
      model: 'Maruti Suzuki Dzire',
      fitnessCertStatus: 'VALID UNTIL 2029',
      insuranceStatus: 'ACTIVE (2028)',
      rcUrl: createDocPlaceholderSvg('REGISTRATION CERTIFICATE (RC)', 'AP 39 UB 2290 // MARUTI SUZUKI DZIRE'),
    },
  },
  {
    id: 'kyc-000',
    kycId: 'KYC000000000',
    crewId: 'HC00000003',
    fullName: 'LAKSHMI NARAYANA',
    mobile: '8885612390',
    status: 'APPROVED',
    reason: 'All personal & vehicle documents verified.',
    reviewedBy: 'CS ADMIN',
    reviewedAt: '16 Dec 2026, 02:15 PM',
    personalKyc: {
      aadhaarNumber: 'XXXX-XXXX-1190',
      panNumber: 'QRSTU3456V',
      dlNumber: 'AP1620200003344',
      policeNocStatus: 'VERIFIED',
      aadhaarFrontUrl: createDocPlaceholderSvg('AADHAAR CARD — FRONT', 'LAKSHMI NARAYANA // XXXX-XXXX-1190'),
      aadhaarBackUrl: createDocPlaceholderSvg('AADHAAR CARD — BACK', 'ADDRESS VERIFIED // VIJAYAWADA, AP'),
    },
    vehicleKyc: {
      vehicleType: '4 Wheeler',
      regNumber: 'AP 16 CC 7721',
      model: 'Hyundai Aura',
      fitnessCertStatus: 'VALID UNTIL 2028',
      insuranceStatus: 'ACTIVE (2027)',
      rcUrl: createDocPlaceholderSvg('REGISTRATION CERTIFICATE (RC)', 'AP 16 CC 7721 // HYUNDAI AURA'),
    },
  },
];

export const INITIAL_CREW = [
  {
    crewId: 'HC00000001',
    joinedOn: '12 Oct 2026',
    fullName: 'PRANAY SWAROOP',
    number: '9177180250',
    noOfVehicles: 2,
    vehiclesKyc: 'VERIFIED',
    referredBy: 'HC00000000',
    referredTo: '3 CREW',
    status: 'ACTIVE',
  },
  {
    crewId: 'HC00000002',
    joinedOn: '04 Nov 2026',
    fullName: 'BHAVANI SHANKAR',
    number: '9848012345',
    noOfVehicles: 1,
    vehiclesKyc: 'PENDING',
    referredBy: 'DIRECT',
    referredTo: '1 CREW',
    status: 'ACTIVE',
  },
  {
    crewId: 'HC00000003',
    joinedOn: '21 Nov 2026',
    fullName: 'LAKSHMI NARAYANA',
    number: '8885612390',
    noOfVehicles: 1,
    vehiclesKyc: 'VERIFIED',
    referredBy: 'HC00000001',
    referredTo: '0 CREW',
    status: 'ACTIVE',
  },
  {
    crewId: 'HC00000004',
    joinedOn: '09 Dec 2026',
    fullName: 'VENKATESH NAIDU',
    number: '9701122334',
    noOfVehicles: 1,
    vehiclesKyc: 'PENDING',
    referredBy: 'HC00000002',
    referredTo: '2 CREW',
    status: 'ACTIVE',
  },
];

export const INITIAL_TRAVELS = [
  {
    travelId: 'TRV0001',
    joinedOn: '15 Sep 2026',
    travelName: 'SRI BALAJI TRAVELS',
    mobileNumber: '9848098480',
    managerName: 'RAMESH BABU',
    managerMobile: '9848011223',
    username: 'sribalaji_admin',
    businessType: 'PVT',
    incorporationCert: 'INC-AP-2024-9910',
    businessPan: 'AABCS1234D',
    gstinNumber: '37AABCS1234D1Z5',
    gstCert: 'GST-DOC-TRV0001.pdf',
    services: ['INTERCITY 4W', 'AIRPORT TRANSFERS', 'TEMPO TRAVELLER'],
    status: 'ACTIVE',
  },
  {
    travelId: 'TRV0002',
    joinedOn: '02 Nov 2026',
    travelName: 'KANAKA DURGA TOURS',
    mobileNumber: '9966001122',
    managerName: 'SURESH REDDY',
    managerMobile: '9966003344',
    username: 'kdtours_vja',
    businessType: 'LLP',
    incorporationCert: 'INC-AP-2025-4412',
    businessPan: 'AAKCK5678M',
    gstinNumber: '37AAKCK5678M1Z9',
    gstCert: 'GST-DOC-TRV0002.pdf',
    services: ['INTRACITY 4W', 'OUTSTATION CABS'],
    status: 'ACTIVE',
  },
  {
    travelId: 'TRV0003',
    joinedOn: '01 Dec 2026',
    travelName: 'AMARAVATI FLEET SOLUTIONS',
    mobileNumber: '9000112233',
    managerName: 'KAVITHA DEVI',
    managerMobile: '9000445566',
    username: 'amaravati_fleet',
    businessType: 'SOLE',
    incorporationCert: 'UDYAM-AP-06-0041289',
    businessPan: 'BKMPD8821R',
    gstinNumber: '37BKMPD8821R1Z2',
    gstCert: 'GST-DOC-TRV0003.pdf',
    services: ['CORPORATE SHUTTLE', 'INTERCITY 4W'],
    status: 'BLOCKED',
  },
];
