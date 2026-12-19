import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles, AlertCircle, Calendar, Wallet, MapPin } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';

const CURRENCIES = [
  { code: 'USD', label: 'USD ($)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'INR', label: 'INR (₹)' },
  { code: 'CAD', label: 'CAD ($)' },
  { code: 'AUD', label: 'AUD ($)' },
];

export default function CreateEvent() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const defaultDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    title: '',
    description: '',
    budget: 35,
    currency: 'USD',
    exchangeDate: defaultDate,
    location: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/events', {
        method: 'POST',
        body: {
          ...form,
          budget: Number(form.budget),
        },
      });
      showToast('Exchange created! Share the invite code with your group.');
      navigate(`/events/${res.event.id}`);
    } catch (err) {
      setError(err.message || 'Could not create the exchange.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-wrap fade-in" style={{ maxWidth: 760 }}>
      <Link to="/dashboard" className="btn btn-ghost btn-sm" style={{ marginBottom: 18 }}>
        <ArrowLeft size={16} /> Back to dashboard
      </Link>

      <div className="card">
        <span className="eyebrow" style={{ marginBottom: 12 }}>
          <Sparkles size={13} /> Host a new exchange
        </span>
        <h1 style={{ fontSize: '2rem', color: 'var(--forest-950)', marginBottom: 8 }}>
          Create your Secret Santa event
        </h1>
        <p style={{ color: 'var(--ink-secondary)', marginBottom: 26 }}>
          You&apos;ll be automatically added as host and receive a shareable invitation code. You can add guests and exclusion rules right after.
        </p>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 20 }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="ev-title">Event title</label>
            <input
              id="ev-title"
              type="text"
              placeholder="e.g., Cozy Family Gift Swap 2026"
              value={form.title}
              onChange={(e) => update('title', e.target.value)}
              minLength={3}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="ev-desc">Welcome note for participants (optional)</label>
            <textarea
              id="ev-desc"
              rows={3}
              placeholder="Share themes, wrapping tips, or when everyone should arrive."
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="ev-budget" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Wallet size={15} /> Gift budget
              </label>
              <input
                id="ev-budget"
                type="number"
                min={1}
                step="any"
                value={form.budget}
                onChange={(e) => update('budget', e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="ev-currency">Currency</label>
              <select
                id="ev-currency"
                value={form.currency}
                onChange={(e) => update('currency', e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="ev-date" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={15} /> Exchange date
              </label>
              <input
                id="ev-date"
                type="date"
                value={form.exchangeDate}
                onChange={(e) => update('exchangeDate', e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="ev-loc" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={15} /> Location or video link (optional)
              </label>
              <input
                id="ev-loc"
                type="text"
                placeholder="Living Room · 7 PM or Google Meet"
                value={form.location}
                onChange={(e) => update('location', e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
            <Link to="/dashboard" className="btn btn-secondary">Cancel</Link>
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="spinner spinner-light" /> Creating...
                </>
              ) : (
                'Create exchange'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
