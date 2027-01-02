import { ArrowUpRight, MessageSquare, ShieldCheck } from 'lucide-react';

export default function LandingPage({
  role = 'CS_ADMIN',
  openTicketsCount,
  pendingKycCount,
  totalCrewCount,
  travelsCount,
  adminsCount = 0,
  deletedCount = 0,
  onNavigate,
}) {
  const kpiCards =
    role === 'MASTER_ADMIN'
      ? [
          {
            num: '05',
            title: 'Crew Data',
            value: String(totalCrewCount).padStart(2, '0'),
            meta: 'VIEW ONLY DIRECTORY',
            target: 'crew-data',
            icon: ArrowUpRight,
          },
          {
            num: '06',
            title: 'Travels Partners',
            value: String(travelsCount).padStart(2, '0'),
            meta: 'FLEET AGENCIES',
            target: 'travels',
            icon: ArrowUpRight,
          },
          {
            num: '07',
            title: 'Manage Admins',
            value: String(adminsCount).padStart(2, '0'),
            meta: 'CS ADMIN ACCOUNTS',
            target: 'manage-admins',
            icon: ShieldCheck,
          },
          {
            num: '08',
            title: 'Track Ride',
            value: 'LIVE',
            meta: 'REAL-TIME MONITORING',
            target: 'track-ride',
            icon: ArrowUpRight,
          },
        ]
      : [
          {
            num: '01',
            title: 'Open Tickets',
            value: String(openTicketsCount).padStart(2, '0'),
            meta: 'ACTIVE SUPPORT QUEUE',
            target: 'ticket-tracker',
            icon: MessageSquare,
          },
          {
            num: '03',
            title: 'Pending KYC',
            value: String(pendingKycCount).padStart(2, '0'),
            meta: 'AWAITING VERIFICATION',
            target: 'kyc-tracker',
            icon: ShieldCheck,
          },
          {
            num: '05',
            title: 'Total Crew',
            value: String(totalCrewCount).padStart(2, '0'),
            meta: 'REGISTERED DRIVERS',
            target: 'crew-data',
            icon: ArrowUpRight,
          },
          {
            num: '08',
            title: 'Deleted Records',
            value: String(deletedCount).padStart(2, '0'),
            meta: 'ACCOUNTS & VEHICLES',
            target: 'deleted-vehicles',
            icon: ArrowUpRight,
          },
        ];

  return (
    <div>
      <div className="flex items-center justify-between border-b border-black pb-2 mb-3">
        <h2 className="text-lg font-black uppercase">00 Overview</h2>
        <span className="border border-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
          LIVE OPERATIONS SUMMARY
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.target}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group border-2 border-black bg-white p-4 text-left shadow-[2px_2px_0px_0px_#000] hover:bg-black hover:text-white transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase mb-3">
                <span className="opacity-70">MODULE {card.num}</span>
                <Icon size={14} />
              </div>

              <div className="text-3xl font-black leading-none mb-2">{card.value}</div>

              <div className="text-xs font-black uppercase tracking-wide">{card.title}</div>
              <div className="font-mono text-[10px] uppercase opacity-70 mt-1 flex items-center justify-between">
                <span>{card.meta}</span>
                <ArrowUpRight size={12} />
              </div>
            </button>
          );
        })}
      </div>

      <div className="border border-black bg-neutral-50 p-3 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold uppercase">
          SELECT ANY KPI CARD ABOVE OR USE THE LEFT NAVIGATION INDEX (00–09) TO MANAGE QUEUES.
        </span>
        <span className="border border-black bg-white px-2 py-0.5 text-[10px] font-bold uppercase">
          STATUS: OPERATIONAL
        </span>
      </div>
    </div>
  );
}
