import React, { useState } from 'react';
import { 
  Heart, 
  ShieldCheck, 
  User, 
  Activity, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft, 
  Save, 
  HelpCircle,
  Stethoscope,
  Phone,
  Pill,
  Sparkles,
  Loader2,
  Bookmark
} from 'lucide-react';
import { firestoreService } from '../../services/firestoreService';
import { authService } from '../../services/authService';

export default function HealthProfileOnboarding({ user, onComplete, onSkip }) {
  
  // Initialize current step: resume from saved partial step if incomplete
  const initialStep = user?.onboarding?.currentStep ? Math.min(Math.max(1, Number(user.onboarding.currentStep)), 3) : 1;
  const [step, setStep] = useState(initialStep);
  const [loading, setLoading] = useState(false);
  const [savingLater, setSavingLater] = useState(false);
  const [error, setError] = useState('');
  const [stepSavedNotice, setStepSavedNotice] = useState('');

  // Step 1: Personal Details (pre-populated from existing user profile)
  const [dob, setDob] = useState(user?.dob || '');
  const [age, setAge] = useState(user?.age !== undefined && user?.age !== null ? String(user.age) : '');
  const [gender, setGender] = useState(user?.gender || '');
  const [city, setCity] = useState(user?.city || '');

  // Step 2: Clinical Details (pre-populated from existing user profile)
  const [bloodGroup, setBloodGroup] = useState(user?.bloodGroup || '');
  const [allergies, setAllergies] = useState(
    Array.isArray(user?.allergies) 
      ? user.allergies.join(', ') 
      : (user?.allergies || '')
  );
  const [chronicConditions, setChronicConditions] = useState(
    Array.isArray(user?.chronicConditions) 
      ? user.chronicConditions.join(', ') 
      : (user?.chronicConditions || '')
  );
  const [medications, setMedications] = useState(
    Array.isArray(user?.medications) 
      ? user.medications.join(', ') 
      : (user?.medications || '')
  );
  const [surgeries, setSurgeries] = useState(
    Array.isArray(user?.surgeries) 
      ? user.surgeries.join(', ') 
      : (user?.surgeries || '')
  );
  const [familyHistory, setFamilyHistory] = useState(user?.familyHistory || '');

  // Step 3: Emergency Contact & Consent (pre-populated from existing user profile)
  const [emergencyName, setEmergencyName] = useState(user?.emergencyContact?.name || user?.emergencyName || '');
  const [emergencyPhone, setEmergencyPhone] = useState(user?.emergencyContact?.phone || user?.emergencyPhone || '');
  const [emergencyRelation, setEmergencyRelation] = useState(user?.emergencyContact?.relation || user?.emergencyRelation || '');
  const [dataConsent, setDataConsent] = useState(user?.dataConsent !== undefined ? Boolean(user.dataConsent) : true);

  // Field Validation Errors
  const [fieldErrors, setFieldErrors] = useState({});

  const validateStep1 = () => {
    const errs = {};
    const numAge = Number(age);
    if (!age || isNaN(numAge) || numAge < 1 || numAge > 120) {
      errs.age = "Please enter a valid age between 1 and 120.";
    }
    if (dob) {
      const dobDate = new Date(dob);
      const now = new Date();
      if (isNaN(dobDate.getTime()) || dobDate > now) {
        errs.dob = "Date of birth cannot be in the future.";
      } else if (!errs.age) {
        const calcAge = Math.floor((now - dobDate) / (365.25 * 24 * 60 * 60 * 1000));
        if (Math.abs(calcAge - numAge) > 2) {
          errs.age = "Entered age does not match the selected date of birth.";
        }
      }
    }
    if (!gender) {
      errs.gender = "Please select a biological sex / gender option.";
    }
    if (!city.trim() || city.trim().length < 2) {
      errs.city = "Please enter your residential city or region.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep3 = () => {
    const errs = {};
    if (!dataConsent) {
      errs.consent = 'You must acknowledge the clinical data consent declaration.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  /**
   * Helper to build the current aggregated profile payload
   */
  const buildCurrentPayload = (isComplete = false, nextStep = step) => {
    const uid = user?.id || user?.uid;
    const nowIso = new Date().toISOString();

    return {
      name: user?.name || '',
      email: user?.email || '',
      role: 'patient',
      medicalId: user?.medicalId || '',
      dob: dob || null,
      age: age ? Number(age) : null,
      gender: gender || 'prefer_not_to_say',
      city: city ? city.trim() : null,
      bloodGroup: bloodGroup || 'Unknown',
      allergies: allergies ? allergies.split(',').map(s => s.trim()).filter(Boolean) : [],
      chronicConditions: chronicConditions ? chronicConditions.split(',').map(s => s.trim()).filter(Boolean) : [],
      medications: medications ? medications.split(',').map(s => s.trim()).filter(Boolean) : [],
      surgeries: surgeries ? surgeries.split(',').map(s => s.trim()).filter(Boolean) : [],
      familyHistory: familyHistory ? familyHistory.trim() : null,
      emergencyContact: {
        name: emergencyName ? emergencyName.trim() : null,
        phone: emergencyPhone ? emergencyPhone.trim() : null,
        relation: emergencyRelation ? emergencyRelation.trim() : null
      },
      dataConsent: Boolean(dataConsent),
      profileStatus: isComplete ? 'completed' : 'partial',
      onboardingCompleted: isComplete,
      onboarding: {
        status: isComplete ? 'completed' : 'partial',
        currentStep: isComplete ? 3 : nextStep,
        ...(isComplete ? { completedAt: nowIso } : { lastSavedAt: nowIso })
      },
      updatedAt: nowIso
    };
  };

  /**
   * Step Navigation: Step 1 -> Step 2
   */
  const handleProceedFromStep1 = async () => {
    if (loading || savingLater) return;
    if (!validateStep1()) {
      setError("Please resolve the highlighted fields before proceeding.");
      return;
    }

    try {
      setLoading(true);
      setError('');
      setStepSavedNotice('');

      const uid = user?.id || user?.uid;
      if (!uid) {
        throw new Error("Your authentication session is not ready. Please sign in again.");
      }

      const step1Payload = {
        uid,
        id: uid,
        role: user?.role || 'patient',
        ...(user?.name ? { name: user.name } : {}),
        ...(user?.email ? { email: user.email } : {}),
        ...(user?.medicalId ? { medicalId: user.medicalId, assignedId: user.medicalId } : {}),
        dob: dob || null,
        age: age ? Number(age) : null,
        gender: gender || 'prefer_not_to_say',
        city: city.trim(),
        onboardingCompleted: false,
        onboarding: {
          status: 'partial',
          currentStep: 2,
          lastSavedAt: new Date().toISOString()
        }
      };

      await firestoreService.saveUserProfile(uid, step1Payload);
      setStepSavedNotice("Step 1 personal details saved.");
      setStep(2);
    } catch (err) {
      console.error('[Onboarding] Failed to persist Step 1:', err);
      setError(err.message || "Failed to save personal details to database. Your entered values have been kept.");
    } finally {
      setLoading(false);
    }
  };

  /**
   * Step Navigation: Step 2 -> Step 3
   */
  const handleProceedFromStep2 = async () => {
    try {
      setLoading(true);
      setError('');
      setStepSavedNotice('');

      const uid = user?.id || user?.uid;
      const step2Payload = {
        bloodGroup: bloodGroup || 'Unknown',
        allergies: allergies ? allergies.split(',').map(s => s.trim()).filter(Boolean) : [],
        chronicConditions: chronicConditions ? chronicConditions.split(',').map(s => s.trim()).filter(Boolean) : [],
        medications: medications ? medications.split(',').map(s => s.trim()).filter(Boolean) : [],
        surgeries: surgeries ? surgeries.split(',').map(s => s.trim()).filter(Boolean) : [],
        familyHistory: familyHistory ? familyHistory.trim() : null,
        onboarding: {
          status: 'partial',
          currentStep: 3,
          lastSavedAt: new Date().toISOString()
        }
      };

      await firestoreService.saveUserProfile(uid, step2Payload);
      setStepSavedNotice('Step 2 medical details saved.');
      setStep(3);
    } catch (err) {
      console.error('[Onboarding] Failed to persist Step 2:', err);
      setError(err.message || 'Failed to save medical details to database. Your entered values have been kept.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Final Completion: Step 3 Finish
   */
  const handleFinalComplete = async () => {
    if (!validateStep3()) {
      setError('Please acknowledge data consent to finalize clinical onboarding.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const uid = user?.id || user?.uid;
      const fullCompletedPayload = buildCurrentPayload(true, 3);

      await firestoreService.saveUserProfile(uid, fullCompletedPayload);
      
      const updatedUser = {
        ...user,
        ...fullCompletedPayload,
        onboardingCompleted: true
      };

      // Synchronize in session cache
      localStorage.setItem('medicare_current_user_session', JSON.stringify(updatedUser));

      if (onComplete) {
        onComplete(updatedUser);
      }
    } catch (err) {
      console.error('[Onboarding] Failed to finalize profile:', err);
      setError(err.message || 'Failed to complete clinical onboarding. Your inputs are preserved.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Save & Complete Later (Soft skip)
   * Saves whatever has been filled to Firestore with onboarding.status: 'partial'.
   * Does NOT mark onboarding as completed in database.
   */
  const handleSaveAndCompleteLater = async () => {
    try {
      setSavingLater(true);
      setError('');

      const uid = user?.id || user?.uid;
      const partialPayload = buildCurrentPayload(false, step);

      await firestoreService.saveUserProfile(uid, partialPayload);

      // Session user with temporary onboarding access so user can explore dashboard immediately
      const sessionUser = {
        ...user,
        ...partialPayload,
        onboardingCompleted: true
      };

      localStorage.setItem('medicare_current_user_session', JSON.stringify(sessionUser));

      if (onSkip) {
        onSkip(sessionUser);
      }
    } catch (err) {
      console.error('[Onboarding] Failed to save progress for later:', err);
      setError(err.message || 'Could not save your progress. Please check your network.');
    } finally {
      setSavingLater(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020817] text-slate-100 flex flex-col justify-between p-4 sm:p-6 lg:p-8 selection:bg-cyan-500 selection:text-slate-950 relative">
      {/* Top Header */}
      <header className="max-w-3xl mx-auto w-full flex items-center justify-between pb-6 border-b border-white/10 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-teal-400 p-[1px] shadow-sm">
            <div className="w-full h-full bg-[#020817] rounded-[10px] flex items-center justify-center">
              <Heart className="w-5 h-5 text-cyan-400 fill-cyan-400/20" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-wider text-white uppercase font-mono">MediCare AI</span>
              {user?.medicalId && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 font-mono">
                  {user.medicalId}
                </span>
              )}
            </div>
            <span className="text-[10px] text-cyan-400 block font-medium">Patient Clinical Onboarding</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSaveAndCompleteLater}
            disabled={savingLater || loading}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingLater ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
            ) : (
              <Bookmark className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span>Save & Finish Later</span>
          </button>
        </div>
      </header>

      {/* Main Wizard Card */}
      <main className="max-w-2xl mx-auto w-full my-auto py-6 relative z-10">
        <div className="bg-[#0c1a30]/90 border border-cyan-500/20 rounded-3xl p-6 sm:p-10 shadow-2xl shadow-navy-950/80 backdrop-blur-xl space-y-6">
          
          {/* Header Title */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {step === 1 && 'Personal Information'}
                  {step === 2 && 'Clinical & Medical Background'}
                  {step === 3 && 'Emergency Contact & Consent'}
                  {' '}(Step {step} of 3)
                </span>
              </div>
              <span className="text-xs text-slate-400 font-mono font-medium">
                {step === 1 && '33%'}
                {step === 2 && '66%'}
                {step === 3 && '100%'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {step === 1 && 'Welcome to MediCare AI'}
              {step === 2 && 'Medical & Health Background'}
              {step === 3 && 'Emergency & Security Consent'}
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-1 leading-relaxed">
              {step === 1 && 'Please provide your basic personal details to personalize clinical recommendations.'}
              {step === 2 && 'Enter medical history, allergies, and current medications for accurate AI diagnosis.'}
              {step === 3 && 'Provide emergency contact details and confirm your data protection consent.'}
            </p>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-gradient-to-r from-cyan-400 to-teal-400 h-full transition-all duration-300 rounded-full"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>

          {/* Notifications */}
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs font-medium animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <div className="leading-snug">{error}</div>
            </div>
          )}

          {stepSavedNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-emerald-300 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{stepSavedNotice}</span>
            </div>
          )}

          {/* STEP 1: PERSONAL DETAILS */}
          {step === 1 && (
            <div className="space-y-4 animate-fade-in text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Age (Years) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    required
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value);
                      if (fieldErrors.age) setFieldErrors(prev => ({ ...prev, age: '' }));
                    }}
                    placeholder="e.g. 34"
                    className={`w-full h-11 glass-input px-4 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none ${
                      fieldErrors.age ? 'border-rose-500/60 focus:ring-2 focus:ring-rose-500/30' : ''
                    }`}
                  />
                  {fieldErrors.age ? (
                    <span className="text-[11px] text-rose-400 mt-1 block font-medium">{fieldErrors.age}</span>
                  ) : (
                    <span className="text-[10px] text-slate-500 mt-1 block">Used to tailor age-specific clinical reference ranges.</span>
                  )}
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Biological Sex / Gender *
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => {
                      setGender(e.target.value);
                      if (fieldErrors.gender) setFieldErrors(prev => ({ ...prev, gender: '' }));
                    }}
                    className={`w-full h-11 glass-input px-3 rounded-xl text-sm text-white bg-[#071225] focus:outline-none ${
                      fieldErrors.gender ? 'border-rose-500/60 focus:ring-2 focus:ring-rose-500/30' : ''
                    }`}
                  >
                    <option value="">Select Option</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other / Non-Binary</option>
                    <option value="prefer_not_to_say">Prefer not to say</option>
                  </select>
                  {fieldErrors.gender ? (
                    <span className="text-[11px] text-rose-400 mt-1 block font-medium">{fieldErrors.gender}</span>
                  ) : (
                    <span className="text-[10px] text-slate-500 mt-1 block">Required for accurate biomarker evaluations.</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    City / Region *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      if (fieldErrors.city) setFieldErrors(prev => ({ ...prev, city: '' }));
                    }}
                    placeholder="e.g. Hyderabad, Telangana"
                    className={`w-full h-11 glass-input px-4 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none ${
                      fieldErrors.city ? 'border-rose-500/60 focus:ring-2 focus:ring-rose-500/30' : ''
                    }`}
                  />
                  {fieldErrors.city && (
                    <span className="text-[11px] text-rose-400 mt-1 block font-medium">{fieldErrors.city}</span>
                  )}
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Date of Birth (Optional)
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full h-11 glass-input px-4 rounded-xl text-sm text-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: CLINICAL INFORMATION */}
          {step === 2 && (
            <div className="space-y-4 animate-fade-in text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Blood Group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full h-11 glass-input px-3 rounded-xl text-sm text-white bg-[#071225] focus:outline-none"
                  >
                    <option value="">Unknown / Skip</option>
                    <option value="O+">O Positive (O+)</option>
                    <option value="O-">O Negative (O-)</option>
                    <option value="A+">A Positive (A+)</option>
                    <option value="A-">A Negative (A-)</option>
                    <option value="B+">B Positive (B+)</option>
                    <option value="B-">B Negative (B-)</option>
                    <option value="AB+">AB Positive (AB+)</option>
                    <option value="AB-">AB Negative (AB-)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Known Allergies
                  </label>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="e.g. Penicillin, Peanuts, Sulfa Drugs"
                    className="w-full h-11 glass-input px-4 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Chronic Health Conditions
                </label>
                <input
                  type="text"
                  value={chronicConditions}
                  onChange={(e) => setChronicConditions(e.target.value)}
                  placeholder="e.g. Hypertension, Type 2 Diabetes, Asthma"
                  className="w-full h-11 glass-input px-4 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Current Medications & Dosages
                </label>
                <input
                  type="text"
                  value={medications}
                  onChange={(e) => setMedications(e.target.value)}
                  placeholder="e.g. Metformin 500mg, Lisinopril 10mg daily"
                  className="w-full h-11 glass-input px-4 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Past Surgeries / Procedures
                  </label>
                  <input
                    type="text"
                    value={surgeries}
                    onChange={(e) => setSurgeries(e.target.value)}
                    placeholder="e.g. Appendectomy (2020)"
                    className="w-full h-11 glass-input px-4 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Family Medical History
                  </label>
                  <input
                    type="text"
                    value={familyHistory}
                    onChange={(e) => setFamilyHistory(e.target.value)}
                    placeholder="e.g. Cardiac history (Father)"
                    className="w-full h-11 glass-input px-4 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: EMERGENCY CONTACT & CONSENT */}
          {step === 3 && (
            <div className="space-y-4 animate-fade-in text-xs">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                  <Phone className="w-4 h-4" />
                  <span>Designated Emergency Contact (Recommended)</span>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Contact Name</label>
                    <input
                      type="text"
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      placeholder="e.g. Sarah Jenkins"
                      className="w-full h-10 glass-input px-3 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Relationship</label>
                    <input
                      type="text"
                      value={emergencyRelation}
                      onChange={(e) => setEmergencyRelation(e.target.value)}
                      placeholder="e.g. Spouse / Sibling"
                      className="w-full h-10 glass-input px-3 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="+91 / +1 (555) 019-2834"
                      className="w-full h-10 glass-input px-3 rounded-lg text-xs text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Zero-Trust Medical Consent Checkbox */}
              <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/20 text-slate-300 leading-relaxed space-y-3">
                <div className="flex items-center gap-2 font-semibold text-cyan-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Zero-Trust Medical Data Consent</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Your medical data is encrypted at rest and in transit. It is accessible strictly by you and verified clinicians who treat you. You can update or redact these details at any time in your Health Profile settings.
                </p>
                <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={dataConsent}
                    onChange={(e) => {
                      setDataConsent(e.target.checked);
                      if (fieldErrors.consent) setFieldErrors(prev => ({ ...prev, consent: '' }));
                    }}
                    className="w-4 h-4 mt-0.5 rounded border-slate-700 bg-[#071225] text-cyan-500 focus:ring-cyan-500/20 cursor-pointer"
                  />
                  <span className="text-xs text-white font-medium leading-snug">
                    I agree to the <span className="text-cyan-400 hover:underline">MediCare AI Clinical Data Privacy Policy</span> and consent to personalized health record storage.
                  </span>
                </label>
                {fieldErrors.consent && (
                  <p className="text-[11px] text-rose-400 font-medium">{fieldErrors.consent}</p>
                )}
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep(step - 1);
                  }}
                  disabled={loading || savingLater}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveAndCompleteLater}
                  disabled={savingLater || loading}
                  className="text-xs text-slate-400 hover:text-cyan-300 underline cursor-pointer"
                >
                  Save & Complete Later
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              {step < 3 && (
                <button
                  type="button"
                  onClick={handleSaveAndCompleteLater}
                  disabled={savingLater || loading}
                  className="sm:hidden text-xs text-slate-400 hover:text-cyan-300 underline cursor-pointer"
                >
                  Save & Exit
                </button>
              )}

              {step === 1 && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleProceedFromStep1}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 hover:from-cyan-300 hover:to-teal-300 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Step 1...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to Medical Info</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}

              {step === 2 && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleProceedFromStep2}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 hover:from-cyan-300 hover:to-teal-300 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Step 2...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to Emergency & Consent</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}

              {step === 3 && (
                <button
                  type="button"
                  disabled={loading || savingLater}
                  onClick={handleFinalComplete}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Finalizing Profile...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Complete Onboarding</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-3xl mx-auto w-full text-center text-slate-500 text-[11px] pt-4">
        MediCare AI • Intelligent Clinical Ecosystem
      </footer>
    </div>
  );
}
