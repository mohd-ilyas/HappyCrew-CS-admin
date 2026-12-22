import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapDriverToApprovedCrewRecord,
  mapDriverToKycRecord,
  showInKycTracker,
} from '../api/_lib/mappers.js';
import { requireAdmin } from '../api/_lib/auth.js';

function makeDriver(overrides = {}) {
  return {
    id: 'driver-1',
    crewId: 'HC-1001',
    fullName: 'Test Driver',
    mobile: '9876543210',
    email: 'driver@example.com',
    username: 'testdriver',
    gender: 'male',
    dob: new Date('1995-01-01T00:00:00Z'),
    languages: ['English'],
    referralCode: null,
    serviceOption: 'ride',
    serviceTier: 'standard',
    onboardingStatus: 'pending_verification',
    isOnline: false,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-02T00:00:00Z'),
    kyc: { verified: false, updatedAt: new Date('2026-01-02T00:00:00Z') },
    bank: { locked: false, accountNumber: '1234567890', ifscCode: 'SBIN0001234', bankName: 'SBI', updatedAt: new Date('2026-01-02T00:00:00Z') },
    vehicles: [
      {
        id: 'veh-1',
        driverId: 'driver-1',
        category: 'two_wheeler',
        ownershipType: 'own',
        ownerConsent: false,
        rcNumber: 'TS09AB1234',
        updatedAt: new Date('2026-01-02T00:00:00Z'),
      },
    ],
    documents: [],
    rejectionReason: '',
    rejectionDetails: {},
    ...overrides,
  };
}

test('showInKycTracker follows exact active, non-rejected-PKYC, and pending-section rules', () => {
  assert.equal(
    showInKycTracker({ accountStatus: 'ACTIVE', personalStatus: 'PENDING', bankStatus: 'PENDING', vehiclesList: [] }),
    true
  );
  assert.equal(
    showInKycTracker({ accountStatus: 'ACTIVE', personalStatus: 'APPROVED', bankStatus: 'PENDING', vehiclesList: [] }),
    true
  );
  assert.equal(
    showInKycTracker({ accountStatus: 'ACTIVE', personalStatus: 'APPROVED', bankStatus: 'APPROVED', vehiclesList: [] }),
    false
  );
  assert.equal(
    showInKycTracker({
      accountStatus: 'ACTIVE',
      personalStatus: 'APPROVED',
      bankStatus: 'APPROVED',
      vehiclesList: [{ status: 'PENDING' }],
    }),
    true
  );
  assert.equal(
    showInKycTracker({
      accountStatus: 'ACTIVE',
      personalStatus: 'APPROVED',
      bankStatus: 'APPROVED',
      vehiclesList: [{ status: 'APPROVED' }],
    }),
    false
  );
  assert.equal(
    showInKycTracker({ accountStatus: 'ACTIVE', personalStatus: 'REJECTED', bankStatus: 'PENDING', vehiclesList: [] }),
    false
  );
  assert.equal(
    showInKycTracker({
      accountStatus: 'ACTIVE',
      personalStatus: 'APPROVED',
      bankStatus: 'APPROVED',
      vehiclesList: [{ status: 'REJECTED' }, { status: 'PENDING' }],
    }),
    true
  );
  assert.equal(
    showInKycTracker({
      accountStatus: 'ACTIVE',
      personalStatus: 'APPROVED',
      bankStatus: 'REJECTED',
      vehiclesList: [{ status: 'REJECTED' }, { status: 'APPROVED' }],
    }),
    false
  );
  assert.equal(
    showInKycTracker({ accountStatus: 'BLOCKED', personalStatus: 'PENDING', bankStatus: 'PENDING', vehiclesList: [] }),
    false
  );
});

test('mapDriverToApprovedCrewRecord exposes only approved PKYC, approved BKYC, and approved vehicles', () => {
  const unapprovedPersonal = mapDriverToKycRecord(
    makeDriver({
      kyc: { verified: false, updatedAt: new Date() },
      bank: { locked: true, accountNumber: '1234', updatedAt: new Date() },
    })
  );
  assert.equal(mapDriverToApprovedCrewRecord(unapprovedPersonal), null);

  const mixedDriver = mapDriverToKycRecord(
    makeDriver({
      kyc: { verified: true, updatedAt: new Date('2026-01-01T00:00:00Z') },
      bank: { locked: false, accountNumber: '9999', updatedAt: new Date('2026-01-03T00:00:00Z') },
      vehicles: [
        { id: 'veh-1', driverId: 'driver-1', category: 'two_wheeler', ownershipType: 'own', ownerConsent: false, rcNumber: 'RC-APPROVED' },
        { id: 'veh-2', driverId: 'driver-1', category: 'four_wheeler', ownershipType: 'own', ownerConsent: false, rcNumber: 'RC-PENDING' },
      ],
      rejectionDetails: {
        vehicles: {
          'veh-1': { status: 'APPROVED', reason: '' },
          'veh-2': { status: 'PENDING', reason: '' },
        },
      },
    })
  );
  const approvedView = mapDriverToApprovedCrewRecord(mixedDriver);
  assert.ok(approvedView);
  assert.equal(approvedView.bankKyc, null);
  assert.equal(approvedView.vehiclesList.length, 1);
  assert.equal(approvedView.vehiclesList[0].vehicleId, 'veh-1');
});

test('requireAdmin rejects unauthenticated requests with 401', async () => {
  let statusCode = 0;
  let body = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };
  const result = await requireAdmin({ headers: {} }, res);
  assert.equal(result, null);
  assert.equal(statusCode, 401);
  assert.equal(body.details, 'ADMIN_AUTH_REQUIRED');
});
