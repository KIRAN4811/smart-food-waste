import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
  Play,
} from 'lucide-react';
import { PORTAL_CONFIGS } from '../config/portalConfig';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { OrganizationType } from '../types';
import { enableDemoPortal } from '../utils/demoSession';

interface PortalLoginFormProps {
  portalType: OrganizationType;
  accentHex: string;
  subtitle: string;
  emailPlaceholder: string;
}

export function PortalLoginForm({
  portalType,
  accentHex,
  subtitle,
  emailPlaceholder,
}: PortalLoginFormProps) {
  const portal = PORTAL_CONFIGS[portalType];
  const Icon = portal.icon;
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState(
    () => window.localStorage.getItem(`smartfood_remember_${portalType}`) ?? ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(
    () => Boolean(window.localStorage.getItem(`smartfood_remember_${portalType}`))
  );
  const [forgotNotice, setForgotNotice] = useState(false);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [orgName, setOrgName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) return setError('Please enter your email address or username.');
    if (!password) return setError('Please enter your password.');

    setSubmitting(true);
    try {
      const user = await login({ email: identifier.trim(), password });
      if (rememberMe) {
        window.localStorage.setItem(`smartfood_remember_${portalType}`, identifier.trim());
      } else {
        window.localStorage.removeItem(`smartfood_remember_${portalType}`);
      }

      if (user.organization_type !== portalType) {
        enableDemoPortal(portalType);
        showToast(
          'info',
          `Signed in to ${user.organization_name} (${user.organization_type}). Opening ${portal.name} in Demo Preview mode.`
        );
      } else {
        showToast('success', `Welcome back to ${portal.name}, ${user.full_name || user.username}!`);
      }
      navigate(`/${portalType}/dashboard`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !username.trim() || !identifier.trim() || !orgName.trim()) {
      return setError('Please complete all required fields.');
    }
    if (!identifier.includes('@')) return setError('Please enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters long.');
    if (password !== confirmPassword) return setError('Passwords do not match.');

    setSubmitting(true);
    try {
      const user = await register({
        full_name: fullName.trim(),
        username: username.trim().toLowerCase(),
        email: identifier.trim().toLowerCase(),
        password,
        confirm_password: confirmPassword,
        phone: phone.trim(),
        organization_name: orgName.trim(),
        organization_type: portalType,
      });
      showToast('success', `${portal.name} account created for ${user.organization_name}!`);
      navigate(`/${portalType}/dashboard`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoEnter = () => {
    enableDemoPortal(portalType);
    showToast('info', `Opened ${portal.name} in clearly labelled Demo Preview mode.`);
    navigate(`/${portalType}/dashboard`);
  };

  return (
    <div className="w-full max-w-md glass-card p-6 sm:p-8 page-enter">
      <div className="flex items-center gap-3 mb-6">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-[#06101F]"
          style={{
            background: `linear-gradient(135deg, var(--portal-primary, ${accentHex}), var(--portal-secondary, ${accentHex}))`,
            boxShadow: '0 6px 20px var(--portal-glow)',
          }}
        >
          <Icon className="w-6 h-6" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[#F8FAFC] leading-tight">{portal.name}</h2>
          <p className="text-xs text-[#A5B4CC]">{subtitle}</p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/25 border border-white/10 mb-5">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError(null);
          }}
          className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            mode === 'login'
              ? 'bg-white/15 text-[#F8FAFC] border border-white/15'
              : 'text-[#A5B4CC] hover:text-[#F8FAFC]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError(null);
          }}
          className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            mode === 'register'
              ? 'bg-white/15 text-[#F8FAFC] border border-white/15'
              : 'text-[#A5B4CC] hover:text-[#F8FAFC]'
          }`}
        >
          Create Account
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl bg-rose-500/15 border border-rose-400/35 p-3 flex items-start gap-2 text-xs text-rose-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {forgotNotice && (
        <div className="mb-4 rounded-xl bg-amber-500/15 border border-amber-400/35 p-3 flex items-start gap-2 text-xs text-amber-100">
          <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            Password reset emails are not configured in this local environment. Contact your
            administrator or explore via Demo Preview below.
          </span>
        </div>
      )}

      <form onSubmit={mode === 'login' ? handleLogin : handleRegister} className="space-y-4">
        {mode === 'register' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="glass-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="manager01"
                  className="glass-input w-full px-3 py-2.5 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {portal.shortLabel} Name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder={`Campus ${portal.shortLabel}`}
                  className="glass-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="glass-input w-full px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-200 mb-1">
            {mode === 'login' ? 'Email or Username' : 'Email Address'}
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#A5B4CC] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={mode === 'login' ? 'text' : 'email'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={emailPlaceholder}
              autoComplete="username"
              className="glass-input w-full pl-10 pr-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-200 mb-1">Password</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#A5B4CC] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? 'Enter password' : 'Minimum 8 characters'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="glass-input w-full pl-10 pr-10 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A5B4CC] hover:text-[#F8FAFC] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mode === 'register' && (
          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1">
              Confirm Password
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="glass-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        )}

        {mode === 'login' && (
          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2 text-[#A5B4CC] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-white/25 bg-slate-900"
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={() => setForgotNotice((prev) => !prev)}
              className="font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--portal-secondary)' }}
            >
              Forgot password?
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm cursor-pointer disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>
            {mode === 'login' ? `Sign In to ${portal.shortLabel}` : `Create ${portal.shortLabel} Account`}
          </span>
        </button>
      </form>

      <div className="mt-5 pt-5 border-t border-white/10 space-y-3">
        <button
          type="button"
          onClick={handleDemoEnter}
          className="glass-btn-ghost w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ color: 'var(--portal-secondary)', borderColor: 'var(--portal-border)' }}
        >
          <Play className="w-3.5 h-3.5" />
          Open {portal.shortLabel} Demo Preview (No Backend Login)
        </button>
        <p className="text-[11px] text-center text-[#A5B4CC] leading-relaxed">
          Authenticated securely with FastAPI JWT / Supabase Auth ready. Demo Preview uses clearly
          labelled sample data.
        </p>
      </div>

      <div className="mt-5 text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A5B4CC] hover:text-[#F8FAFC] transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Portal Selection
        </Link>
      </div>
    </div>
  );
}
