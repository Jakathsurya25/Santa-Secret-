import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Gift, Sparkles, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Register() {
  const { register, confirmEmail, resendVerificationCode, authProvider } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await register(name, email, password);
      if (res.requiresEmailVerification) {
        setNeedsVerification(true);
        showToast('Account created! Please check your email to verify.');
      } else {
        showToast('Account created — welcome aboard!');
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Could not create your account. Please try again.');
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
              <h2 style={{ fontSize: '2rem', marginBottom: 14 }}>Your happiest Secret Santa yet.</h2>
              <p style={{ color: 'rgba(250,246,239,0.78)', fontSize: '0.96rem' }}>
                Create your account in seconds to host a new gift exchange or join a friend&apos;s event with an invitation code.
              </p>
            </div>
            <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.86rem', color: '#ebdcb8' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={16} /> FairDraw Engine &amp; Dropout Recovery included
              </span>
              <span style={{ fontSize: '0.8rem', opacity: 0.78 }}>
                Auth mode: {authProvider === 'cognito' ? 'AWS Cognito User Pool' : 'Local bcrypt + JWT'}
              </span>
            </div>
          </aside>

          <div className="auth-form-wrap">
            <h1 style={{ fontSize: '1.9rem', color: 'var(--forest-950)', marginBottom: 6 }}>Create account</h1>
            <p style={{ color: 'var(--ink-secondary)', marginBottom: 24, fontSize: '0.94rem' }}>
              Already have an account?{' '}
              <Link to="/login" style={{ color: 'var(--berry-600)', fontWeight: 600 }}>
                Sign in
              </Link>
            </p>

            {needsVerification ? (
              <form
                className="form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  setVerifying(true);
                  try {
                    const res = await confirmEmail(email, verificationCode);
                    showToast(res.message || 'Email verified! Please sign in.');
                    navigate('/login', { replace: true });
                  } catch (err) {
                    setError(err.message || 'Could not verify code.');
                  } finally {
                    setVerifying(false);
                  }
                }}
              >
                <div className="alert alert-success" style={{ flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <CheckCircle2 size={20} /> Verification code sent
                  </div>
                  <p>
                    Enter the confirmation code sent to <strong>{email}</strong> by AWS Cognito.
                  </p>
                </div>

                {error && (
                  <div className="alert alert-error">
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{error}</span>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="verify-code">Confirmation code</label>
                  <input
                    id="verify-code"
                    type="text"
                    inputMode="numeric"
                    placeholder="123456"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-block" disabled={verifying}>
                  {verifying ? 'Verifying...' : 'Verify email'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    try {
                      const res = await resendVerificationCode(email);
                      showToast(res.message || 'Code resent!');
                    } catch (err) {
                      showToast(err.message || 'Could not resend code.', 'error');
                    }
                  }}
                >
                  Resend verification code
                </button>
                <Link to="/login" className="btn btn-ghost btn-sm">Back to sign in</Link>
              </form>
            ) : (
              <>
                {error && (
                  <div className="alert alert-error" style={{ marginBottom: 18 }}>
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="form-stack">
                  <div className="field">
                    <label htmlFor="reg-name">Full name</label>
                    <input
                      id="reg-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Clara Sterling"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="reg-email">Email address</label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="reg-password">Password</label>
                    <input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <span className="field-hint">Stored securely using salted password hashing.</span>
                  </div>

                  <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
                    {submitting ? (
                      <>
                        <span className="spinner spinner-light" /> Creating account...
                      </>
                    ) : (
                      <>
                        Create account <ArrowRight size={17} />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
