export default function TicketHistoryPage({ tickets }) {
  return (
    <div>
      <div className="flex items-center justify-between border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">02 Ticket History</h2>
        <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
          CLOSED: {String(tickets.length).padStart(2, '0')}
        </span>
      </div>

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2 border-r border-white/25">Ticket ID</th>
              <th className="p-2 border-r border-white/25">Opened On</th>
              <th className="p-2 border-r border-white/25">Ticket BY</th>
              <th className="p-2 border-r border-white/25">Subject</th>
              <th className="p-2 border-r border-white/25">Closed At</th>
              <th className="p-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {tickets.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-neutral-500 uppercase">
                  No closed tickets yet. Close one from 01 Ticket Tracker.
                </td>
              </tr>
            ) : (
              tickets.map((t, idx) => (
                <tr
                  key={t.id}
                  className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                >
                  <td className="p-2 border-r border-black font-bold whitespace-nowrap">
                    {t.ticketId}
                  </td>
                  <td className="p-2 border-r border-black whitespace-nowrap">{t.openedOn}</td>
                  <td className="p-2 border-r border-black">
                    <span className="border border-black px-1.5 py-0.5 text-[10px] font-bold mr-2">
                      {t.ticketBy}
                    </span>
                    <span className="text-neutral-700">{t.raisedByName}</span>
                  </td>
                  <td className="p-2 border-r border-black">{t.subject}</td>
                  <td className="p-2 border-r border-black whitespace-nowrap">
                    {t.closedAt || '—'}
                  </td>
                  <td className="p-2 text-center">
                    <span className="bg-black text-white px-2 py-0.5 text-[10px] font-bold uppercase">
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
