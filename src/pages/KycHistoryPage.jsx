import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';

export default function KycHistoryPage({ records }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' = newest first, 'asc' = oldest first

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? records.filter(
          (r) =>
            (r.crewId || '').toLowerCase().includes(q) ||
            (r.fullName || '').toLowerCase().includes(q)
        )
      : [...records];

    return list.sort((a, b) => {
      const ta = a.createdAtMs || 0;
      const tb = b.createdAtMs || 0;
      return sortOrder === 'desc' ? tb - ta : ta - tb;
    });
  }, [records, searchQuery, sortOrder]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black pb-2 mb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-black uppercase">04 KYC History</h2>
          <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
            TOTAL: {String(filteredAndSorted.length).padStart(2, '0')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH CREW ID..."
              className="w-full border border-black pl-8 pr-2 py-1 font-mono text-[11px] uppercase focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center gap-1.5 border border-black px-2.5 py-1 font-mono text-[11px] font-bold uppercase hover:bg-black hover:text-white cursor-pointer"
            title="Sort by Date and Time"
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
              <th className="p-2.5 border-r border-white/25">Date &amp; Time</th>
              <th className="p-2.5 border-r border-white/25">Crew ID</th>
              <th className="p-2.5 border-r border-white/25">Full Name</th>
              <th className="p-2.5 border-r border-white/25">Action</th>
              <th className="p-2.5">Rejection Reason</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-neutral-500 uppercase">
                  No processed KYC records found.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((r, idx) => {
                const actionLabel = r.action || r.status || '—';
                const sectionLabel = r.section ? `${r.section} KYC` : 'KYC';
                const isApproved = actionLabel === 'APPROVED';
                return (
                  <tr
                    key={r.id}
                    className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                  >
                    <td className="p-2.5 border-r border-black whitespace-nowrap">
                      {r.reviewedAt || '—'}
                    </td>
                    <td className="p-2.5 border-r border-black font-bold whitespace-nowrap">
                      {r.crewId}
                    </td>
                    <td className="p-2.5 border-r border-black font-semibold">{r.fullName}</td>
                    <td className="p-2.5 border-r border-black whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-bold border border-black uppercase ${
                          isApproved ? 'bg-black text-white' : 'bg-neutral-200 text-black'
                        }`}
                      >
                        {sectionLabel} {actionLabel}
                      </span>
                    </td>
                    <td className="p-2.5">{r.reason || r.rejectionReason || '—'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
