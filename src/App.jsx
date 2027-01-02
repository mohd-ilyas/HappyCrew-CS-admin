import { useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import LandingPage from './pages/LandingPage';
import TicketTrackerPage from './pages/TicketTrackerPage';
import TicketHistoryPage from './pages/TicketHistoryPage';
import KycTrackerPage from './pages/KycTrackerPage';
import KycHistoryPage from './pages/KycHistoryPage';
import CrewDataPage from './pages/CrewDataPage';
import TravelsPage from './pages/TravelsPage';
import DeletedVehiclesPage from './pages/DeletedVehiclesPage';
import AdminLogsPage from './pages/AdminLogsPage';
import ManageAdminsPage from './pages/ManageAdminsPage';
import PlaceholderPage from './pages/PlaceholderPage';
import {
  CS_ADMIN_NAV_ITEMS,
  MASTER_ADMIN_NAV_ITEMS,
  SESSION_STORAGE_KEY,
} from './data/csMockData';
import { subscribeToDriverRealtime } from './lib/realtime';
import {
  SESSION_EXPIRED_EVENT,
  closeTicket,
  createCsAdmin,
  createTravel,
  deleteCsAdmin,
  getCrew,
  getCsAdmins,
  getDeletedRecords,
  getKycHistory,
  getKycQueue,
  getTickets,
  getTravels,
  replyTicket,
  submitKycDecision,
  toggleCrewStatus,
  toggleCsAdminStatus,
  toggleTravelStatus,
} from './services/csApi';

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    const stored = raw ? JSON.parse(raw) : null;
    // Sessions saved before database sign-in have no token and must sign in again
    return stored?.token ? stored : null;
  } catch {
    return null;
  }
}

const PLACEHOLDER_META = {
  'maps-services': {
    num: '01',
    label: "Map's Along Services",
    description: 'Service zones, geofencing polygons, and active service coverage map.',
    plannedEndpoint: 'GET /api/master/services/map • PATCH /api/master/services/zones',
  },
  wallet: {
    num: '02',
    label: 'Wallet',
    description: 'Driver payouts, settlements, commission ledger, and wallet adjustments.',
    plannedEndpoint: 'GET /api/master/wallet/ledger • POST /api/master/wallet/payout',
  },
  'ride-history': {
    num: '03',
    label: 'Ride History',
    description: 'Completed, cancelled, and disputed rides across all service tiers.',
    plannedEndpoint: 'GET /api/master/rides/history',
  },
  'user-data': {
    num: '04 / 06',
    label: 'User Data',
    description: 'Customer rider directory, trip logs, and view-only profile inspection.',
    plannedEndpoint: 'GET /api/cs/users • PATCH /api/cs/users/:userId/status',
  },
  'track-ride': {
    num: '07 / 09',
    label: 'Track Ride',
    description: 'Live active ride telemetry, driver GPS coordinates, and SOS alerts.',
    plannedEndpoint: 'GET /api/ops/rides/live • WS /ws/track-ride',
  },
  announcements: {
    num: '10',
    label: 'Announcements',
    description: 'Broadcast operational alerts and policy updates to Crew and Travels.',
    plannedEndpoint: 'GET /api/master/announcements • POST /api/master/announcements',
  },
};

