import { useState } from 'react';
import { Lock, Phone, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { BorrowerPortalData, StaffUser } from '../types';

interface LoginViewProps {
  initialPortal?: 'admin' | 'worker' | 'borrower';
  onStaffLogin: (user: StaffUser) => void;
  onBorrowerLogin: (data: BorrowerPortalData) => void;
}

export function LoginView({ initialPortal, onStaffLogin, onBorrowerLogin }: LoginViewProps) {
  const [mode, setMode] = useState<'staff' | 'borrower'>(
    initialPortal === 'borrower' ? 'borrower' : 'staff'
  );
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'staff') {
        const user = await api.staffLogin(userId, password);
        onStaffLogin(user);
      } else {
        const data = await api.borrowerLogin(phone);
        onBorrowerLogin(data);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="text-lg font-semibold text-slate-900">LoanFlow</span>
          </div>
          {initialPortal && (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize">
              {initialPortal}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('staff');
              setError('');
            }}
            className={`py-2 text-sm font-medium rounded-lg transition-colors ${
              mode === 'staff'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lender / Staff
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('borrower');
              setError('');
            }}
            className={`py-2 text-sm font-medium rounded-lg transition-colors ${
              mode === 'borrower'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Borrower
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'staff' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  User ID
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="Enter user ID"
                    className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('staff');
              setUserId('admin');
              setPassword('admin123');
              setError('');
            }}
            className="h-9 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Admin
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('staff');
              setUserId('worker1');
              setPassword('worker123');
              setError('');
            }}
            className="h-9 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Worker
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('borrower');
              setPhone('9811122233');
              setError('');
            }}
            className="h-9 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Customer
          </button>
        </div>
      </div>
    </div>
  );
}
