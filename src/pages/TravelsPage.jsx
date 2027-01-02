import React, { useEffect, useState } from 'react';
import { Eye, X, Plus } from 'lucide-react';
import { createTravel, getTravels, toggleTravelStatus } from '../services/csApi';

const EMPTY_FORM = {
  travelName: '',
  cityTown: '',
  mobileNumber: '',
  email: '',
  managerName: '',
  managerMobile: '',
  username: '',
  password: '',
};

const DEFAULT_PACKAGES = [
  {
    id: 'PKG-01',
    serial: '01',
    name: 'Vijayawada – Hyderabad Weekend Package',
    description: '2-day round trip AC Sedan with driver allowance included.',
    price: '₹ 4,999',
    status: 'PENDING',
  },
];

export default function TravelsPage({ travelsList, setTravelsList }) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [detailsModal, setDetailsModal] = useState(null);
  const [servicesModal, setServicesModal] = useState(null);
  const [packagesModal, setPackagesModal] = useState(null); // travel row
  const [selectedPkg, setSelectedPkg] = useState(null);     // single package inspection
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const latest = await getTravels();
      if (!active || !Array.isArray(latest)) return;
      setTravelsList(latest);
      setDetailsModal((prev) =>
        prev ? latest.find((t) => t.travelId === prev.travelId) || prev : null
      );
      setServicesModal((prev) =>
        prev ? latest.find((t) => t.travelId === prev.travelId) || prev : null
      );
      setPackagesModal((prev) =>
        prev ? latest.find((t) => t.travelId === prev.travelId) || prev : null
      );
    };
    sync();
    const timer = setInterval(sync, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [setTravelsList]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.travelName.trim() || !form.mobileNumber.trim()) {
      setError('Travels Name and Mobile Number are required.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const created = await createTravel({
        travelName: form.travelName.trim(),
        cityTown: form.cityTown.trim(),
        mobileNumber: form.mobileNumber.trim(),
        email: form.email.trim(),
        managerName: form.managerName.trim(),
        managerMobile: form.managerMobile.trim(),
        username: form.username.trim(),
        password: form.password,
      });
      setTravelsList((prev) => [created, ...prev]);
      setForm(EMPTY_FORM);
      setAddOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to create travel agency.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (travelId) => {
    setBusyId(travelId);
    try {
      const updated = await toggleTravelStatus(travelId);
      setTravelsList((prev) =>
        prev.map((t) => (t.travelId === travelId ? updated : t))
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePackageDecision = (travelId, pkgId, status) => {
    setTravelsList((prev) =>
      prev.map((t) => {
        if (t.travelId !== travelId) return t;
        const pkgs = (t.packages || DEFAULT_PACKAGES).map((p) =>
          p.id === pkgId ? { ...p, status } : p
        );
        return { ...t, packages: pkgs };
      })
    );
    setPackagesModal((prev) =>
      prev
        ? {
            ...prev,
            packages: (prev.packages || DEFAULT_PACKAGES).map((p) =>
              p.id === pkgId ? { ...p, status } : p
            ),
          }
        : prev
    );
    setSelectedPkg(null);
  };

  return (
    <div>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">07 Travels</h2>
        <button
          onClick={() => {
            setError('');
            setForm(EMPTY_FORM);
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-1.5 bg-black text-white px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-neutral-800 cursor-pointer shadow-[2px_2px_0px_0px_#000]"
        >
          <Plus size={13} /> Add Travels
        </button>
      </div>

      {/* 7-Column Table */}
      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2.5 border-r border-white/25">Travel ID</th>
              <th className="p-2.5 border-r border-white/25">Travel Name</th>
              <th className="p-2.5 border-r border-white/25">Mobile Number</th>
              <th className="p-2.5 border-r border-white/25 text-center">Travels Details</th>
              <th className="p-2.5 border-r border-white/25 text-center">Vehicles &amp; Services</th>
              <th className="p-2.5 border-r border-white/25 text-center">Packages</th>
              <th className="p-2.5 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {travelsList.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-neutral-500 uppercase">
                  No travel agencies found.
                </td>
              </tr>
            ) : (
              travelsList.map((tr, i) => (
                <tr key={tr.travelId} className={`border-t border-black ${i % 2 ? 'bg-neutral-50' : ''}`}>
                  <td className="p-2.5 border-r border-black font-bold">{tr.travelId}</td>
                  <td className="p-2.5 border-r border-black font-semibold">{tr.travelName}</td>
                  <td className="p-2.5 border-r border-black">{tr.mobileNumber}</td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      onClick={() => setDetailsModal(tr)}
                      className="inline-flex items-center justify-center border border-black p-1.5 hover:bg-black hover:text-white cursor-pointer"
                      title="View Travels Details"
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      onClick={() => setServicesModal(tr)}
                      className="inline-flex items-center justify-center border border-black p-1.5 hover:bg-black hover:text-white cursor-pointer"
                      title="View Vehicles & Services"
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2.5 border-r border-black text-center">
                    <button
                      onClick={() =>
                        setPackagesModal({ ...tr, packages: tr.packages || DEFAULT_PACKAGES })
                      }
                      className="inline-flex items-center justify-center border border-black p-1.5 hover:bg-black hover:text-white cursor-pointer"
                      title="View Packages"
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                  <td className="p-2.5 text-center">
                    <button
                      disabled={busyId === tr.travelId}
                      onClick={() => handleToggleStatus(tr.travelId)}
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase border border-black cursor-pointer disabled:opacity-40 ${
                        tr.status === 'ACTIVE'
                          ? 'bg-white text-black hover:bg-black hover:text-white'
                          : 'bg-black text-white'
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

      {/* ==================== MODAL 1: ADD TRAVELS ==================== */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white border-2 border-black w-full max-w-md max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Add Travels</span>
              <button type="button" onClick={() => setAddOpen(false)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 font-mono text-xs">
              {error && (
                <div className="border border-black bg-neutral-100 p-2 text-[11px] font-bold uppercase">
                  {error}
                </div>
              )}
              {[
                { key: 'travelName', label: 'Travels Name', required: true },
                { key: 'cityTown', label: 'City / town', required: true },
                { key: 'mobileNumber', label: 'Mobile Number', required: true },
                { key: 'email', label: 'Gmail', type: 'email', required: true },
                { key: 'managerName', label: 'Manager name' },
                { key: 'managerMobile', label: 'Manager mobile number' },
                { key: 'username', label: 'Username' },
                { key: 'password', label: 'Password', type: 'password' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block font-bold mb-0.5 text-[11px]">{f.label}</label>
                  <input
                    type={f.type || 'text'}
                    required={f.required}
                    value={form[f.key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full border border-black px-2.5 py-1.5 text-xs focus:outline-none focus:bg-neutral-50"
                  />
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-2 border-t border-black">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="border border-black px-3 py-1.5 font-bold uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-black text-white px-4 py-1.5 font-bold uppercase cursor-pointer disabled:opacity-40"
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL 2: TRAVELS DETAILS (14 FIELDS) ==================== */}
      {detailsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase sticky top-0 z-10">
              <span>Travels Details — {detailsModal.travelId}</span>
              <button onClick={() => setDetailsModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 font-mono text-xs">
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
                ['city / town', detailsModal.cityTown],
                ['location', detailsModal.location],
              ].map(([label, val]) =>
                val ? (
                  <div key={label}>
                    <label className="block font-bold mb-0.5 text-[11px]">{label}</label>
                    <input
                      type="text"
                      readOnly
                      value={val}
                      className="w-full border border-black px-2.5 py-1.5 bg-neutral-50 text-xs focus:outline-none"
                    />
                  </div>
                ) : null
              )}
              <div className="flex justify-end pt-2 border-t border-black">
                <button
                  onClick={() => setDetailsModal(null)}
                  className="bg-black text-white px-4 py-1.5 font-bold uppercase cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: VEHICLES & SERVICES ==================== */}
      {servicesModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-sm shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Vehicles &amp; Services — {servicesModal.travelId}</span>
              <button onClick={() => setServicesModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-2 font-mono text-xs">
              {(servicesModal.services || []).length === 0 ? (
                <div className="border border-black p-3 text-center text-neutral-500 uppercase">
                  No services listed.
                </div>
              ) : (
                servicesModal.services.map((s) => (
                  <div key={s} className="border border-black p-2 font-bold bg-neutral-50">
                    {s}
                  </div>
                ))
              )}
              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setServicesModal(null)}
                  className="bg-black text-white px-4 py-1.5 font-bold uppercase cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: PACKAGES LIST ==================== */}
      {packagesModal && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-lg shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Packages — {packagesModal.travelName}</span>
              <button onClick={() => setPackagesModal(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 font-mono text-xs">
              {(packagesModal.packages || []).map((pkg) => (
                <div
                  key={pkg.id}
                  className="border border-black px-3 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-neutral-50"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-bold">{pkg.serial}</span>
                    <span className="font-semibold">{pkg.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-bold border border-black ${
                        pkg.status === 'ACCEPTED' ? 'bg-black text-white' : 'bg-white text-black'
                      }`}
                    >
                      {pkg.status}
                    </span>
                    <button
                      onClick={() => setSelectedPkg(pkg)}
                      className="border border-black p-1 hover:bg-black hover:text-white cursor-pointer"
                      title="Inspect Package"
                    >
                      <Eye size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 5: SINGLE PACKAGE REVIEW ==================== */}
      {selectedPkg && packagesModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-black w-full max-w-md shadow-[5px_5px_0px_0px_#000]">
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Package Details</span>
              <button onClick={() => setSelectedPkg(null)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-3 font-mono text-xs">
              <div>
                <label className="block font-bold mb-0.5 text-[11px]">Package name</label>
                <input
                  type="text"
                  readOnly
                  value={selectedPkg.name}
                  className="w-full border border-black px-2.5 py-1.5 bg-neutral-50 text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold mb-0.5 text-[11px]">description</label>
                <textarea
                  readOnly
                  rows={4}
                  value={selectedPkg.description}
                  className="w-full border border-black p-2.5 bg-neutral-50 text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold mb-0.5 text-[11px]">Price</label>
                <input
                  type="text"
                  readOnly
                  value={selectedPkg.price}
                  className="w-full border border-black px-2.5 py-1.5 bg-neutral-50 text-xs focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-black">
                <button
                  onClick={() =>
                    handlePackageDecision(packagesModal.travelId, selectedPkg.id, 'ACCEPTED')
                  }
                  className="flex-1 bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 cursor-pointer"
                >
                  Accept
                </button>
                <button
                  onClick={() =>
                    handlePackageDecision(packagesModal.travelId, selectedPkg.id, 'REJECTED')
                  }
                  className="flex-1 border border-black bg-white text-black py-2 font-bold uppercase hover:bg-neutral-100 cursor-pointer"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