export default function App() {
  const [session, setSession] = useState(readStoredSession);
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [tickets, setTickets] = useState([]);
  const [kycRecords, setKycRecords] = useState([]);
  const [kycHistory, setKycHistory] = useState([]);
  const [crewList, setCrewList] = useState([]);
  const [travelsList, setTravelsList] = useState([]);
  const [deletedVehicles, setDeletedVehicles] = useState([]);
  const [deletedAccounts, setDeletedAccounts] = useState([]);
  const [adminsList, setAdminsList] = useState([]);
  const suppressSyncUntilRef = useRef(0);
  const activeTabRef = useRef(activeTab);
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const isMasterAdmin = session?.role === 'MASTER_ADMIN';
  const navItems = isMasterAdmin ? MASTER_ADMIN_NAV_ITEMS : CS_ADMIN_NAV_ITEMS;

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    async function loadDashboardData() {
      setLoading(true);
      try {
        const [
          ticketsRes,
          kycRes,
          kycHistoryRes,
          crewRes,
          travelsRes,
          deletedRes,
          adminsRes,
        ] = await Promise.allSettled([
          getTickets(),
          getKycQueue(),
          getKycHistory(),
          getCrew(),
          getTravels(),
          getDeletedRecords(),
          isMasterAdmin ? getCsAdmins() : Promise.resolve([]),
        ]);
        if (!cancelled) {
          setTickets(ticketsRes.status === 'fulfilled' ? ticketsRes.value : []);
          setKycRecords(kycRes.status === 'fulfilled' ? kycRes.value : []);
          setKycHistory(kycHistoryRes.status === 'fulfilled' ? kycHistoryRes.value : []);
          setCrewList(crewRes.status === 'fulfilled' ? crewRes.value : []);
          setTravelsList(travelsRes.status === 'fulfilled' ? travelsRes.value : []);
          setDeletedVehicles(
            deletedRes.status === 'fulfilled' ? deletedRes.value.vehicles : []
          );
          setDeletedAccounts(
            deletedRes.status === 'fulfilled' ? deletedRes.value.accounts : []
          );
          if (adminsRes.status === 'fulfilled') {
            setAdminsList(adminsRes.value);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboardData();

    const unsubscribe = subscribeToDriverRealtime(async () => {
      if (Date.now() < suppressSyncUntilRef.current) return;
      try {
        // Only refresh what the open tab shows; other tabs load when they are opened
        const tab = activeTabRef.current;
        const showsOverview = tab === 'overview';
        const [kycData, historyData, crewData, deletedData] = await Promise.all([
          isMasterAdmin ? null : getKycQueue(),
          tab === 'kyc-history' ? getKycHistory() : null,
          showsOverview || tab === 'crew-data' ? getCrew() : null,
          showsOverview || tab === 'deleted-vehicles' ? getDeletedRecords() : null,
        ]);
        if (!cancelled && Date.now() >= suppressSyncUntilRef.current) {
          if (kycData) setKycRecords(kycData);
          if (historyData) setKycHistory(historyData);
          if (crewData) setCrewList(crewData);
          if (deletedData) {
            setDeletedVehicles(deletedData.vehicles);
            setDeletedAccounts(deletedData.accounts);
          }
        }
      } catch {
        // ignore transient realtime sync errors
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [session]);

  // Refresh only the active tab's endpoint on tab switch for fast navigation
  useEffect(() => {
    if (!session) return;
    if (activeTab === 'kyc-tracker') {
      getKycQueue().then(setKycRecords).catch(() => {});
    } else if (activeTab === 'kyc-history') {
      getKycHistory().then(setKycHistory).catch(() => {});
    } else if (activeTab === 'crew-data') {
      getCrew().then(setCrewList).catch(() => {});
    } else if (activeTab === 'deleted-vehicles') {
      getDeletedRecords()
        .then((deletedData) => {
          setDeletedVehicles(deletedData.vehicles);
          setDeletedAccounts(deletedData.accounts);
        })
        .catch(() => {});
    } else if (activeTab === 'manage-admins' && isMasterAdmin) {
      getCsAdmins().then(setAdminsList).catch(() => {});
    }
  }, [activeTab, session, isMasterAdmin]);

  const openTickets = useMemo(
    () => tickets.filter((t) => t.status === 'OPEN'),
    [tickets]
  );
  const closedTickets = useMemo(
    () => tickets.filter((t) => t.status === 'CLOSED'),
    [tickets]
  );
  const pendingKyc = useMemo(
    () =>
      kycRecords.filter((k) => {
        const hasVehicles = Array.isArray(k.vehicles) && k.vehicles.length > 0;
        const effectiveVehicleStatus = hasVehicles ? k.vehicleStatus : null;
        return (
          k.personalStatus === 'PENDING' ||
          k.bankStatus === 'PENDING' ||
          effectiveVehicleStatus === 'PENDING'
        );
      }),
    [kycRecords]
  );

  const historyKyc = useMemo(
    () =>
      kycRecords.filter(
        (k) =>
          k.personalStatus !== 'PENDING' ||
          k.bankStatus !== 'PENDING' ||
          k.vehicleStatus !== 'PENDING'
      ),
    [kycRecords]
  );


  function handleLogin(newSession) {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    } catch {
      // Ignore storage quota errors
    }
    setSession(newSession);
    setActiveTab('overview');
  }

  function handleLogout() {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setSession(null);
    setActiveTab('overview');
  }

  async function handleReplyTicket(id, text) {
    const updated = await replyTicket(id, text, 'SUPPORT');
    setTickets((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }

  async function handleCloseTicket(id) {
    const updated = await closeTicket(id);
    setTickets((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }

  async function handleKycDecision(id, status, reason = '') {
    const updated = await submitKycDecision(id, {
      status,
      reason,
      reviewedBy: session?.username || 'CS ADMIN',
    });
    setKycRecords((prev) => prev.map((k) => (k.id === id ? updated : k)));
  }

  async function handleToggleCrewStatus(crewId, payload = {}) {
    const nextStatus =
      payload.status ||
      (crewList.find((c) => c.crewId === crewId)?.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE');
    const reason = nextStatus === 'BLOCKED' ? payload.reason || '' : '';

    suppressSyncUntilRef.current = Date.now() + 8000;
    setCrewList((prev) =>
      prev.map((c) =>
        c.crewId === crewId
          ? { ...c, status: nextStatus, isBlocked: nextStatus === 'BLOCKED', blockReason: reason }
          : c
      )
    );
    setKycRecords((prev) =>
      prev.map((k) =>
        k.crewId === crewId
          ? {
              ...k,
              accountStatus: nextStatus,
              isBlocked: nextStatus === 'BLOCKED',
              blockReason: reason,
            }
          : k
      )
    );
    try {
      const updated = await toggleCrewStatus(crewId, { status: nextStatus, reason });
      setCrewList((prev) => prev.map((c) => (c.crewId === crewId ? updated : c)));
    } catch {
      getCrew().then(setCrewList).catch(() => {});
    } finally {
      suppressSyncUntilRef.current = Date.now() + 1500;
    }
  }

  async function handleCreateTravel(payload) {
    const created = await createTravel(payload);
    setTravelsList((prev) => [created, ...prev]);
  }

  async function handleToggleTravelStatus(travelId) {
    const updated = await toggleTravelStatus(travelId);
    setTravelsList((prev) =>
      prev.map((tr) => (tr.travelId === travelId ? updated : tr))
    );
  }

  async function handleCreateAdmin(payload) {
    const created = await createCsAdmin(payload);
    setAdminsList((prev) => [...prev, created]);
  }

  async function handleToggleAdminStatus(id) {
    const updated = await toggleCsAdminStatus(id);
    setAdminsList((prev) => prev.map((a) => (a.id === id ? updated : a)));
  }

  async function handleDeleteAdmin(id) {
    await deleteCsAdmin(id);
    setAdminsList((prev) => prev.filter((a) => a.id !== id));
  }

  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, handleLogout);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleLogout);
  }, []);

  if (!session) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col selection:bg-black selection:text-white">
      <Header
        adminName={session.username}
        role={session.role || 'CS_ADMIN'}
        onNavigateHome={() => {
          setActiveTab('overview');
          setMobileMenuOpen(false);
        }}
        onLogout={handleLogout}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
      />

      {/* Compact Hero Banner */}
      <section className="border-b-2 border-black py-2.5 sm:py-3 px-3 sm:px-4 text-center bg-neutral-50">
        <h1 className="text-base sm:text-xl lg:text-2xl font-black tracking-tight uppercase leading-tight">
          TAKE A LOOK OF WHAT&apos;S HAPPENING AROUND
        </h1>
      </section>

      {/* Workspace (Desktop Sidebar + Mobile Drawer) */}
      <div className="flex-1 flex min-w-0">
        <Sidebar
          navItems={navItems}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          openTicketsCount={openTickets.length}
          pendingKycCount={pendingKyc.length}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0 p-2.5 sm:p-3 lg:p-4 overflow-x-auto bg-white">
          {loading && kycRecords.length === 0 && crewList.length === 0 ? (
            <div className="border border-black p-4 font-mono text-xs font-bold uppercase">
              LOADING PORTAL DATA...
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <LandingPage
                  role={session.role || 'CS_ADMIN'}
                  openTicketsCount={openTickets.length}
                  pendingKycCount={pendingKyc.length}
                  totalCrewCount={crewList.length}
                  travelsCount={travelsList.length}
                  adminsCount={adminsList.length}
                  deletedCount={deletedVehicles.length + deletedAccounts.length}
                  onNavigate={setActiveTab}
                />
              )}

              {activeTab === 'ticket-tracker' && (
                <TicketTrackerPage
                  tickets={openTickets}
                  onReplyTicket={handleReplyTicket}
                  onCloseTicket={handleCloseTicket}
                />
              )}

              {activeTab === 'ticket-history' && (
                <TicketHistoryPage tickets={closedTickets} />
              )}

              {activeTab === 'kyc-tracker' && (
                <KycTrackerPage
                  records={kycRecords}
                  setRecords={setKycRecords}
                  onMutationStart={() => {
                    suppressSyncUntilRef.current = Date.now() + 8000;
                  }}
                  onMutationEnd={() => {
                    suppressSyncUntilRef.current = Date.now() + 1500;
                  }}
                  onAddHistoryLog={(entry) => setKycHistory((prev) => [entry, ...prev])}
                  onSectionUpdated={(record, section, status, nextVehicles) => {
                    if (section === 'personal' && status !== 'APPROVED') {
                      setCrewList((prev) => prev.filter((c) => c.crewId !== record.crewId));
                    } else if (section === 'bank') {
                      setCrewList((prev) =>
                        prev.map((c) =>
                          c.crewId === record.crewId ? { ...c, bankStatus: status } : c
                        )
                      );
                    } else if (section === 'vehicle') {
                      const approvedCount = Array.isArray(nextVehicles)
                        ? nextVehicles.filter((v) => v.status === 'APPROVED').length
                        : status === 'APPROVED'
                          ? 1
                          : 0;
                      setCrewList((prev) =>
                        prev.map((c) =>
                          c.crewId === record.crewId
                            ? {
                                ...c,
                                noOfVehicles: approvedCount,
                                vehicleStatus: approvedCount > 0 ? 'APPROVED' : status,
                                vehiclesKyc: approvedCount > 0 ? 'VERIFIED' : status,
                              }
                            : c
                        )
                      );
                    }
                  }}
                  onPersonalApproved={(record) => {
                    const approvedVehiclesCount = Array.isArray(record.vehicles)
                      ? record.vehicles.filter((v) => v.status === 'APPROVED').length
                      : 0;
                    setCrewList((prev) => {
                      if (prev.some((c) => c.crewId === record.crewId)) return prev;
                      return [
                        {
                          id: record.driverId || record.id,
                          crewId: record.crewId,
                          joinedOn: record.reviewedAt || '—',
                          fullName: record.fullName,
                          number: record.mobile,
                          noOfVehicles: approvedVehiclesCount,
                          vehicleStatus:
                            approvedVehiclesCount > 0 ? 'APPROVED' : record.vehicleStatus || null,
                          vehiclesKyc:
                            approvedVehiclesCount > 0 ? 'VERIFIED' : record.vehicleStatus || 'PENDING',
                          bankStatus: record.bankStatus || null,
                          referredBy: record.referralCode || 'DIRECT',
                          referredTo: '—',
                          status: record.accountStatus || 'ACTIVE',
                        },
                        ...prev,
                      ];
                    });
                    getCrew().then(setCrewList).catch(() => {});
                  }}
                />
              )}

              {activeTab === 'kyc-history' && (
                <KycHistoryPage records={kycHistory} />
              )}

              {activeTab === 'crew-data' && (
                <CrewDataPage
                  crewList={crewList}
                  onToggleCrewStatus={handleToggleCrewStatus}
                  readOnly={isMasterAdmin}
                />
              )}

              {activeTab === 'manage-admins' && isMasterAdmin && (
                <ManageAdminsPage
                  admins={adminsList}
                  onCreateAdmin={handleCreateAdmin}
                  onToggleAdminStatus={handleToggleAdminStatus}
                  onDeleteAdmin={handleDeleteAdmin}
                />
              )}

              {activeTab === 'admin-logs' && isMasterAdmin && <AdminLogsPage admins={adminsList} />}

              {activeTab === 'travels' && (
                <TravelsPage
                  travelsList={travelsList}
                  onCreateTravel={handleCreateTravel}
                  onToggleStatus={handleToggleTravelStatus}
                />
              )}

              {activeTab === 'deleted-vehicles' && (
                <DeletedVehiclesPage records={deletedVehicles} accounts={deletedAccounts} />
              )}

              {PLACEHOLDER_META[activeTab] && (
                <PlaceholderPage {...PLACEHOLDER_META[activeTab]} />
              )}
            </>
          )}
        </main>
      </div>

      <footer className="border-t-2 border-black py-2 px-4 text-center font-mono text-[10px] uppercase tracking-wider bg-neutral-50">
        All Rights Reserved with EvoRES Technology LLP
      </footer>
    </div>
  );
}
