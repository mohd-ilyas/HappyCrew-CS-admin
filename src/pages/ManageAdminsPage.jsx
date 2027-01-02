import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';

export default function ManageAdminsPage({
  admins = [],
  onCreateAdmin,
  onToggleAdminStatus,
  onDeleteAdmin,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !username.trim() || !password.trim()) {
      setError('ALL FIELDS ARE REQUIRED.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreateAdmin({
        name: name.trim(),
        username: username.trim(),
        password: password.trim(),
      });
      setName('');
      setUsername('');
      setPassword('');
      setModalOpen(false);
    } catch (err) {
      setError((err.message || 'FAILED TO ADD ADMIN.').toUpperCase());
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black pb-2 mb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-black uppercase">07 Manage Admins</h2>
          <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
            TOTAL: {String(admins.length).padStart(2, '0')}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setError('');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 bg-black text-white border border-black px-3 py-1.5 font-mono text-[11px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 cursor-pointer"
        >
          <Plus size={14} />
          <span>Add Admin</span>
        </button>
      </div>

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2.5 border-r border-white/25">SL</th>
              <th className="p-2.5 border-r border-white/25">Name</th>
              <th className="p-2.5 border-r border-white/25">Username / CS ID</th>
              <th className="p-2.5 border-r border-white/25">Role</th>
              <th className="p-2.5 border-r border-white/25 text-center">Status</th>
              <th className="p-2.5 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {admins.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-neutral-500 uppercase">
                  No CS Admins configured yet.
                </td>
              </tr>
            ) : (
              admins.map((adm, idx) => (
                <tr
                  key={adm.id}
                  className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                >
                  <td className="p-2.5 border-r border-black font-bold">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="p-2.5 border-r border-black font-semibold">{adm.name}</td>
                  <td className="p-2.5 border-r border-black font-bold">{adm.username}</td>
                  <td className="p-2.5 border-r border-black">{adm.role || 'CS_ADMIN'}</td>
                  <td className="p-2.5 border-r border-black text-center">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-bold border border-black uppercase ${
                        adm.status === 'ACTIVE'
                          ? 'bg-black text-white'
                          : 'bg-neutral-200 text-black'
                      }`}
                    >
                      {adm.status}
                    </span>
                  </td>
                  <td className="p-2.5 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleAdminStatus(adm.id)}
                        className="border border-black px-2 py-1 text-[10px] font-bold uppercase hover:bg-black hover:text-white cursor-pointer"
                      >
                        {adm.status === 'ACTIVE' ? 'Block' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAdmin(adm.id)}
                        className="border border-black p-1 hover:bg-black hover:text-white cursor-pointer"
                        title="Remove Admin"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border-2 border-black w-full max-w-sm shadow-[5px_5px_0px_0px_#000]"
          >
            <div className="bg-black text-white px-4 py-2.5 flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>Add CS Admin</span>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-3 font-mono text-xs">
              {error && (
                <div className="border border-black bg-black text-white px-2.5 py-1.5 text-[10px] font-bold uppercase">
                  {error}
                </div>
              )}

              <div>
                <label className="block font-bold mb-1 text-[10px] uppercase">Admin Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. ARAVIND"
                  className="w-full border border-black px-2.5 py-1.5 text-xs uppercase focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-[10px] uppercase">
                  Username / CS ID
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. ARAVIND"
                  className="w-full border border-black px-2.5 py-1.5 text-xs uppercase focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-[10px] uppercase">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-black px-2.5 py-1.5 text-xs focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-black text-white py-2 font-bold uppercase hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Creating...' : 'Create CS Admin'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
