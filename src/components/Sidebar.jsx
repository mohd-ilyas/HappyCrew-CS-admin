import { ArrowUpRight } from 'lucide-react';
import { NAV_ITEMS } from '../data/csMockData';

export default function Sidebar({
  activeTab,
  onSelectTab,
  openTicketsCount,
  pendingKycCount,
  blockedCount = 0,
}) {
  const getBadge = (id) => {
    if (id === 'ticket-tracker') return String(openTicketsCount).padStart(2, '0');
    if (id === 'kyc-tracker') return String(pendingKycCount).padStart(2, '0');
    if (id === 'blocked-at-kyc') return String(blockedCount).padStart(2, '0');
    return null;
  };

  return (
    <aside className="w-56 shrink-0 border-r-2 border-black flex flex-col bg-white">
      <div className="flex items-center justify-between px-3 py-2 border-b border-black font-mono text-[10px] font-bold uppercase tracking-wider bg-neutral-100">
        <span>NAVIGATION INDEX</span>
        <span>00–10</span>
      </div>

      <nav className="flex-1">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const badge = getBadge(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 border-b border-black text-left font-mono text-[11px] uppercase transition-colors cursor-pointer ${
                isActive
                  ? 'bg-black text-white font-bold'
                  : 'bg-white text-black hover:bg-neutral-100'
              }`}
            >
              <span className="truncate">
                <span className={isActive ? 'opacity-70 mr-2' : 'text-neutral-500 mr-2'}>
                  {item.num}
                </span>
                {item.label}
              </span>

              {badge !== null ? (
                <span
                  className={`px-1.5 py-0.5 text-[9px] font-bold border ${
                    isActive
                      ? 'border-white text-white bg-black'
                      : 'border-black text-black bg-white shadow-[1px_1px_0px_0px_#000]'
                  }`}
                >
                  {badge}
                </span>
              ) : (
                <ArrowUpRight size={12} className="opacity-60 shrink-0" />
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
