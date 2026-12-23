import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Leaf, Loader2, Lock, LogIn, Mail, UserPlus } from 'lucide-react';
import { PORTAL_LIST, portalHomePath } from '../config/portalConfig';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { OrganizationType } from '../types';

export function AuthPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Registration form
  const [regForm, setRegForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    organization_name: '',
    organization_type: 'canteen' as OrganizationType,
    designation: '',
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
      showToast('success', `Welcome back, ${user.full_name}! Redirecting to ${user.organization_type} portal...`);
      navigate(portalHomePath(user.organization_type), { replace: true });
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
    if (regForm.password.length < 8) {
      next.reg_password = 'Password must be at least 8 characters.';
    }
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
        designation: regForm.designation.trim(),
      });
      showToast('success', `Account created! Opening your ${user.organization_type} portal.`);
      navigate(portalHomePath(user.organization_type), { replace: true });
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl border border-slate-200/80 shadow-xl overflow-hidden">
        {/* Left Branding Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
                <Leaf className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight">Smart Food Waste</h1>
                <p className="text-xs text-emerald-100">Multi-Portal Management System</p>
              </div>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold leading-snug">
              Dedicated portals for every food operation.
            </h2>
            <p className="mt-3 text-sm text-emerald-50/90 leading-relaxed">
              Sign in once — you&rsquo;ll be redirected automatically to your organisation&rsquo;s
              isolated portal with its own dashboard and sidebar.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5 text-xs">
              {PORTAL_LIST.map((p) => {
                const Icon = p.icon;
                return (
                  <div
                    key={p.id}
                    className="rounded-xl bg-white/10 border border-white/15 p-3 flex items-center gap-2"
                  >
                    <Icon className="w-4 h-4 shrink-0 text-emerald-200" />
                    <span className="font-medium">{p.shortLabel} Portal</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-emerald-100/85 border-t border-white/15 pt-5">
            <p>• Strict tenant data isolation per organisation</p>
            <p>• JWT-protected backend routes &amp; bcrypt hashing</p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-9 max-h-[92vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrors({});
              }}
              className={`py-2.5 text-sm font-semibold rounded-lg transition cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrors({});
              }}
              className={`py-2.5 text-sm font-semibold rounded-lg transition cursor-pointer ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={(e) => void handleLogin(e)} noValidate className="space-y-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Sign in to your portal</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  You&rsquo;ll be taken straight to your organisation&rsquo;s portal automatically.
                </p>
              </div>

              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrors((p) => ({ ...p, email: '' }));
                    }}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrors((p) => ({ ...p, password: '' }));
                    }}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl border border-slate-300"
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

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer shadow-xs"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleRegister(e)} noValidate className="space-y-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Register your organisation</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  Choose your organisation type to unlock the matching portal.
                </p>
              </div>

              {/* 4 Organisation Type Cards */}
              <fieldset>
                <legend className="block text-sm font-medium text-slate-700 mb-2">
                  Organisation Type *
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PORTAL_LIST.map((p) => {
                    const Icon = p.icon;
                    const selected = regForm.organization_type === p.id;
                    return (
                      <label
                        key={p.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border-2 cursor-pointer transition ${
                          selected ? p.theme.ringSelected : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="organization_type"
                          value={p.id}
                          checked={selected}
                          onChange={() => setRegForm((prev) => ({ ...prev, organization_type: p.id }))}
                          className="sr-only"
                        />
                        <div
                          className={`w-8 h-8 rounded-lg ${
                            selected ? p.theme.logoBg + ' text-white' : 'bg-slate-100 text-slate-600'
                          } flex items-center justify-center shrink-0 mt-0.5`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 leading-tight">{p.orgOptionLabel}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{p.shortLabel} Portal</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor="r-org" className="block text-sm font-medium text-slate-700 mb-1">
                  Organisation Name *
                </label>
                <input
                  id="r-org"
                  type="text"
                  value={regForm.organization_name}
                  onChange={(e) => setRegForm((p) => ({ ...p, organization_name: e.target.value }))}
                  placeholder="e.g., MVGR Main Canteen / Boys Hostel Block A"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                />
                {errors.organization_name && (
                  <p className="mt-1 text-xs text-rose-600">{errors.organization_name}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="r-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    id="r-name"
                    type="text"
                    value={regForm.full_name}
                    onChange={(e) => setRegForm((p) => ({ ...p, full_name: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                  />
                  {errors.full_name && <p className="mt-1 text-xs text-rose-600">{errors.full_name}</p>}
                </div>
                <div>
                  <label htmlFor="r-user" className="block text-sm font-medium text-slate-700 mb-1">
                    Username *
                  </label>
                  <input
                    id="r-user"
                    type="text"
                    autoComplete="username"
                    value={regForm.username}
                    onChange={(e) => setRegForm((p) => ({ ...p, username: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                  />
                  {errors.username && <p className="mt-1 text-xs text-rose-600">{errors.username}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="r-email" className="block text-sm font-medium text-slate-700 mb-1">
                    Email *
                  </label>
                  <input
                    id="r-email"
                    type="email"
                    autoComplete="email"
                    value={regForm.email}
                    onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                  />
                  {errors.reg_email && <p className="mt-1 text-xs text-rose-600">{errors.reg_email}</p>}
                </div>
                <div>
                  <label htmlFor="r-phone" className="block text-sm font-medium text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    id="r-phone"
                    type="tel"
                    value={regForm.phone}
                    onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="r-password" className="block text-sm font-medium text-slate-700 mb-1">
                    Password (min 8 chars) *
                  </label>
                  <input
                    id="r-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regForm.password}
                    onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                  />
                  {errors.reg_password && (
                    <p className="mt-1 text-xs text-rose-600">{errors.reg_password}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="r-confirm" className="block text-sm font-medium text-slate-700 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    id="r-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regForm.confirm_password}
                    onChange={(e) => setRegForm((p) => ({ ...p, confirm_password: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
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
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                Create Account &amp; Open Portal
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
