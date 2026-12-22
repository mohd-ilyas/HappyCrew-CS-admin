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
import { BlockedAtKycPage } from './pages/BlockedAtKycPage';
import TravelsPage from './pages/TravelsPage';
import PlaceholderPage from './pages/PlaceholderPage';
import { SESSION_STORAGE_KEY } from './data/csMockData';
import { subscribeToDriverRealtime } from './lib/realtime';
import { supabase } from './lib/supabase';
import {
  closeTicket,
  createTravel,
  getBlockedCrew,
  getCrew,
  getKycHistory,
  getKycQueue,
  getTickets,
  getTravels,
  replyTicket,
  submitKycDecision,
  toggleCrewStatus,
  toggleTravelStatus,
} from './services/csApi';

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const PLACEHOLDER_META = {
  'user-data': {
    num: '05',
    label: 'User Data',
    description: 'Customer rider directory, trip logs, and account moderation queue.',
    plannedEndpoint: 'GET /api/cs/users • PATCH /api/cs/users/:userId/status',
  },
  announcements: {
    num: '08',
    label: 'Announcements',
    description: 'Broadcast operational alerts and policy updates to Crew and Travels.',
    plannedEndpoint: 'GET /api/cs/announcements • POST /api/cs/announcements',
  },
  help: {
    num: '09',
    label: 'Help',
    description: 'CS escalation playbooks, SLA guidelines, and internal SOP references.',
    plannedEndpoint: 'GET /api/cs/help/sops',
  },
};

