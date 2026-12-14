import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Wallet,
  Landmark,
  Settings,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

interface SidebarProps {
  mobileMenu: boolean
  closeMobileMenu: () => void
}

const navigation = [
  { label: 'Overview', path: '/', icon: LayoutDashboard },
  { label: 'Transactions', path: '/transactions', icon: ArrowLeftRight },
  { label: 'Analytics', path: '/analytics', icon: ChartNoAxesCombined },
  { label: 'Budgets', path: '/budgets', icon: Wallet },
  { label: 'Accounts', path: '/accounts', icon: Landmark },
  { label: 'Settings', path: '/settings', icon: Settings },
]

export default function Sidebar({
  mobileMenu,
  closeMobileMenu,
}: SidebarProps) {
  return (
    <>
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">a.</div>

          <div>
            <div className="brand-name">afin</div>
            <div className="brand-caption">PERSONAL FINANCE</div>
          </div>

          <button
            className="mobile-close icon-button"
            onClick={closeMobileMenu}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="nav-label">MENU</div>

        <nav className="main-nav">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'nav-active' : ''}`
              }
              onClick={closeMobileMenu}
            >
              <Icon size={18} strokeWidth={1.7} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {mobileMenu && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={closeMobileMenu}
        />
      )}
    </>
  )
}