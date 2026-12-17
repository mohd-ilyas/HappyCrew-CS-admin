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
              <th className="p-2 border-r border-white/25">KYC ID</th>
              <th className="p-2 border-r border-white/25">Crew ID</th>
              <th className="p-2 border-r border-white/25">Full Name</th>
              <th className="p-2 border-r border-white/25 text-center">Status</th>
              <th className="p-2 border-r border-white/25">Audit Reason</th>
              <th className="p-2">Reviewed At</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-neutral-500 uppercase">
                  No processed KYC records yet.
                </td>
              </tr>
            ) : (
              records.map((r, idx) => (
                <tr
                  key={r.id}
                  className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                >
                  <td className="p-2 border-r border-black font-bold whitespace-nowrap">
                    {r.kycId}
                  </td>
                  <td className="p-2 border-r border-black whitespace-nowrap">{r.crewId}</td>
                  <td className="p-2 border-r border-black font-semibold">{r.fullName}</td>
                  <td className="p-2 border-r border-black text-center">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold border border-black ${
                        r.status === 'APPROVED'
                          ? 'bg-black text-white'
                          : 'bg-white text-black'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="p-2 border-r border-black">{r.reason || '—'}</td>
                  <td className="p-2 whitespace-nowrap">{r.reviewedAt || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
