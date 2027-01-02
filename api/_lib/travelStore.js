export function formatTravelProfile(partner) {
  return {
    travelId: partner.travelId,
    travelsName: partner.travelName || '',
    city: partner.cityTown || '',
    location: partner.location || partner.cityTown || '',
    joinedOn: new Date(partner.createdAt).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    rating: Number(partner.rating || 0),
    ratingCount: Number(partner.ratingCount || 0),
  };
}

const BUSINESS_LABEL_MAP = {
  sole_proprietorship: 'SOLE',
  llp: 'LLP',
  pvt_ltd: 'PVT',
  others: 'OTHERS',
};

export function formatCsTravel(t) {
  const enabledServices = Array.isArray(t.services)
    ? t.services.filter((s) => s.enabled !== false).map((s) => s.serviceKey)
    : [];

  const rawBiz = t.kyc?.businessType;
  const businessType = rawBiz
    ? BUSINESS_LABEL_MAP[rawBiz] || String(rawBiz).toUpperCase()
    : 'PENDING UPLOAD';

  const vehiclePricing = Array.isArray(t.vehiclePricing)
    ? t.vehiclePricing
        .filter((vp) => vp.vehicleEnabled || vp.pricingEnabled)
        .map((vp) => ({
          id: vp.id,
          vehicleKey: vp.vehicleKey,
          customName: vp.customName || null,
          vehicleEnabled: Boolean(vp.vehicleEnabled),
          tripCategory: vp.tripCategory,
          serviceKey: vp.serviceKey,
          pricingEnabled: Boolean(vp.pricingEnabled),
          driverPrice: vp.driverPrice != null ? String(vp.driverPrice) : null,
          vehicleRent: vp.vehicleRent != null ? String(vp.vehicleRent) : null,
          kmLimit: vp.kmLimit != null ? Number(vp.kmLimit) : null,
          pricePerKm: vp.pricePerKm != null ? String(vp.pricePerKm) : null,
        }))
    : [];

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
    location: (t.location || t.kyc?.travelsLocation || '—').toUpperCase(),
    email: t.email || '—',
    mobileNumber: t.mobileNumber || '',
    managerName: (t.managerName || '—').toUpperCase(),
    managerMobile: t.managerMobile || '—',
    username: t.username || '',
    businessType,
    incorporationCert: t.kyc?.incorporationCert || 'PENDING UPLOAD',
    businessPan: t.kyc?.businessPan || 'PENDING UPLOAD',
    gstinNumber: t.kyc?.gstinNumber || 'PENDING UPLOAD',
    gstCert: t.kyc?.gstCert || 'PENDING UPLOAD',
    kycStatus: t.kyc?.kycStatus || t.onboardingStatus || 'pending',
    services: enabledServices,
    vehiclePricing,
    packages: (t.packages || []).map((p, idx) => ({
      id: p.id,
      serial: p.serial || String(idx + 1).padStart(2, '0'),
      name: p.name,
      description: p.description || '',
      price: String(p.price),
      status: p.status || 'PENDING',
      rejectionReason: p.rejectionReason || null,
    })),
    status: t.status || 'ACTIVE',
  };
}
