import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import Button from '../components/Button'
import useAuth from '../hooks/useAuth'
import { ROLE_LABEL, ROLE_MENUS } from '../utils/roles'

export default function AppLayout() {
  const { user, logout } = useAuth()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const location = useLocation()
  const menu = ROLE_MENUS[user?.role] || []
  const activeItem = menu.find((item) => item.path === location.pathname)

  function closeDrawer() {
    setDrawerOpen(false)
  }

  return (
    <div className="app-shell">
      {drawerOpen && (
        <button
          type="button"
          className="drawer-backdrop"
          aria-label="Close navigation menu"
          onClick={closeDrawer}
        />
      )}
      <aside className={`sidebar${drawerOpen ? ' sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">M</span>
          <div>
            <strong>MediCare</strong>
            <span>Care, connected.</span>
          </div>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="side-nav" aria-label="Main navigation">
          {menu.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={closeDrawer}
              className={({ isActive }) =>
                `side-nav-link${isActive ? ' side-nav-link-active' : ''}`
              }
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="user-avatar" aria-hidden="true">
            {user?.name?.trim()?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="sidebar-user-copy">
            <strong>{user?.name || 'User'}</strong>
            <span>{ROLE_LABEL[user?.role] || 'Account'}</span>
          </div>
        </div>
        <Button className="sidebar-logout" variant="sidebar" onClick={logout}>
          <span aria-hidden="true">↪</span>
          Sign out
        </Button>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button
            type="button"
            className="menu-toggle"
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <div className="topbar-heading">
            <span className="topbar-eyebrow">{ROLE_LABEL[user?.role]}</span>
            <h1>{activeItem?.label || 'Dashboard'}</h1>
          </div>
          <div className="topbar-user">
            <span className="user-avatar user-avatar-small" aria-hidden="true">
              {user?.name?.trim()?.charAt(0)?.toUpperCase() || 'U'}
            </span>
            <span>{user?.name}</span>
          </div>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
