import {
  Activity,
  BarChart3,
  Bot,
  Boxes,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  GitCompareArrows,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  Store,
} from 'lucide-react';

const WAREHOUSE_NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Operations' },
  { id: 'orders', label: 'Live Orders', icon: ClipboardList, group: 'Operations' },
  { id: 'inventory', label: 'Inventory Management', icon: Boxes, group: 'Operations' },
  { id: 'fefo', label: 'FEFO Batch Management', icon: CalendarClock, group: 'Operations' },
  { id: 'fleet', label: 'AMR Fleet Management', icon: Bot, group: 'Automation' },
  { id: 'negotiation', label: 'Task Negotiation', icon: GitCompareArrows, group: 'Automation' },
  { id: 'recovery', label: 'Failure Recovery', icon: ShieldAlert, group: 'Automation' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'Intelligence' },
  { id: 'settings', label: 'System Settings', icon: Settings, group: 'Intelligence' },
];

export default function WarehouseSidebar({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  pendingOrdersCount,
  failedAmrCount,
  onSwitchToStorefront,
}) {
  const groups = ['Operations', 'Automation', 'Intelligence'];

  const handleSelect = (id) => {
    onSelectSection(id);
    onCloseMobile();
  };

  return (
    <aside
      className={`wh-sidebar ${collapsed ? 'is-collapsed' : ''} ${
        mobileOpen ? 'is-mobile-open' : ''
      }`}
      aria-label="Warehouse navigation sidebar"
    >
      <div className="wh-sidebar-header">
        <div className="wh-sidebar-brand">
          <div className="wh-brand-mark" aria-hidden="true">
            <Activity size={19} />
          </div>
          {!collapsed && (
            <div className="wh-brand-copy">
              <span className="wh-brand-title">AI-EdgeSync</span>
              <span className="wh-brand-sub">Warehouse Ops</span>
            </div>
          )}
        </div>

        <button
          type="button"
          className="wh-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="wh-sidebar-nav">
        {groups.map((group) => (
          <div key={group}>
            {!collapsed && (
              <div className="wh-nav-group-label">{group}</div>
            )}
            {WAREHOUSE_NAV_ITEMS.filter((item) => item.group === group).map(
              (item) => {
                const IconComponent = item.icon;
                const isActive = activeSection === item.id;
                let badge = null;
                let badgeDanger = false;

                if (item.id === 'orders' && pendingOrdersCount > 0) {
                  badge = pendingOrdersCount;
                }
                if (item.id === 'recovery' && failedAmrCount > 0) {
                  badge = failedAmrCount;
                  badgeDanger = true;
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`wh-nav-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleSelect(item.id)}
                    title={collapsed ? item.label : undefined}
                  >
                    <span className="wh-nav-item-left">
                      <IconComponent size={18} />
                      {!collapsed && <span>{item.label}</span>}
                    </span>
                    {!collapsed && badge !== null && (
                      <span
                        className={`wh-nav-badge ${
                          badgeDanger ? 'danger' : ''
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              }
            )}
          </div>
        ))}
      </nav>

      <div className="wh-sidebar-footer">
        <button
          type="button"
          className="wh-storefront-switch-btn"
          onClick={onSwitchToStorefront}
          title="Return to Customer Shopping Storefront"
        >
          <Store size={17} />
          {!collapsed && <span>Customer Storefront</span>}
        </button>
      </div>
    </aside>
  );
}
