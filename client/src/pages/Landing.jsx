import { Link } from 'react-router-dom';
import {
  Gift,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Wand2,
  ArrowRight,
  Lock,
  Users,
  CalendarHeart,
  Ban,
  Ticket,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Landing() {
  const { user } = useAuth();

  return (
    <div>
      {/* Hero */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="fade-in">
            <span className="eyebrow">
              <Sparkles size={14} /> Built for friends, families &amp; teams
            </span>
            <h1>
              Gift exchanges, <em>thoughtfully</em> sorted.
            </h1>
            <p className="hero-sub">
              Organize Secret Santa without spreadsheets, awkward repeats, or ruined surprises.
              Set budgets, add exclusion rules, discover budget-matched wishlists, and recover
              gracefully if someone drops out.
            </p>
            <div className="hero-actions">
              <Link to={user ? '/events/new' : '/register'} className="btn btn-primary btn-lg">
                {user ? 'Create an exchange' : 'Start your exchange'} <ArrowRight size={18} />
              </Link>
              <Link to={user ? '/events/join' : '/login'} className="btn btn-secondary btn-lg">
                <Ticket size={18} /> {user ? 'Join with invite code' : 'Sign in'}
              </Link>
            </div>
            <div className="hero-trust">
              <span><ShieldCheck size={16} color="var(--forest-700)" /> Zero self-assignments</span>
              <span><Lock size={16} color="var(--forest-700)" /> Strictly private reveals</span>
              <span><Ban size={16} color="var(--forest-700)" /> Smart exclusions</span>
            </div>
          </div>

          <div className="envelope-stage">
            <div className="float-chip float-chip-top">
              <ShieldCheck size={16} color="var(--forest-700)" />
              FairDraw Verified
            </div>

            <div className="envelope-card">
              <div className="wax-seal">
                <Gift size={28} />
              </div>
              <span style={{ fontSize: '0.78rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: '#ebdcb8', fontWeight: 600 }}>
                Confidential Match
              </span>
              <h3 style={{ fontSize: '1.65rem', marginTop: 6, marginBottom: 6 }}>
                Evergreen Studio Swap
              </h3>
              <p style={{ fontSize: '0.9rem', color: 'rgba(250,246,239,0.75)', marginBottom: 18 }}>
                5 participants · Budget $35 · Dec 23
              </p>

              <div className="envelope-preview-row">
                <span style={{ color: 'rgba(250,246,239,0.78)' }}>Exclusion rules</span>
                <span className="badge" style={{ background: 'rgba(235,220,184,0.18)', color: '#f7f0de' }}>
                  100% respected
                </span>
              </div>
              <div className="envelope-preview-row">
                <span style={{ color: 'rgba(250,246,239,0.78)' }}>Recipient reveal</span>
                <span className="badge" style={{ background: 'rgba(178,58,60,0.45)', color: '#fff' }}>
                  <Lock size={11} /> Sealed
                </span>
              </div>
              <div className="envelope-preview-row">
                <span style={{ color: 'rgba(250,246,239,0.78)' }}>Dropout safety</span>
                <span className="badge" style={{ background: 'rgba(47,108,82,0.6)', color: '#e5efe9' }}>
                  Ready
                </span>
              </div>
            </div>

            <div className="float-chip float-chip-bottom">
              <RefreshCw size={16} color="var(--berry-600)" />
              Minimal-disruption recovery
            </div>
          </div>
        </div>
      </section>

      {/* Unique Features */}
      <section className="section" id="features" style={{ paddingTop: 28 }}>
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Signature engines</span>
            <h2>Three guarantees ordinary name-pickers can&apos;t make.</h2>
            <p>
              Secret Santa, Sorted combines constraint-solving fairness with warm, calm design so hosting feels effortless from invite to unwrap.
            </p>
          </div>

          <div className="feature-grid">
            <article className="card card-interactive">
              <div className="feature-icon">
                <Sparkles size={22} />
              </div>
              <h3 style={{ fontSize: '1.35rem', color: 'var(--forest-950)', marginBottom: 10 }}>
                FairDraw Engine
              </h3>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.95rem' }}>
                Uses randomized MRV constraint solving to guarantee a valid single-cycle draw with zero self-assignments and zero exclusion violations—even in tight groups.
              </p>
            </article>

            <article className="card card-interactive">
              <div className="feature-icon berry">
                <RefreshCw size={22} />
              </div>
              <h3 style={{ fontSize: '1.35rem', color: 'var(--forest-950)', marginBottom: 10 }}>
                Dropout Recovery
              </h3>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.95rem' }}>
                Someone cancelled after you drew names? Our splice-and-swap repair keeps everyone else&apos;s secret match intact while safely reassigning only the affected giver.
              </p>
            </article>

            <article className="card card-interactive">
              <div className="feature-icon gold">
                <Wand2 size={22} />
              </div>
              <h3 style={{ fontSize: '1.35rem', color: 'var(--forest-950)', marginBottom: 10 }}>
                Smart Wishlist
              </h3>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.95rem' }}>
                Discover curated gift ideas automatically filtered to your event&apos;s budget and currency, then add them to your wishlist in a single click.
              </p>
            </article>

            <article className="card">
              <div className="feature-icon">
                <Ban size={22} />
              </div>
              <h3 style={{ fontSize: '1.25rem', color: 'var(--forest-950)', marginBottom: 8 }}>
                Flexible Exclusions
              </h3>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>
                Prevent partners, roommates, or managers from drawing each other with mutual or one-way rules and live feasibility checks.
              </p>
            </article>

            <article className="card">
              <div className="feature-icon">
                <Users size={22} />
              </div>
              <h3 style={{ fontSize: '1.25rem', color: 'var(--forest-950)', marginBottom: 8 }}>
                Invite Codes &amp; Guests
              </h3>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>
                Share one memorable invitation code or add guests by email—linked automatically when they create their account.
              </p>
            </article>

            <article className="card">
              <div className="feature-icon">
                <CalendarHeart size={22} />
              </div>
              <h3 style={{ fontSize: '1.25rem', color: 'var(--forest-950)', marginBottom: 8 }}>
                Private Gift Reveal
              </h3>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>
                Assignments are isolated per user at the API level. Not even the event host can peek at who drew whom.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Simple workflow</span>
            <h2>From first invite to final ribbon in four steps.</h2>
          </div>

          <div className="steps-grid">
            {[
              {
                num: '01',
                title: 'Create your event',
                desc: 'Choose a budget, currency, exchange date, and venue note. A unique invite code is generated instantly.',
              },
              {
                num: '02',
                title: 'Gather your circle',
                desc: 'Friends join with your code, add their wishlists, and use Smart Wishlist to stay inside budget.',
              },
              {
                num: '03',
                title: 'Set rules & FairDraw',
                desc: 'Add exclusions for partners or coworkers, verify feasibility, and run a locked FairDraw with one click.',
              },
              {
                num: '04',
                title: 'Unwrap in private',
                desc: 'Each member breaks their own wax seal to view their match and wishlist—with zero spoilers anywhere.',
              },
            ].map((step) => (
              <div key={step.num} className="card-cream">
                <div className="step-num">{step.num}</div>
                <h3 style={{ fontSize: '1.2rem', color: 'var(--forest-950)', marginBottom: 8 }}>
                  {step.title}
                </h3>
                <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security / CTA banner */}
      <section className="section" style={{ paddingTop: 20 }}>
        <div className="container">
          <div className="card-forest" style={{ padding: '48px 40px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 28 }}>
            <div style={{ maxWidth: 580 }}>
              <span className="badge" style={{ background: 'rgba(235,220,184,0.16)', color: '#ebdcb8', marginBottom: 14 }}>
                <Lock size={13} /> Privacy by architecture
              </span>
              <h2 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.3rem)', marginBottom: 12 }}>
                Ready to make this year&apos;s Secret Santa effortless?
              </h2>
              <p style={{ color: 'rgba(250,246,239,0.78)', marginBottom: 18 }}>
                Powered by hashed passwords, protected routes, strict ownership permissions, and cloud-ready AWS Cognito, Lambda, API Gateway &amp; DynamoDB support.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '0.88rem', color: '#ebdcb8' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Check size={15} /> No duplicate draws</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Check size={15} /> Host cannot peek</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Check size={15} /> Free to set up</span>
              </div>
            </div>
            <Link to={user ? '/events/new' : '/register'} className="btn btn-berry btn-lg">
              {user ? 'Launch new exchange' : 'Create free account'} <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
