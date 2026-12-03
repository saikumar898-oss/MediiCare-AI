import React, { useState } from 'react';
import { 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  Loader2, 
  AlertCircle, 
  CheckCircle2,
  Stethoscope,
  User,
  ArrowLeft
} from 'lucide-react';
import { authService } from '../../services/authService';

export default function LoginForm({ 
  onSuccess, 
  onNavigateRegister, 
  onOpenForgotPassword,
  onOpenDoctorRegistration,
  onNavigateHome,
  initialClinicianMode = false
}) {
  const [isClinicianMode, setIsClinicianMode] = useState(initialClinicianMode);
  const [email, setEmail] = useState(() => {
    return localStorage.getItem('medicare_remember_email') || '';
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    return localStorage.getItem('medicare_remember_pref') === 'true';
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });

  const validateEmail = (val) => {
    if (!val.trim()) {
      return isClinicianMode ? 'Professional email or Doctor ID is required.' : 'Email address or Medical ID is required.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const isMedicalId = /^(PAT|DOC|ADM|MED)-/i.test(val.trim());
    if (!emailRegex.test(val.trim()) && !isMedicalId) {
      return isClinicianMode 
        ? 'Please enter a valid professional email or Doctor ID (e.g. DOC-2026-000001).'
        : 'Please enter a valid email or Medical ID (e.g. PAT-2026-000001).';
    }
    return '';
  };

  const validatePassword = (val) => {
    if (!val) return 'Password is required.';
    if (val.length < 6) return 'Password must be at least 6 characters.';
    return '';
  };

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setEmail(val);
    if (error) setError('');
    if (touched.email) {
      setFieldErrors(prev => ({ ...prev, email: validateEmail(val) }));
    }
  };

  const handlePasswordChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    if (error) setError('');
    if (touched.password) {
      setFieldErrors(prev => ({ ...prev, password: validatePassword(val) }));
    }
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    if (field === 'email') {
      setFieldErrors(prev => ({ ...prev, email: validateEmail(email) }));
    }
    if (field === 'password') {
      setFieldErrors(prev => ({ ...prev, password: validatePassword(password) }));
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading || googleLoading) return;

    const emailErr = validateEmail(email);
    const passErr = validatePassword(password);

    setTouched({ email: true, password: true });
    setFieldErrors({ email: emailErr, password: passErr });

    if (emailErr || passErr) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');

      if (rememberMe) {
        localStorage.setItem('medicare_remember_email', email.trim());
        localStorage.setItem('medicare_remember_pref', 'true');
      } else {
        localStorage.removeItem('medicare_remember_email');
        localStorage.setItem('medicare_remember_pref', 'false');
      }

      const res = await authService.login(email.trim(), password);
      const roleTitle = res.user.role === 'hospital_admin' ? 'Administrator' : res.user.role === 'doctor' ? 'Doctor' : 'Patient';
      setSuccessMsg(`Signed in successfully as ${roleTitle}.`);
      
      setTimeout(() => {
        onSuccess(res.user);
      }, 350);
    } catch (err) {
      setError(err.message || 'Invalid credentials. Please check your email/ID and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;
    try {
      setGoogleLoading(true);
      setError('');
      setSuccessMsg('');

      const res = await authService.loginWithGoogle();
      if (res?.redirecting) {
        setSuccessMsg('Redirecting to Google Sign-In...');
        return;
      }
      setSuccessMsg(`Signed in with Google as ${res.user.name}.`);

      setTimeout(() => {
        onSuccess(res.user);
      }, 350);
    } catch (err) {
      setError(err.message || 'Google sign-in failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="w-full animate-auth-in">
      
      {/* Header */}
      <div className="mb-6 space-y-1 text-left">
        {isClinicianMode ? (
          <>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0D9488]/15 border border-[#0D9488]/30 text-[10px] font-mono font-medium text-[#5EEAD4] mb-1">
              <Stethoscope className="w-3 h-3 text-[#22D3EE]" />
              <span>CLINICAL WORKSTATION</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
              Clinician Sign In
            </h1>
            <p className="text-[#94A3B8] text-xs sm:text-sm leading-relaxed">
              Access your clinical workspace.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
              Welcome back
            </h1>
            <p className="text-[#94A3B8] text-xs sm:text-sm leading-relaxed">
              Sign in to your account.
            </p>
          </>
        )}
      </div>

      {/* Accessible Error Alert */}
      {error && (
        <div 
          role="alert"
          aria-live="assertive"
          className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs font-medium animate-field-in"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <div className="leading-snug">{error}</div>
        </div>
      )}

      {/* Success Alert */}
      {successMsg && (
        <div 
          role="status"
          aria-live="polite"
          className="mb-5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-emerald-300 text-xs font-medium animate-field-in"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleLogin} className="space-y-4" noValidate>
        {/* Email Field */}
        <div>
          <label 
            htmlFor="login-email"
            className="block text-xs font-semibold text-[#FFFFFF] mb-1.5"
          >
            {isClinicianMode ? 'Professional email or Doctor ID' : 'Email address or Medical ID'}
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
              {isClinicianMode ? <Stethoscope className="w-4 h-4 text-[#22D3EE]" /> : <Mail className="w-4 h-4" />}
            </div>
            <input
              id="login-email"
              type="text"
              required
              autoComplete="username"
              value={email}
              onChange={handleEmailChange}
              onBlur={() => handleBlur('email')}
              placeholder={isClinicianMode ? "doctor@hospital.org or DOC-2026-000001" : "name@example.com or PAT-2026-000001"}
              className={`w-full h-11 sm:h-12 bg-[#071725] border rounded-xl pl-10 pr-4 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                fieldErrors.email 
                  ? 'border-rose-500/60 focus:ring-rose-500/30' 
                  : 'border-[#1B354A] focus:border-[#22D3EE] focus:ring-[#22D3EE]/20'
              }`}
            />
          </div>
          {touched.email && fieldErrors.email && (
            <p className="text-[11px] text-rose-400 mt-1 pl-1 font-medium">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Password Field */}
        <div>
          <label 
            htmlFor="login-password"
            className="block text-xs font-semibold text-[#FFFFFF] mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={handlePasswordChange}
              onBlur={() => handleBlur('password')}
              placeholder="Enter your password"
              className={`w-full h-11 sm:h-12 bg-[#071725] border rounded-xl pl-10 pr-11 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                fieldErrors.password 
                  ? 'border-rose-500/60 focus:ring-rose-500/30' 
                  : 'border-[#1B354A] focus:border-[#22D3EE] focus:ring-[#22D3EE]/20'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#94A3B8] hover:text-[#22D3EE] transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {touched.password && fieldErrors.password && (
            <p className="text-[11px] text-rose-400 mt-1 pl-1 font-medium">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {/* Remember Me & Forgot Password */}
        <div className="flex items-center justify-between pt-0.5 text-xs">
          <label className="flex items-center gap-2 cursor-pointer select-none group">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-[#1B354A] bg-[#071725] text-[#0D9488] focus:ring-[#22D3EE]/20 cursor-pointer accent-[#0D9488]"
            />
            <span className="text-[#94A3B8] group-hover:text-white transition-colors">Remember me</span>
          </label>

          <button
            type="button"
            onClick={onOpenForgotPassword}
            className="text-xs text-[#22D3EE] hover:text-[#5EEAD4] hover:underline font-medium transition-colors cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        {/* Full-width Sign In Primary Button */}
        <div className="pt-1">
          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full h-11 sm:h-12 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/50 focus:outline-none shadow-lg shadow-cyan-950/40 hover:shadow-cyan-500/25 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer active:scale-[0.99]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <span>{isClinicianMode ? 'Sign In to Clinical Workspace' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Google Sign-in on standard patient sign-in view */}
      {!isClinicianMode && (
        <>
          <div className="relative flex items-center my-4.5">
            <div className="border-t border-[#1B354A] flex-1" />
            <span className="px-3 text-xs text-[#94A3B8] font-medium">or</span>
            <div className="border-t border-[#1B354A] flex-1" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || googleLoading}
            className="w-full h-11 sm:h-12 rounded-xl font-medium text-xs sm:text-sm text-[#FFFFFF] bg-[#071725] hover:bg-[#071725]/80 border border-[#1B354A] hover:border-[#22D3EE]/40 transition-all flex items-center justify-center gap-3 disabled:opacity-50 cursor-pointer shadow-sm active:scale-[0.99]"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#22D3EE]" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            )}
            <span>Continue with Google</span>
          </button>
        </>
      )}

      {/* Mode Toggle & Registration Links */}
      <div className="mt-5 pt-4 border-t border-[#1B354A] text-center text-xs text-[#94A3B8] space-y-2.5">
        {isClinicianMode ? (
          <>
            <div>
              <span>Need to submit medical credentials? </span>
              <button
                type="button"
                onClick={onOpenDoctorRegistration}
                className="text-[#22D3EE] hover:text-[#5EEAD4] font-semibold hover:underline cursor-pointer ml-1"
              >
                Register as Medical Doctor
              </button>
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  setIsClinicianMode(false);
                  setError('');
                }}
                className="inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span>Switch to Patient Sign In</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <span>New to MediCare AI? </span>
              <button
                type="button"
                onClick={onNavigateRegister}
                className="text-[#22D3EE] hover:text-[#5EEAD4] font-semibold hover:underline transition-colors ml-1 cursor-pointer"
              >
                Create an account
              </button>
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  setIsClinicianMode(true);
                  setError('');
                }}
                className="inline-flex items-center gap-1.5 text-[11px] text-[#5EEAD4] hover:text-[#22D3EE] font-medium hover:underline cursor-pointer transition-colors"
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span>Medical Practitioner? Clinician Sign In</span>
              </button>
            </div>
          </>
        )}
      </div>

    </div>
  );
}
