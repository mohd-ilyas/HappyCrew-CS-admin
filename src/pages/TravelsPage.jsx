import { useState } from 'react';
import { Eye, Plus, X } from 'lucide-react';

const EMPTY_TRAVEL_FORM = {
  travelName: '',
  mobileNumber: '',
  managerName: '',
  managerMobile: '',
  username: '',
  password: '',
};

export default function TravelsPage({
  travelsList,
  onCreateTravel,
  onToggleStatus,
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [newTravel, setNewTravel] = useState(EMPTY_TRAVEL_FORM);
  const [detailsModal, setDetailsModal] = useState(null);
  const [servicesModal, setServicesModal] = useState(null);

  async function handleSubmitNewTravel(e) {
    e.preventDefault();
    if (!newTravel.travelName.trim() || !newTravel.mobileNumber.trim()) return;
    await onCreateTravel(newTravel);
    setNewTravel(EMPTY_TRAVEL_FORM);
    setAddOpen(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">07 Travels</h2>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 border border-black bg-black text-white px-3 py-1.5 font-mono text-[11px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
        >
          <Plus size={13} />
          <span>Add Travels</span>
        </button>
      </div>

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2 border-r border-white/25">Travel ID</th>
              <th className="p-2 border-r border-white/25">Travel Name</th>
              <th className="p-2 border-r border-white/25">Mobile Number</th>
              <th className="p-2 border-r border-white/25 text-center">Travels Details</th>
              <th className="p-2 border-r border-white/25 text-center">Travels Services</th>
              <th className="p-2 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {travelsList.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-neutral-500 uppercase">
                  No travels partners registered.
                </td>
              </tr>
            ) : (
              travelsList.map((tr, idx) => (
                <tr
                  key={tr.travelId}
                  className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                >
                  <td className="p-2 border-r border-black font-bold whitespace-nowrap">
                    {tr.travelId}
                  </td>
                  <td className="p-2 border-r border-black font-semibold">{tr.travelName}</td>
                  <td className="p-2 border-r border-black whitespace-nowrap">
                    {tr.mobileNumber}
                  </td>
                  <td className="p-2 border-r border-black text-center">
                    <button
                      type="button"
                      onClick={() => setDetailsModal(tr)}
                      className="border border-black bg-white p-1 shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white cursor-pointer"
                      title="View Travels Details"
                      aria-label={`View details for ${tr.travelId}`}
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2 border-r border-black text-center">
                    <button
                      type="button"
                      onClick={() => setServicesModal(tr)}
                      className="border border-black bg-white p-1 shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white cursor-pointer"
                      title="View Travels Services"
                      aria-label={`View services for ${tr.travelId}`}
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(tr.travelId)}
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase border border-black shadow-[2px_2px_0px_0px_#000] cursor-pointer ${
                        tr.status === 'ACTIVE'
                          ? 'bg-white text-black hover:bg-black hover:text-white'
                          : 'bg-black text-white hover:bg-neutral-800'
                      }`}
                    >
                      {tr.status === 'ACTIVE' ? 'Block' : 'Unblock'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Travels Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitNewTravel}
            className="bg-white border-2 border-black w-full max-w-md shadow-[4px_4px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Add Travels</span>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="cursor-pointer hover:opacity-75"
                aria-label="Close Add Travels modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-2.5 font-mono text-xs">
              {[
                { key: 'travelName', label: 'Travels Name', required: true },
                { key: 'mobileNumber', label: 'Mobile Number', required: true },
                { key: 'managerName', label: 'Manager name' },
                { key: 'managerMobile', label: 'Manager mobile number' },
                { key: 'username', label: 'Username' },
                { key: 'password', label: 'Password', type: 'password' },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block font-bold mb-0.5">{field.label}</label>
                  <input
                    type={field.type || 'text'}
                    required={field.required}
                    value={newTravel[field.key]}
                    onChange={(e) =>
                      setNewTravel((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full border border-black px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:bg-neutral-50"
                  />
                </div>
              ))}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="border border-black bg-white px-3 py-1.5 font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="border border-black bg-black text-white px-4 py-1.5 font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
                >
                  Create
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Travels Details Modal (12 Fields) */}
      {detailsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-[4px_4px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0">
              <span>Travels Details — {detailsModal.travelId}</span>
              <button
                type="button"
                onClick={() => setDetailsModal(null)}
                className="cursor-pointer hover:opacity-75"
                aria-label="Close Travels Details modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
              {[
                ['Travel ID', detailsModal.travelId],
                ['Joined on', detailsModal.joinedOn],
                ['Travels Name', detailsModal.travelName],
                ['Mobile Number', detailsModal.mobileNumber],
                ['Manager name', detailsModal.managerName],
                ['Manager mobile number', detailsModal.managerMobile],
                ['Username', detailsModal.username],
                ['Business Type [LLP, SOLE, PVT]', detailsModal.businessType],
                ['Incorporation Certificate', detailsModal.incorporationCert],
                ['Business Pan', detailsModal.businessPan],
                ['GSTIN Number', detailsModal.gstinNumber],
                ['GST Certificate', detailsModal.gstCert],
              ].map(([label, val]) => (
                <div key={label} className="border border-black p-2 bg-neutral-50">
                  <span className="block text-[9px] text-neutral-500 uppercase">{label}</span>
                  <span className="font-bold break-all">{val}</span>
                </div>
              ))}
            </div>

            <div className="px-4 pb-4 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailsModal(null)}
                className="border border-black bg-black text-white px-4 py-1.5 font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Travels Services Modal */}
      {servicesModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-sm shadow-[4px_4px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Travels Services — {servicesModal.travelId}</span>
              <button
                type="button"
                onClick={() => setServicesModal(null)}
                className="cursor-pointer hover:opacity-75"
                aria-label="Close Travels Services modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-2 font-mono text-xs">
              {servicesModal.services.map((service) => (
                <div key={service} className="border border-black p-2 font-bold bg-neutral-50">
                  {service}
                </div>
              ))}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setServicesModal(null)}
                  className="border border-black bg-black text-white px-4 py-1.5 font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
