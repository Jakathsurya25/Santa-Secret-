import { useState } from 'react';
import {
  Gift,
  Lock,
  Sparkles,
  ExternalLink,
  Calendar,
  MapPin,
  Wallet,
  EyeOff,
  RefreshCw,
} from 'lucide-react';
import { formatDate, formatMoney } from '../api/client.js';

export default function RevealCard({ assignment }) {
  const [revealed, setRevealed] = useState(false);

  if (!assignment) return null;

  const { recipient, budget, currency, exchangeDate, location, wasReassigned } = assignment;

  if (!revealed) {
    return (
      <div className="reveal-wrap fade-in">
        <div className="reveal-sealed">
          <div className="wax-seal" style={{ margin: '0 auto 22px', width: 76, height: 76 }}>
            <Gift size={34} />
          </div>
          <span className="badge" style={{ background: 'rgba(255,255,255,0.12)', color: '#ebdcb8', marginBottom: 16 }}>
            <Lock size={13} /> Private Assignment Envelope
          </span>
          <h2 style={{ fontSize: '2.1rem', marginBottom: 12 }}>Your Secret Match Is Sealed</h2>
          <p style={{ color: 'rgba(250,246,239,0.82)', maxWidth: 440, margin: '0 auto 28px' }}>
            Only you can view the person inside this envelope. Make sure no one is peeking over your shoulder before breaking the seal.
          </p>
          {wasReassigned && (
            <div
              style={{
                background: 'rgba(235, 220, 184, 0.16)',
                border: '1px solid rgba(235, 220, 184, 0.35)',
                borderRadius: 12,
                padding: '10px 14px',
                maxWidth: 420,
                margin: '0 auto 22px',
                fontSize: '0.88rem',
                color: '#f7f0de',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <RefreshCw size={15} /> Updated safely via Dropout Recovery
            </div>
          )}
          <button
            onClick={() => setRevealed(true)}
            className="btn btn-berry btn-lg"
          >
            <Sparkles size={18} /> Break Seal &amp; Reveal Match
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="reveal-wrap">
      <div className="reveal-opened">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span className="badge badge-forest">
            <Lock size={13} /> Only visible to you
          </span>
          <button onClick={() => setRevealed(false)} className="btn btn-ghost btn-sm">
            <EyeOff size={15} /> Re-seal envelope
          </button>
        </div>

        {wasReassigned && (
          <div className="alert alert-gold" style={{ marginTop: 16 }}>
            <RefreshCw size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Your match was updated.</strong> A participant recently dropped out, and our Dropout Recovery engine assigned you a new eligible recipient without spoiling anyone else&apos;s match.
            </div>
          </div>
        )}

        <div className="reveal-name-banner">
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--berry-600)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            You are Secret Santa for
          </div>
          <div className="reveal-name">{recipient.name}</div>
          <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
            Keep it a secret until exchange day!
          </p>
        </div>

        <div className="meta-list" style={{ justifyContent: 'center', marginBottom: 28 }}>
          <span>
            <Wallet size={16} color="var(--forest-700)" />
            Budget: <strong>{formatMoney(budget, currency)}</strong>
          </span>
          <span>
            <Calendar size={16} color="var(--forest-700)" />
            {formatDate(exchangeDate)}
          </span>
          {location && (
            <span>
              <MapPin size={16} color="var(--forest-700)" />
              {location}
            </span>
          )}
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 22 }}>
          <h3 style={{ fontSize: '1.25rem', color: 'var(--forest-950)', marginBottom: 14 }}>
            {recipient.name.split(' ')[0]}&apos;s Wishlist
          </h3>
          {recipient.wishlist && recipient.wishlist.length > 0 ? (
            <div className="list-stack">
              {recipient.wishlist.map((item) => (
                <div key={item.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <strong style={{ color: 'var(--forest-950)' }}>{item.title}</strong>
                      {item.priority === 'high' && <span className="badge badge-berry">Top wish</span>}
                      {item.estimatedPrice !== null && (
                        <span className="badge badge-cream">
                          ~{formatMoney(item.estimatedPrice, currency)}
                        </span>
                      )}
                    </div>
                    {item.notes && (
                      <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{item.notes}</p>
                    )}
                    {item.category && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{item.category}</span>
                    )}
                  </div>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      View link <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="card-cream" style={{ textAlign: 'center', color: 'var(--ink-secondary)' }}>
              {recipient.name.split(' ')[0]} hasn&apos;t added wishlist items yet. Check back soon or pick a thoughtful surprise within {formatMoney(budget, currency)}!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
