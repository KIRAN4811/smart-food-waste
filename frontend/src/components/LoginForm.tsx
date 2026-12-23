import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, LogIn, Mail, UserPlus } from 'lucide-react';
import { PORTAL_LIST } from '../config/portalConfig';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { OrganizationType } from '../types';
import { Modal } from './Modal';

const REMEMBER_EMAIL_KEY = 'smartfood_remember_email';

export function LoginForm() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Login fields (pre-fill only remembered email if user previously checked Remember Me)
  const [email, setEmail] = useState(() => window.localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() =>
    Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY))
  );

  // Registration fields
  const [regForm, setRegForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    organization_name: '',
    organization_type: 'canteen' as OrganizationType,
  });

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.split('@')[1]?.includes('.')) {
      next.email = 'Please enter a valid email address.';
    }
    if (!password) next.password = 'Please enter your password.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const user = await login({ email: trimmedEmail, password });
      if (rememberMe) {
        window.localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
      showToast('success', `Welcome back, ${user.full_name}!`);
      navigate('/portals', { replace: true });
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (regForm.full_name.trim().length < 2) next.full_name = 'Full name is required.';
    if (!/^[a-zA-Z0-9_.-]{3,60}$/.test(regForm.username.trim())) {
      next.username = '3–60 chars (letters, numbers, _, ., -).';
    }
    const trimmedEmail = regForm.email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.split('@')[1]?.includes('.')) {
      next.reg_email = 'Please enter a valid email address.';
    }
    if (regForm.password.length < 8) next.reg_password = 'Minimum 8 characters required.';
    if (regForm.confirm_password !== regForm.password) {
      next.confirm_password = 'Passwords do not match.';
    }
    if (regForm.organization_name.trim().length < 2) {
      next.organization_name = 'Organisation name is required.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const user = await register({
        full_name: regForm.full_name.trim(),
        username: regForm.username.trim().toLowerCase(),
        email: trimmedEmail,
        phone: regForm.phone.trim(),
        password: regForm.password,
        confirm_password: regForm.confirm_password,
        organization_name: regForm.organization_name.trim(),
        organization_type: regForm.organization_type,
      });
      showToast('success', `Account created for ${user.full_name}!`);
      navigate('/portals', { replace: true });
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 mb-6">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setErrors({});
          }}
          className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
            mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setErrors({});
          }}
          className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
            mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Create Account
        </button>
      </div>

      {mode === 'login' ? (
        <form onSubmit={(e) => void handleLogin(e)} noValidate className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
            <p className="text-sm text-slate-500 mt-1">
              Connected to your FastAPI authentication server.
            </p>
          </div>

          <div>
            <label htmlFor="sf-email" className="block text-sm font-medium text-slate-700 mb-1">
              Email address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sf-email"
                type="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((p) => ({ ...p, email: '' }));
                }}
                placeholder="you@organization.com"
                aria-invalid={Boolean(errors.email)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
              />
            </div>
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="sf-password" className="block text-sm font-medium text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sf-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((p) => ({ ...p, password: '' }));
                }}
                placeholder="Enter your password"
                aria-invalid={Boolean(errors.password)}
                className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password}</p>}
          </div>

          <div className="flex items-center justify-between gap-2 text-sm">
            <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-emerald-600"
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-emerald-600 hover:text-emerald-700 font-medium cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer shadow-xs"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            Login
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => void handleRegister(e)} noValidate className="space-y-3.5">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Create account</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Select your organisation type and register securely.
            </p>
          </div>

          <fieldset>
            <legend className="block text-xs font-medium text-slate-700 mb-1.5">
              Organisation Type *
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {PORTAL_LIST.map((p) => {
                const Icon = p.icon;
                const selected = regForm.organization_type === p.id;
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer transition ${
                      selected ? p.theme.ringSelected : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="sf_org_type"
                      checked={selected}
                      onChange={() => setRegForm((prev) => ({ ...prev, organization_type: p.id }))}
                      className="sr-only"
                    />
                    <Icon className={`w-4 h-4 shrink-0 ${selected ? p.theme.accentText : 'text-slate-500'}`} />
                    <span className="text-xs font-semibold text-slate-800 truncate">{p.shortLabel}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="sfr-org" className="block text-xs font-medium text-slate-700 mb-1">
              Organisation Name *
            </label>
            <input
              id="sfr-org"
              type="text"
              value={regForm.organization_name}
              onChange={(e) => setRegForm((p) => ({ ...p, organization_name: e.target.value }))}
              placeholder="e.g., Campus Main Canteen"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            {errors.organization_name && (
              <p className="mt-1 text-xs text-rose-600">{errors.organization_name}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sfr-name" className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                id="sfr-name"
                type="text"
                value={regForm.full_name}
                onChange={(e) => setRegForm((p) => ({ ...p, full_name: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.full_name && <p className="mt-1 text-xs text-rose-600">{errors.full_name}</p>}
            </div>
            <div>
              <label htmlFor="sfr-user" className="block text-xs font-medium text-slate-700 mb-1">
                Username *
              </label>
              <input
                id="sfr-user"
                type="text"
                value={regForm.username}
                onChange={(e) => setRegForm((p) => ({ ...p, username: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.username && <p className="mt-1 text-xs text-rose-600">{errors.username}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sfr-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email *
              </label>
              <input
                id="sfr-email"
                type="email"
                value={regForm.email}
                onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.reg_email && <p className="mt-1 text-xs text-rose-600">{errors.reg_email}</p>}
            </div>
            <div>
              <label htmlFor="sfr-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Phone
              </label>
              <input
                id="sfr-phone"
                type="tel"
                value={regForm.phone}
                onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sfr-pw" className="block text-xs font-medium text-slate-700 mb-1">
                Password *
              </label>
              <input
                id="sfr-pw"
                type={showPassword ? 'text' : 'password'}
                value={regForm.password}
                onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.reg_password && (
                <p className="mt-1 text-xs text-rose-600">{errors.reg_password}</p>
              )}
            </div>
            <div>
              <label htmlFor="sfr-cpw" className="block text-xs font-medium text-slate-700 mb-1">
                Confirm *
              </label>
              <input
                id="sfr-cpw"
                type={showPassword ? 'text' : 'password'}
                value={regForm.confirm_password}
                onChange={(e) => setRegForm((p) => ({ ...p, confirm_password: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.confirm_password && (
                <p className="mt-1 text-xs text-rose-600">{errors.confirm_password}</p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer shadow-xs"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            Create Account
          </button>
        </form>
      )}

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Password Recovery" maxWidthClass="max-w-md">
        <p className="text-sm text-slate-600 leading-relaxed">
          Email-based password reset is not configured in this local development setup yet. Once
          signed in, you can update your password anytime under <strong>Settings → Change Password</strong>.
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setForgotOpen(false)}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
          >
            Got it
          </button>
        </div>
      </Modal>
    </div>
  );
}