export default function App() {
  const [session, setSession] = useState(readStoredSession);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);

  const [tickets, setTickets] = useState([]);
  const [kycRecords, setKycRecords] = useState([]);
  const [kycHistory, setKycHistory] = useState([]);
  const [crewList, setCrewList] = useState([]);
  const [blockedCrew, setBlockedCrew] = useState([]);
  const [blockedLoading, setBlockedLoading] = useState(false);
  const [travelsList, setTravelsList] = useState([]);
  const suppressSyncUntilRef = useRef(0);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data?.session?.user;
      const role = user?.app_metadata?.role || user?.user_metadata?.role;
      if (!user || role !== 'admin') {
        setSession(null);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, nextAuthSession) => {
      if (!active) return;
      if (event === 'SIGNED_OUT' || !nextAuthSession?.user) {
        setSession(null);
      }
    });
    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    async function loadDashboardData() {
      setLoading(true);
      try {
        const [ticketsRes, kycRes, kycHistoryRes, crewRes, blockedRes, travelsRes] =
          await Promise.allSettled([
            getTickets(),
            getKycQueue(),
            getKycHistory(),
            getCrew(),
            getBlockedCrew(),
            getTravels(),
          ]);
        if (!cancelled) {
          setTickets(ticketsRes.status === 'fulfilled' ? ticketsRes.value : []);
          setKycRecords(kycRes.status === 'fulfilled' ? kycRes.value : []);
          setKycHistory(kycHistoryRes.status === 'fulfilled' ? kycHistoryRes.value : []);
          setCrewList(crewRes.status === 'fulfilled' ? crewRes.value : []);
          setBlockedCrew(blockedRes.status === 'fulfilled' ? blockedRes.value : []);
          setTravelsList(travelsRes.status === 'fulfilled' ? travelsRes.value : []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboardData();

    const unsubscribe = subscribeToDriverRealtime(async () => {
      if (Date.now() < suppressSyncUntilRef.current) return;
      try {
        const [kycData, historyData, crewData, blockedData] = await Promise.all([
          getKycQueue(),
          getKycHistory(),
          getCrew(),
          getBlockedCrew(),
        ]);
        if (!cancelled && Date.now() >= suppressSyncUntilRef.current) {
          setKycRecords(kycData);
          setKycHistory(historyData);
          setCrewList(crewData);
          setBlockedCrew(blockedData);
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

  // Refresh relevant tab data immediately on tab switch without requiring manual page reload
  useEffect(() => {
    if (!session) return;
    if (
      activeTab === 'kyc-tracker' ||
      activeTab === 'kyc-history' ||
      activeTab === 'crew-data' ||
      activeTab === 'blocked-at-kyc'
    ) {
      if (activeTab === 'blocked-at-kyc') setBlockedLoading(true);
      Promise.allSettled([getKycQueue(), getKycHistory(), getCrew(), getBlockedCrew()]).then(
        ([kycRes, histRes, crewRes, blockedRes]) => {
          if (kycRes.status === 'fulfilled') setKycRecords(kycRes.value);
          if (histRes.status === 'fulfilled') setKycHistory(histRes.value);
          if (crewRes.status === 'fulfilled') setCrewList(crewRes.value);
          if (blockedRes.status === 'fulfilled') setBlockedCrew(blockedRes.value);
          setBlockedLoading(false);
        }
      );
    }
  }, [activeTab, session]);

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
        const accountStatus = k.accountStatus || (k.isBlocked ? 'BLOCKED' : 'ACTIVE');
        if (accountStatus !== 'ACTIVE') return false;
        if (k.personalStatus === 'REJECTED') return false;
        const anyVehiclePending = Array.isArray(k.vehiclesList)
          ? k.vehiclesList.some((v) => v.status === 'PENDING')
          : k.vehicleStatus === 'PENDING';
        return (
          k.personalStatus === 'PENDING' ||
          k.bankStatus === 'PENDING' ||
          anyVehiclePending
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
    if (supabase) {
      void supabase.auth.signOut();
    }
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
      const [blockedData, kycData] = await Promise.all([getBlockedCrew(), getKycQueue()]);
      setBlockedCrew(blockedData);
      setKycRecords(kycData);
    } catch {
      getCrew().then(setCrewList).catch(() => {});
      getBlockedCrew().then(setBlockedCrew).catch(() => {});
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

  if (!session) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col selection:bg-black selection:text-white">
      <Header
        adminName={session.username}
        onNavigateHome={() => setActiveTab('overview')}
        onLogout={handleLogout}
      />

      {/* Compact Hero Banner */}
      <section className="border-b-2 border-black py-3 px-4 text-center bg-neutral-50">
        <h1 className="text-xl lg:text-2xl font-black tracking-tight uppercase leading-tight">
          TAKE A LOOK OF WHAT&apos;S HAPPENING AROUND
        </h1>
      </section>

      {/* Desktop Workspace */}
      <div className="flex-1 flex min-w-0">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          openTicketsCount={openTickets.length}
          pendingKycCount={pendingKyc.length}
          blockedCount={blockedCrew.length}
        />

        <main className="flex-1 min-w-0 p-3 lg:p-4 overflow-x-auto bg-white">
          {loading && tickets.length === 0 ? (
            <div className="border border-black p-4 font-mono text-xs font-bold uppercase">
              LOADING PORTAL DATA...
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <LandingPage
                  openTicketsCount={openTickets.length}
                  pendingKycCount={pendingKyc.length}
                  totalCrewCount={crewList.length}
                  travelsCount={travelsList.length}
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
                  records={pendingKyc}
                  setRecords={setKycRecords}
                  onMutationStart={() => {
                    suppressSyncUntilRef.current = Date.now() + 8000;
                  }}
                  onMutationEnd={() => {
                    suppressSyncUntilRef.current = Date.now() + 1500;
                  }}
                  onAddHistoryLog={(entry) => setKycHistory((prev) => [entry, ...prev])}
                  onSectionUpdated={(record, section, status, nextVehicles) => {
                    if (section === 'bank') {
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
                    setCrewList((prev) => {
                      if (prev.some((c) => c.crewId === record.crewId)) return prev;
                      return [
                        {
                          id: record.driverId || record.id,
                          crewId: record.crewId,
                          joinedOn: record.reviewedAt || '—',
                          fullName: record.fullName,
                          number: record.mobile,
                          noOfVehicles:
                            record.vehicleStatus === 'APPROVED'
                              ? (record.vehicles || []).length
                              : 0,
                          vehicleStatus: record.vehicleStatus || null,
                          vehiclesKyc:
                            record.vehicleStatus === 'APPROVED' ? 'VERIFIED' : 'PENDING',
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

              {activeTab === 'blocked-at-kyc' && (
                <BlockedAtKycPage
                  blockedCrew={blockedCrew}
                  loading={blockedLoading}
                  onUnblock={async (crewId) => {
                    await handleToggleCrewStatus(crewId, { status: 'ACTIVE', reason: '' });
                  }}
                />
              )}

              {activeTab === 'crew-data' && (
                <CrewDataPage
                  crewList={crewList}
                  onToggleCrewStatus={handleToggleCrewStatus}
                />
              )}

              {activeTab === 'travels' && (
                <TravelsPage
                  travelsList={travelsList}
                  onCreateTravel={handleCreateTravel}
                  onToggleStatus={handleToggleTravelStatus}
                />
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
