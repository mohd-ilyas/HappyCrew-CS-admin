import { createClient } from '@supabase/supabase-js';

let supabaseAdmin = null;
function getSupabaseAdmin() {
  if (supabaseAdmin) return supabaseAdmin;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) return null;
  supabaseAdmin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseAdmin;
}

const EXACT_LABEL_MAP = {
  two_wheeler: '2 Wheeler',
  three_wheeler: '3 Wheeler',
  four_wheeler: '4 Wheeler',
  passenger_goods_auto: 'Passenger / Goods Auto',
  vehicleTypeBike: 'Bike',
  vehicleTypeScooty: 'Scooty',
  vehicleTypeBicycle: 'Bicycle',
  autoTypePassenger: 'Passenger Auto',
  autoTypeGoods: 'Goods Auto',
  autoTypePassengerGoods: 'Passenger & Goods Auto',
  fuelPetrol: 'Petrol',
  fuelDiesel: 'Diesel',
  fuelCng: 'CNG',
  fuelElectric: 'Electric',
  fuelEv: 'EV',
  fuelHybrid: 'Hybrid',
  acYes: 'Yes',
  acNo: 'No',
  commercial_vehicle: 'Commercial Vehicle',
  private_vehicle: 'Private Vehicle',
  own: 'OWN',
  friends_family: 'FRIENDS / FAMILY',
  rent: 'RENT',
};

