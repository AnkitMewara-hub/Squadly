import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Code2, Loader2, MailCheck, RefreshCw, XCircle } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { resendVerification } = useAuth();

  const [status, setStatus] = useState(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(
    token ? 'Verifying your Gmail address...' : 'Verification link is missing a token.'
  );
  const [verifiedEmail, setVerifiedEmail] = useState('');

  const [resendEmail, setResendEmail] = useState('');
  const [resendBusy, setResendBusy] = useState(false);
  const [resendInfo, setResendInfo] = useState('');
  const [resendError, setResendError] = useState('');
  const [devUrl, setDevUrl] = useState('');

  const verifiedOnceRef = useRef(false);

  useEffect(() => {
    if (!token || verifiedOnceRef.current) return;
    verifiedOnceRef.current = true;

    let active = true;
    api
      .get('/auth/verify-email', { params: { token } })
      .then(({ data }) => {
        if (!active) return;
        setStatus('success');
        setVerifiedEmail(data.email || '');
        setMessage(data.message || 'Your Gmail address is verified! You can now sign in.');
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(
          err?.response?.data?.detail || 'This verification link is invalid or has expired.'
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResendError('');
    setResendInfo('');
    setDevUrl('');
    setResendBusy(true);
    try {
      const data = await resendVerification(resendEmail.trim());
      setResendInfo(data.message);
      if (data.dev_verification_url) setDevUrl(data.dev_verification_url);
    } catch (err) {
      setResendError(err?.response?.data?.detail || 'Could not resend verification link.');
    } finally {
      setResendBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-bg flex items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="w-full max-w-md bg-surface border border-border/50 rounded-[16px] p-7 sm:p-8 "
      >
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-8 h-8 rounded-[9px] bg-accent/15 border border-accent/35 flex items-center justify-center">
            <Code2 className="w-4 h-4 text-accent-text" strokeWidth={1.6} />
          </div>
          <span className="text-base font-semibold tracking-tight text-text">
            QuadCode
          </span>
        </div>

        {status === 'verifying' && (
          <div className="text-center py-6 space-y-3">
            <Loader2 className="w-9 h-9 text-accent-text animate-spin mx-auto" strokeWidth={1.5} />
            <h1 className="text-lg font-semibold text-text">Verifying your Gmail...</h1>
            <p className="text-xs text-text-muted">{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-5">
            <div className="w-11 h-11 rounded-[12px] bg-easy/12 border border-easy/30 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-easy" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-text">Gmail verified!</h1>
              <p className="text-sm text-text-muted mt-1.5 leading-relaxed">{message}</p>
              {verifiedEmail && (
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-surface border border-border/40 text-xs font-mono text-text">
                  <MailCheck className="w-3.5 h-3.5 text-easy" strokeWidth={1.5} />
                  {verifiedEmail}
                </div>
              )}
            </div>
            <Link
              to="/auth"
              className="obs-btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2"
            >
              Continue to Sign In
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-5">
            <div className="w-11 h-11 rounded-[12px] bg-hard/12 border border-hard/30 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-hard" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-text">Verification failed</h1>
              <p className="text-sm text-text-muted mt-1.5 leading-relaxed">{message}</p>
            </div>

            <form onSubmit={handleResend} className="space-y-3 pt-4 border-t border-border/35">
              <label className="block text-xs font-medium text-text-muted">
                Need a fresh verification link?
              </label>
              <input
                type="email"
                required
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="obs-input w-full px-3.5 py-2 text-sm"
              />
              {resendError && (
                <p className="text-xs font-medium text-hard">{resendError}</p>
              )}
              {resendInfo && (
                <div className="p-3 rounded-[10px] bg-easy/10 border border-easy/30 text-easy text-xs space-y-2">
                  <p>{resendInfo}</p>
                  {devUrl && (
                    <a
                      href={devUrl}
                      className="inline-block font-mono underline break-all text-accent-text"
                    >
                      Verify locally: {devUrl}
                    </a>
                  )}
                </div>
              )}
              <button
                type="submit"
                disabled={resendBusy}
                className="obs-btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${resendBusy ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                {resendBusy ? 'Sending...' : 'Resend Verification Link'}
              </button>
            </form>

            <Link
              to="/auth"
              className="block text-center text-xs font-medium text-text-muted hover:text-text transition"
            >
              ← Back to Sign In
            </Link>
          </div>
        )}
      </motion.div>
    </div>
  );
}
