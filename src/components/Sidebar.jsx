import { ArrowUpRight, X } from 'lucide-react';
import { CS_ADMIN_NAV_ITEMS } from '../data/csMockData';

export default function Sidebar({
  navItems = CS_ADMIN_NAV_ITEMS,
  activeTab,
  onSelectTab,
  openTicketsCount,
  pendingKycCount,
  mobileOpen = false,
  onCloseMobile,
}) {
  const getBadge = (id) => {
    if (id === 'ticket-tracker') return String(openTicketsCount).padStart(2, '0');
    if (id === 'kyc-tracker') return String(pendingKycCount).padStart(2, '0');
    return null;
  };

  const handleSelect = (id) => {
    onSelectTab(id);
    onCloseMobile?.();
  };

  const navContent = (
    <>
      <div className="flex items-center justify-between px-3 py-2 border-b border-black font-mono text-[10px] font-bold uppercase tracking-wider bg-neutral-100">
        <span>NAVIGATION INDEX</span>
        <div className="flex items-center gap-2">
          <span>00–{String(Math.max(navItems.length - 1, 0)).padStart(2, '0')}</span>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden border border-black p-0.5 bg-white hover:bg-black hover:text-white cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          const badge = getBadge(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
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
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-56 shrink-0 border-r-2 border-black flex-col bg-white">
        {navContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 md:hidden flex"
          onClick={onCloseMobile}
        >
          <aside
            className="w-64 max-w-[80vw] h-full border-r-2 border-black flex flex-col bg-white shadow-[4px_0px_0px_0px_#000]"
            onClick={(e) => e.stopPropagation()}
          >
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
