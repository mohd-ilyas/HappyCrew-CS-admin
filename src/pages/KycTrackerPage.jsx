import { useState } from 'react';
import { Eye, X } from 'lucide-react';

export default function KycTrackerPage({ records, onKycDecision }) {
  const [docModal, setDocModal] = useState(null); // { type: 'personal' | 'vehicle', record }
  const [actionModal, setActionModal] = useState(null); // { action: 'REJECTED' | 'BLOCKED', record }
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  function openReasonModal(action, record) {
    setActionModal({ action, record });
    setReason('');
    setReasonError('');
  }

  async function handleConfirmDecision(e) {
    e.preventDefault();
    if (!actionModal) return;
    if (!reason.trim()) {
      setReasonError('AUDIT LOG REASON IS REQUIRED.');
      return;
    }
    await onKycDecision(actionModal.record.id, actionModal.action, reason.trim());
    setActionModal(null);
    setReason('');
    setReasonError('');
  }

  return (
    <div>
      <div className="flex items-center justify-between border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">03 KYC Tracker</h2>
        <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
          IN QUEUE: {String(records.length).padStart(2, '0')}
        </span>
      </div>

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2 border-r border-white/25">KYC ID</th>
              <th className="p-2 border-r border-white/25">Crew ID</th>
              <th className="p-2 border-r border-white/25">Full Name as per Aadhar</th>
              <th className="p-2 border-r border-white/25">Mobile Number</th>
              <th className="p-2 border-r border-white/25 text-center">Personal KYC</th>
              <th className="p-2 border-r border-white/25 text-center">Vehicle KYC</th>
              <th className="p-2 text-center">Action [Approve / Reject / Block]</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-neutral-500 uppercase">
                  No pending KYC records.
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
                  <td className="p-2 border-r border-black whitespace-nowrap">{r.mobile}</td>
                  <td className="p-2 border-r border-black text-center">
                    <button
                      type="button"
                      onClick={() => setDocModal({ type: 'personal', record: r })}
                      className="border border-black bg-white p-1 shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white cursor-pointer"
                      title="View Personal KYC"
                      aria-label={`View Personal KYC for ${r.kycId}`}
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2 border-r border-black text-center">
                    <button
                      type="button"
                      onClick={() => setDocModal({ type: 'vehicle', record: r })}
                      className="border border-black bg-white p-1 shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white cursor-pointer"
                      title="View Vehicle KYC"
                      aria-label={`View Vehicle KYC for ${r.kycId}`}
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onKycDecision(r.id, 'APPROVED', '')}
                        className="border border-black bg-black text-white px-2 py-1 text-[10px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => openReasonModal('REJECTED', r)}
                        className="border border-black bg-white text-black px-2 py-1 text-[10px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-200 cursor-pointer"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => openReasonModal('BLOCKED', r)}
                        className="border border-black bg-white text-black px-2 py-1 text-[10px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white cursor-pointer"
                      >
                        Block
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Personal / Vehicle KYC Document Preview Modal */}
      {docModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-[4px_4px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0">
              <span>
                {docModal.type === 'personal' ? 'Personal KYC' : 'Vehicle KYC'} —{' '}
                {docModal.record.kycId} ({docModal.record.fullName})
              </span>
              <button
                type="button"
                onClick={() => setDocModal(null)}
                className="cursor-pointer hover:opacity-75"
                aria-label="Close document modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 font-mono text-xs space-y-3">
              {docModal.type === 'personal' ? (
                <>
                  <div className="grid grid-cols-2 gap-2 border border-black p-3 bg-neutral-50">
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">Aadhaar</span>
                      <strong>{docModal.record.personalKyc.aadhaarNumber}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">PAN</span>
                      <strong>{docModal.record.personalKyc.panNumber}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">
                        Driving License
                      </span>
                      <strong>{docModal.record.personalKyc.dlNumber}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">
                        Police NOC
                      </span>
                      <strong>{docModal.record.personalKyc.policeNocStatus}</strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="border border-black p-2 bg-neutral-50">
                      <div className="text-[10px] font-bold uppercase mb-1.5">
                        Aadhaar Front Image
                      </div>
                      <img
                        src={docModal.record.personalKyc.aadhaarFrontUrl}
                        alt="Aadhaar Front"
                        className="w-full border border-black object-cover"
                      />
                    </div>
                    <div className="border border-black p-2 bg-neutral-50">
                      <div className="text-[10px] font-bold uppercase mb-1.5">
                        Aadhaar Back Image
                      </div>
                      <img
                        src={docModal.record.personalKyc.aadhaarBackUrl}
                        alt="Aadhaar Back"
                        className="w-full border border-black object-cover"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border border-black p-3 bg-neutral-50">
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">
                        Vehicle Type
                      </span>
                      <strong>{docModal.record.vehicleKyc.vehicleType}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">
                        Registration No
                      </span>
                      <strong>{docModal.record.vehicleKyc.regNumber}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">Model</span>
                      <strong>{docModal.record.vehicleKyc.model}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">
                        Fitness Cert
                      </span>
                      <strong>{docModal.record.vehicleKyc.fitnessCertStatus}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[9px] uppercase">
                        Insurance
                      </span>
                      <strong>{docModal.record.vehicleKyc.insuranceStatus}</strong>
                    </div>
                  </div>

                  <div className="border border-black p-2 bg-neutral-50">
                    <div className="text-[10px] font-bold uppercase mb-1.5">
                      RC Document Image
                    </div>
                    <img
                      src={docModal.record.vehicleKyc.rcUrl}
                      alt="Vehicle RC Document"
                      className="w-full max-h-64 border border-black object-contain bg-white"
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setDocModal(null)}
                  className="border border-black bg-black text-white px-4 py-1.5 font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject / Block Required Audit Reason Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmDecision}
            className="bg-white border-2 border-black w-full max-w-md shadow-[4px_4px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>
                CONFIRM {actionModal.action} — {actionModal.record.kycId}
              </span>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="cursor-pointer hover:opacity-75"
                aria-label="Close reason modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 font-mono text-xs space-y-3">
              <div className="border border-black bg-neutral-50 p-2 text-[11px]">
                <span className="font-bold">{actionModal.record.fullName}</span> (
                {actionModal.record.crewId})
              </div>

              {reasonError && (
                <div className="bg-black text-white px-2.5 py-1.5 text-[10px] font-bold uppercase">
                  {reasonError}
                </div>
              )}

              <div>
                <label className="block font-bold uppercase text-[10px] mb-1">
                  Required Audit Log Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (reasonError) setReasonError('');
                  }}
                  placeholder={`Enter reason for ${actionModal.action.toLowerCase()} decision...`}
                  className="w-full border border-black p-2 text-xs focus:outline-none focus:bg-neutral-50"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionModal(null)}
                  className="border border-black bg-white px-3 py-1.5 font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="border border-black bg-black text-white px-4 py-1.5 font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
                >
                  Submit {actionModal.action}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
