import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { db } from "./firebase";
import { collection, getDocs } from "firebase/firestore";

import UserManager from "./UserManager";
import Charts from "./Charts";
import AddUser from "./AddUser";
import AdminBookings from "./AdminBookings";
import AdminServices from "./AdminServices";
import AllWinningsAdmin from "./AllWinningsAdmin";
import AdminJobs from "./AdminJobs";
import AdminPriorityGrid from "./AdminPriorityGrid";
import AdminHero from "./AdminHero";
import AdminWithdrawals from "./AdminWithdrawals";
import AdminReferrals from "./AdminReferrals";
import AdminInvoiceDashboard from "./InvoiceDashboard";
import AdminPayments from "./AdminPayments";
import AdminUdhari from "./AdminUdhari";
import AdminWalletManager from "./AdminWalletManager";
import AdminMobileRecharge from "./AdminMobileRecharge";
import AdminDashboardOverview, { calculateDashboardStats } from "./AdminDashboardOverview";
import { MENU_ITEMS, AdminIcon, AdminDialog, AdminSidebar, AdminTopbar, AdminMobileNav } from "./AdminDashboardLayout";
import "./Admin.css";

const MODULES = {
  invoices: AdminInvoiceDashboard, payments: AdminPayments,
  "wallet-manager": AdminWalletManager, "mobile-recharge": AdminMobileRecharge,
  udhari: AdminUdhari, services: AdminServices, bookings: AdminBookings,
  withdrawals: AdminWithdrawals, referrals: AdminReferrals,
  winnings: AllWinningsAdmin, jobs: AdminJobs, priority: AdminPriorityGrid, hero: AdminHero
};

class ModuleBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error("Admin module failed:", error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="owad-error" role="alert"><p>This section could not be displayed.</p>
      <button type="button" className="owad-btn owad-btn-primary" onClick={() => this.setState({ failed: false })}>Try again</button>
    </div>;
  }
}

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [active, setActive] = useState("dashboard");
  const [visited, setVisited] = useState(["dashboard"]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasData, setHasData] = useState(false);
  const [error, setError] = useState("");
  const inflight = useRef(null);
  const mainRef = useRef(null);

  const fetchData = useCallback(() => {
    if (inflight.current) return inflight.current;
    setLoading(true);
    setError("");
    const request = Promise.resolve().then(async () => {
      try {
        const [usersSnap, bookingsSnap] = await Promise.all([
          getDocs(collection(db, "users")), getDocs(collection(db, "bookings"))
        ]);
        setUsers(usersSnap.docs.map(item => ({ ...item.data(), id: item.id })));
        setBookings(bookingsSnap.docs.map(item => ({ ...item.data(), id: item.id })));
        setHasData(true);
      } catch (err) {
        console.error("Dashboard Fetch Error:", err);
        setError("Could not load dashboard data. Please check your connection and try again.");
      } finally {
        inflight.current = null;
        setLoading(false);
      }
    });
    inflight.current = request;
    return request;
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = event => { if (event.matches) setSidebarOpen(false); };
    if (media.addEventListener) media.addEventListener("change", onChange);
    else media.addListener(onChange);
    return () => {
      if (media.removeEventListener) media.removeEventListener("change", onChange);
      else media.removeListener(onChange);
    };
  }, []);

  const stats = useMemo(() => calculateDashboardStats(users, bookings), [users, bookings]);
  const item = MENU_ITEMS.find(section => section.id === active) || MENU_ITEMS[0];

  const navigate = useCallback(section => {
    if (!MENU_ITEMS.some(menu => menu.id === section)) return;
    setActive(section);
    setVisited(previous => previous.includes(section) ? previous : [...previous, section]);
    setSidebarOpen(false);
    if (mainRef.current) mainRef.current.scrollIntoView({ block: "start" });
  }, []);

  function renderSection(section) {
    if (section.id === "dashboard") {
      return <AdminDashboardOverview stats={stats} loading={loading} hasData={hasData}
        users={users} bookings={bookings} Charts={Charts} Icon={AdminIcon}
        onNavigate={navigate} onAddUser={() => setShowAddUser(true)} />;
    }
    if (section.id === "users") {
      if (!hasData) return <p className="owad-muted">{loading ? "Loading users…" : "Users could not be loaded. Tap Refresh to try again."}</p>;
      return <UserManager users={users} refresh={fetchData} />;
    }
    const Component = MODULES[section.id];
    return Component ? <Component /> : null;
  }

  return <div className="owad">
    <AdminSidebar active={active} open={sidebarOpen} onClose={() => setSidebarOpen(false)} onNavigate={navigate} />
    <main className="owad-main" ref={mainRef}>
      <AdminTopbar item={item} loading={loading} onRefresh={fetchData} onMenu={() => setSidebarOpen(true)} />
      <div className="owad-content">
        {error && <div className="owad-error" role="alert"><span>{error}{hasData ? " Showing previously loaded data." : ""}</span><button type="button" className="owad-btn" disabled={loading} onClick={fetchData}>Retry</button></div>}
        {MENU_ITEMS.filter(section => visited.includes(section.id)).map(section => (
          <section key={section.id} id={"admin-" + section.id} className="owad-panel" hidden={active !== section.id} aria-label={section.label}>
            {section.id !== "dashboard" && <div className="owad-page-intro">
              <div><p>{section.description}</p></div>
              {section.id === "users" && <button type="button" className="owad-btn owad-btn-primary" onClick={() => setShowAddUser(true)}><AdminIcon name="userPlus" /> Add user</button>}
            </div>}
            <ModuleBoundary><div className="owad-module">{renderSection(section)}</div></ModuleBoundary>
          </section>
        ))}
      </div>
    </main>
    <AdminMobileNav active={active} onNavigate={navigate} onMenu={() => setSidebarOpen(true)} />
    {showAddUser && <AdminDialog titleId="owad-add-user-title" onClose={() => setShowAddUser(false)} className="owad-user-dialog">
      <div className="owad-dialog-header"><h2 id="owad-add-user-title">Create user</h2><button type="button" className="owad-icon-btn" onClick={() => setShowAddUser(false)} aria-label="Close create user"><AdminIcon name="close" /></button></div>
      <div className="owad-dialog-body"><AddUser onSuccess={() => { setShowAddUser(false); fetchData(); }} /></div>
    </AdminDialog>}
  </div>;
}
