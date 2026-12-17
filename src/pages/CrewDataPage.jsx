import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

export default function CrewDataPage({ crewList, onToggleStatus }) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCrew = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return crewList;
    return crewList.filter(
      (c) =>
        c.crewId.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q)
    );
  }, [crewList, searchQuery]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">06 Crew Data</h2>
        <div className="relative w-64">
          <Search
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="SEARCH CREW ID OR NAME..."
            className="w-full border border-black pl-8 pr-2 py-1 font-mono text-[11px] uppercase bg-white focus:outline-none focus:bg-neutral-50"
          />
        </div>
      </div>

      <div className="border border-black overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="bg-black text-white text-[10px] uppercase">
              <th className="p-2 border-r border-white/25">Crew ID</th>
              <th className="p-2 border-r border-white/25">Joined On</th>
              <th className="p-2 border-r border-white/25">Full Name</th>
              <th className="p-2 border-r border-white/25">Number</th>
              <th className="p-2 border-r border-white/25 text-center">No of Vehicles</th>
              <th className="p-2 border-r border-white/25 text-center">Vehicles KYC</th>
              <th className="p-2 border-r border-white/25">Referred By</th>
              <th className="p-2 border-r border-white/25">Referred To</th>
              <th className="p-2 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredCrew.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-neutral-500 uppercase">
                  No matching crew records found.
                </td>
              </tr>
            ) : (
              filteredCrew.map((c, idx) => (
                <tr
                  key={c.crewId}
                  className={`border-t border-black ${idx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}`}
                >
                  <td className="p-2 border-r border-black font-bold whitespace-nowrap">
                    {c.crewId}
                  </td>
                  <td className="p-2 border-r border-black whitespace-nowrap">{c.joinedOn}</td>
                  <td className="p-2 border-r border-black font-semibold">{c.fullName}</td>
                  <td className="p-2 border-r border-black whitespace-nowrap">{c.number}</td>
                  <td className="p-2 border-r border-black text-center font-bold">
                    {c.noOfVehicles}
                  </td>
                  <td className="p-2 border-r border-black text-center">
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold border border-black ${
                        c.vehiclesKyc === 'VERIFIED'
                          ? 'bg-black text-white'
                          : 'bg-white text-black'
                      }`}
                    >
                      {c.vehiclesKyc}
                    </span>
                  </td>
                  <td className="p-2 border-r border-black whitespace-nowrap">{c.referredBy}</td>
                  <td className="p-2 border-r border-black whitespace-nowrap">{c.referredTo}</td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(c.crewId)}
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase border border-black shadow-[2px_2px_0px_0px_#000] cursor-pointer ${
                        c.status === 'ACTIVE'
                          ? 'bg-white text-black hover:bg-black hover:text-white'
                          : 'bg-black text-white hover:bg-neutral-800'
                      }`}
                    >
                      {c.status === 'ACTIVE' ? 'Block' : 'Unblock'}
                    </button>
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
