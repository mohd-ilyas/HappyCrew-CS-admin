import { LogOut, Menu, X } from 'lucide-react';

export default function Header({
  adminName = 'CS ADMIN',
  role = 'CS_ADMIN',
  onNavigateHome,
  onLogout,
  mobileMenuOpen = false,
  onToggleMobileMenu,
}) {
  const displayName = adminName.trim() ? adminName.trim().toUpperCase() : 'CS ADMIN';

  return (
    <header className="sticky top-0 z-30 bg-white border-b-2 border-black px-3 sm:px-4 h-12 flex items-center justify-between gap-2">
      {/* Left: Mobile hamburger + Black square dot + greeting */}
      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="md:hidden inline-flex items-center justify-center border border-black p-1.5 bg-white hover:bg-black hover:text-white cursor-pointer shrink-0"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X size={15} /> : <Menu size={15} />}
        </button>
        <span className="hidden sm:inline-block w-2 h-2 bg-black shrink-0" />
        <span className="hidden sm:inline truncate">HEY {displayName}!</span>
      </div>

      {/* Center: Happy Ride | PORTAL / CUSTOMER SUPPORT */}
      <div className="flex justify-center shrink-0">
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer focus:outline-none"
          title="Go to 00 Overview"
        >
          <div className="bg-black text-white font-black text-[10px] leading-none px-1.5 sm:px-2 py-1 uppercase text-left">
            <div>Happy</div>
            <div>Ride</div>
          </div>
          <div className="h-6 w-px bg-black" />
          <div className="flex flex-col items-start leading-none">
            <span className="font-mono text-[7px] sm:text-[8px] font-bold tracking-[0.2em] uppercase text-neutral-700 mb-0.5">
              PORTAL
            </span>
            <span className="bg-black text-white font-mono text-[7px] sm:text-[8px] font-bold px-1 py-0.5 uppercase">
              {role === 'MASTER_ADMIN' ? 'MASTER ADMIN' : 'CUSTOMER SUPPORT'}
            </span>
          </div>
        </button>
      </div>

      {/* Right: LOGOUT */}
      <div className="flex items-center justify-end flex-1">
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 border border-black bg-white px-2 sm:px-2.5 py-1 font-mono text-[10px] font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
        >
          <LogOut size={12} />
          <span className="hidden sm:inline">LOGOUT</span>
        </button>
      </div>
    </header>
  );
}
