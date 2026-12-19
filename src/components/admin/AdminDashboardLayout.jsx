import React, { useEffect, useRef, useState } from "react";

export const MENU_GROUPS = [
  { title: "Workspace", items: [
    { id: "dashboard", label: "Dashboard", icon: "dashboard" },
    { id: "users", label: "Users", icon: "users", description: "Manage customer accounts and applications." },
    { id: "bookings", label: "Bookings", icon: "calendar", description: "Manage service bookings and requests." },
    { id: "services", label: "Services", icon: "services", description: "Manage available services." }
  ] },
  { title: "Finance", items: [
    { id: "invoices", label: "Invoices", icon: "invoice", description: "Create, view and manage customer invoices." },
    { id: "payments", label: "Payments", icon: "payment", description: "View and manage customer payment transactions." },
    { id: "wallet-manager", label: "Wallet Manager", icon: "wallet", description: "Manage customer wallet balances." },
    { id: "mobile-recharge", label: "Mobile Recharge", icon: "phone", description: "Monitor recharge transactions, provider costs and profit / loss." },
    { id: "udhari", label: "Udhari", icon: "credit", description: "Manage outstanding balances, due dates and payment history." },
    { id: "withdrawals", label: "Withdrawals", icon: "withdraw", description: "Review and manage withdrawal requests." }
  ] },
  { title: "Growth & content", items: [
    { id: "referrals", label: "Referrals", icon: "referral", description: "Review and manage referral rewards." },
    { id: "winnings", label: "Winnings", icon: "trophy", description: "Manage Spin & Win rewards." },
    { id: "jobs", label: "Jobs", icon: "briefcase", description: "Manage job listings." },
    { id: "priority", label: "Priority Grid", icon: "star", description: "Manage homepage priority services." },
    { id: "hero", label: "Hero Section", icon: "image", description: "Manage homepage hero content." }
  ] }
];

export const MENU_ITEMS = MENU_GROUPS.flatMap(group => group.items.map(item => ({ ...item, group: group.title })));

const shapes = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M16 3.2a4 4 0 0 1 0 7.6",
  userPlus: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M17 11h6",
  calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2 M7 3v4 M17 3v4 M3 10h18 M8 15h2 M14 15h2",
  services: "M4 4h16v6H4z M4 14h16v6H4z M8 7h.01 M8 17h.01",
  invoice: "M5 3h14v18l-3-2-4 2-4-2-3 2z M8 7h8 M8 11h8 M8 15h4",
  payment: "M3 5h18v14H3z M3 10h18 M7 15h4",
  wallet: "M3 6h16v14H3z M3 6l14-3v3 M15 11h6v5h-6z",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2 M10 18h4 M13 7l-3 4h4l-3 4",
  credit: "M4 4h16v16H4z M8 8h8 M8 12h5 M8 16h8",
  withdraw: "M4 4h16v16H4z M12 7v10 M8 13l4 4 4-4",
  referral: "M16 9l4-4 M20 5v5 M20 5h-5 M4 14l4 4 M4 18v-5 M4 18h5 M9 12h6",
  trophy: "M7 3h10v7a5 5 0 0 1-10 0z M7 5H3v3a5 5 0 0 0 5 5 M17 5h4v3a5 5 0 0 1-5 5 M12 15v5 M8 21h8",
  briefcase: "M3 7h18v13H3z M8 7V4h8v3 M3 13h18 M10 13v2h4v-2",
  star: "M12 3l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z",
  image: "M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 8h.01",
  trend: "M3 17l6-6 4 4 8-8 M15 7h6v6",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
  chevron: "M9 6l6 6-6 6",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  close: "M6 6l12 12 M18 6L6 18",
  refresh: "M20 7v5h-5 M4 17v-5h5 M5 10a7 7 0 0 1 12-5l3 3 M19 14a7 7 0 0 1-12 5l-3-3",
  search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6",
  more: "M5 12h.01 M12 12h.01 M19 12h.01"
};

