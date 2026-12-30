import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Camera,
  MapPin,
  Trophy,
  ShieldCheck,
  LogOut,
  UserCheck,
  Menu,
  X,
  PlusCircle,
  Sparkles,
  Radar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, demoSwitch, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switching, setSwitching] = useState('');

  const handleDemoSwitch = async (roleType) => {
    try {
      setSwitching(roleType);
      await demoSwitch(roleType);
      if (roleType === 'admin') {
        navigate('/admin');
      }
      setMobileOpen(false);
    } catch (err) {
      console.error('Demo switch failed:', err);
    } finally {
      setSwitching('');
    }
  };

  const navItems = [
    { to: '/', label: 'Explore Map', icon: MapPin, end: true },
    { to: '/report', label: 'Report Issue', icon: PlusCircle },
    { to: '/blind-spots', label: 'Blind Spots', icon: Radar },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    { to: '/admin', label: 'Admin Command', icon: ShieldCheck },
  ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
      isActive
        ? 'bg-civic-blue/10 text-civic-blue'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Camera className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight text-slate-900">
                  Civic<span className="text-blue-600">Lens</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <Sparkles className="w-2.5 h-2.5" /> AI
                </span>
              </div>
              <p className="hidden sm:block text-[10px] text-slate-500 font-medium -mt-0.5">
                Smart Civic Reporting
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass}>
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Desktop Right: 1-Click Demo Switcher + Account */}
          <div className="hidden lg:flex items-center gap-2">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2">
                Demo
              </span>
              <button
                onClick={() => handleDemoSwitch('citizen')}
                disabled={switching === 'citizen'}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  user?.role === 'citizen' && user?.email === 'arjun@civiclens.in'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {switching === 'citizen' ? '...' : 'Citizen: Arjun'}
              </button>
              <button
                onClick={() => handleDemoSwitch('admin')}
                disabled={switching === 'admin'}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  user?.role === 'admin'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {switching === 'admin' ? '...' : 'GHMC Admin'}
              </button>
            </div>

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="text-right leading-tight">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1 justify-end">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    {user.name.split(' ')[0]}
                  </p>
                  <p className="text-[10px] font-semibold text-blue-600">
                    {user.role === 'admin' ? 'Admin' : `${user.points || 0} pts`}
                  </p>
                </div>
                <button
                  onClick={logout}
                  title="Sign Out"
                  className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 shadow-lg">
          <div className="grid grid-cols-2 gap-1.5">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={linkClass}
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              1-Click Demo Login
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => handleDemoSwitch('citizen')}
                className="flex-1 py-2 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200"
              >
                Citizen: Arjun
              </button>
              <button
                onClick={() => handleDemoSwitch('admin')}
                className="flex-1 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
              >
                GHMC Admin
              </button>
            </div>
          </div>

          {user ? (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-700">
                Signed in as {user.name} ({user.role === 'admin' ? 'Admin' : `${user.points} pts`})
              </span>
              <button
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="text-xs font-bold text-red-600"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
            >
              Sign In / Register
            </Link>
          )}
        </div>
      )}
    </header>
  );
}

