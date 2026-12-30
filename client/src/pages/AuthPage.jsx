import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Loader2, ShieldCheck, User, Building2, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { login, logout, register, registerOfficial, demoSwitch, showToast } = useAuth();
  const navigate = useNavigate();

  // portal: 'citizen' | 'official'
  const [portal, setPortal] = useState('citizen');
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ward, setWard] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const switchPortal = (next) => {
    setPortal(next);
    setMode('login');
    setError('');
    setEmail('');
    setPassword('');
    setName('');
    setAdminCode('');
    setWard('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (portal === 'official') {
        if (mode === 'login') {
          const u = await login(email, password);
          if (u.role !== 'admin') {
            logout();
            setError('This account is a Citizen account, not a GHMC Official account. Use Citizen Sign In instead.');
            setSubmitting(false);
            return;
          }
          showToast(`Official login verified — Welcome, ${u.name}!`, 'success');
          navigate('/admin');
        } else {
          const u = await registerOfficial({ name, email, password, adminCode, ward });
          showToast(`GHMC Official account created — Welcome, ${u.name}!`, 'success');
          navigate('/admin');
        }
      } else {
        if (mode === 'login') {
          const u = await login(email, password);
          showToast(`Welcome back, ${u.name}!`, 'success');
          navigate(u.role === 'admin' ? '/admin' : '/');
        } else {
          const u = await register(name, email, password);
          showToast(`Account created! Welcome, ${u.name}.`, 'success');
          navigate('/');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillOfficialCreds = () => {
    setPortal('official');
    setMode('login');
    setEmail('officer@ghmc.gov.in');
    setPassword('ghmc@2026');
    setError('');
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-elevated p-7 space-y-5">
        {/* Header */}
        <div className="text-center">
          <div
            className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center mx-auto mb-3 shadow-sm ${
              portal === 'official'
                ? 'bg-gradient-to-br from-slate-900 via-indigo-900 to-blue-800'
                : 'bg-gradient-to-br from-blue-600 to-slate-900'
            }`}
          >
            {portal === 'official' ? (
              <Building2 className="w-6 h-6 text-sky-300" />
            ) : (
              <Camera className="w-6 h-6" />
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {portal === 'official'
              ? mode === 'login'
                ? 'GHMC Official Portal'
                : 'Register GHMC Official'
              : mode === 'login'
                ? 'Sign in to CivicLens'
                : 'Create Citizen Account'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {portal === 'official'
              ? 'Authorized Hyderabad municipal officers can manage escalations, upload proof-of-fix photos, and verify resolutions.'
              : 'Report civic issues, verify fixes, and earn community leaderboard badges.'}
          </p>
        </div>

        {/* Citizen / GHMC Official Portal Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
          <button
            type="button"
            onClick={() => switchPortal('citizen')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
              portal === 'citizen'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5" /> Citizen
          </button>
          <button
            type="button"
            onClick={() => switchPortal('official')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
              portal === 'official'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> GHMC Official
          </button>
        </div>

        {/* Quick Demo Access */}
        {portal === 'citizen' ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={async () => {
                await demoSwitch('citizen');
                navigate('/');
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100"
            >
              <User className="w-3.5 h-3.5" /> Demo: Arjun
            </button>
            <button
              type="button"
              onClick={async () => {
                await demoSwitch('admin');
                navigate('/admin');
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Demo: Admin
            </button>
          </div>
        ) : (
          mode === 'login' && (
            <div className="rounded-2xl bg-slate-900 text-white p-3.5 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  Provisioned Official Account
                </p>
                <p className="font-mono text-[11px] text-slate-100 truncate">
                  officer@ghmc.gov.in · ghmc@2026
                </p>
              </div>
              <button
                type="button"
                onClick={fillOfficialCreds}
                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-[11px]"
              >
                Fill Login
              </button>
            </div>
          )
        )}

        <div className="relative flex py-0.5 items-center">
          <div className="flex-grow border-t border-slate-200" />
          <span className="flex-shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {portal === 'official' ? 'Official Credentials' : 'Or with Email'}
          </span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={portal === 'official' ? 'Ramesh Goud' : 'Sai Kumar'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {portal === 'official' ? 'Official Email' : 'Email'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={portal === 'official' ? 'officer@ghmc.gov.in' : 'you@example.com'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
            />
          </div>

          {portal === 'official' && mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  GHMC Circle / Ward (optional)
                </label>
                <input
                  type="text"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  placeholder="e.g., Circle 20 Madhapur"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" /> GHMC Official Passcode
                </label>
                <input
                  type="password"
                  required
                  value={adminCode}
                  onChange={(e) => setAdminCode(e.target.value)}
                  placeholder="Enter department passcode"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:bg-white"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
              portal === 'official'
                ? 'bg-slate-900 hover:bg-blue-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {portal === 'official'
              ? mode === 'login'
                ? 'Sign In to GHMC Command'
                : 'Create Official Account'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          {mode === 'login' ? (
            portal === 'official' ? 'New GHMC officer with a passcode? ' : "Don't have an account? "
          ) : (
            'Already have an account? '
          )}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
            className="font-bold text-blue-600 hover:underline"
          >
            {mode === 'login'
              ? portal === 'official'
                ? 'Register Official'
                : 'Register'
              : 'Sign In'}
          </button>
        </p>
      </div>
    </div>
  );
}
