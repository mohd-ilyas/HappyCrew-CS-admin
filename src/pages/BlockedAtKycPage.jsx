import React, { useMemo, useState } from 'react';
import { ShieldAlert, Search, Eye, CheckCircle2, X } from 'lucide-react';

export function BlockedAtKycPage({ blockedCrew = [], loading = false, onUnblock }) {
  const [search, setSearch] = useState('');
  const [personalFilter, setPersonalFilter] = useState('ALL');
  const [bankFilter, setBankFilter] = useState('ALL');
  const [selected, setSelected] = useState(null);
  const [unblockingId, setUnblockingId] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blockedCrew.filter((item) => {
      if (q) {
        const match =
          (item.crewId || '').toLowerCase().includes(q) ||
          (item.driverId || '').toLowerCase().includes(q) ||
          (item.fullName || '').toLowerCase().includes(q) ||
          (item.mobile || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (personalFilter !== 'ALL' && (item.personalStatus || 'UNSUBMITTED') !== personalFilter) {
        return false;
      }
      if (bankFilter !== 'ALL' && (item.bankStatus || 'UNSUBMITTED') !== bankFilter) {
        return false;
      }
      return true;
    });
  }, [blockedCrew, search, personalFilter, bankFilter]);

  const handleUnblock = async (item) => {
    if (!onUnblock || unblockingId) return;
    setUnblockingId(item.crewId);
    try {
      await onUnblock(item.crewId);
      if (selected?.crewId === item.crewId) {
        setSelected(null);
      }
    } finally {
      setUnblockingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
            <ShieldAlert size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">BLOCKED [At KYC]</h2>
            <p className="text-xs text-slate-500">
              All currently blocked crew accounts (independent of PKYC / BKYC / VKYC statuses)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Crew ID, name, mobile..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-60 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <select
            value={personalFilter}
            onChange={(e) => setPersonalFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            aria-label="Filter by Personal KYC status"
          >
            <option value="ALL">Personal KYC: All</option>
            <option value="PENDING">PKYC: Pending</option>
            <option value="APPROVED">PKYC: Approved</option>
            <option value="REJECTED">PKYC: Rejected</option>
            <option value="UNSUBMITTED">PKYC: Unsubmitted</option>
          </select>
          <select
            value={bankFilter}
            onChange={(e) => setBankFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            aria-label="Filter by Bank KYC status"
          >
            <option value="ALL">Bank KYC: All</option>
            <option value="PENDING">BKYC: Pending</option>
            <option value="APPROVED">BKYC: Approved</option>
            <option value="REJECTED">BKYC: Rejected</option>
            <option value="UNSUBMITTED">BKYC: Unsubmitted</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="px-4 py-3">Crew / Driver</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Account & Online</th>
                <th className="px-4 py-3">Block Reason & Admin</th>
                <th className="px-4 py-3">KYC Section Statuses</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading blocked accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No blocked crew accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const vehicleSummary = (item.vehiclesList || [])
                    .map((v, i) => `V${i + 1}:${v.status}`)
                    .join(', ');
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{item.fullName || '—'}</div>
                        <div className="text-[11px] text-slate-500">Crew: {item.crewId}</div>
                        <div className="text-[10px] text-slate-400">Driver: {item.driverId}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">{item.mobile || '—'}</td>
                      <td className="px-4 py-3 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px]">
                          BLOCKED
                        </span>
                        <div className="text-[10px] font-semibold text-slate-500">
                          Online: {item.isOnline ? 'ONLINE' : 'OFFLINE'}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="text-red-700 font-semibold break-words">
                          {item.blockReason || '—'}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          By: {item.blockedBy || 'CS Admin'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          At: {item.blockedAt ? new Date(item.blockedAt).toLocaleString() : '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 space-y-0.5 text-[11px]">
                        <div>PKYC: {item.personalStatus || 'UNSUBMITTED'}</div>
                        <div>BKYC: {item.bankStatus || 'UNSUBMITTED'}</div>
                        <div>VKYC: {vehicleSummary || 'NONE'}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelected(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold"
                          >
                            <Eye size={13} /> Details
                          </button>
                          <button
                            type="button"
                            disabled={unblockingId === item.crewId}
                            onClick={() => handleUnblock(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 font-semibold"
                          >
                            <CheckCircle2 size={13} />
                            {unblockingId === item.crewId ? 'Unblocking...' : 'Unblock'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{selected.fullName}</h3>
                <p className="text-xs text-slate-500">
                  Crew ID: {selected.crewId} • Driver ID: {selected.driverId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
                aria-label="Close details"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              <div>
                <span className="font-bold">Account Status:</span> BLOCKED (Online: OFFLINE)
              </div>
              <div>
                <span className="font-bold">Block Reason:</span> {selected.blockReason || '—'}
              </div>
              <div>
                <span className="font-bold">Blocked By:</span> {selected.blockedBy || 'CS Admin'}
              </div>
              <div>
                <span className="font-bold">Blocked At:</span>{' '}
                {selected.blockedAt ? new Date(selected.blockedAt).toLocaleString() : '—'}
              </div>
              <div>
                <span className="font-bold">Personal KYC:</span> {selected.personalStatus || 'UNSUBMITTED'}
              </div>
              <div>
                <span className="font-bold">Bank KYC:</span> {selected.bankStatus || 'UNSUBMITTED'}
              </div>
              <div>
                <span className="font-bold">Vehicles:</span>{' '}
                {(selected.vehiclesList || []).length > 0
                  ? selected.vehiclesList
                      .map((v, i) => `Vehicle ${i + 1} (${v.regNumber || v.vehicleId}): ${v.status}`)
                      .join(' | ')
                  : 'None'}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                disabled={unblockingId === selected.crewId}
                onClick={() => handleUnblock(selected)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                {unblockingId === selected.crewId ? 'Unblocking...' : 'Unblock Account'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
