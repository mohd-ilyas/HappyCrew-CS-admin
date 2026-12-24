import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Eye, Search, X } from 'lucide-react';

export default function DeletedVehiclesPage({ records }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('desc');
  const [selectedRecord, setSelectedRecord] = useState(null);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (records || []).filter((r) => {
      if (statusFilter !== 'ALL' && r.vehicleStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (r.crewId || '').toLowerCase().includes(q) ||
        (r.fullName || '').toLowerCase().includes(q) ||
        (r.rcNumber || '').toLowerCase().includes(q) ||
        (r.modelName || '').toLowerCase().includes(q) ||
        (r.category || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const ta = a.deletedAtMs || 0;
      const tb = b.deletedAtMs || 0;
      return sortOrder === 'desc' ? tb - ta : ta - tb;
    });
  }, [records, searchQuery, statusFilter, sortOrder]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black pb-2 mb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-black uppercase">10 Deleted Vehicles</h2>
          <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
            TOTAL: {String(filteredAndSorted.length).padStart(2, '0')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-black bg-white px-2 py-1 font-mono text-[11px] font-bold uppercase cursor-pointer focus:outline-none"
            aria-label="Filter by vehicle status"
          >
            <option value="ALL">Status: All</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <div className="relative w-64">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500"
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH CREW ID, NAME OR RC..."
              className="w-full border border-black pl-8 pr-2 py-1 font-mono text-[11px] uppercase focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center gap-1.5 border border-black px-2.5 py-1 font-mono text-[11px] font-bold uppercase hover:bg-black hover:text-white cursor-pointer"
            title="Sort by Deleted Date"
          >
            <ArrowUpDown size={13} />
            <span>{sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
          </button>
        </div>
      </div>

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2.5 border-r border-white/25">Deleted At</th>
              <th className="p-2.5 border-r border-white/25">Crew ID</th>
              <th className="p-2.5 border-r border-white/25">Crew Name</th>
              <th className="p-2.5 border-r border-white/25">Deleted Vehicle</th>
              <th className="p-2.5 border-r border-white/25 text-center">Vehicle Status</th>
              <th className="p-2.5 text-center">Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-neutral-500 uppercase">
                  No deleted vehicles found.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((r, idx) => {
                const isApproved = r.vehicleStatus === 'APPROVED';
                return (
                  <tr
                    key={r.id}
                    className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                  >
                    <td className="p-2.5 border-r border-black whitespace-nowrap">
                      {r.deletedAt || '—'}
                    </td>
                    <td className="p-2.5 border-r border-black font-bold whitespace-nowrap">
                      {r.crewId}
                    </td>
                    <td className="p-2.5 border-r border-black font-semibold">
                      {r.fullName || '—'}
                    </td>
                    <td className="p-2.5 border-r border-black">
                      <div className="font-bold">
                        Vehicle {r.serial} • {r.category}
                      </div>
                      <div className="text-[11px] text-neutral-600">
                        {r.modelName && r.modelName !== '—' ? `${r.modelName} • ` : ''}
                        RC: {r.rcNumber || '—'} • Ownership: {r.ownershipType || '—'}
                      </div>
                    </td>
                    <td className="p-2.5 border-r border-black text-center">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-bold border border-black uppercase ${
                          isApproved ? 'bg-black text-white' : 'bg-neutral-200 text-black'
                        }`}
                      >
                        {r.vehicleStatus}
                      </span>
                      {!isApproved && r.rejectionReason ? (
                        <div className="text-[10px] text-neutral-700 mt-1">
                          Reason: {r.rejectionReason}
                        </div>
                      ) : null}
                    </td>
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedRecord(r)}
                        className="inline-flex items-center gap-1 border border-black px-2 py-1 hover:bg-black hover:text-white cursor-pointer"
                        title="View Deleted Vehicle Details"
                      >
                        <Eye size={14} />
                        <span className="text-[10px] font-bold uppercase">View</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-2xl max-h-[88vh] flex flex-col">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>
                Deleted Vehicle {selectedRecord.serial} — {selectedRecord.crewId} (
                {selectedRecord.fullName})
              </span>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="p-0.5 hover:opacity-75 cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto font-mono text-xs space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border border-black p-3 bg-neutral-50">
                <DetailField label="Crew ID" value={selectedRecord.crewId} />
                <DetailField label="Crew Name" value={selectedRecord.fullName} />
                <DetailField label="Deleted At" value={selectedRecord.deletedAt} />
                <DetailField label="Vehicle No." value={selectedRecord.serial} />
                <DetailField label="Category" value={selectedRecord.category} />
                <DetailField label="Status At Delete" value={selectedRecord.vehicleStatus} />
                <DetailField label="Ownership" value={selectedRecord.ownershipType} />
                <DetailField label="RC Number" value={selectedRecord.rcNumber} />
                <DetailField label="Model" value={selectedRecord.modelName} />
              </div>

              {selectedRecord.vehicleStatus === 'REJECTED' && selectedRecord.rejectionReason ? (
                <div className="border border-black p-2.5 bg-neutral-100">
                  <span className="font-bold uppercase">Rejection Reason: </span>
                  <span>{selectedRecord.rejectionReason}</span>
                </div>
              ) : null}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border border-black p-3">
                <DetailField label="Chassis Number" value={selectedRecord.vehicleSnapshot?.chassisNumber} />
                <DetailField label="Maker Class" value={selectedRecord.vehicleSnapshot?.makerClass} />
                <DetailField label="Brand Name" value={selectedRecord.vehicleSnapshot?.brandName} />
                <DetailField label="Color" value={selectedRecord.vehicleSnapshot?.vehicleColor} />
                <DetailField label="Fuel Type" value={selectedRecord.vehicleSnapshot?.fuelType} />
                <DetailField label="Reg. State" value={selectedRecord.vehicleSnapshot?.registrationState} />
                <DetailField
                  label="Insurance Provider"
                  value={selectedRecord.vehicleSnapshot?.insuranceProvider}
                />
                <DetailField
                  label="Policy No."
                  value={selectedRecord.vehicleSnapshot?.insurancePolicyNumber}
                />
                <DetailField
                  label="PUCC Number"
                  value={selectedRecord.vehicleSnapshot?.puccNumber}
                />
                <DetailField
                  label="Permit Number"
                  value={selectedRecord.vehicleSnapshot?.permitNumber}
                />
                <DetailField
                  label="Passenger Capacity"
                  value={selectedRecord.vehicleSnapshot?.passengerCapacity}
                />
                <DetailField
                  label="Owner Name"
                  value={selectedRecord.vehicleSnapshot?.ownerName}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailField({ label, value }) {
  return (
    <div>
      <div className="text-[9px] font-bold uppercase text-neutral-500">{label}</div>
      <div className="font-semibold break-all">{value || '—'}</div>
    </div>
  );
}
