import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { getAdminLogs } from '../services/csApi';

const SEARCH_DELAY_MS = 300;
const REFRESH_MS = 10000;

export default function AdminLogsPage({ admins = [] }) {
  const [adminQuery, setAdminQuery] = useState('');
  const [crewQuery, setCrewQuery] = useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      getAdminLogs({ admin: adminQuery.trim(), crew: crewQuery.trim() })
        .then((rows) => {
          if (cancelled) return;
          setLogs(rows);
          setError('');
        })
        .catch((err) => {
          if (!cancelled) setError(err.message || 'Failed to load admin logs.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });

    const delay = setTimeout(load, SEARCH_DELAY_MS);
    const refresh = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearTimeout(delay);
      clearInterval(refresh);
    };
  }, [adminQuery, crewQuery]);

  const searchFields = [
    { label: 'Admin name', value: adminQuery, onChange: setAdminQuery, list: 'admin-log-names' },
    { label: 'Crew ID or name', value: crewQuery, onChange: setCrewQuery },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black pb-2 mb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-black uppercase">08 Admin Logs</h2>
          <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
            TOTAL: {String(logs.length).padStart(2, '0')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {searchFields.map((field) => (
            <div key={field.label} className="relative flex-1 sm:flex-none sm:w-52">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500"
              />
              <input
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                list={field.list}
                aria-label={field.label}
                placeholder={field.label}
                className="w-full border border-black pl-8 pr-2 py-1 font-mono text-[11px] uppercase focus:outline-none"
              />
            </div>
          ))}
          <datalist id="admin-log-names">
            {admins.map((adm) => (
              <option key={adm.id} value={adm.name} />
            ))}
          </datalist>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-black bg-neutral-100 px-3 py-2 mb-3 font-mono text-[11px] font-bold"
        >
          {error}
        </div>
      )}

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2.5 border-r border-white/25">Date &amp; Time</th>
              <th className="p-2.5 border-r border-white/25">Admin</th>
              <th className="p-2.5 border-r border-white/25">Crew ID</th>
              <th className="p-2.5 border-r border-white/25">Crew Name</th>
              <th className="p-2.5 border-r border-white/25">Action</th>
              <th className="p-2.5">Reason</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-neutral-500 uppercase">
                  {loading ? 'Loading admin logs...' : 'No admin logs found.'}
                </td>
              </tr>
            ) : (
              logs.map((log, idx) => (
                <tr
                  key={log.id}
                  className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                >
                  <td className="p-2.5 border-r border-black whitespace-nowrap">{log.reviewedAt}</td>
                  <td className="p-2.5 border-r border-black font-bold">
                    {log.adminName || 'NOT RECORDED'}
                  </td>
                  <td className="p-2.5 border-r border-black font-bold whitespace-nowrap">
                    {log.crewId}
                  </td>
                  <td className="p-2.5 border-r border-black font-semibold">{log.fullName}</td>
                  <td className="p-2.5 border-r border-black whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-bold border border-black uppercase ${
                        log.action === 'APPROVED' ? 'bg-black text-white' : 'bg-neutral-200 text-black'
                      }`}
                    >
                      {log.section === 'ACCOUNT' ? 'ACCOUNT' : `${log.section} KYC`} {log.action}
                    </span>
                  </td>
                  <td className="p-2.5">{log.reason || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
