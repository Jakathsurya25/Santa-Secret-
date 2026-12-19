import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Ticket,
  Calendar,
  Users,
  Wallet,
  ArrowRight,
  Gift,
  Sparkles,
  Crown,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, daysUntil, formatDate, formatMoney } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/events');
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message || 'Could not load your exchanges.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const hostedCount = events.filter((e) => e.permissions?.isHost).length;
  const activeDraws = events.filter((e) => e.status === 'drawn').length;
  const readyToReveal = events.filter((e) => e.hasMyAssignment && e.status === 'drawn').length;

  const upcomingDays = events
    .filter((e) => e.status !== 'completed')
    .map((e) => daysUntil(e.exchangeDate))
    .filter((d) => d !== null && d >= 0)
    .sort((a, b) => a - b)[0];

  return (
    <div className="container page-wrap fade-in">
      <div className="page-header">
        <div>
          <span className="eyebrow" style={{ marginBottom: 10 }}>
            <Sparkles size={13} /> Personal Dashboard
          </span>
          <h1>Hello, {user?.name?.split(' ')[0] || 'there'}.</h1>
          <p style={{ color: 'var(--ink-secondary)', marginTop: 6 }}>
            Manage your hosted exchanges, update wishlists, and privately reveal your matches.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link to="/events/join" className="btn btn-secondary">
            <Ticket size={17} /> Join with code
          </Link>
          <Link to="/events/new" className="btn btn-primary">
            <Plus size={17} /> Create exchange
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-label">Total Exchanges</div>
          <div className="stat-value">{events.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Hosting</div>
          <div className="stat-value">{hostedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Matches Ready</div>
          <div className="stat-value" style={{ color: readyToReveal > 0 ? 'var(--berry-600)' : 'var(--forest-900)' }}>
            {readyToReveal}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Next Exchange</div>
          <div className="stat-value" style={{ fontSize: '1.5rem', marginTop: 4 }}>
            {upcomingDays === undefined ? '—' : upcomingDays === 0 ? 'Today!' : `${upcomingDays}d`}
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} />
          <span style={{ flex: 1 }}>{error}</span>
          <button onClick={loadEvents} className="btn btn-secondary btn-sm">Retry</button>
        </div>
      )}

      {loading ? (
        <div className="loading-center">
          <div className="spinner" />
          <span>Loading your Secret Santa exchanges...</span>
        </div>
      ) : events.length === 0 ? (
        <div className="empty-state">
          <Gift size={42} color="var(--berry-600)" />
          <h3>No exchanges yet</h3>
          <p>
            Host your first Secret Santa event in under a minute, or enter an invitation code from a friend to join theirs.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/events/new" className="btn btn-primary">
              <Plus size={16} /> Create exchange
            </Link>
            <Link to="/events/join" className="btn btn-secondary">
              <Ticket size={16} /> Join with code
            </Link>
          </div>
        </div>
      ) : (
        <div className="events-grid">
          {events.map((ev) => {
            const countdown = daysUntil(ev.exchangeDate);
            return (
              <article key={ev.id} className="card event-card card-interactive">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                    <StatusBadge status={ev.status} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {ev.permissions?.isHost && (
                        <span className="badge badge-forest">
                          <Crown size={12} /> Host
                        </span>
                      )}
                      {ev.wasReassigned && (
                        <span className="badge badge-gold">
                          <RefreshCw size={12} /> Updated
                        </span>
                      )}
                    </div>
                  </div>

                  <h2 style={{ fontSize: '1.45rem', color: 'var(--forest-950)', marginBottom: 6 }}>
                    {ev.title}
                  </h2>
                  {ev.description && (
                    <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem', marginBottom: 16 }}>
                      {ev.description}
                    </p>
                  )}

                  <div className="meta-list">
                    <span>
                      <Calendar size={15} color="var(--forest-700)" />
                      {formatDate(ev.exchangeDate)}
                      {countdown !== null && countdown >= 0 && ev.status !== 'completed' && (
                        <strong style={{ color: 'var(--berry-600)' }}>({countdown === 0 ? 'today' : `${countdown}d left`})</strong>
                      )}
                    </span>
                    <span>
                      <Wallet size={15} color="var(--forest-700)" />
                      {formatMoney(ev.budget, ev.currency)}
                    </span>
                    <span>
                      <Users size={15} color="var(--forest-700)" />
                      {ev.counts?.activeParticipants || 0} active
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    Code: <strong style={{ color: 'var(--forest-900)', letterSpacing: '0.06em' }}>{ev.inviteCode}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {ev.hasMyAssignment && ev.status === 'drawn' && (
                      <Link to={`/events/${ev.id}?tab=assignment`} className="btn btn-berry btn-sm">
                        <Gift size={14} /> Reveal match
                      </Link>
                    )}
                    <Link to={`/events/${ev.id}`} className="btn btn-secondary btn-sm">
                      Open <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeDraws > 0 && (
        <p style={{ marginTop: 28, fontSize: '0.84rem', color: 'var(--ink-muted)', textAlign: 'center' }}>
          Secret matches are strictly private—only you can view your assigned recipient inside each event.
        </p>
      )}
    </div>
  );
}
