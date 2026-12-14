
import { useState } from 'react'
import { Bell, Menu, Search, ChevronDown } from 'lucide-react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'

const pageTitles: Record<string, string> = {
  '/': 'Overview',
  '/transactions': 'Transactions',
  '/analytics': 'Analytics',
  '/budgets': 'Budgets',
  '/accounts': 'Accounts',
  '/settings': 'Settings',
}

export default function AppLayout() {
  const [mobileMenu, setMobileMenu] = useState(false)
  const location = useLocation()
  const activePage = pageTitles[location.pathname] ?? 'Overview'

  return (
    <div className="app-shell">
      <Sidebar
        mobileMenu={mobileMenu}
        closeMobileMenu={() => setMobileMenu(false)}
      />

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button icon-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>

            <div className="breadcrumb">
              Workspace <span>/</span> <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <Search size={16} />
              <input aria-label="Search" placeholder="Search transactions..." />
              <kbd>⌘ K</kbd>
            </label>

            <button
              className="icon-button notification-button"
              aria-label="Notifications"
            >
              <Bell size={18} />
            </button>

            <button className="period-select">
              Oct 2026 <ChevronDown size={15} />
            </button>
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  )
}
