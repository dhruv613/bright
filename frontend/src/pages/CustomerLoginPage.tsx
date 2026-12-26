import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Phone } from 'lucide-react';
import { BrightWordmark } from '@/components/BrightWordmark';
import { BUSINESS_FALLBACK } from '@/config/media';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { customerAuthApi, publicApi, PublicApiError, toTelHref } from '@/services/api';

const sanitizeRedirect = (raw: string | null): string => {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/book';
  return raw;
};

export const CustomerLoginPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { customer, loading: authLoading, setCustomer } = useCustomerAuth();
  const redirectTo = sanitizeRedirect(params.get('redirect'));

  const { data: catalog } = useQuery({
    queryKey: ['public-catalog'],
    queryFn: () => publicApi.getCatalog(),
    staleTime: 60_000,
  });

  const businessPhone = catalog?.business.phone ?? BUSINESS_FALLBACK.phone;
  const telHref = toTelHref(businessPhone);

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && customer) {
      navigate(redirectTo, { replace: true });
    }
  }, [authLoading, customer, navigate, redirectTo]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Enter your mobile number or email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await customerAuthApi.login(identifier.trim(), password);
      setCustomer(res.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof PublicApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (regName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (regPhone.replace(/\D/g, '').slice(-10).length !== 10) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Choose a password with at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await customerAuthApi.register({
        name: regName.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim() || undefined,
        password: regPassword,
      });
      setCustomer(res.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof PublicApiError ? err.message : 'Unable to create account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="br-app-header">
        <Link to="/" className="br-icon-btn" aria-label="Back to home">
          <ArrowLeft size={20} />
        </Link>
        <BrightWordmark color="dark" size="1.3rem" />
        <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Account</span>
      </header>

      <main className="br-app-shell" style={{ padding: '28px 18px 64px' }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#666' }}>
          CUSTOMER ACCESS
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.3rem', margin: '6px 0 8px', textTransform: 'uppercase' }}>
          {tab === 'login' ? 'SIGN IN TO BOOK' : 'CREATE ACCOUNT'}
        </h1>
        <p style={{ fontSize: '0.88rem', color: '#555', margin: '0 0 20px', lineHeight: 1.55 }}>
          Sign in with your mobile number or email to book a doorstep wash and track your bookings.
        </p>

        {/* Tab Toggle */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #111', marginBottom: 20 }}>
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            style={{
              minHeight: 46,
              border: 0,
              background: tab === 'login' ? '#111111' : '#ffffff',
              color: tab === 'login' ? '#ffffff' : '#111111',
              fontWeight: 700,
              fontSize: '0.84rem',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            style={{
              minHeight: 46,
              border: 0,
              background: tab === 'register' ? '#111111' : '#ffffff',
              color: tab === 'register' ? '#ffffff' : '#111111',
              fontWeight: 700,
              fontSize: '0.84rem',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              marginBottom: 16,
              padding: 13,
              background: '#fef2f2',
              border: '1px solid #fca5a5',
              color: '#991b1b',
              fontSize: '0.86rem',
            }}
          >
            {error}
          </div>
        )}

        {tab === 'login' ? (
          <form onSubmit={(e) => void handleLogin(e)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Mobile Number or Email *</div>
              <input
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={submitting}
                placeholder="98XXXXXXXX or you@example.com"
                style={{ width: '100%', minHeight: 46, padding: '8px 12px', border: '1px solid #ccc' }}
              />
            </label>

            <label>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Password *</div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  placeholder="Enter your password"
                  style={{ width: '100%', minHeight: 46, padding: '8px 44px 8px 12px', border: '1px solid #ccc' }}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 4,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 36,
                    height: 36,
                    border: 0,
                    background: 'transparent',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#555',
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="br-btn-dark"
              style={{ width: '100%', marginTop: 6 }}
              disabled={submitting}
            >
              {submitting ? 'Signing In...' : 'Sign In & Continue'} <ArrowRight size={16} />
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleRegister(e)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Full Name *</div>
              <input
                type="text"
                autoComplete="name"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                disabled={submitting}
                placeholder="Your full name"
                style={{ width: '100%', minHeight: 46, padding: '8px 12px', border: '1px solid #ccc' }}
              />
            </label>

            <label>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Mobile Number (India) *</div>
              <input
                type="tel"
                autoComplete="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                disabled={submitting}
                placeholder="+91 98XXXXXXXX"
                style={{ width: '100%', minHeight: 46, padding: '8px 12px', border: '1px solid #ccc' }}
              />
            </label>

            <label>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Email (optional)</div>
              <input
                type="email"
                autoComplete="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                disabled={submitting}
                placeholder="you@example.com"
                style={{ width: '100%', minHeight: 46, padding: '8px 12px', border: '1px solid #ccc' }}
              />
            </label>

            <label>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Password (min 6 characters) *</div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  disabled={submitting}
                  placeholder="Create a password"
                  style={{ width: '100%', minHeight: 46, padding: '8px 44px 8px 12px', border: '1px solid #ccc' }}
                />
                <button
                  type="button"
                  aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowRegPassword((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 4,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 36,
                    height: 36,
                    border: 0,
                    background: 'transparent',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#555',
                  }}
                >
                  {showRegPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            <label>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Confirm Password *</div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showRegConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={regConfirm}
                  onChange={(e) => setRegConfirm(e.target.value)}
                  disabled={submitting}
                  placeholder="Re-enter your password"
                  style={{ width: '100%', minHeight: 46, padding: '8px 44px 8px 12px', border: '1px solid #ccc' }}
                />
                <button
                  type="button"
                  aria-label={showRegConfirm ? 'Hide password' : 'Show password'}
                  onClick={() => setShowRegConfirm((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 4,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 36,
                    height: 36,
                    border: 0,
                    background: 'transparent',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#555',
                  }}
                >
                  {showRegConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="br-btn-dark"
              style={{ width: '100%', marginTop: 6 }}
              disabled={submitting}
            >
              {submitting ? 'Creating Account...' : 'Create Account & Continue'} <ArrowRight size={16} />
            </button>
          </form>
        )}

        {/* Alternative: Direct Call Booking */}
        <div
          style={{
            marginTop: 28,
            padding: 20,
            border: '1px solid #111111',
            background: '#fafafa',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#666', textTransform: 'uppercase' }}>
            Don&apos;t want to book via website?
          </div>
          <div style={{ fontSize: '0.94rem', fontWeight: 700, margin: '6px 0 12px', color: '#111' }}>
            Book directly over a quick phone call
          </div>
          <a
            href={telHref}
            className="br-call-btn-light"
            style={{ width: '100%' }}
          >
            <Phone size={16} />
            <span>Call Booking · {businessPhone}</span>
          </a>
        </div>
      </main>
    </div>
  );
};
