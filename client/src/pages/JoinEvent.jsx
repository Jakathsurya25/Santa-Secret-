import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Ticket, Search, Users, Wallet, Calendar, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest, formatDate, formatMoney } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function JoinEvent() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [code, setCode] = useState('');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [joining, setJoining] = useState(false);

  const handleLookup = async (e) => {
    e.preventDefault();
    setError('');
    setPreview(null);
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setError('Please enter an invitation code.');
      return;
    }

    setLookingUp(true);
    try {
      const data = await apiRequest(`/events/preview/${encodeURIComponent(cleaned)}`);
      setPreview(data.preview);
    } catch (err) {
      setError(err.message || 'We could not find an event with that code.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleJoin = async () => {
    if (!preview) return;
    setError('');
    setJoining(true);
    try {
      const data = await apiRequest('/events/join', {
        method: 'POST',
        body: { inviteCode: preview.inviteCode },
      });
      showToast(data.message || 'You joined the exchange!');
      navigate(`/events/${data.event.id}`);
    } catch (err) {
      setError(err.message || 'Could not join this exchange.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="container page-wrap fade-in" style={{ maxWidth: 680 }}>
      <Link to="/dashboard" className="btn btn-ghost btn-sm" style={{ marginBottom: 18 }}>
        <ArrowLeft size={16} /> Back to dashboard
      </Link>

      <div className="card">
        <span className="eyebrow" style={{ marginBottom: 12 }}>
          <Ticket size={13} /> Join an exchange
        </span>
        <h1 style={{ fontSize: '2rem', color: 'var(--forest-950)', marginBottom: 8 }}>
          Enter your invitation code
        </h1>
        <p style={{ color: 'var(--ink-secondary)', marginBottom: 24 }}>
          Ask your host for the 8-character code (for example, <strong>DEMO-2026</strong>). You&apos;ll preview the exchange details before joining.
        </p>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 18 }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLookup} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX"
            aria-label="Invitation code"
            style={{
              flex: '1 1 220px',
              padding: '13px 16px',
              borderRadius: 12,
              border: '1.5px solid var(--border-strong)',
              background: 'var(--cream-50)',
              fontSize: '1.1rem',
              fontFamily: 'ui-monospace, monospace',
              letterSpacing: '0.12em',
              fontWeight: 700,
              color: 'var(--forest-950)',
            }}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={lookingUp}>
            {lookingUp ? (
              <>
                <span className="spinner spinner-light" /> Finding...
              </>
            ) : (
              <>
                <Search size={16} /> Find event
              </>
            )}
          </button>
        </form>

        {preview && (
          <div className="card-cream fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <StatusBadge status={preview.status} />
              <span className="badge badge-cream">{preview.inviteCode}</span>
            </div>
            <h2 style={{ fontSize: '1.5rem', color: 'var(--forest-950)', marginBottom: 6 }}>
              {preview.title}
            </h2>
            {preview.description && (
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.94rem', marginBottom: 16 }}>
                {preview.description}
              </p>
            )}
            <div className="meta-list" style={{ marginBottom: 20 }}>
              <span><Wallet size={15} color="var(--forest-700)" /> {formatMoney(preview.budget, preview.currency)}</span>
              <span><Calendar size={15} color="var(--forest-700)" /> {formatDate(preview.exchangeDate)}</span>
              <span><Users size={15} color="var(--forest-700)" /> {preview.activeCount} joined</span>
            </div>

            {preview.alreadyMember ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--forest-800)', fontWeight: 600 }}>
                  <CheckCircle2 size={18} /> You&apos;re already in this exchange!
                </span>
                <Link to={`/events/${preview.id}`} className="btn btn-primary btn-sm">
                  Open event
                </Link>
              </div>
            ) : preview.status !== 'draft' ? (
              <div className="alert alert-gold">
                <AlertCircle size={18} />
                <span>The draw has already happened for this event, so new joins are closed.</span>
              </div>
            ) : (
              <button onClick={handleJoin} className="btn btn-berry btn-block btn-lg" disabled={joining}>
                {joining ? (
                  <>
                    <span className="spinner spinner-light" /> Joining...
                  </>
                ) : (
                  'Confirm & Join Exchange'
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
