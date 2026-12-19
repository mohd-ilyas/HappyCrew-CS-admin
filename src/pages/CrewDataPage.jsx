import React, { useState, useMemo } from 'react';
import { Eye, X, Search } from 'lucide-react';
import { fetchVehiclesByCrewId, updateCrewVehicleStatus } from '../services/csApi';

export default function CrewDataPage({ crewList, onToggleCrewStatus }) {
  const [searchQuery, setSearchQuery] = useState('');

  // Modal 1: Vehicle Details list for a crew member
  const [crewVehiclesModal, setCrewVehiclesModal] = useState(null); // { crew, vehicles: [] }
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  // Modal 2: Single vehicle inspection
  const [selectedVehicle, setSelectedVehicle] = useState(null);

  // Modal 3: Reason prompt for Reject or Block Vehicle
  const [reasonModal, setReasonModal] = useState(null); // { crewId, vehicle, action: 'REJECTED' | 'BLOCKED' }
  const [reasonText, setReasonText] = useState('');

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

  const handleOpenVehicles = async (crew) => {
    setLoadingVehicles(true);
    setCrewVehiclesModal({ crew, vehicles: [] });
    try {
      const vehicles = await fetchVehiclesByCrewId(crew.crewId);
      setCrewVehiclesModal({ crew, vehicles });
    } finally {
      setLoadingVehicles(false);
    }
  };

  const applyVehicleDecision = async (crewId, vehicleId, status, reason = '') => {
    const updated = await updateCrewVehicleStatus(crewId, vehicleId, { status, reason });
    setCrewVehiclesModal((prev) =>
      prev
        ? {
            ...prev,
            vehicles: prev.vehicles.map((v) => (v.vehicleId === vehicleId ? updated : v)),
          }
        : prev
    );
    setSelectedVehicle(null);
    setReasonModal(null);
    setReasonText('');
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
        <div className="relative w-64">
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
              <th className="p-2.5 border-r border-white/25 text-center">View Vehicles</th>
              <th className="p-2.5 border-r border-white/25">Referred by</th>
              <th className="p-2.5 border-r border-white/25">Referred to</th>
              <th className="p-2.5 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredCrew.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-neutral-500 uppercase">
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
                      onClick={() => handleOpenVehicles(c)}
                      className="inline-flex items-center justify-center border border-black p-1.5 hover:bg-black hover:text-white cursor-pointer"
                      title="View Vehicles"
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black">{c.referredBy}</td>
                  <td className="p-2.5 border-r border-black">{c.referredTo}</td>
                  <td className="p-2.5 text-center">
                    <button
                      onClick={() => onToggleCrewStatus(c.crewId)}
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase border border-black cursor-pointer ${
                        c.status === 'ACTIVE'
                          ? 'bg-white text-black hover:bg-black hover:text-white'
                          : 'bg-black text-white'
                      }`}
                    >
                      {c.status === 'ACTIVE' ? 'Block' : 'Unblock'}
                    </button>
                  </td>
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
          <div className="bg-white border-2 border-black w-full max-w-md shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>{selectedVehicle.regNumber}</span>
              <button onClick={() => setSelectedVehicle(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-3 font-mono text-xs">
              <div>
                <label className="block font-bold mb-0.5 text-[11px]">Vehicle type selected</label>
                <input
                  type="text"
                  readOnly
                  value={selectedVehicle.vehicleTypeSelected}
                  className="w-full border border-black px-2.5 py-1.5 bg-neutral-50 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold mb-0.5 text-[11px]">Vehicle type</label>
                <input
                  type="text"
                  readOnly
                  value={selectedVehicle.vehicleType}
                  className="w-full border border-black px-2.5 py-1.5 bg-neutral-50 text-xs focus:outline-none"
                />
              </div>

              {selectedVehicle.reason && (
                <div className="border border-black p-2 bg-neutral-100">
                  <span className="block text-[9px] uppercase text-neutral-500">Last Reason</span>
                  <span>{selectedVehicle.reason}</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2 border-t border-black">
                <button
                  onClick={() =>
                    applyVehicleDecision(
                      crewVehiclesModal.crew.crewId,
                      selectedVehicle.vehicleId,
                      'APPROVED'
                    )
                  }
                  className="flex-1 bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 cursor-pointer"
                >
                  Approve
                </button>
                <button
                  onClick={() => {
                    setReasonText('');
                    setReasonModal({
                      crewId: crewVehiclesModal.crew.crewId,
                      vehicle: selectedVehicle,
                      action: 'REJECTED',
                    });
                  }}
                  className="flex-1 border border-black py-2 font-bold uppercase hover:bg-neutral-100 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  onClick={() => {
                    setReasonText('');
                    setReasonModal({
                      crewId: crewVehiclesModal.crew.crewId,
                      vehicle: selectedVehicle,
                      action: 'BLOCKED',
                    });
                  }}
                  className="flex-1 border border-black py-2 font-bold uppercase hover:bg-black hover:text-white cursor-pointer"
                >
                  Block Vehicle
                </button>
              </div>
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
    </div>
  );
}
