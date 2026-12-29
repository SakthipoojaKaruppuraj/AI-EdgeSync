import { useState } from 'react';
import { Bell, Menu, Search, Store, X } from 'lucide-react';

export default function WarehouseTopbar({
  pageTitle,
  globalSearch,
  onGlobalSearchChange,
  notifications,
  onMarkAllRead,
  onToggleMobileMenu,
  onSwitchToStorefront,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <header className="wh-topbar">
      <div className="wh-topbar-left">
        <button
          type="button"
          className="wh-mobile-nav-btn"
          onClick={onToggleMobileMenu}
          aria-label="Open warehouse navigation"
        >
          <Menu size={19} />
        </button>

        <div className="wh-page-title-block">
          <span className="wh-project-crumb">
            AI-EdgeSync • Decentralized Smart Warehouse Automation
          </span>
          <h1 className="wh-page-title">{pageTitle}</h1>
        </div>
      </div>

      <div className="wh-topbar-right">
        <div className="wh-topbar-search">
          <Search size={15} />
          <input
            type="search"
            placeholder="Quick search orders, SKUs, AMRs..."
            value={globalSearch}
            onChange={(e) => onGlobalSearchChange(e.target.value)}
            aria-label="Search warehouse dashboard"
          />
        </div>

        <div
          className="wh-conn-pill"
          title="Mock real-time telemetry link active"
        >
          <span className="wh-conn-dot" />
          <span>Connected (Mock Edge Mesh)</span>
        </div>

        <div className="wh-notif-wrap">
          <button
            type="button"
            className="wh-icon-btn"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="View warehouse notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="wh-notif-dot">{unreadCount}</span>
            )}
          </button>

          {notifOpen && (
            <div className="wh-notif-popover" role="dialog" aria-label="Notifications">
              <div className="wh-notif-header">
                <span>Warehouse Alerts ({notifications.length})</span>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  {unreadCount > 0 && (
                    <button type="button" onClick={onMarkAllRead}>
                      Mark all read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close notifications"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>
              <div className="wh-notif-list">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`wh-notif-item ${n.unread ? 'is-unread' : ''}`}
                  >
                    <div className="wh-notif-title-row">
                      <span>{n.title}</span>
                      <span className="wh-notif-time">{n.time}</span>
                    </div>
                    <p className="wh-notif-msg">{n.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="wh-btn wh-btn-outline wh-btn-sm"
          onClick={onSwitchToStorefront}
          title="Switch to Customer Storefront"
        >
          <Store size={15} />
          <span>Shop View</span>
        </button>

        <div className="wh-user-chip">
          <div className="wh-user-avatar">WM</div>
          <div className="wh-user-meta">
            <span className="wh-user-name">Ops Supervisor</span>
            <span className="wh-user-role">Node-BLR-01</span>
          </div>
        </div>
      </div>
    </header>
  );
}
