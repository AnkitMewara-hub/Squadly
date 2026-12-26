import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import api from '../api/client';
import BrandMark from '../components/BrandMark';
import { QcSelect } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,50}$/;

function extractApiError(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : '';
        const msg = item?.msg || 'Invalid value';
        return field && field !== 'body' ? `${field}: ${msg}` : msg;
      })
      .join(' ');
  }
  if (!err?.response) return 'Cannot reach server. Check that the backend is running.';
  return fallback;
}

function PasswordField({ id, value, onChange, placeholder, autoComplete, minLength }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="qc-input w-full pl-3 pr-9 py-2 text-[14px]"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-text-muted hover:text-text transition-colors duration-150"
      >
        {visible ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
      </button>
    </div>
  );
}

/**
 * Always renders a clean "Continue with Google" button.
 * Upgrades seamlessly to Google's official rendered button when GSI loads and permits the origin.
 */
function GoogleButton({ onCredential, onError, disabled }) {
  const containerRef = useRef(null);
  const onCredRef = useRef(onCredential);
  const onErrRef = useRef(onError);
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    onCredRef.current = onCredential;
    onErrRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !containerRef.current) return undefined;
    let cancelled = false;

    const mountGsi = () => {
      if (cancelled || !window.google?.accounts?.id || !containerRef.current) return;
      try {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (response?.credential) onCredRef.current(response.credential);
            else onErrRef.current('Google sign-in did not return a credential.');
          },
        });
        const targetWidth = containerRef.current.parentElement?.offsetWidth || 320;
        containerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(containerRef.current, {
          theme: 'outline',
          size: 'large',
          width: Math.min(352, Math.max(240, targetWidth)),
          text: 'continue_with',
          shape: 'rectangular',
        });
        setGsiReady(true);
      } catch {
        setGsiReady(false);
      }
    };

    if (window.google?.accounts?.id) {
      mountGsi();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', mountGsi);
      return () => {
        cancelled = true;
        existing.removeEventListener('load', mountGsi);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = mountGsi;
    script.onerror = () => {
      if (!cancelled) setGsiReady(false);
    };
    document.head.appendChild(script);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFallbackClick = () => {
    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.prompt();
        return;
      } catch {}
    }
    onError(
      GOOGLE_CLIENT_ID
        ? 'Google sign-in is unavailable on this origin or offline. Register this origin in Google Cloud Console or sign in with email.'
        : 'Google OAuth client ID is not configured yet.'
    );
  };

  return (
    <div className={disabled ? 'opacity-60 pointer-events-none' : ''}>
      <div
        ref={containerRef}
        className={gsiReady ? 'w-full flex justify-center min-h-[40px]' : 'hidden'}
      />
      {!gsiReady && (
        <button
          type="button"
          onClick={handleFallbackClick}
          className="qc-btn-secondary w-full py-2.5 px-3 text-[13px] inline-flex items-center justify-center gap-2.5"
        >
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded-full bg-surface-overlay border border-border-strong text-[11px] font-semibold text-text flex items-center justify-center"
          >
            G
          </span>
          <span>Continue with Google</span>
        </button>
      )}
    </div>
  );
}

