import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Gift, Menu, X, LogOut, Plus, Ticket } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getInitials } from '../api/client.js';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="site-header">
        <div className="container header-inner">
          <Link to={user ? '/dashboard' : '/'} className="brand" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark">
              <Gift size={20} strokeWidth={2.2} />
            </span>
            <span>Secret Santa, Sorted</span>
          </Link>

          <nav className="nav-links" aria-label="Primary navigation">
            {user ? (
              <>
                <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  Dashboard
                </NavLink>
                <NavLink to="/events/join" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Ticket size={15} /> Join
                  </span>
                </NavLink>
                <Link to="/events/new" className="btn btn-primary btn-sm">
                  <Plus size={16} /> New Exchange
                </Link>
              </>
            ) : (
              <>
                <a href="/#features" className="nav-link">Features</a>
                <a href="/#how-it-works" className="nav-link">How it works</a>
                <Link to="/login" className="nav-link">Sign in</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Get started</Link>
              </>
            )}
          </nav>

          {user && (
            <div className="nav-user">
              <span
                className="avatar"
                style={{ background: user.avatarColor || '#1b4332' }}
                title={user.name}
              >
                {getInitials(user.name)}
              </span>
              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--forest-900)' }}>
                {user.name.split(' ')[0]}
              </span>
              <button
                onClick={handleLogout}
                className="btn btn-ghost btn-sm"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}

          <button
            className="mobile-toggle"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`mobile-menu ${menuOpen ? 'open' : ''}`}>
          {user ? (
            <>
              <Link to="/dashboard" className="nav-link" onClick={() => setMenuOpen(false)}>Dashboard</Link>
              <Link to="/events/new" className="nav-link" onClick={() => setMenuOpen(false)}>Create Exchange</Link>
              <Link to="/events/join" className="nav-link" onClick={() => setMenuOpen(false)}>Join with Code</Link>
              <button onClick={handleLogout} className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}>
                <LogOut size={15} /> Sign out ({user.name.split(' ')[0]})
              </button>
            </>
          ) : (
            <>
              <a href="/#features" className="nav-link" onClick={() => setMenuOpen(false)}>Features</a>
              <a href="/#how-it-works" className="nav-link" onClick={() => setMenuOpen(false)}>How it works</a>
              <Link to="/login" className="nav-link" onClick={() => setMenuOpen(false)}>Sign in</Link>
              <Link to="/register" className="btn btn-primary btn-sm" onClick={() => setMenuOpen(false)}>
                Create free account
              </Link>
            </>
          )}
        </div>
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Gift size={18} color="#ebdcb8" />
            <span className="font-display" style={{ fontSize: '1.05rem', fontWeight: 600 }}>
              Secret Santa, Sorted
            </span>
          </div>
          <p className="footer-muted">
            Built for joyful, fair, zero-spoiler gift exchanges with FairDraw Engine &amp; Dropout Recovery.
          </p>
        </div>
      </footer>
    </div>
  );
}
