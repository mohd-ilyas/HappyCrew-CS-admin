export default function PlaceholderPage({ num, label, description, plannedEndpoint }) {
  return (
    <div>
      <div className="flex items-center justify-between border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">
          {num} {label}
        </h2>
        <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
          ROUTE READY
        </span>
      </div>

      <div className="border-2 border-black bg-white p-4 max-w-2xl shadow-[2px_2px_0px_0px_#000] space-y-3">
        <p className="font-mono text-xs uppercase font-bold">
          {description || 'Scaffolded in the navigation shell and ready for backend endpoints.'}
        </p>
        <div className="border border-black bg-neutral-50 p-2.5 font-mono text-[11px]">
          <span className="text-neutral-500 uppercase block text-[9px] mb-0.5">
            RESERVED API CONTRACT
          </span>
          <span className="font-bold">{plannedEndpoint}</span>
        </div>
      </div>
    </div>
  );
}