function CodePreviewCard() {
  return (
    <div className="qc-card overflow-hidden max-w-md w-full" aria-hidden="true">
      <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between bg-surface-panel text-[12px]">
        <div className="flex items-center gap-2">
          <span className="font-mono text-text">two_sum_sorted.py</span>
          <span className="text-text-muted">· Two pointers</span>
        </div>
        <span className="text-easy font-medium inline-flex items-center gap-1">
          <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
          Accepted
        </span>
      </div>
      <pre className="px-4 py-3.5 text-[12px] font-mono leading-[1.65] text-text-secondary bg-surface-app overflow-x-auto">
        <code>
          <span className="text-accent-text">def</span> <span className="text-text">solve</span>(nums, target):{'\n'}
          {'    '}l, r = 0, len(nums) - 1{'\n'}
          {'    '}<span className="text-accent-text">while</span> l &lt; r:{'\n'}
          {'        '}s = nums[l] + nums[r]{'\n'}
          {'        '}<span className="text-accent-text">if</span> s == target: <span className="text-accent-text">return</span> [l + 1, r + 1]{'\n'}
          {'        '}l += s &lt; target; r -= s &gt; target
          <span className="inline-block w-[7px] h-[14px] bg-accent align-middle ml-0.5 qc-cursor-blink" />
        </code>
      </pre>
      <div className="px-4 py-2.5 border-t border-border bg-surface-panel flex items-center justify-between text-[12px] tabular-nums">
        <span className="text-text-muted">Sample cases: <span className="text-easy font-medium">3/3 passed</span></span>
        <span className="text-achievement font-medium">O(n) · 4ms</span>
      </div>
    </div>
  );
}

