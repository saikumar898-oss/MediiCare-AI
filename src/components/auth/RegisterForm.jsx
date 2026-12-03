import React, { useState } from 'react';
import { 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowLeft, 
  ArrowRight,
  Loader2, 
  AlertCircle,
  Stethoscope,
  Building2,
  BadgeCheck,
  ShieldCheck,
  Check,
  Info
} from 'lucide-react';
import { authService } from '../../services/authService';
import AdminRegistrationForm from './AdminRegistrationForm';

export default function RegisterForm({ onSuccess, onNavigateLogin, onOpenDoctorRegistration }) {
  const [selectedType, setSelectedType] = useState(null); // null | 'patient' | 'doctor' | 'admin'
  const [regSuccessData, setRegSuccessData] = useState(null);

  // ----------------------------------------------------
  // PATIENT REGISTRATION FORM STATE
  // ----------------------------------------------------
  const [patientName, setPatientName] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPassword, setPatientPassword] = useState('');
  const [patientConfirmPassword, setPatientConfirmPassword] = useState('');
  const [showPatientPassword, setShowPatientPassword] = useState(false);
  const [showPatientConfirmPassword, setShowPatientConfirmPassword] = useState(false);
  const [patientAgreeTerms, setPatientAgreeTerms] = useState(false);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientGoogleLoading, setPatientGoogleLoading] = useState(false);
  const [patientError, setPatientError] = useState('');
  const [patientTouched, setPatientTouched] = useState({});
  const [patientFieldErrors, setPatientFieldErrors] = useState({});

  // ----------------------------------------------------
  // PATIENT VALIDATION
  // ----------------------------------------------------
  const validateEmail = (val) => {
    if (!val.trim()) return 'Email address is required.';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(val.trim())) return 'Please enter a valid email address.';
    return '';
  };

  const validateName = (val) => {
    if (!val.trim()) return 'Full name is required.';
    if (val.trim().length < 2) return 'Name must be at least 2 characters.';
    return '';
  };

  const validatePassword = (val) => {
    if (!val) return 'Password is required.';
    if (val.length < 6) return 'Password must be at least 6 characters.';
    return '';
  };

  const validateConfirmPassword = (val, pass) => {
    if (!val) return 'Please confirm your password.';
    if (val !== pass) return 'Passwords do not match.';
    return '';
  };

  const handlePatientBlur = (field) => {
    setPatientTouched(prev => ({ ...prev, [field]: true }));
    let err = '';
    if (field === 'name') err = validateName(patientName);
    if (field === 'email') err = validateEmail(patientEmail);
    if (field === 'password') err = validatePassword(patientPassword);
    if (field === 'confirmPassword') err = validateConfirmPassword(patientConfirmPassword, patientPassword);
    setPatientFieldErrors(prev => ({ ...prev, [field]: err }));
  };

  const handlePatientRegister = async (e) => {
    e.preventDefault();

    const nameErr = validateName(patientName);
    const emailErr = validateEmail(patientEmail);
    const passErr = validatePassword(patientPassword);
    const confErr = validateConfirmPassword(patientConfirmPassword, patientPassword);
    const termsErr = !patientAgreeTerms ? 'You must accept the Terms of Service and Privacy Policy.' : '';

    setPatientTouched({
      name: true,
      email: true,
      password: true,
      confirmPassword: true,
      terms: true
    });

    setPatientFieldErrors({
      name: nameErr,
      email: emailErr,
      password: passErr,
      confirmPassword: confErr,
      terms: termsErr
    });

    if (nameErr || emailErr || passErr || confErr || termsErr) {
      return;
    }

    try {
      setPatientLoading(true);
      setPatientError('');

      const res = await authService.registerPatient({
        name: patientName.trim(),
        email: patientEmail.trim(),
        password: patientPassword
      });

      setRegSuccessData({
        user: res.user,
        role: 'patient',
        medicalId: res.user.medicalId,
        title: 'Account Created Successfully',
        subtitle: `Your permanent Patient ID has been allocated: ${res.user.medicalId}.`
      });

      setTimeout(() => {
        onSuccess(res.user);
      }, 950);
    } catch (err) {
      setPatientError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setPatientLoading(false);
    }
  };

  const handlePatientGoogleSignUp = async () => {
    if (patientLoading || patientGoogleLoading) return;
    try {
      setPatientGoogleLoading(true);
      setPatientError('');

      const res = await authService.loginWithGoogle();
      if (res?.redirecting) {
        return;
      }
      
      setRegSuccessData({
        user: res.user,
        role: 'patient',
        medicalId: res.user.medicalId,
        title: 'Google Account Connected',
        subtitle: `Signed in as ${res.user.name}. Assigned Patient ID: ${res.user.medicalId}`
      });

      setTimeout(() => {
        onSuccess(res.user);
      }, 800);
    } catch (err) {
      setPatientError(err.message || 'Google sign-up failed.');
    } finally {
      setPatientGoogleLoading(false);
    }
  };

  // ====================================================
  // SUCCESS CONFIRMATION VIEW
  // ====================================================
  if (regSuccessData) {
    return (
      <div className="w-full text-center space-y-4 py-4 animate-auth-in">
        <div className="w-14 h-14 rounded-2xl bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center mx-auto text-[#5EEAD4] shadow-lg shadow-teal-950/50">
          <BadgeCheck className="w-8 h-8 text-[#22D3EE]" />
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {regSuccessData.title}
          </h2>
          <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
            {regSuccessData.subtitle}
          </p>
        </div>

        {regSuccessData.medicalId && (
          <div className="p-4 rounded-xl bg-[#071725] border border-[#1B354A] text-left space-y-1.5 shadow-inner">
            <span className="text-[10px] font-semibold text-[#22D3EE] uppercase tracking-wider font-mono">
              Assigned Medical ID
            </span>
            <div className="text-base font-mono font-bold text-white flex items-center justify-between">
              <span>{regSuccessData.medicalId}</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded bg-[#0D9488]/20 text-[#5EEAD4] font-sans font-medium">
                {regSuccessData.role.toUpperCase()}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-xs text-[#94A3B8] pt-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#22D3EE]" />
          <span>Redirecting to your workspace...</span>
        </div>
      </div>
    );
  }

  // ====================================================
  // VIEW 1: ROLE SELECTION CARDS
  // ====================================================
  if (selectedType === null) {
    return (
      <div className="w-full animate-auth-in">
        {/* Header */}
        <div className="mb-6 space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
            Create an account
          </h1>
          <p className="text-[#94A3B8] text-xs sm:text-sm leading-relaxed">
            Choose how you want to use MediCare AI.
          </p>
        </div>

        {/* 3 Selectable Role Cards */}
        <div className="space-y-3" role="radiogroup" aria-label="Account types">
          {/* Option 1: Patient */}
          <button
            type="button"
            role="radio"
            aria-checked={false}
            tabIndex={0}
            onClick={() => setSelectedType('patient')}
            className="w-full text-left p-4 rounded-xl bg-[#071725] hover:bg-[#071725]/90 border border-[#1B354A] hover:border-[#22D3EE]/50 focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 transition-all duration-200 group cursor-pointer shadow-sm active:scale-[0.99]"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center shrink-0 text-[#5EEAD4] group-hover:bg-[#0D9488] group-hover:text-white transition-colors shadow-sm">
                <User className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-[#FFFFFF] group-hover:text-[#22D3EE] transition-colors">
                  Patient
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                  Create an account to access patient features.
                </p>
              </div>
            </div>
          </button>

          {/* Option 2: Medical Doctor */}
          <button
            type="button"
            role="radio"
            aria-checked={false}
            tabIndex={0}
            onClick={() => {
              if (onOpenDoctorRegistration) {
                onOpenDoctorRegistration();
              } else {
                setSelectedType('doctor');
              }
            }}
            className="w-full text-left p-4 rounded-xl bg-[#071725] hover:bg-[#071725]/90 border border-[#1B354A] hover:border-[#22D3EE]/50 focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 transition-all duration-200 group cursor-pointer shadow-sm active:scale-[0.99]"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center shrink-0 text-[#5EEAD4] group-hover:bg-[#0D9488] group-hover:text-white transition-colors shadow-sm">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-[#FFFFFF] group-hover:text-[#22D3EE] transition-colors">
                  Medical Doctor
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                  Apply for access and submit credentials for verification.
                </p>
              </div>
            </div>
          </button>

          {/* Option 3: Hospital Administrator */}
          <button
            type="button"
            role="radio"
            aria-checked={false}
            tabIndex={0}
            onClick={() => setSelectedType('admin')}
            className="w-full text-left p-4 rounded-xl bg-[#071725] hover:bg-[#071725]/90 border border-[#1B354A] hover:border-[#22D3EE]/50 focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 transition-all duration-200 group cursor-pointer shadow-sm active:scale-[0.99]"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center shrink-0 text-[#5EEAD4] group-hover:bg-[#0D9488] group-hover:text-white transition-colors shadow-sm">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-[#FFFFFF] group-hover:text-[#22D3EE] transition-colors">
                  Hospital Administrator
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                  Invitation-only access.
                </p>
              </div>
            </div>
          </button>
        </div>

        {/* Already registered link */}
        <div className="mt-6 pt-4 border-t border-[#1B354A] text-center text-xs text-[#94A3B8]">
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

  // ====================================================
  // VIEW 2: PATIENT REGISTRATION FORM
  // ====================================================
  if (selectedType === 'patient') {
    return (
      <div className="w-full animate-auth-in">
        {/* Header */}
        <div className="mb-5 space-y-1">
          <button
            type="button"
            onClick={() => setSelectedType(null)}
            className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#22D3EE] transition-colors mb-2 cursor-pointer font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to role selection</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
            Patient Registration
          </h1>
          <p className="text-[#94A3B8] text-xs sm:text-sm leading-relaxed">
            Fill in your information to set up your patient portal.
          </p>
        </div>

        {/* Accessible Error Alert */}
        {patientError && (
          <div 
            role="alert"
            aria-live="assertive"
            className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs font-medium animate-field-in"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="leading-snug">{patientError}</div>
          </div>
        )}

        <form onSubmit={handlePatientRegister} className="space-y-3.5" noValidate>
          {/* Full Name */}
          <div className="animate-field-in">
            <label htmlFor="reg-name" className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">
              Full name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
                <User className="w-4 h-4" />
              </div>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={patientName}
                onChange={(e) => {
                  setPatientName(e.target.value);
                  if (patientTouched.name) {
                    setPatientFieldErrors(prev => ({ ...prev, name: validateName(e.target.value) }));
                  }
                }}
                onBlur={() => handlePatientBlur('name')}
                placeholder="Jane Doe"
                className={`w-full h-11 bg-[#071725] border rounded-xl pl-10 pr-4 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                  patientFieldErrors.name 
                    ? 'border-rose-500/60 focus:ring-rose-500/30' 
                    : 'border-[#1B354A] focus:border-[#22D3EE] focus:ring-[#22D3EE]/20'
                }`}
              />
            </div>
            {patientTouched.name && patientFieldErrors.name && (
              <p className="text-[11px] text-rose-400 mt-1 pl-1 font-medium animate-field-in">{patientFieldErrors.name}</p>
            )}
          </div>

          {/* Email */}
          <div className="animate-field-in" style={{ animationDelay: '40ms' }}>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">
              Email address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
                <Mail className="w-4 h-4" />
              </div>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={patientEmail}
                onChange={(e) => {
                  setPatientEmail(e.target.value);
                  if (patientTouched.email) {
                    setPatientFieldErrors(prev => ({ ...prev, email: validateEmail(e.target.value) }));
                  }
                }}
                onBlur={() => handlePatientBlur('email')}
                placeholder="name@example.com"
                className={`w-full h-11 bg-[#071725] border rounded-xl pl-10 pr-4 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                  patientFieldErrors.email 
                    ? 'border-rose-500/60 focus:ring-rose-500/30' 
                    : 'border-[#1B354A] focus:border-[#22D3EE] focus:ring-[#22D3EE]/20'
                }`}
              />
            </div>
            {patientTouched.email && patientFieldErrors.email && (
              <p className="text-[11px] text-rose-400 mt-1 pl-1 font-medium animate-field-in">{patientFieldErrors.email}</p>
            )}
          </div>

          {/* Password & Confirm Password (Side by side on sm+, stacked on mobile) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-field-in" style={{ animationDelay: '80ms' }}>
            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#94A3B8]">
                  <Lock className="w-3.5 h-3.5" />
                </div>
                <input
                  id="reg-password"
                  type={showPatientPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={patientPassword}
                  onChange={(e) => {
                    setPatientPassword(e.target.value);
                    if (patientTouched.password) {
                      setPatientFieldErrors(prev => ({ ...prev, password: validatePassword(e.target.value) }));
                    }
                  }}
                  onBlur={() => handlePatientBlur('password')}
                  placeholder="Min. 6 characters"
                  className={`w-full h-11 bg-[#071725] border rounded-xl pl-9 pr-9 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                    patientFieldErrors.password 
                      ? 'border-rose-500/60 focus:ring-rose-500/30' 
                      : 'border-[#1B354A] focus:border-[#22D3EE] focus:ring-[#22D3EE]/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPatientPassword(!showPatientPassword)}
                  aria-label={showPatientPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPatientPassword}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
                >
                  {showPatientPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              {patientTouched.password && patientFieldErrors.password && (
                <p className="text-[10px] text-rose-400 mt-1 font-medium animate-field-in">{patientFieldErrors.password}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-confirm-password" className="block text-xs font-semibold text-[#FFFFFF] mb-1.5">
                Confirm password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#94A3B8]">
                  <Lock className="w-3.5 h-3.5" />
                </div>
                <input
                  id="reg-confirm-password"
                  type={showPatientConfirmPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={patientConfirmPassword}
                  onChange={(e) => {
                    setPatientConfirmPassword(e.target.value);
                    if (patientTouched.confirmPassword) {
                      setPatientFieldErrors(prev => ({ ...prev, confirmPassword: validateConfirmPassword(e.target.value, patientPassword) }));
                    }
                  }}
                  onBlur={() => handlePatientBlur('confirmPassword')}
                  placeholder="Repeat password"
                  className={`w-full h-11 bg-[#071725] border rounded-xl pl-9 pr-9 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                    patientFieldErrors.confirmPassword 
                      ? 'border-rose-500/60 focus:ring-rose-500/30' 
                      : 'border-[#1B354A] focus:border-[#22D3EE] focus:ring-[#22D3EE]/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPatientConfirmPassword(!showPatientConfirmPassword)}
                  aria-label={showPatientConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  aria-pressed={showPatientConfirmPassword}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
                >
                  {showPatientConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              {patientTouched.confirmPassword && patientFieldErrors.confirmPassword && (
                <p className="text-[10px] text-rose-400 mt-1 font-medium animate-field-in">{patientFieldErrors.confirmPassword}</p>
              )}
            </div>
          </div>

          {/* Password Requirements Guidance */}
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] px-1">
            <Info className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
            <span>Use at least 6 characters with letters & numbers.</span>
          </div>

          {/* Terms Checkbox */}
          <div className="pt-1 animate-field-in" style={{ animationDelay: '120ms' }}>
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={patientAgreeTerms}
                onChange={(e) => {
                  setPatientAgreeTerms(e.target.checked);
                  setPatientFieldErrors(prev => ({ ...prev, terms: '' }));
                }}
                className="w-4 h-4 mt-0.5 rounded border-[#1B354A] bg-[#071725] text-[#0D9488] focus:ring-[#22D3EE]/20 cursor-pointer accent-[#0D9488]"
              />
              <span className="text-xs text-[#94A3B8] leading-snug">
                I agree to the <span className="text-[#22D3EE] hover:underline">Terms of Service</span> and <span className="text-[#22D3EE] hover:underline">Privacy Policy</span>.
              </span>
            </label>
            {patientTouched.terms && patientFieldErrors.terms && (
              <p className="text-[11px] text-rose-400 mt-1 font-medium animate-field-in">{patientFieldErrors.terms}</p>
            )}
          </div>

          {/* Full-width Create Account Button */}
          <div className="pt-1 animate-field-in" style={{ animationDelay: '160ms' }}>
            <button
              type="submit"
              disabled={patientLoading || patientGoogleLoading}
              className="w-full h-11 sm:h-12 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] shadow-lg shadow-cyan-950/40 hover:shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer active:scale-[0.99]"
            >
              {patientLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                  <span>Creating Patient Account...</span>
                </>
              ) : (
                <>
                  <span>Create Patient Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Subtle Divider */}
        <div className="relative flex items-center my-4">
          <div className="border-t border-[#1B354A] flex-1" />
          <span className="px-3 text-xs text-[#94A3B8]">or</span>
          <div className="border-t border-[#1B354A] flex-1" />
        </div>

        {/* Google Sign-Up */}
        <button
          type="button"
          onClick={handlePatientGoogleSignUp}
          disabled={patientLoading || patientGoogleLoading}
          className="w-full h-11 rounded-xl font-medium text-xs sm:text-sm text-[#FFFFFF] bg-[#071725] hover:bg-[#071725]/80 border border-[#1B354A] hover:border-[#22D3EE]/40 transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer shadow-sm active:scale-[0.99]"
        >
          {patientGoogleLoading ? (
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

        {/* Back to sign in */}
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

  // ====================================================
  // VIEW 3: HOSPITAL ADMINISTRATOR TOKEN FORM
  // ====================================================
  if (selectedType === 'admin') {
    return (
      <div className="w-full animate-auth-in">
        <AdminRegistrationForm
          onSuccess={onSuccess}
          onBackToSelection={() => setSelectedType(null)}
          onNavigateLogin={onNavigateLogin}
        />
      </div>
    );
  }

  return null;
}
