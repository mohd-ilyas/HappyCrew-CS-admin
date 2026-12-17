import { useState } from 'react';
import { MessageSquare, X } from 'lucide-react';

export default function TicketTrackerPage({ tickets, onReplyTicket, onCloseTicket }) {
  const [activeTicketId, setActiveTicketId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const chatTicket = tickets.find((t) => t.id === activeTicketId) || null;

  async function handleSendReply(e) {
    e.preventDefault();
    if (!replyText.trim() || !chatTicket || submitting) return;
    setSubmitting(true);
    try {
      await onReplyTicket(chatTicket.id, replyText);
      setReplyText('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">01 Ticket Tracker</h2>
        <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
          OPEN: {String(tickets.length).padStart(2, '0')}
        </span>
      </div>

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2 border-r border-white/25">Ticket ID [Serial Number]</th>
              <th className="p-2 border-r border-white/25">Opened On [Date &amp; Time]</th>
              <th className="p-2 border-r border-white/25">Ticket BY [CREW | TRAVELS | USER]</th>
              <th className="p-2 border-r border-white/25 text-center">View Chat</th>
              <th className="p-2 text-center">Action [Close Ticket]</th>
            </tr>
          </thead>
          <tbody>
            {tickets.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-neutral-500 uppercase">
                  No open tickets.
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
                    <span className="border border-black bg-white px-1.5 py-0.5 text-[10px] font-bold mr-2">
                      {t.ticketBy}
                    </span>
                    <span className="text-neutral-700">{t.raisedByName}</span>
                  </td>
                  <td className="p-2 border-r border-black text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTicketId(t.id);
                        setReplyText('');
                      }}
                      className="inline-flex items-center gap-1 border border-black bg-white px-2.5 py-1 text-[10px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white cursor-pointer"
                    >
                      <MessageSquare size={12} />
                      <span>View Chat</span>
                    </button>
                  </td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => onCloseTicket(t.id)}
                      className="border border-black bg-black text-white px-2.5 py-1 text-[10px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
                    >
                      Close Ticket
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Live Chat Modal */}
      {chatTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-md shadow-[4px_4px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>
                CHAT — {chatTicket.ticketId} ({chatTicket.ticketBy})
              </span>
              <button
                type="button"
                onClick={() => setActiveTicketId(null)}
                className="cursor-pointer hover:opacity-75"
                aria-label="Close chat modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="px-4 py-2 border-b border-black bg-neutral-100 font-mono text-[10px] uppercase">
              <span className="font-bold">{chatTicket.raisedByName}</span>
              <div className="text-neutral-600 truncate">SUBJECT: {chatTicket.subject}</div>
            </div>

            <div className="p-4 space-y-2 max-h-64 overflow-y-auto font-mono text-xs bg-neutral-50">
              {chatTicket.messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-2 border border-black ${
                    m.sender === 'SUPPORT' ? 'bg-black text-white ml-8' : 'bg-white mr-8'
                  }`}
                >
                  <div className="text-[9px] opacity-70 mb-0.5 uppercase">
                    {m.sender} • {m.time}
                  </div>
                  <div>{m.text}</div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendReply} className="p-3 border-t border-black flex gap-2 bg-white">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type support reply..."
                className="flex-1 border border-black px-2.5 py-1.5 font-mono text-xs focus:outline-none focus:bg-neutral-50"
              />
              <button
                type="submit"
                disabled={submitting || !replyText.trim()}
                className="border border-black bg-black text-white px-3 py-1.5 font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