export default function AuthPage() {
  const navigate = useNavigate();
  const { user, login, register, googleLogin, resendVerification } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [language, setLanguage] = useState('Python');
  const [regPassword, setRegPassword] = useState('');

  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [devVerificationUrl, setDevVerificationUrl] = useState('');
  const [emailSent, setEmailSent] = useState(true);
  const [needsVerify, setNeedsVerify] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (inFlightRef.current) return;
    setError('');
    setMessage('');
    setNeedsVerify(false);
    setDevVerificationUrl('');
    if (!identifier.trim() || !password) {
      setError('Enter your username or Gmail and password.');
      return;
    }
    inFlightRef.current = true;
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiError(err, 'Invalid credentials.'));
      if (err?.response?.status === 403) {
        setNeedsVerify(true);
        if (identifier.includes('@')) setPendingEmail(identifier.trim().toLowerCase());
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (inFlightRef.current) return;
    setError('');
    setMessage('');
    setDevVerificationUrl('');
    setNeedsVerify(false);
    const trimmedName = name.trim();
    const trimmedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (trimmedName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!USERNAME_RE.test(trimmedUsername)) {
      setError('Username must be 3–50 characters (letters, numbers, _, ., - only).');
      return;
    }
    if (!normalizedEmail.endsWith('@gmail.com')) {
      setError('Use a valid @gmail.com address for first-time registration.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const data = await register({
        name: trimmedName,
        username: trimmedUsername,
        email: normalizedEmail,
        password: regPassword,
        preferred_language: language,
      });
      setPendingEmail(normalizedEmail);
      setEmailSent(Boolean(data?.email_sent));
      setDevVerificationUrl(data?.dev_verification_url || '');
      setMessage(data?.message || 'Account created. Verify your Gmail before signing in.');
      setMode('pending');
    } catch (err) {
      setError(extractApiError(err, 'Could not create account.'));
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential) => {
    if (inFlightRef.current) return;
    setError('');
    setMessage('');
    inFlightRef.current = true;
    setSubmitting(true);
    try {
      await googleLogin(credential);
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiError(err, 'Google sign-in failed.'));
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const target = (pendingEmail || email || (identifier.includes('@') ? identifier : '')).trim().toLowerCase();
    if (!target || !target.endsWith('@gmail.com')) {
      setError('Enter your registered @gmail.com address to resend the verification link.');
      setMode('pending');
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setResending(true);
    setError('');
    try {
      const data = await resendVerification(target);
      setEmailSent(Boolean(data?.email_sent));
      setDevVerificationUrl(data?.dev_verification_url || '');
      setMessage(data?.message || 'Verification link resent.');
    } catch (err) {
      setError(extractApiError(err, 'Could not resend verification email.'));
    } finally {
      inFlightRef.current = false;
      setResending(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: forgotEmail.trim() });
      setMessage(data?.message || 'Reset instructions sent.');
      if (data?.reset_token) setResetToken(data.reset_token);
    } catch (err) {
      setError(extractApiError(err, 'Could not process reset request.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', { token: resetToken.trim(), new_password: newPassword });
      setMessage('Password updated. You can sign in now.');
      setMode('login');
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setError(extractApiError(err, 'Invalid or expired reset token.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col qc-login-wash">
      <header className="h-[56px] px-6 flex items-center justify-between border-b border-border bg-surface-panel/80">
        <div className="flex items-center gap-2.5">
          <BrandMark size={24} />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-text">QuadCode</span>
        </div>
        <button
          type="button"
          data-testid="theme-toggle"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="qc-btn-secondary px-3 py-1.5 text-[12px] inline-flex items-center gap-1.5"
        >
          {isDark ? <Sun className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 max-w-[1180px] w-full mx-auto px-6 py-10 lg:py-16 gap-12 items-center">
        {/* Left editorial + live product preview */}
        <section className="space-y-8 max-w-lg">
          <div className="space-y-3">
            <h1 className="font-serif text-[38px] sm:text-[44px] leading-[1.1] tracking-[-0.025em] text-text font-normal">
              Learn patterns deeply, solo or in a room of four.
            </h1>
            <p className="text-[15px] text-text-secondary leading-relaxed">
              Ordered DSA tracks, blind approach locks, live contests, and real stdin company preparation inside one calm workspace.
            </p>
          </div>
          <CodePreviewCard />
        </section>

        {/* Right auth surface */}
        <section className="w-full max-w-[400px] lg:ml-auto qc-card overflow-hidden">
          {(mode === 'login' || mode === 'register') && (
            <div role="tablist" className="grid grid-cols-2 border-b border-border bg-surface-panel">
              {[
                { id: 'login', label: 'Sign in' },
                { id: 'register', label: 'Create account' },
              ].map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setMode(tab.id);
                      setError('');
                      setMessage('');
                    }}
                    className={`py-3 text-[13px] font-medium border-b-2 transition-colors duration-150 ${
                      active
                        ? 'border-accent text-text bg-surface-raised'
                        : 'border-transparent text-text-muted hover:text-text'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="p-6 space-y-4">
            {error && (
              <div role="alert" className="p-3 rounded-[8px] border border-hard/40 bg-hard/10 text-[13px] text-hard">
                {error}
                {needsVerify && mode === 'login' && (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending}
                    className="block mt-1.5 text-accent-text underline font-medium"
                  >
                    {resending ? 'Sending...' : 'Resend verification email'}
                  </button>
                )}
              </div>
            )}
            {message && (
              <div role="status" className="p-3 rounded-[8px] border border-easy/40 bg-easy/10 text-[13px] text-easy">
                {message}
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-id" className="block text-[13px] font-medium text-text">
                    Username or email
                  </label>
                  <input
                    id="login-id"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@gmail.com"
                    className="qc-input w-full px-3 py-2 text-[14px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-pw" className="block text-[13px] font-medium text-text">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                        setMessage('');
                      }}
                      className="text-[12px] text-accent-text hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <PasswordField
                    id="login-pw"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="qc-btn-primary w-full py-2.5 text-[14px]"
                >
                  {submitting ? 'Signing in...' : 'Sign in'}
                </button>

                <div className="flex items-center gap-3 text-[12px] text-text-muted pt-1">
                  <span className="flex-1 h-px bg-border" />
                  <span>or</span>
                  <span className="flex-1 h-px bg-border" />
                </div>

                <GoogleButton
                  onCredential={handleGoogleCredential}
                  onError={setError}
                  disabled={submitting}
                />
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="reg-name" className="block text-[13px] font-medium text-text">
                      Full name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ankit Mishra"
                      className="qc-input w-full px-3 py-2 text-[14px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="reg-user" className="block text-[13px] font-medium text-text">
                      Username
                    </label>
                    <input
                      id="reg-user"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ankit_m"
                      className="qc-input w-full px-3 py-2 text-[14px]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-email" className="block text-[13px] font-medium text-text">
                    Gmail address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="qc-input w-full px-3 py-2 text-[14px]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-lang" className="block text-[13px] font-medium text-text">
                    Default language
                  </label>
                  <QcSelect
                    id="reg-lang"
                    value={language}
                    onValueChange={setLanguage}
                    ariaLabel="Default language"
                    className="w-full"
                    options={[
                      { value: 'Python', label: 'Python' },
                      { value: 'C++', label: 'C++' },
                      { value: 'Java', label: 'Java' },
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-pw" className="block text-[13px] font-medium text-text">
                    Password
                  </label>
                  <PasswordField
                    id="reg-pw"
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="qc-btn-primary w-full py-2.5 text-[14px]"
                >
                  {submitting ? 'Creating account...' : 'Create account'}
                </button>

                <div className="flex items-center gap-3 text-[12px] text-text-muted pt-1">
                  <span className="flex-1 h-px bg-border" />
                  <span>or</span>
                  <span className="flex-1 h-px bg-border" />
                </div>

                <GoogleButton
                  onCredential={handleGoogleCredential}
                  onError={setError}
                  disabled={submitting}
                />
              </form>
            )}

            {mode === 'pending' && (
              <div className="space-y-4">
                <h2 className="text-[16px] font-semibold text-text">
                  {emailSent ? 'Check your Gmail inbox' : 'Verify your account'}
                </h2>
                <p className="text-[13px] text-text-muted leading-relaxed">
                  {pendingEmail ? (
                    <>
                      {emailSent ? 'We sent a verification link to ' : 'Account created for '}
                      <span className="text-text font-medium">{pendingEmail}</span>.
                      {emailSent ? ' Open it before signing in.' : ' Verify it using the link below before signing in.'}
                    </>
                  ) : (
                    'Enter your registered Gmail address to get a fresh verification link.'
                  )}
                </p>
                {!pendingEmail && (
                  <input
                    type="email"
                    value={pendingEmail}
                    onChange={(e) => setPendingEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    aria-label="Registered Gmail address"
                    className="qc-input w-full px-3 py-2 text-[14px]"
                  />
                )}
                {devVerificationUrl && (
                  <a
                    href={devVerificationUrl}
                    className="block p-3 rounded-[8px] border border-accent/40 bg-accent-soft text-[12px] font-mono text-accent-text break-all hover:underline"
                  >
                    Verify locally: {devVerificationUrl}
                  </a>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending}
                    className="qc-btn-secondary flex-1 py-2 text-[13px]"
                  >
                    {resending ? 'Sending...' : 'Resend link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setDevVerificationUrl('');
                    }}
                    className="qc-btn-primary flex-1 py-2 text-[13px]"
                  >
                    Back to sign in
                  </button>
                </div>
              </div>
            )}

            {mode === 'forgot' && (
              <div className="space-y-4">
                <h2 className="text-[16px] font-semibold text-text">Reset password</h2>
                <form onSubmit={handleForgotSubmit} className="space-y-3">
                  <label htmlFor="forgot-email" className="block text-[13px] font-medium text-text">
                    Account email
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="qc-input w-full px-3 py-2 text-[14px]"
                  />
                  <button type="submit" disabled={submitting} className="qc-btn-secondary w-full py-2 text-[13px]">
                    Send reset token
                  </button>
                </form>

                <form onSubmit={handleResetSubmit} className="space-y-3 pt-3 border-t border-border">
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Paste reset token"
                    aria-label="Reset token"
                    className="qc-input w-full px-3 py-2 text-[13px] font-mono"
                  />
                  <PasswordField
                    id="reset-pw"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password"
                    autoComplete="new-password"
                  />
                  <button type="submit" disabled={submitting} className="qc-btn-primary w-full py-2 text-[13px]">
                    Update password
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setMessage('');
                  }}
                  className="text-[13px] text-accent-text hover:underline"
                >
                  Back to sign in
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
