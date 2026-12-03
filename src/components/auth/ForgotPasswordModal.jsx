import React, { useState } from 'react';
import { Mail, KeyRound, CheckCircle2, AlertCircle, Loader2, X } from 'lucide-react';
import { authService } from '../../services/authService';

export default function ForgotPasswordModal({ isOpen, onClose }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      setError('Please provide your account email address.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await authService.sendPasswordReset(email);
      setStatusMsg(res.message);
    } catch (err) {
      setError(err.message || 'Unable to process reset request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#061321]/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md bg-[#0B1C2E] p-6 sm:p-7 rounded-2xl border border-[#1B354A] shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#94A9BC] hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center text-[#5EEAD4]">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Reset Password</h2>
            <p className="text-xs text-[#94A9BC]">Account password recovery for MediCare AI</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="leading-snug">{error}</div>
          </div>
        )}

        {statusMsg ? (
          <div className="py-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#0D9488]/20 text-[#5EEAD4] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-white">Reset Instructions Dispatched</h3>
            <p className="text-xs text-[#94A9BC] leading-relaxed">{statusMsg}</p>
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-[#071725] hover:bg-[#071725]/80 text-white text-xs font-semibold border border-[#1B354A] cursor-pointer transition-colors"
            >
              Done & Return to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#94A9BC] leading-relaxed">
              Enter the email address registered with your account. We will send you an authentication link to reset your password.
            </p>

            <div>
              <label className="block text-xs font-semibold text-[#F8FAFC] mb-1.5">
                Account email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A9BC]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-[#1B354A] bg-[#071725] hover:bg-[#071725]/80 text-[#94A9BC] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] text-slate-950 text-xs font-bold shadow-lg shadow-cyan-950/40 flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer transition-all"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin text-slate-950" /> : <span>Send Reset Link</span>}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
