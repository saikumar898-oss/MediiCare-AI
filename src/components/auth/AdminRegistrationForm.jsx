import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  KeyRound, 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowLeft, 
  ArrowRight,
  CheckCircle2, 
  Loader2, 
  AlertCircle,
  ShieldCheck,
  Info,
  Sparkles
} from 'lucide-react';
import { authService } from '../../services/authService';
import { firestoreService } from '../../services/firestoreService';

export default function AdminRegistrationForm({ onSuccess, onBackToSelection, onNavigateLogin }) {
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreePolicy, setAgreePolicy] = useState(false);

  const [isBootstrapAvailable, setIsBootstrapAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    firestoreService.isInitialAdminBootstrapAvailable()
      .then(available => setIsBootstrapAvailable(available))
      .catch(err => console.warn('[AdminRegistrationForm] Bootstrap check notice:', err));
  }, []);

  const handleAdminRegister = async (e) => {
    e.preventDefault();
    if (!isBootstrapAvailable && !token.trim()) {
      setError('Please enter your administrator invitation token.');
      return;
    }
    if (!name.trim()) {
      setError('Full legal name is required.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid official institutional email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreePolicy) {
      setError('You must accept the Hospital Security and Governance Policy.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');

      let res;
      if (isBootstrapAvailable && !token.trim()) {
        res = await authService.registerInitialBootstrapAdmin({
          name: name.trim(),
          email: email.trim(),
          password
        });
      } else {
        res = await authService.registerAdminWithInvitation({
          token: token.trim(),
          name: name.trim(),
          email: email.trim(),
          password
        });
      }

      setSuccessMsg(`Administrator account provisioned! Assigned ID: ${res.user.medicalId || res.user.assignedId}`);
      setTimeout(() => {
        onSuccess(res.user);
      }, 700);
    } catch (err) {
      setError(err.message || 'Failed to complete administrator registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full space-y-4 animate-auth-in">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={onBackToSelection}
          className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#22D3EE] transition-colors cursor-pointer font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to role selection</span>
        </button>
      </div>

      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#FFFFFF] tracking-tight">
          {isBootstrapAvailable ? 'Initial Administrator Setup' : 'Redeem Admin Invitation'}
        </h2>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          {isBootstrapAvailable 
            ? 'Initialize the primary Hospital Director account for this deployment.'
            : 'Enter the single-use invitation token provided by your hospital director.'}
        </p>
      </div>

      {/* Bootstrap Information Banner */}
      {isBootstrapAvailable && (
        <div className="p-3.5 rounded-xl bg-violet-950/60 border border-violet-500/40 text-xs text-violet-200 space-y-1 animate-field-in shadow-inner">
          <div className="flex items-center gap-1.5 font-bold text-violet-300">
            <Sparkles className="w-4 h-4 text-[#22D3EE]" />
            <span>Root System Director Provisioning</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Zero administrators are registered in the database. You are creating the initial system director account. Once created, all subsequent administrators will strictly require an invitation token issued from this account.
          </p>
        </div>
      )}

      {/* Accessible Error Alert */}
      {error && (
        <div 
          role="alert" 
          aria-live="assertive" 
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 font-medium animate-field-in"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span className="leading-snug">{error}</span>
        </div>
      )}

      {/* Success Alert */}
      {successMsg && (
        <div 
          role="status" 
          aria-live="polite" 
          className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 font-medium animate-field-in"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleAdminRegister} className="space-y-3.5" noValidate>
        {/* Invitation Token (only required when not in bootstrap setup mode) */}
        {!isBootstrapAvailable ? (
          <div className="animate-field-in">
            <label className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">
              Invitation token *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
                <KeyRound className="w-4 h-4 text-[#22D3EE]" />
              </div>
              <input
                type="text"
                required
                autoComplete="one-time-code"
                value={token}
                onChange={(e) => setToken(e.target.value.toUpperCase())}
                placeholder="INV-XXXXXX-XXXXXX"
                className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-3.5 text-xs uppercase font-mono tracking-wider text-white placeholder-slate-500 focus:outline-none transition-all"
              />
            </div>
          </div>
        ) : null}

        {/* Full Name */}
        <div className="animate-field-in" style={{ animationDelay: '40ms' }}>
          <label className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">
            Full legal name
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
              <User className="w-4 h-4" />
            </div>
            <input
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-3.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none transition-all"
            />
          </div>
        </div>

        {/* Email */}
        <div className="animate-field-in" style={{ animationDelay: '80ms' }}>
          <label className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">
            Official institutional email
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
              <Mail className="w-4 h-4" />
            </div>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@hospital.org"
              className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-3.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none transition-all"
            />
          </div>
        </div>

        {/* Password & Confirm */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-field-in" style={{ animationDelay: '120ms' }}>
          <div>
            <label className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">Password</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#94A3B8]">
                <Lock className="w-3.5 h-3.5" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 chars"
                className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-9 pr-9 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">Confirm password</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#94A3B8]">
                <Lock className="w-3.5 h-3.5" />
              </div>
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-9 pr-9 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Governance Policy Check */}
        <div className="pt-1 animate-field-in" style={{ animationDelay: '150ms' }}>
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreePolicy}
              onChange={(e) => setAgreePolicy(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-[#1B354A] bg-[#071725] text-[#0D9488] cursor-pointer accent-[#0D9488]"
            />
            <span className="text-xs text-[#94A3B8] leading-snug">
              I agree to the <span className="text-[#22D3EE] hover:underline">Hospital Security and Governance Policy</span>.
            </span>
          </label>
        </div>

        {/* Submit Button */}
        <div className="pt-1 animate-field-in" style={{ animationDelay: '180ms' }}>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 sm:h-12 rounded-xl bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-cyan-950/40 hover:shadow-cyan-500/25 cursor-pointer transition-all flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.99]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                <span>Verifying & Provisioning...</span>
              </>
            ) : (
              <>
                <span>Complete Administrator Setup</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-4 pt-3 border-t border-[#1B354A] text-center text-xs text-[#94A3B8]">
        <span>Already have an account? </span>
        <button
          type="button"
          onClick={onNavigateLogin}
          className="text-[#22D3EE] hover:text-[#5EEAD4] font-semibold hover:underline cursor-pointer"
        >
          Sign in
        </button>
      </div>
    </div>
  );
}
