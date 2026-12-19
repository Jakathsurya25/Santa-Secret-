import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Gift, ShieldCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Login() {
  const { login, authProvider } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      showToast('Welcome back!');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="container">
        <div className="auth-shell fade-in">
          <aside className="auth-aside">
            <div>
              <div className="wax-seal" style={{ width: 56, height: 56 }}>
                <Gift size={26} />
              </div>
              <h2 style={{ fontSize: '2rem', marginBottom: 14 }}>Welcome back to the exchange.</h2>
              <p style={{ color: 'rgba(250,246,239,0.78)', fontSize: '0.96rem' }}>
                Check your upcoming Secret Santa events, update your wishlist, or break the seal on your private match.
              </p>
            </div>
            <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.86rem', color: '#ebdcb8' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={16} /> Protected by encrypted sessions ({authProvider === 'cognito' ? 'AWS Cognito' : 'Local JWT + bcrypt'})
              </span>
            </div>
          </aside>

          <div className="auth-form-wrap">
            <h1 style={{ fontSize: '1.9rem', color: 'var(--forest-950)', marginBottom: 6 }}>Sign in</h1>
            <p style={{ color: 'var(--ink-secondary)', marginBottom: 24, fontSize: '0.94rem' }}>
              New here?{' '}
              <Link to="/register" style={{ color: 'var(--berry-600)', fontWeight: 600 }}>
                Create an account
              </Link>
            </p>

            {error && (
              <div className="alert alert-error" style={{ marginBottom: 18 }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="form-stack">
              <div className="field">
                <label htmlFor="login-email">Email address</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="spinner spinner-light" /> Signing in...
                  </>
                ) : (
                  <>
                    Sign in <ArrowRight size={17} />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
