import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { formatLoginIdentityToEmail } from '../services/calculationService';
import { ShieldCheck, Lock, User, ArrowRight, Zap, AlertCircle } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, loading, error, clearError } = useAuth();
  const [identityInput, setIdentityInput] = useState(''); // Email or User ID (e.g. 100001389287)
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const cleanIdentity = identityInput.trim();
    if (!cleanIdentity || !password) {
      setLocalError('Please enter both Email/User ID and Password.');
      return;
    }

    try {
      // Automatically converts plain User IDs (e.g. 100001389287) to Firebase Auth email format
      const firebaseEmail = formatLoginIdentityToEmail(cleanIdentity);
      await login(firebaseEmail, password);
    } catch (err: any) {
      setLocalError(err.message || 'Firebase Authentication failed. Please check credentials.');
    }
  };

  const activeError = localError || error;

  return (
    <div className="min-h-screen w-full bg-[#fbf7ee] text-[#1a1208] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Glow Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-400/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />

      {/* Login Card */}
      <div className="w-full max-w-md rounded-2xl glass-panel border border-[#e6dcce] p-6 sm:p-8 shadow-xl bg-white/95 relative z-10">
        {/* Brand Logo & Title */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-600 shadow-md text-white font-black mb-3">
            <Zap className="w-7 h-7 sm:w-8 sm:h-8 fill-current" />
          </div>
          <h1 className="text-xl sm:text-2xl font-heading font-extrabold text-[#1a1208] tracking-tight">
            ADMIN PORTAL <span className="text-orange-600">LOGIN</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Authorized Operations Identity Access Only</span>
          </p>
        </div>

        {/* Error Alert Banner */}
        {activeError && (
          <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center space-x-2 animate-shake">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{activeError}</span>
          </div>
        )}

        {/* ADMIN FIREBASE LOGIN FORM */}
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
              Email or User ID
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                autoComplete="off"
                name="admin_login_identity"
                value={identityInput}
                onChange={(e) => {
                  setIdentityInput(e.target.value);
                  if (activeError) setLocalError(null);
                }}
                placeholder="e.g. 100001389287 or admin@yourdomain.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
              Secure Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                autoComplete="current-password"
                name="admin_login_password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (activeError) setLocalError(null);
                }}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center space-x-2 shadow-lg shadow-orange-500/25 hover:opacity-90 transition-all duration-200 disabled:opacity-50 mt-2"
          >
            {loading ? (
              <span>Authenticating with Firebase...</span>
            ) : (
              <>
                <span>Enter Admin Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
