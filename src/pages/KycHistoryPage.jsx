export default function KycHistoryPage({ records }) {
  return (
    <div>
      <div className="flex items-center justify-between border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">04 KYC History</h2>
        <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
          TOTAL: {String(records.length).padStart(2, '0')}
        </span>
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
            {records.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-neutral-500 uppercase">
                  No processed KYC records yet.
                </td>
              </tr>
            ) : (
              records.map((r, idx) => {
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
