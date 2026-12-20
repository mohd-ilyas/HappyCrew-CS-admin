function StatusPill({ label, status }) {
  const s = status || 'PENDING';
  const cls =
    s === 'APPROVED'
      ? 'bg-black text-white'
      : s === 'REJECTED'
        ? 'bg-neutral-200 text-black line-through'
        : 'bg-white text-neutral-600';
  return (
    <span className={`inline-block px-1.5 py-0.5 text-[9px] font-bold border border-black uppercase ${cls}`}>
      {label}: {s}
    </span>
  );
}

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
              <th className="p-2.5 border-r border-white/25">Action (Personal / Bank / Vehicle)</th>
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
              records.map((r, idx) => (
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
                  <td className="p-2.5 border-r border-black">
                    <div className="flex flex-wrap gap-1.5">
                      <StatusPill label="Personal" status={r.personalStatus} />
                      <StatusPill label="Bank" status={r.bankStatus} />
                      <StatusPill label="Vehicle" status={r.vehicleStatus} />
                    </div>
                  </td>
                  <td className="p-2.5">{r.rejectionReason || r.reason || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