function formatExactLabel(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  if (EXACT_LABEL_MAP[raw]) return EXACT_LABEL_MAP[raw];

  // Strip common camelCase prefixes (fuel*, vehicleType*, autoType*, carCategory*)
  const stripped = raw
    .replace(/^(fuel|vehicleType|autoType|carCategory|commercialServiceType)/, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();

  if (!stripped) return raw;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

function calculateAge(dobValue) {
  if (!dobValue) return '';
  const dob = new Date(dobValue);
  if (Number.isNaN(dob.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : '';
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function maskSyntheticEmail(email) {
  if (!email) return '';
  const trimmed = String(email).trim();
  if (!trimmed || trimmed.toLowerCase().endsWith('@drivers.happycrew.in')) {
    return '';
  }
  return trimmed;
}

function getDocVersionMs(updatedAt) {
  if (!updatedAt) return 0;
  const ms = new Date(updatedAt).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function buildPublicDocUrl(storagePath, updatedAt = null) {
  if (!storagePath) return '';
  if (storagePath.startsWith('http://') || storagePath.startsWith('https://')) {
    return storagePath;
  }
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'driver-documents';
  if (!supabaseUrl) return storagePath;
  const cleanBase = supabaseUrl.replace(/\/+$/, '');
  const cleanPath = storagePath.replace(/^\/+/, '');
  const versionMs = getDocVersionMs(updatedAt);
  const baseUrl = `${cleanBase}/storage/v1/object/public/${bucket}/${cleanPath}`;
  return versionMs > 0 ? `${baseUrl}?v=${versionMs}` : baseUrl;
}

const signedUrlCache = new Map(); // `${cleanPath}:${versionMs}` -> { url, expiresAt }
const SIGNED_URL_CACHE_TTL_MS = 45 * 60 * 1000; // 45 mins (tokens live 60 mins)

function evictOlderSignedUrlVersions(cleanPath, currentCacheKey) {
  const prefix = `${cleanPath}:`;
  for (const key of signedUrlCache.keys()) {
    if (key.startsWith(prefix) && key !== currentCacheKey) {
      signedUrlCache.delete(key);
    }
  }
}

export async function resolveDocUrlsMap(documents = []) {
  const urlMap = {};
  const pathsToSign = [];
  const versionByCleanPath = new Map();
  const seenCleanPaths = new Set();
  const now = Date.now();

  for (const doc of documents) {
    if (!doc?.storagePath) continue;
    if (doc.storagePath.startsWith('http://') || doc.storagePath.startsWith('https://')) {
      urlMap[doc.storagePath] = doc.storagePath;
    } else {
      const cleanPath = doc.storagePath.replace(/^\/+/, '');
      const versionMs = getDocVersionMs(doc.updatedAt);
      const cacheKey = `${cleanPath}:${versionMs}`;
      evictOlderSignedUrlVersions(cleanPath, cacheKey);
      const cached = signedUrlCache.get(cacheKey);
      if (cached && cached.expiresAt > now) {
        urlMap[doc.storagePath] = cached.url;
        urlMap[cleanPath] = cached.url;
      } else {
        if (!seenCleanPaths.has(cleanPath)) {
          seenCleanPaths.add(cleanPath);
          pathsToSign.push(cleanPath);
          versionByCleanPath.set(cleanPath, versionMs);
        }
        urlMap[doc.storagePath] = buildPublicDocUrl(doc.storagePath, doc.updatedAt);
      }
    }
  }

  const admin = getSupabaseAdmin();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'driver-documents';
  if (admin && pathsToSign.length > 0) {
    try {
      const { data } = await admin.storage.from(bucket).createSignedUrls(pathsToSign, 3600);
      if (Array.isArray(data)) {
        const expiresAt = now + SIGNED_URL_CACHE_TTL_MS;
        for (const item of data) {
          if (item?.path && item?.signedUrl) {
            const cleanItemPath = item.path.replace(/^\/+/, '');
            const versionMs = versionByCleanPath.get(cleanItemPath) ?? 0;
            const cacheKey = `${cleanItemPath}:${versionMs}`;
            signedUrlCache.set(cacheKey, { url: item.signedUrl, expiresAt });
            urlMap[cleanItemPath] = item.signedUrl;
            urlMap[`/${cleanItemPath}`] = item.signedUrl;
          }
        }
      }
    } catch {
      // Fallback to public URLs already populated in urlMap
    }
  }

  return urlMap;
}

export function mapOnboardingToAdminStatus(onboardingStatus) {
  switch (onboardingStatus) {
    case 'approved':
      return 'APPROVED';
    case 'rejected':
      return 'REJECTED';
    case 'pending_verification':
    case 'draft':
    default:
      return 'PENDING';
  }
}

export function mapDriverToKycRecord(driver, signedUrlMap = {}) {
  const docsByField = {};
  for (const doc of driver.documents || []) {
    const resolvedUrl =
      signedUrlMap[doc.storagePath] || buildPublicDocUrl(doc.storagePath, doc.updatedAt);
    docsByField[doc.field] = {
      ...doc,
      url: resolvedUrl,
    };
  }

  const primaryVehicle = (driver.vehicles || [])[0] || null;
  const overallStatus = mapOnboardingToAdminStatus(driver.onboardingStatus);
  const rejDetails =
    driver.rejectionDetails && typeof driver.rejectionDetails === 'object'
      ? driver.rejectionDetails
      : {};
  const isRejectedState = driver.onboardingStatus === 'rejected';
  const RESUBMIT_GRACE_MS = 3000;

  const personalReviewedAtMs = rejDetails.personalReviewedAt
    ? new Date(rejDetails.personalReviewedAt).getTime()
    : 0;
  const personalUpdatedAtMs = driver.kyc?.updatedAt ? new Date(driver.kyc.updatedAt).getTime() : 0;
  const personalResubmitted =
    personalReviewedAtMs > 0 && personalUpdatedAtMs > personalReviewedAtMs + RESUBMIT_GRACE_MS;

  const bankReviewedAtMs = rejDetails.bankReviewedAt
    ? new Date(rejDetails.bankReviewedAt).getTime()
    : 0;
  const bankUpdatedAtMs = driver.bank?.updatedAt ? new Date(driver.bank.updatedAt).getTime() : 0;
  const bankResubmitted =
    bankReviewedAtMs > 0 && bankUpdatedAtMs > bankReviewedAtMs + RESUBMIT_GRACE_MS;

  // Null means not submitted yet; only submitted sections can be PENDING / APPROVED / REJECTED
  // Check explicit DB verified/kycStatus first so clock skew after approval never forces PENDING
  const personalStatus = !driver.kyc
    ? null
    : driver.kyc.verified || driver.kyc.kycStatus === 'approved'
      ? 'APPROVED'
      : driver.kyc.kycStatus === 'rejected'
        ? 'REJECTED'
        : personalResubmitted
          ? 'PENDING'
          : isRejectedState && (rejDetails.personal || (!rejDetails.bank && !rejDetails.vehicle))
            ? 'REJECTED'
            : 'PENDING';

  const bankStatus = !driver.bank
    ? null
    : driver.bank.kycStatus === 'approved' ||
        (driver.bank.locked && driver.bank.kycStatus !== 'pending')
      ? 'APPROVED'
      : driver.bank.kycStatus === 'rejected'
        ? 'REJECTED'
        : bankResubmitted
          ? 'PENDING'
          : isRejectedState && (rejDetails.bank || (!rejDetails.personal && !rejDetails.vehicle))
            ? 'REJECTED'
            : 'PENDING';

  const rcVerified = Boolean(
    docsByField.vehicle_rc?.verified || docsByField.vehicle_rc_front?.verified
  );
  const vehicleReviews = rejDetails.vehicles || {};
  const hasAnyPerVehicleReview = Object.keys(vehicleReviews).length > 0;
  const allVehicles = driver.vehicles || [];

  const vehiclesList = allVehicles.map((v, idx) => {
    const rev = vehicleReviews[v.id];
    const vReviewedAtMs = rev?.reviewedAt ? new Date(rev.reviewedAt).getTime() : 0;
    const vUpdatedAtMs = v.updatedAt ? new Date(v.updatedAt).getTime() : 0;
    const vResubmitted = vReviewedAtMs > 0 && vUpdatedAtMs > vReviewedAtMs + RESUBMIT_GRACE_MS;

    let vStatus = 'PENDING';
    if (v.kycStatus === 'approved') {
      vStatus = 'APPROVED';
    } else if (v.kycStatus === 'rejected') {
      vStatus = 'REJECTED';
    } else if (vResubmitted) {
      vStatus = 'PENDING';
    } else if (rev?.status) {
      if (rev.status === 'REJECTED' && driver.onboardingStatus === 'pending_verification') {
        vStatus = 'PENDING';
      } else {
        vStatus = rev.status;
      }
    } else if (
      !hasAnyPerVehicleReview &&
      allVehicles.length === 1 &&
      (rcVerified || driver.onboardingStatus === 'approved')
    ) {
      // Legacy fallback only for single-vehicle drivers approved before per-vehicle tracking
      vStatus = 'APPROVED';
    }

    return mapVehicleToCrewVehicle(v, driver.documents || [], signedUrlMap, idx, {
      status: vStatus,
      serviceTier: driver.serviceTier,
      reason:
        vStatus === 'REJECTED' || vStatus === 'BLOCKED'
          ? v.rejectionReason || rev?.reason || ''
          : '',
    });
  });

  const vehicleStatus =
    vehiclesList.length === 0
      ? null
      : vehiclesList.some((v) => v.status === 'PENDING')
        ? 'PENDING'
        : vehiclesList.some((v) => v.status === 'APPROVED')
          ? 'APPROVED'
          : 'REJECTED';

  const crewKey = driver.crewId || driver.id;
  const visibleEmail = maskSyntheticEmail(driver.email);

  return {
    id: driver.id,
    kycId: `KYC-${crewKey.slice(0, 8).toUpperCase()}`,
    crewId: crewKey,
    driverId: driver.id,
    fullName: (driver.fullName || '').toUpperCase(),
    mobile: driver.mobile || '',
    email: visibleEmail,
    gmail: visibleEmail,
    username: driver.username || '',
    gender: driver.gender || '',
    dob: driver.dob ? formatDate(driver.dob) : '',
    age: calculateAge(driver.dob),
    languages: driver.languages || [],
    languagesKnown: (driver.languages || []).join(', '),
    referralCode: driver.referralCode || '',
    serviceOption: driver.serviceOption || '',
    serviceTier: driver.serviceTier || '',
    onboardingStatus: driver.onboardingStatus,
    canResubmit: driver.onboardingStatus === 'rejected',
    resubmitEnabled: driver.onboardingStatus === 'rejected',
    isOnline: Boolean(driver.isOnline),
    status: overallStatus,
    personalStatus,
    bankStatus,
    vehicleStatus,
    isBlocked: Boolean(rejDetails.blocked),
    blockReason: rejDetails.blockReason || '',
    isDeleted: Boolean(rejDetails.accountDeleted),
    deletedAt: rejDetails.deletedAt || null,
    accountStatus: rejDetails.accountDeleted
      ? 'DELETED'
      : rejDetails.blocked
        ? 'BLOCKED'
        : 'ACTIVE',
    updatedAtMs: driver.updatedAt ? new Date(driver.updatedAt).getTime() : 0,
    reason: driver.rejectionReason || '',
    rejectionReason: driver.rejectionReason || '',
    rejectionReasons:
      driver.rejectionDetails && typeof driver.rejectionDetails === 'object'
        ? driver.rejectionDetails
        : {},
    reviewedAt: driver.updatedAt ? formatDateTime(driver.updatedAt) : null,
    personalKyc: {
      aadhaarNumber: driver.kyc?.aadhaarNumber || '',
      aadharNumber: driver.kyc?.aadhaarNumber || '',
      panNumber: driver.kyc?.panNumber || '',
      dlNumber: driver.kyc?.drivingLicenseNumber || '',
      policeNocStatus: docsByField.police_noc?.verified ? 'VERIFIED' : 'PENDING CHECK',
      aadhaarFrontUrl: docsByField.aadhaar_front?.url || '',
      aadhaarBackUrl: docsByField.aadhaar_back?.url || '',
      aadharFrontUrl: docsByField.aadhaar_front?.url || '',
      aadharBackUrl: docsByField.aadhaar_back?.url || '',
      panFrontUrl: docsByField.pan_front?.url || '',
      panBackUrl: docsByField.pan_back?.url || '',
      dlFrontUrl: docsByField.driving_license_front?.url || '',
      dlBackUrl: docsByField.driving_license_back?.url || '',
      profilePhotoUrl: docsByField.profile_photo?.url || '',
      fitnessCertUrl: docsByField.fitness_certificate?.url || '',
      policeNocUrl: docsByField.police_noc?.url || '',
      serviceOption: driver.serviceOption || '',
      serviceTier: driver.serviceTier || '',
    },
    bankKyc: {
      upiId: driver.bank?.upiId || '—',
      accountHolderName: driver.bank?.accountHolderName || '—',
      accountNumber: driver.bank?.accountNumber || '—',
      ifscCode: driver.bank?.ifscCode || '—',
      bankName: driver.bank?.bankName || '—',
      branchName: driver.bank?.branchName || '—',
      locked: Boolean(driver.bank?.locked),
      profilePhotoUrl: docsByField.profile_photo?.url || '',
    },
    vehicleKyc: primaryVehicle
      ? {
          vehicleId: primaryVehicle.id,
          vehicleType: formatExactLabel(primaryVehicle.category),
          vehicleCategory: formatExactLabel(primaryVehicle.category),
          serviceTier: formatExactLabel(
            primaryVehicle.commercialServiceType || driver.serviceTier || ''
          ),
          commercialServiceType: formatExactLabel(primaryVehicle.commercialServiceType || ''),
          subCategory: formatExactLabel(
            primaryVehicle.bikeModel ||
              primaryVehicle.carCategory ||
              primaryVehicle.autoType ||
              primaryVehicle.commercialServiceType ||
              ''
          ),
          ownershipType: formatExactLabel(primaryVehicle.ownershipType),
          ownerConsent: Boolean(primaryVehicle.ownerConsent),
          regNumber: primaryVehicle.rcNumber || '',
          rcNumber: primaryVehicle.rcNumber || '',
          chassisNumber: primaryVehicle.chassisNumber || '',
          makerClass: primaryVehicle.makerClass || '',
          brandName: primaryVehicle.brandName || '',
          model:
            [
              primaryVehicle.brandName,
              formatExactLabel(
                primaryVehicle.bikeModel || primaryVehicle.carCategory || primaryVehicle.autoType
              ),
            ]
              .filter(Boolean)
              .join(' ') || '',
          dateOfManufacture: primaryVehicle.dateOfManufacture
            ? formatDate(primaryVehicle.dateOfManufacture)
            : '',
          registrationDate: primaryVehicle.registrationDate
            ? formatDate(primaryVehicle.registrationDate)
            : '',
          fuelType: formatExactLabel(primaryVehicle.fuelType),
          registrationState: primaryVehicle.registrationState || '',
          passengerCapacity: primaryVehicle.passengerCapacity || '',
          vehicleColor: primaryVehicle.vehicleColor || '',
          acAvailable: formatExactLabel(primaryVehicle.acAvailable),
          ownerName: primaryVehicle.ownerName || '',
          ownerAadharNumber: primaryVehicle.ownerAadhaar || '',
          ownerMobileNumber: primaryVehicle.ownerMobile || '',
          ownerRelationship:
            primaryVehicle.ownerRelationshipOther || primaryVehicle.ownerRelationship || '',
          rentalAgencyName: primaryVehicle.rentalAgencyName || '',
          rentalAgencyManagerName: primaryVehicle.rentalManagerName || '',
          rentalAgencyNumber: primaryVehicle.rentalAgencyNumber || '',
          rentalAgencyAddress: primaryVehicle.rentalAgencyAddress || '',
          agreementExpiryDate: primaryVehicle.agreementExpiryDate
            ? formatDate(primaryVehicle.agreementExpiryDate)
            : '',
          fitnessCertStatus:
            docsByField.vehicle_fitness_certificate?.verified || docsByField.fitness_certificate?.verified
              ? 'VERIFIED'
              : 'PENDING',
          hasInsurance:
            typeof primaryVehicle.hasInsurance === 'boolean'
              ? primaryVehicle.hasInsurance
                ? 'YES'
                : 'NO'
              : '—',
          insuranceAcknowledgement: primaryVehicle.insuranceAcknowledgement ? 'CONFIRMED' : 'PENDING',
          vehicleFitnessCertUrl: docsByField.vehicle_fitness_certificate?.url || '',
          insuranceProvider: primaryVehicle.insuranceProvider || '',
          policyNumber: primaryVehicle.insurancePolicyNumber || '',
          insuranceExpiryDate: primaryVehicle.insuranceExpiryDate
            ? formatDate(primaryVehicle.insuranceExpiryDate)
            : '',
          insuranceStatus: primaryVehicle.insuranceExpiryDate
            ? `EXPIRES ${formatDate(primaryVehicle.insuranceExpiryDate)}`
            : '',
          puccNumber: primaryVehicle.puccNumber || '',
          puccExpiryDate: primaryVehicle.puccExpiryDate
            ? formatDate(primaryVehicle.puccExpiryDate)
            : '',
          permitName: primaryVehicle.permitName || '',
          permitNumber: primaryVehicle.permitNumber || '',
          permitIssuedBy: primaryVehicle.permitIssuer || '',
          permitCategory: primaryVehicle.permitCategory || '',
          permitExpiryDate: primaryVehicle.permitExpiryDate
            ? formatDate(primaryVehicle.permitExpiryDate)
            : '',
          rcUrl: docsByField.vehicle_rc_front?.url || docsByField.vehicle_rc?.url || '',
          rcUploadUrl: docsByField.vehicle_rc_front?.url || docsByField.vehicle_rc?.url || '',
          rcFrontUrl: docsByField.vehicle_rc_front?.url || docsByField.vehicle_rc?.url || '',
          rcBackUrl: docsByField.vehicle_rc_back?.url || '',
          insuranceUrl: docsByField.insurance_document?.url || '',
          insuranceDocUrl: docsByField.insurance_document?.url || '',
          puccUrl: docsByField.pucc_document?.url || '',
          puccCertUrl: docsByField.pucc_document?.url || '',
          permitUrl: docsByField.permit_document?.url || '',
          permitDocUrl: docsByField.permit_document?.url || '',
          rentalAgencyAgreementUrl: docsByField.rental_agreement?.url || '',
          profilePhotoUrl: docsByField.profile_photo?.url || '',
          vehicleFrontUrl: docsByField.vehicle_front?.url || '',
          vehicleBackUrl: docsByField.vehicle_back?.url || '',
          frontViewUrl: docsByField.vehicle_front?.url || '',
          backViewUrl: docsByField.vehicle_back?.url || '',
          leftSideUrl: docsByField.vehicle_left?.url || '',
          rightSideUrl: docsByField.vehicle_right?.url || '',
          frontViewWithRiderUrl: docsByField.vehicle_with_rider?.url || '',
          vehicleInsideUrl: docsByField.vehicle_inside_photo?.url || '',
          insideViewUrl: docsByField.vehicle_inside_photo?.url || '',
          numberPlateUrl: docsByField.number_plate_photo?.url || '',
        }
      : {
          vehicleType: '—',
          regNumber: '—',
          model: '—',
          fitnessCertStatus: 'PENDING',
          insuranceStatus: '—',
          rcUrl: '',
        },
    documents: (driver.documents || []).map((doc) => ({
      ...doc,
      url: signedUrlMap[doc.storagePath] || buildPublicDocUrl(doc.storagePath, doc.updatedAt),
    })),
    vehicles: vehiclesList,
    vehiclesList,
  };
}

export function mapDriverToCrewRow(driver, referralContext = null) {
  const crewKey = driver.crewId || driver.id;
  const allVehicles = driver.vehicles || [];
  const rejDetails =
    driver.rejectionDetails && typeof driver.rejectionDetails === 'object'
      ? driver.rejectionDetails
      : {};
  const isBlocked = Boolean(rejDetails.blocked);
  const isDeleted = Boolean(rejDetails.accountDeleted);
  const RESUBMIT_GRACE_MS = 3000;
  const bankReviewedAtMs = rejDetails.bankReviewedAt
    ? new Date(rejDetails.bankReviewedAt).getTime()
    : 0;
  const bankUpdatedAtMs = driver.bank?.updatedAt ? new Date(driver.bank.updatedAt).getTime() : 0;
  const bankResubmitted =
    bankReviewedAtMs > 0 && bankUpdatedAtMs > bankReviewedAtMs + RESUBMIT_GRACE_MS;

  const bankStatus = !driver.bank
    ? null
    : driver.bank.kycStatus === 'approved' ||
        (driver.bank.locked && driver.bank.kycStatus !== 'pending')
      ? 'APPROVED'
      : driver.bank.kycStatus === 'rejected'
        ? 'REJECTED'
        : bankResubmitted
          ? 'PENDING'
          : driver.onboardingStatus === 'rejected' && rejDetails.bank
            ? 'REJECTED'
            : 'PENDING';

  const rcVerified = Boolean(
    (driver.documents || []).find(
      (d) => (d.field === 'vehicle_rc' || d.field === 'vehicle_rc_front') && d.verified
    )
  );
  const vehicleReviews = rejDetails.vehicles || {};
  const hasAnyPerVehicleReview = Object.keys(vehicleReviews).length > 0;

  const approvedVehicleCount = allVehicles.filter((v) => {
    if (v.kycStatus === 'approved') return true;
    const rev = vehicleReviews[v.id];
    if (rev?.status) return rev.status === 'APPROVED';
    if (!hasAnyPerVehicleReview && allVehicles.length === 1) {
      return rcVerified || driver.onboardingStatus === 'approved';
    }
    return false;
  }).length;

  const vehicleStatus =
    allVehicles.length === 0
      ? null
      : approvedVehicleCount > 0
        ? 'APPROVED'
        : driver.onboardingStatus === 'rejected' && rejDetails.vehicle
          ? 'REJECTED'
          : 'PENDING';

  const rawRef = (driver.referralCode || '').trim();
  const matchedReferrer =
    rawRef && referralContext?.byKey ? referralContext.byKey.get(rawRef.toLowerCase()) : null;
  const referredByLabel = !rawRef
    ? 'DIRECT'
    : matchedReferrer
      ? `${matchedReferrer.crewId || matchedReferrer.id} (${(matchedReferrer.fullName || '').toUpperCase()})`
      : rawRef;

  const referredRows = referralContext?.referredByDriverId?.get(driver.id) || [];
  const referredToLabel =
    referredRows.length > 0
      ? referredRows
          .map((r) =>
            r.crewId
              ? `${r.crewId} (${(r.fullName || '').toUpperCase()})`
              : (r.fullName || '').toUpperCase()
          )
          .join(', ')
      : '—';

  return {
    id: driver.id,
    crewId: crewKey,
    joinedOn: formatDate(driver.createdAt),
    fullName: (driver.fullName || '').toUpperCase(),
    number: driver.mobile || '',
    email: maskSyntheticEmail(driver.email),
    username: driver.username || '',
    noOfVehicles: approvedVehicleCount,
    vehiclesKyc: approvedVehicleCount > 0 ? 'VERIFIED' : vehicleStatus || 'PENDING',
    vehicleStatus,
    bankStatus,
    referredBy: referredByLabel,
    referredTo: referredToLabel,
    isBlocked,
    blockReason: rejDetails.blockReason || '',
    isDeleted,
    deletedAt: rejDetails.deletedAt || null,
    status: isDeleted ? 'DELETED' : isBlocked ? 'BLOCKED' : 'ACTIVE',
    onboardingStatus: driver.onboardingStatus,
    isOnline: Boolean(driver.isOnline),
    serviceOption: driver.serviceOption || null,
    serviceTier: driver.serviceTier || null,
  };
}

function mapShortVehicleType(category) {
  switch (category) {
    case 'two_wheeler':
      return '2W';
    case 'three_wheeler':
      return '3W';
    case 'four_wheeler':
      return '4W';
    case 'passenger_goods_auto':
      return 'AUTO';
    default:
      return category || '—';
  }
}

export function mapVehicleToCrewVehicle(
  vehicle,
  documents = [],
  signedUrlMap = {},
  index = 0,
  vehicleReview = null
) {
  const docsByField = {};
  for (const doc of documents) {
    docsByField[doc.field] =
      signedUrlMap[doc.storagePath] || buildPublicDocUrl(doc.storagePath, doc.updatedAt);
  }

  const subCatLabel = formatExactLabel(
    vehicle.bikeModel || vehicle.carCategory || vehicle.autoType || vehicle.commercialServiceType || ''
  );
  const modelLabel = [vehicle.brandName, subCatLabel].filter(Boolean).join(' ') || '—';

  const displayNum = vehicle.vehicleNumber ?? index + 1;

  return {
    serial: String(displayNum).padStart(2, '0'),
    vehicleNumber: displayNum,
    shortType: mapShortVehicleType(vehicle.category),
    vehicleTypeSelected: formatExactLabel(vehicle.category) || '—',
    vehicleCategory: formatExactLabel(vehicle.category),
    serviceTier: formatExactLabel(
      vehicle.commercialServiceType || vehicleReview?.serviceTier || ''
    ),
    commercialServiceType: formatExactLabel(vehicle.commercialServiceType || ''),
    vehicleType: modelLabel,
    regNumber: vehicle.rcNumber || '—',
    vehicleId: vehicle.id,
    driverId: vehicle.driverId,
    category: formatExactLabel(vehicle.category),
    ownershipType: formatExactLabel(vehicle.ownershipType),
    ownerConsent: Boolean(vehicle.ownerConsent),
    rcNumber: vehicle.rcNumber || '',
    chassisNumber: vehicle.chassisNumber || '',
    makerClass: vehicle.makerClass || '',
    brandName: vehicle.brandName || '',
    model: subCatLabel,
    subCategory: subCatLabel,
    dateOfManufacture: formatDate(vehicle.dateOfManufacture),
    registrationDate: formatDate(vehicle.registrationDate),
    vehicleColor: vehicle.vehicleColor || '',
    fuelType: formatExactLabel(vehicle.fuelType),
    acAvailable: formatExactLabel(vehicle.acAvailable),
    passengerCapacity: vehicle.passengerCapacity || '',
    registrationState: vehicle.registrationState || '',
    insuranceProvider: vehicle.insuranceProvider || '',
    insurancePolicyNumber: vehicle.insurancePolicyNumber || '',
    policyNumber: vehicle.insurancePolicyNumber || '',
    insuranceExpiryDate: formatDate(vehicle.insuranceExpiryDate),
    hasInsurance:
      typeof vehicle.hasInsurance === 'boolean' ? (vehicle.hasInsurance ? 'YES' : 'NO') : '—',
    insuranceAcknowledgement: vehicle.insuranceAcknowledgement ? 'CONFIRMED' : 'PENDING',
    vehicleFitnessCertUrl: docsByField.vehicle_fitness_certificate || '',
    puccNumber: vehicle.puccNumber || '',
    puccExpiryDate: formatDate(vehicle.puccExpiryDate),
    permitName: vehicle.permitName || '',
    permitNumber: vehicle.permitNumber || '',
    permitIssuedBy: vehicle.permitIssuer || '',
    permitCategory: vehicle.permitCategory || '',
    permitExpiryDate: formatDate(vehicle.permitExpiryDate),
    ownerName: vehicle.ownerName || '',
    ownerAadharNumber: vehicle.ownerAadhaar || '',
    ownerMobile: vehicle.ownerMobile || '',
    ownerMobileNumber: vehicle.ownerMobile || '',
    ownerRelationship: vehicle.ownerRelationshipOther || vehicle.ownerRelationship || '',
    rentalAgencyName: vehicle.rentalAgencyName || '',
    rentalAgencyManagerName: vehicle.rentalManagerName || '',
    rentalAgencyNumber: vehicle.rentalAgencyNumber || '',
    rentalAgencyAddress: vehicle.rentalAgencyAddress || '',
    agreementExpiryDate: formatDate(vehicle.agreementExpiryDate),
    rcUrl: docsByField.vehicle_rc || docsByField.vehicle_rc_front || '',
    rcUploadUrl: docsByField.vehicle_rc || docsByField.vehicle_rc_front || '',
    rcFrontUrl: docsByField.vehicle_rc_front || docsByField.vehicle_rc || '',
    rcBackUrl: docsByField.vehicle_rc_back || '',
    vehicleInsideUrl: docsByField.vehicle_inside_photo || '',
    insuranceUrl: docsByField.insurance_document || '',
    insuranceDocUrl: docsByField.insurance_document || '',
    puccUrl: docsByField.pucc_document || '',
    puccCertUrl: docsByField.pucc_document || '',
    permitUrl: docsByField.permit_document || '',
    permitDocUrl: docsByField.permit_document || '',
    rentalAgencyAgreementUrl: docsByField.rental_agreement || '',
    profilePhotoUrl: docsByField.profile_photo || '',
    frontViewUrl: docsByField.vehicle_front || '',
    backViewUrl: docsByField.vehicle_back || '',
    leftSideUrl: docsByField.vehicle_left || '',
    rightSideUrl: docsByField.vehicle_right || '',
    frontViewWithRiderUrl: docsByField.vehicle_with_rider || '',
    insideViewUrl: docsByField.vehicle_inside_photo || '',
    numberPlateUrl: docsByField.number_plate_photo || '',
    status: vehicleReview?.status || 'PENDING',
    reason: vehicleReview?.reason || '',
  };
}
