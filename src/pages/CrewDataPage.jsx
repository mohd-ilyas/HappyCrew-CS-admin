import React, { useState, useMemo } from 'react';
import { Eye, X, Search } from 'lucide-react';
import {
  fetchBankKycByCrewId,
  fetchPersonalKycByCrewId,
  fetchVehiclesByCrewId,
  updateCrewVehicleStatus,
} from '../services/csApi';

export default function CrewDataPage({ crewList, onToggleCrewStatus, readOnly = false }) {
  const [searchQuery, setSearchQuery] = useState('');

  // Personal & Bank KYC read-only modals
  const [personalModal, setPersonalModal] = useState(null);
  const [bankModal, setBankModal] = useState(null);
  const [loadingKyc, setLoadingKyc] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  // Modal 1: Vehicle Details list for a crew member
  const [crewVehiclesModal, setCrewVehiclesModal] = useState(null); // { crew, vehicles: [] }
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  // Modal 2: Single vehicle inspection
  const [selectedVehicle, setSelectedVehicle] = useState(null);

  // Modal 3: Reason prompt for Reject or Block Vehicle
  const [reasonModal, setReasonModal] = useState(null); // { crewId, vehicle, action: 'REJECTED' | 'BLOCKED' }
  const [reasonText, setReasonText] = useState('');

  // Account-level block reason modal
  const [blockAccountModal, setBlockAccountModal] = useState(null);
  const [blockAccountReason, setBlockAccountReason] = useState('');

  const filteredCrew = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return crewList;
    return crewList.filter(
      (c) =>
        c.crewId.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q) ||
        (c.number || '').includes(q)
    );
  }, [crewList, searchQuery]);

  const handleOpenPersonal = async (crew) => {
    setLoadingKyc(true);
    setPersonalModal({ crewId: crew.crewId, fullName: crew.fullName, mobile: crew.number });
    try {
      const details = await fetchPersonalKycByCrewId(crew.crewId);
      setPersonalModal((prev) => (prev ? details : null));
    } finally {
      setLoadingKyc(false);
    }
  };

  const handleOpenBank = async (crew) => {
    if (crew.bankStatus !== 'APPROVED') return;
    setLoadingKyc(true);
    setBankModal({ crewId: crew.crewId, fullName: crew.fullName });
    try {
      const details = await fetchBankKycByCrewId(crew.crewId);
      setBankModal((prev) =>
        prev && details?.bankStatus === 'APPROVED' ? details : null
      );
    } finally {
      setLoadingKyc(false);
    }
  };

  const handleOpenVehicles = async (crew) => {
    setLoadingVehicles(true);
    setCrewVehiclesModal({ crew, vehicles: [] });
    try {
      const vehicles = await fetchVehiclesByCrewId(crew.crewId);
      const approvedOnly = (vehicles || []).filter((v) => v.status === 'APPROVED');
      setCrewVehiclesModal((prev) => (prev ? { crew, vehicles: approvedOnly } : null));
    } finally {
      setLoadingVehicles(false);
    }
  };

  const applyVehicleDecision = async (crewId, vehicleId, status, reason = '') => {
    // Optimistic instant UI update & close modals
    setCrewVehiclesModal((prev) =>
      prev
        ? {
            ...prev,
            vehicles: prev.vehicles.map((v) =>
              v.vehicleId === vehicleId ? { ...v, status, reason } : v
            ),
          }
        : prev
    );
    setSelectedVehicle(null);
    setReasonModal(null);
    setReasonText('');

    try {
      const updated = await updateCrewVehicleStatus(crewId, vehicleId, { status, reason });
      setCrewVehiclesModal((prev) =>
        prev
          ? {
              ...prev,
              vehicles: prev.vehicles.map((v) => (v.vehicleId === vehicleId ? updated : v)),
            }
          : prev
      );
    } catch {
      // ignore transient errors; next sync reconciles
    }
  };

  const handleSubmitReason = async (e) => {
    e.preventDefault();
    if (!reasonText.trim() || !reasonModal) return;
    await applyVehicleDecision(
      reasonModal.crewId,
      reasonModal.vehicle.vehicleId,
      reasonModal.action,
      reasonText.trim()
    );
  };

  return (
    <div>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">06 Crew Data</h2>
        <div className="relative w-full sm:w-64">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="SEARCH CREW ID OR NAME..."
            className="w-full border border-black pl-8 pr-2 py-1 font-mono text-[11px] uppercase focus:outline-none"
          />
        </div>
      </div>

      {/* Main Table */}
      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2.5 border-r border-white/25">Crew ID</th>
              <th className="p-2.5 border-r border-white/25">Joined On</th>
              <th className="p-2.5 border-r border-white/25">Full Name</th>
              <th className="p-2.5 border-r border-white/25">Number</th>
              <th className="p-2.5 border-r border-white/25 text-center">No of Vehicles</th>
              <th className="p-2.5 border-r border-white/25 text-center">Personal KYC</th>
              <th className="p-2.5 border-r border-white/25 text-center">Bank KYC</th>
              <th className="p-2.5 border-r border-white/25 text-center">View Vehicles</th>
              <th className="p-2.5 border-r border-white/25">Referred by</th>
              <th className={readOnly ? 'p-2.5' : 'p-2.5 border-r border-white/25'}>Referred to</th>
              {!readOnly && <th className="p-2.5 text-center">Action</th>}
            </tr>
          </thead>
          <tbody>
            {filteredCrew.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-6 text-center text-neutral-500 uppercase">
                  No crew records found.
                </td>
              </tr>
            ) : (
              filteredCrew.map((c, i) => (
                <tr key={c.crewId} className={`border-t border-black ${i % 2 ? 'bg-neutral-50' : ''}`}>
                  <td className="p-2.5 border-r border-black font-bold">{c.crewId}</td>
                  <td className="p-2.5 border-r border-black">{c.joinedOn}</td>
                  <td className="p-2.5 border-r border-black font-semibold">{c.fullName}</td>
                  <td className="p-2.5 border-r border-black">{c.number}</td>
                  <td className="p-2.5 border-r border-black text-center font-bold">{c.noOfVehicles}</td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      onClick={() => handleOpenPersonal(c)}
                      className="inline-flex items-center justify-center border border-black p-1.5 hover:bg-black hover:text-white cursor-pointer"
                      title="View Personal KYC"
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      disabled={c.bankStatus !== 'APPROVED'}
                      onClick={() => handleOpenBank(c)}
                      className="inline-flex items-center gap-1 border border-black px-2 py-1 hover:bg-black hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={
                        c.bankStatus === 'APPROVED'
                          ? 'View Approved Bank KYC'
                          : 'Bank KYC not approved yet'
                      }
                    >
                      <Eye size={14} />
                      {c.bankStatus !== 'APPROVED' && (
                        <span className="text-[9px] font-bold uppercase">
                          {c.bankStatus || 'NULL'}
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      disabled={c.noOfVehicles === 0}
                      onClick={() => handleOpenVehicles(c)}
                      className="inline-flex items-center gap-1 border border-black px-2 py-1 hover:bg-black hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={
                        c.noOfVehicles > 0
                          ? 'View Approved Vehicles'
                          : 'Vehicle KYC pending approval'
                      }
                    >
                      <Eye size={14} />
                      {c.noOfVehicles === 0 && (
                        <span className="text-[9px] font-bold uppercase">
                          {c.vehicleStatus || 'PENDING'}
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black">{c.referredBy}</td>
                  <td className={readOnly ? 'p-2.5' : 'p-2.5 border-r border-black'}>{c.referredTo}</td>
                  {!readOnly && (
                    <td className="p-2.5 text-center">
                      {c.status === 'DELETED' ? (
                        <span className="inline-block px-2.5 py-1 text-[10px] font-bold uppercase border border-black bg-neutral-200 text-black">
                          Deleted
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            if (c.status === 'ACTIVE') {
                              setBlockAccountReason('');
                              setBlockAccountModal(c);
                            } else {
                              onToggleCrewStatus(c.crewId, { status: 'ACTIVE', reason: '' });
                            }
                          }}
                          className={`px-2.5 py-1 text-[10px] font-bold uppercase border border-black cursor-pointer ${
                            c.status === 'ACTIVE'
                              ? 'bg-white text-black hover:bg-black hover:text-white'
                              : 'bg-black text-white'
                          }`}
                        >
                          {c.status === 'ACTIVE' ? 'Block' : 'Unblock'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ==================== MODAL 1: VEHICLE DETAILS LIST ==================== */}
      {crewVehiclesModal && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-xl shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Vehicle Details — {crewVehiclesModal.crew.crewId}</span>
              <button onClick={() => setCrewVehiclesModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-2.5 font-mono text-xs">
              {loadingVehicles ? (
                <div className="p-4 text-center border border-black bg-neutral-50 uppercase">
                  Fetching vehicles for {crewVehiclesModal.crew.crewId}...
                </div>
              ) : crewVehiclesModal.vehicles.length === 0 ? (
                <div className="p-4 text-center border border-black bg-neutral-50 uppercase text-neutral-500">
                  No vehicles added for this crew member.
                </div>
              ) : (
                crewVehiclesModal.vehicles.map((v) => (
                  <div
                    key={v.vehicleId}
                    className="border border-black px-3 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-neutral-50"
                  >
                    <div className="flex items-center gap-5">
                      <span className="font-bold">{v.serial}</span>
                      <span className="uppercase">{v.shortType}</span>
                      <span className="font-semibold">{v.regNumber}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 text-[9px] font-bold border border-black ${
                          v.status === 'APPROVED' ? 'bg-black text-white' : 'bg-white text-black'
                        }`}
                      >
                        {v.status}
                      </span>
                      <button
                        onClick={() => setSelectedVehicle(v)}
                        className="border border-black p-1 hover:bg-black hover:text-white cursor-pointer"
                        title="Inspect Vehicle"
                      >
                        <Eye size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: SINGLE VEHICLE REVIEW ==================== */}
      {selectedVehicle && crewVehiclesModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0 z-10">
              <span>
                {selectedVehicle.regNumber} — {selectedVehicle.status}
              </span>
              <button onClick={() => setSelectedVehicle(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-4 font-mono text-xs">
              {/* RC & Vehicle Specs */}
              <div className="border border-black p-3 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <CrewField label="Vehicle Category" value={selectedVehicle.vehicleTypeSelected} />
                  <CrewField label="Sub Category" value={selectedVehicle.subCategory || selectedVehicle.vehicleType} />
                  <CrewField
                    label="Service Type"
                    value={
                      selectedVehicle.serviceTier === 'commercial_vehicle'
                        ? 'Commercial Vehicle'
                        : selectedVehicle.serviceTier === 'private_vehicle'
                          ? 'Private Vehicle'
                          : selectedVehicle.serviceTier || selectedVehicle.commercialServiceType
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewField label="RC Number" value={selectedVehicle.rcNumber} />
                  <CrewField label="Chassis Number" value={selectedVehicle.chassisNumber} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewField label="Maker Class as per RC" value={selectedVehicle.makerClass} />
                  <CrewField label="Brand Name" value={selectedVehicle.brandName} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewField label="Date of Manufacture" value={selectedVehicle.dateOfManufacture} />
                  <CrewField label="Registration Date" value={selectedVehicle.registrationDate} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewField label="Fuel Type" value={selectedVehicle.fuelType} />
                  <CrewField label="Registration State" value={selectedVehicle.registrationState} />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <CrewField label="Passenger Capacity" value={selectedVehicle.passengerCapacity} />
                  <CrewField label="Vehicle Color" value={selectedVehicle.vehicleColor} />
                  <CrewField label="AC Available" value={selectedVehicle.acAvailable} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewDocPreview
                    onPreview={setPreviewImage}
                    label="RC Upload (Front)"
                    src={selectedVehicle.rcFrontUrl || selectedVehicle.rcUrl}
                  />
                  <CrewDocPreview
                    onPreview={setPreviewImage}
                    label="RC Upload (Back)"
                    src={selectedVehicle.rcBackUrl}
                  />
                </div>
              </div>

              {/* Ownership */}
              <div className="border border-black p-3 space-y-2.5">
                <CrewField label="Ownership Type" value={(selectedVehicle.ownershipType || '').toUpperCase()} />
                {String(selectedVehicle.ownershipType || '').toLowerCase().includes('friend') && (
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-black/20">
                    <CrewField label="Owner Name" value={selectedVehicle.ownerName} />
                    <CrewField label="Owner Aadhar" value={selectedVehicle.ownerAadharNumber} />
                    <CrewField label="Owner Mobile" value={selectedVehicle.ownerMobile} />
                    <CrewField label="Owner Relationship" value={selectedVehicle.ownerRelationship} />
                  </div>
                )}
                {String(selectedVehicle.ownershipType || '').trim().toLowerCase() === 'rent' && (
                  <div className="space-y-2.5 pt-2 border-t border-black/20">
                    <div className="grid grid-cols-2 gap-2.5">
                      <CrewField label="Rental Agency Name" value={selectedVehicle.rentalAgencyName} />
                      <CrewField label="Manager Name" value={selectedVehicle.rentalAgencyManagerName} />
                      <CrewField label="Agency Number" value={selectedVehicle.rentalAgencyNumber} />
                      <CrewField label="Agreement Expiry" value={selectedVehicle.agreementExpiryDate} />
                    </div>
                    <CrewField label="Agency Address" value={selectedVehicle.rentalAgencyAddress} />
                    <CrewDocPreview
                      onPreview={setPreviewImage}
                      label="Rental Agreement"
                      src={selectedVehicle.rentalAgencyAgreementUrl}
                    />
                  </div>
                )}
              </div>

              {/* Vehicle Photos */}
              <div className="border border-black p-3">
                <div className="text-[10px] font-bold uppercase mb-2">Vehicle Photos</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <CrewDocPreview onPreview={setPreviewImage} label="Vehicle Number Plate [Either Front or Back]" src={selectedVehicle.numberPlateUrl} />
                  <CrewDocPreview onPreview={setPreviewImage} label="Front View" src={selectedVehicle.frontViewUrl} />
                  <CrewDocPreview onPreview={setPreviewImage} label="Back View" src={selectedVehicle.backViewUrl} />
                  <CrewDocPreview onPreview={setPreviewImage} label="Left Side" src={selectedVehicle.leftSideUrl} />
                  <CrewDocPreview onPreview={setPreviewImage} label="Right Side" src={selectedVehicle.rightSideUrl} />
                  <CrewDocPreview onPreview={setPreviewImage} label="With Rider" src={selectedVehicle.frontViewWithRiderUrl} />
                  {(selectedVehicle.insideViewUrl ||
                    selectedVehicle.vehicleInsideUrl ||
                    selectedVehicle.vehicleCategory === '4 Wheeler') && (
                    <CrewDocPreview
                      onPreview={setPreviewImage}
                      label="Vehicle Inside Photo"
                      src={selectedVehicle.insideViewUrl || selectedVehicle.vehicleInsideUrl}
                    />
                  )}
                </div>
              </div>

              {selectedVehicle.vehicleFitnessCertUrl && (
                <div className="border border-black p-3 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase">Vehicle Fitness Certificate</div>
                  <CrewDocPreview
                    onPreview={setPreviewImage}
                    label="Vehicle Fitness Certificate"
                    src={selectedVehicle.vehicleFitnessCertUrl}
                  />
                </div>
              )}

              {/* Insurance */}
              <div className="border border-black p-3 space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewField label="Has Insurance" value={selectedVehicle.hasInsurance} />
                  <CrewField label="Insurance Acknowledgement" value={selectedVehicle.insuranceAcknowledgement} />
                </div>
                {(selectedVehicle.insuranceProvider || selectedVehicle.insurancePolicyNumber || selectedVehicle.insuranceUrl) && (
                  <>
                    <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-black/20">
                      <CrewField label="Insurance Provider" value={selectedVehicle.insuranceProvider} />
                      <CrewField label="Policy Number" value={selectedVehicle.insurancePolicyNumber} />
                      <CrewField label="Insurance Expiry" value={selectedVehicle.insuranceExpiryDate} />
                    </div>
                    <CrewDocPreview onPreview={setPreviewImage} label="Insurance Document" src={selectedVehicle.insuranceUrl} />
                  </>
                )}
              </div>

              {selectedVehicle.reason && (
                <div className="border border-black p-2 bg-neutral-100">
                  <span className="block text-[9px] uppercase text-neutral-500">Last Reason</span>
                  <span>{selectedVehicle.reason}</span>
                </div>
              )}

              {!readOnly && (
                <div className="flex items-center gap-2 pt-2 border-t border-black">
                  {selectedVehicle.status === 'BLOCKED' ? (
                    <button
                      onClick={() =>
                        applyVehicleDecision(
                          crewVehiclesModal.crew.crewId,
                          selectedVehicle.vehicleId,
                          'APPROVED',
                          ''
                        )
                      }
                      className="w-full bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 cursor-pointer"
                    >
                      Unblock Vehicle
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setReasonText('');
                        setReasonModal({
                          crewId: crewVehiclesModal.crew.crewId,
                          vehicle: selectedVehicle,
                          action: 'BLOCKED',
                        });
                      }}
                      className="w-full border border-black py-2 font-bold uppercase hover:bg-black hover:text-white cursor-pointer"
                    >
                      Block Vehicle
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: ENTER REJECTED REASON ==================== */}
      {reasonModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReason}
            className="bg-white border-2 border-black w-full max-w-sm shadow-[5px_5px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Enter Rejected Reason</span>
              <button type="button" onClick={() => setReasonModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-3 font-mono text-xs">
              <textarea
                rows={4}
                required
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Enter reason message..."
                className="w-full border border-black p-2.5 text-xs focus:outline-none focus:bg-neutral-50"
              />
              <button
                type="submit"
                disabled={!reasonText.trim()}
                className="w-full bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                Submit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL 4: CREW PERSONAL KYC (READ-ONLY) ==================== */}
      {personalModal && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0 z-10">
              <span>Personal KYC — {personalModal.crewId}</span>
              <button onClick={() => setPersonalModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-4 font-mono text-xs">
              {loadingKyc && (
                <div className="p-2 text-center uppercase border border-black bg-neutral-50">
                  Fetching Personal KYC...
                </div>
              )}

              <div className="border border-black p-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-3 items-start">
                  <div className="flex-1 w-full space-y-2.5">
                    <CrewField label="Full Name as per Aadhar" value={personalModal.fullName} />
                    <div className="grid grid-cols-2 gap-2.5">
                      <CrewField label="Mobile Number" value={personalModal.mobile} />
                      <CrewField
                        label="Gmail [Optional]"
                        value={personalModal.gmail || personalModal.email || 'NULL'}
                      />
                    </div>
                    <CrewField label="UserName" value={personalModal.username} />
                  </div>
                  <div className="w-28 shrink-0 self-center sm:self-start">
                    <span className="block font-bold mb-1 text-[10px] uppercase text-center">
                      Live Photo
                    </span>
                    {personalModal.profilePhotoUrl ? (
                      <div
                        className="relative group cursor-pointer border-2 border-black bg-neutral-50 w-28 h-36 overflow-hidden"
                        onClick={() =>
                          setPreviewImage({
                            label: 'Live Profile Photo',
                            src: personalModal.profilePhotoUrl,
                          })
                        }
                      >
                        <img
                          key={personalModal.profilePhotoUrl}
                          src={personalModal.profilePhotoUrl}
                          alt="Live Profile Photo"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="bg-white border border-black p-1 text-black">
                            <Eye size={14} />
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-28 h-36 border-2 border-dashed border-black/50 bg-neutral-50 flex items-center justify-center text-[10px] text-neutral-500 text-center p-2 uppercase">
                        No Live Photo
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <CrewField label="DOB" value={personalModal.dob} />
                  <CrewField label="AGE" value={personalModal.age} />
                  <CrewField label="Your Gender" value={personalModal.gender} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewField label="Languages Known" value={personalModal.languagesKnown} />
                  <CrewField label="Referral Code" value={personalModal.referralCode} />
                </div>
              </div>

              <div className="border border-black p-3 space-y-3">
                <CrewField
                  label="Aadhar card Number"
                  value={personalModal.aadharNumber || personalModal.aadhaarNumber}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <CrewDocPreview
                    onPreview={setPreviewImage}
                    label="Aadhar Front"
                    src={personalModal.aadharFrontUrl || personalModal.aadhaarFrontUrl}
                  />
                  <CrewDocPreview
                    onPreview={setPreviewImage}
                    label="Aadhar Back"
                    src={personalModal.aadharBackUrl || personalModal.aadhaarBackUrl}
                  />
                </div>
                <div className="pt-2 border-t border-black/20 space-y-2">
                  <CrewField label="Pan card Number" value={personalModal.panNumber} />
                  <div className="grid grid-cols-2 gap-2.5">
                    <CrewDocPreview onPreview={setPreviewImage} label="PAN Front" src={personalModal.panFrontUrl} />
                    <CrewDocPreview onPreview={setPreviewImage} label="PAN Back" src={personalModal.panBackUrl} />
                  </div>
                </div>
                <div className="pt-2 border-t border-black/20 space-y-2">
                  <CrewField label="Driving License Number" value={personalModal.dlNumber} />
                  <div className="grid grid-cols-2 gap-2.5">
                    <CrewDocPreview onPreview={setPreviewImage} label="DL Front" src={personalModal.dlFrontUrl} />
                    <CrewDocPreview onPreview={setPreviewImage} label="DL Back" src={personalModal.dlBackUrl} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-black/20">
                  <CrewDocPreview onPreview={setPreviewImage} label="Fitness Certificate" src={personalModal.fitnessCertUrl} />
                  <CrewDocPreview onPreview={setPreviewImage} label="Police NOC" src={personalModal.policeNocUrl} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 5: CREW BANK KYC (READ-ONLY) ==================== */}
      {bankModal && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0 z-10">
              <span>Bank KYC — {bankModal.crewId}</span>
              <button onClick={() => setBankModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-3 font-mono text-xs">
              {loadingKyc && (
                <div className="p-2 text-center uppercase border border-black bg-neutral-50">
                  Fetching Bank KYC...
                </div>
              )}
              <div className="border border-black p-3 space-y-2.5">
                <CrewField label="UPI ID [For PayOuts]" value={bankModal.upiId} />
                <CrewField
                  label="Bank Holder Name"
                  value={bankModal.bankHolderName || bankModal.accountHolderName}
                />
                <CrewField label="Account Number" value={bankModal.accountNumber} />
                <div className="grid grid-cols-3 gap-2.5">
                  <CrewField label="IFSC Code" value={bankModal.ifscCode} />
                  <CrewField label="Bank Name" value={bankModal.bankName} />
                  <CrewField label="Branch Name" value={bankModal.branchName} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 6: IMAGE LIGHTBOX PREVIEW ==================== */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white border-2 border-black w-full max-w-3xl shadow-[6px_6px_0px_0px_#000]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span className="flex items-center gap-2">
                <Eye size={14} />
                {previewImage.label}
              </span>
              <button type="button" onClick={() => setPreviewImage(null)} className="cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="p-3 bg-neutral-100 flex items-center justify-center max-h-[82vh] overflow-auto">
              <img
                src={previewImage.src}
                alt={previewImage.label}
                className="max-w-full max-h-[76vh] object-contain border border-black bg-white"
              />
            </div>
          </div>
        </div>
      )}
      {/* ==================== MODAL 7: BLOCK CREW ACCOUNT REASON ==================== */}
      {blockAccountModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!blockAccountReason.trim()) return;
              onToggleCrewStatus(blockAccountModal.crewId, {
                status: 'BLOCKED',
                reason: blockAccountReason.trim(),
              });
              setBlockAccountModal(null);
              setBlockAccountReason('');
            }}
            className="bg-white border-2 border-black w-full max-w-sm shadow-[5px_5px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Block Crew — {blockAccountModal.crewId}</span>
              <button
                type="button"
                onClick={() => setBlockAccountModal(null)}
                className="cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-3 font-mono text-xs">
              <textarea
                rows={4}
                required
                value={blockAccountReason}
                onChange={(e) => setBlockAccountReason(e.target.value)}
                placeholder="Enter reason for blocking (shown to driver on login / active session)..."
                className="w-full border border-black p-2.5 text-xs focus:outline-none focus:bg-neutral-50"
              />
              <button
                type="submit"
                disabled={!blockAccountReason.trim()}
                className="w-full bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                Submit Block
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function CrewField({ label, value }) {
  const displayValue = value === undefined || value === null ? '' : String(value);
  return (
    <div>
      <label className="block font-bold mb-0.5 text-[11px]">{label}</label>
      <input
        type="text"
        readOnly
        value={displayValue}
        placeholder="—"
        className="w-full border border-black px-2.5 py-1.5 bg-neutral-50 text-xs focus:outline-none placeholder:text-neutral-400"
      />
    </div>
  );
}

function CrewDocPreview({ label, src, onPreview }) {
  if (!src) {
    return (
      <div>
        <span className="block font-bold mb-1 text-[10px] uppercase">{label}</span>
        <div className="w-full h-24 border border-dashed border-black/40 bg-neutral-50 flex items-center justify-center text-[10px] text-neutral-400 uppercase">
          No Upload
        </div>
      </div>
    );
  }
  const open = () => onPreview?.({ label, src });
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="font-bold text-[10px] uppercase">{label}</span>
        <button
          type="button"
          onClick={open}
          className="inline-flex items-center gap-1 border border-black px-1.5 py-0.5 text-[10px] font-bold uppercase hover:bg-black hover:text-white cursor-pointer"
        >
          <Eye size={12} />
          <span>Preview</span>
        </button>
      </div>
      <img
        src={src}
        alt={label}
        onClick={open}
        className="w-full h-24 object-cover border border-black bg-neutral-50 cursor-pointer"
      />
    </div>
  );
}