export function AdminIcon({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[name] || shapes.dashboard} /></svg>;
}

function Brand() {
  return <div className="owad-brand"><span className="owad-brand-mark">O<span>.</span></span><div><strong>Online<span>Walaa</span></strong><small>Admin workspace</small></div></div>;
}

function Navigation({ active, onNavigate }) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  return <>
    <div className="owad-nav-search"><AdminIcon name="search" /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a section…" aria-label="Find a section" /></div>
    <nav className="owad-nav" aria-label="Admin sections">
      {MENU_GROUPS.map(group => {
        const items = group.items.filter(item => item.label.toLowerCase().includes(query));
        if (!items.length) return null;
        return <div className="owad-nav-group" key={group.title}>
          <div className="owad-nav-label">{group.title}</div>
          {items.map(item => <button type="button" key={item.id} className={"owad-nav-item" + (active === item.id ? " is-active" : "")} aria-current={active === item.id ? "page" : undefined} onClick={() => onNavigate(item.id)}>
            <AdminIcon name={item.icon} /><span>{item.label}</span>{active === item.id && <AdminIcon name="chevron" />}
          </button>)}
        </div>;
      })}
      {!MENU_ITEMS.some(item => item.label.toLowerCase().includes(query)) && <p className="owad-muted">No sections found.</p>}
    </nav>
  </>;
}

export function AdminDialog({ children, onClose, titleId, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={titleId} className={"owad-dialog " + className}
    onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="owad-dialog-inner">{children}</div>
  </dialog>;
}

export function AdminSidebar({ active, onNavigate, open, onClose }) {
  return <>
    <aside className="owad-sidebar"><Brand /><Navigation active={active} onNavigate={onNavigate} /><div className="owad-sidebar-foot"><span className="owad-avatar">A</span><div><strong>Admin panel</strong><small>OnlineWalaa</small></div></div></aside>
    {open && <AdminDialog className="owad-drawer" titleId="owad-drawer-title" onClose={onClose}>
      <div className="owad-drawer-head"><div id="owad-drawer-title"><Brand /></div><button type="button" className="owad-icon-btn" onClick={onClose} aria-label="Close menu"><AdminIcon name="close" /></button></div>
      <Navigation active={active} onNavigate={onNavigate} />
    </AdminDialog>}
  </>;
}

export function AdminTopbar({ item, loading, onRefresh, onMenu }) {
  return <header className="owad-topbar">
    <button type="button" className="owad-icon-btn owad-menu-toggle" onClick={onMenu} aria-label="Open menu"><AdminIcon name="menu" /></button>
    <div className="owad-topbar-title"><span>{item.group}</span><h1>{item.label}</h1></div>
    <button type="button" className="owad-btn owad-refresh" onClick={onRefresh} disabled={loading} aria-label="Refresh dashboard data"><span className={loading ? "owad-spinning" : ""}><AdminIcon name="refresh" /></span><span>{loading ? "Refreshing" : "Refresh"}</span></button>
  </header>;
}

export function AdminMobileNav({ active, onNavigate, onMenu }) {
  const shortcuts = [{id:"dashboard",label:"Home"},{id:"users",label:"Users"},{id:"bookings",label:"Bookings"},{id:"payments",label:"Payments"}];
  return <nav className="owad-bottom-nav" aria-label="Quick navigation">
    {shortcuts.map(shortcut => {
      const item = MENU_ITEMS.find(m => m.id === shortcut.id);
      return <button type="button" key={item.id} className={active === item.id ? "is-active" : ""} aria-current={active === item.id ? "page" : undefined} onClick={() => onNavigate(item.id)}><AdminIcon name={item.icon}/><span>{shortcut.label}</span></button>;
    })}
    <button type="button" onClick={onMenu}><AdminIcon name="menu" /><span>More</span></button>
  </nav>;
}
