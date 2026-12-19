import React from "react";

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2
}).format(value);

const number = (value) => Number(value).toLocaleString("en-IN");

function dayKey(value) {
  if (value == null || value === "") return "";
  const date = typeof value.toDate === "function"
    ? value.toDate()
    : typeof value.seconds === "number"
      ? new Date(value.seconds * 1000)
      : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toDateString();
}

function amount(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// Preserve the original dashboard's income definition: service charges
// recorded in applications and bookings, not wallet deposits.
export function calculateDashboardStats(users, bookings) {
  const today = dayKey(new Date());
  const stats = {
    totalIncome: 0, todayIncome: 0, pendingIncome: 0,
    totalUsers: users.length, todayUsers: 0, male: 0, female: 0
  };
  function record(charge, paid, date) {
    if (paid) {
      stats.totalIncome += charge;
      if (dayKey(date) === today) stats.todayIncome += charge;
    } else {
      stats.pendingIncome += charge;
    }
  }
  users.forEach((user) => {
    if (user.gender === "male") stats.male++;
    if (user.gender === "female") stats.female++;
    if (dayKey(user.createdAt) === today) stats.todayUsers++;
    if (!Array.isArray(user.applications)) return;
    user.applications.forEach((app) => {
      if (!app) return;
      const extra = Array.isArray(app.extraServices)
        ? app.extraServices.reduce((sum, item) => sum + amount(item?.serviceCharge), 0)
        : 0;
      record(amount(app.serviceCharge) + extra,
        app.paid === true || app.paid === "true", app.date);
    });
  });
  bookings.forEach((booking) => {
    record(amount(booking.serviceCharge), booking.paymentStatus === "Paid",
      booking.createdAt?.seconds ? booking.createdAt : booking.date);
  });
  return stats;
}

export default function AdminDashboardOverview({
  stats, loading, hasData, users, bookings, Charts, onNavigate, onAddUser, Icon
}) {
  const metrics = [
    { label: "Today's income", value: money(stats.todayIncome), icon: "trend", color: "blue", note: "Paid service charges today" },
    { label: "Total paid income", value: money(stats.totalIncome), icon: "wallet", color: "green", note: "Applications + bookings" },
    { label: "Pending payments", value: money(stats.pendingIncome), icon: "clock", color: "orange", note: "Unpaid service charges" },
    { label: "Total users", value: number(stats.totalUsers), icon: "users", color: "blue", note: "Registered accounts" },
    { label: "New users today", value: number(stats.todayUsers), icon: "userPlus", color: "purple", note: "Accounts created today" },
    { label: "Male / Female", value: number(stats.male) + " / " + number(stats.female), icon: "users", color: "slate", note: "Registered gender breakdown" }
  ];
  const shortcuts = [
    { id: "users", icon: "users", label: "Manage users" },
    { id: "invoices", icon: "invoice", label: "Invoices" },
    { id: "payments", icon: "payment", label: "Payments" },
    { id: "bookings", icon: "calendar", label: "Bookings" },
    { id: "wallet-manager", icon: "wallet", label: "Wallets" },
    { id: "udhari", icon: "credit", label: "Udhari" }
  ];
  return (
    <div className="owad-overview">
      <div className="owad-welcome">
        <div>
          <h2>Business overview</h2>
          <p>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
        <button type="button" className="owad-btn owad-btn-white" onClick={onAddUser}>
          <Icon name="userPlus" /> Add user
        </button>
      </div>
      <div className="owad-metrics" aria-busy={loading}>
        {metrics.map((metric) => (
          <article className="owad-metric" key={metric.label}>
            <div className="owad-metric-top">
              <span>{metric.label}</span>
              <span className={"owad-metric-icon owad-tone-" + metric.color}><Icon name={metric.icon} /></span>
            </div>
            <strong>{hasData ? metric.value : loading ? "…" : "—"}</strong>
            <small>{metric.note}</small>
          </article>
        ))}
      </div>
      <section className="owad-surface">
        <h2>Quick actions</h2>
        <div className="owad-shortcuts">
          {shortcuts.map((item) => (
            <button key={item.id} type="button" onClick={() => onNavigate(item.id)}>
              <span className="owad-shortcut-icon"><Icon name={item.icon}/></span>
              <span>{item.label}</span>
              <Icon name="chevron" />
            </button>
          ))}
        </div>
      </section>
      <section className="owad-surface owad-charts">
        <h2>Analytics</h2>
        {hasData ? <Charts users={users} bookings={bookings} /> :
          <p className="owad-muted">{loading ? "Loading analytics…" : "Analytics are unavailable. Refresh to try again."}</p>}
      </section>
    </div>
  );
}
