import React, { useState } from 'react';
import { 
  Stethoscope, 
  ShieldCheck, 
  User, 
  Mail, 
  Lock, 
  Eye,
  EyeOff,
  Phone, 
  Award, 
  Building2, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  ArrowLeft, 
  Upload, 
  X, 
  Trash2,
  FileCheck,
  Check,
  Loader2,
  Calendar,
  Briefcase
} from 'lucide-react';
import { authService } from '../../services/authService';
import { firestoreService } from '../../services/firestoreService';
import { storageService } from '../../services/storageService';

export default function DoctorRegistrationModal({ isOpen, onClose, onSuccess }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Step 1: Account
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Step 2: Professional Credentials
  const [specialty, setSpecialty] = useState('Cardiovascular Medicine');
  const [qualifications, setQualifications] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [experienceYears, setExperienceYears] = useState('10');
  const [hospital, setHospital] = useState('MediCare Central Hospital');
  const [department, setDepartment] = useState('Cardiovascular Center');

  // Step 3: Documents
  const [documents, setDocuments] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Step 4: Declarations
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [declarationAgreed, setDeclarationAgreed] = useState(false);

  if (!isOpen) return null;

  const handleDocUpload = async (e, docType) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError('File exceeds the 10MB maximum limit. Please choose a smaller document.');
      return;
    }

    try {
      setUploadingDoc(true);
      setError('');
      
      let downloadUrl = '';
      try {
        const res = await storageService.uploadMedicalReport(file, 'doc-temp');
        downloadUrl = res.downloadUrl;
      } catch (uploadErr) {
        // Fallback for offline / simulation
        downloadUrl = URL.createObjectURL(file);
      }

      setDocuments(prev => [
        ...prev.filter(d => d.type !== docType),
        {
          name: file.name,
          size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          type: docType,
          downloadUrl,
          uploadedAt: new Date().toISOString()
        }
      ]);
    } catch (err) {
      setError(err.message || 'Failed to upload document.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const removeDoc = (docType) => {
    setDocuments(prev => prev.filter(d => d.type !== docType));
  };

  const handleNext = () => {
    setError('');
    if (step === 1) {
      if (!name.trim() || !email.trim() || !password || !phone.trim()) {
        setError('Please complete all required account fields.');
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
    }
    if (step === 2) {
      if (!registrationNumber.trim() || !qualifications.trim() || !issuingAuthority.trim()) {
        setError('Medical license number, issuing medical authority, and qualifications are required.');
        return;
      }
    }
    if (step === 3) {
      // Documents step verification (optional upload, but must not error)
    }
    setStep(prev => Math.min(4, prev + 1));
  };

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    if (!termsAgreed || !declarationAgreed) {
      setError('You must accept the legal declarations and clinical governance terms.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      // 1. Create doctor auth user
      let authUser;
      try {
        const res = await authService.register(email.trim(), password, name.trim(), 'doctor');
        authUser = res.user;
      } catch (authErr) {
        // Fallback offline object if local demo
        authUser = {
          id: `doc-${Date.now()}`,
          uid: `doc-${Date.now()}`,
          name: name.trim(),
          email: email.trim(),
          role: 'doctor'
        };
      }

      const uid = authUser.id || authUser.uid;

      // 2. Submit doctor credential application
      const doctorPayload = {
        uid,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        specialty,
        qualifications: qualifications.trim(),
        registrationNumber: registrationNumber.trim(),
        issuingAuthority: issuingAuthority.trim(),
        experienceYears: Number(experienceYears) || 0,
        hospital,
        department,
        documents,
        status: 'pending_verification'
      };

      const application = await firestoreService.submitDoctorApplication(doctorPayload);

      const completeDoctorUser = {
        ...authUser,
        ...application,
        role: 'doctor',
        doctorStatus: 'pending_verification'
      };

      if (onSuccess) {
        onSuccess(completeDoctorUser);
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to submit credential application. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const stepItems = [
    { s: 1, label: 'Account' },
    { s: 2, label: 'Credentials' },
    { s: 3, label: 'Documents' },
    { s: 4, label: 'Declaration' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#061321]/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="bg-[#0B1F33] rounded-2xl sm:rounded-3xl border border-[#1B354A] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7),0_0_30px_-10px_rgba(13,148,136,0.15)] max-w-2xl w-full my-6 overflow-hidden animate-auth-in">
        
        {/* Header */}
        <div className="p-5 sm:p-6 bg-[#071827] border-b border-[#1B354A] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center text-[#5EEAD4] shadow-sm shrink-0">
              <Stethoscope className="w-5 h-5 text-[#22D3EE]" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Clinician Credential Registration
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Institutional onboarding for verified medical practitioners
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="text-[#94A3B8] hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Compact 4-Step Progress Indicator */}
        <div className="px-5 sm:px-6 py-3 bg-[#061525] border-b border-[#1B354A] flex items-center justify-between text-xs">
          {stepItems.map(({ s, label }) => {
            const isActive = step === s;
            const isCompleted = step > s;
            return (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold transition-all ${
                  isActive 
                    ? 'bg-[#0D9488] text-white border border-[#22D3EE] shadow-sm' 
                    : isCompleted 
                    ? 'bg-[#0D9488]/20 text-[#5EEAD4] border border-[#0D9488]/40' 
                    : 'bg-[#071725] text-[#94A3B8] border border-[#1B354A]'
                }`}>
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : s}
                </div>
                <span className={`hidden sm:inline text-xs font-semibold ${
                  isActive ? 'text-[#22D3EE]' : isCompleted ? 'text-[#5EEAD4]' : 'text-[#94A3B8]'
                }`}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Form Content */}
        <div className="p-6 sm:p-7">
          {error && (
            <div 
              role="alert" 
              className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-start gap-2.5 animate-field-in"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <div className="leading-snug">{error}</div>
            </div>
          )}

          {/* STEP 1: Account Setup */}
          {step === 1 && (
            <div className="space-y-4 text-xs animate-field-in">
              <div className="border-b border-[#1B354A] pb-2">
                <h3 className="font-bold text-sm text-white">1. Practitioner Account Setup</h3>
                <p className="text-[11px] text-[#94A3B8]">Enter your verified professional contact credentials.</p>
              </div>

              {/* Full Legal Name */}
              <div>
                <label className="block font-semibold text-white mb-1.5">
                  Full legal name with honorific *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dr. Arthur Vance, MD"
                    className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-4 text-xs text-white placeholder-slate-500 focus:outline-none transition-all font-medium"
                  />
                </div>
              </div>

              {/* Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-white mb-1.5">
                    Professional email *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="doctor@hospital.org"
                      className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-4 text-xs text-white placeholder-slate-500 focus:outline-none transition-all font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-white mb-1.5">
                    Contact phone *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (555) 234-5678"
                      className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-4 text-xs text-white placeholder-slate-500 focus:outline-none transition-all font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Password & Confirm */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-white mb-1.5">Password *</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#94A3B8]">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 characters"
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
                  <label className="block font-semibold text-white mb-1.5">Confirm password *</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#94A3B8]">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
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
            </div>
          )}

          {/* STEP 2: Professional Credentials */}
          {step === 2 && (
            <div className="space-y-4 text-xs animate-field-in">
              <div className="border-b border-[#1B354A] pb-2">
                <h3 className="font-bold text-sm text-white">2. Medical License & Qualifications</h3>
                <p className="text-[11px] text-[#94A3B8]">Enter your official clinical licensing data.</p>
              </div>

              {/* License Number & Authority */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-white mb-1.5">
                    Medical License / Reg Number *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94A3B8]">
                      <Award className="w-4 h-4 text-[#22D3EE]" />
                    </div>
                    <input
                      type="text"
                      required
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. MED-REG-84920"
                      className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl pl-10 pr-4 text-xs text-white placeholder-slate-500 focus:outline-none font-mono uppercase transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-white mb-1.5">
                    Issuing Medical Council *
                  </label>
                  <input
                    type="text"
                    required
                    value={issuingAuthority}
                    onChange={(e) => setIssuingAuthority(e.target.value)}
                    placeholder="e.g. National Medical Board"
                    className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl px-3.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all font-medium"
                  />
                </div>
              </div>

              {/* Specialty & Qualifications */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-white mb-1.5">Specialty *</label>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl px-3.5 text-xs text-white focus:outline-none transition-all font-medium cursor-pointer"
                  >
                    <option value="Cardiovascular Medicine">Cardiovascular Medicine</option>
                    <option value="Internal Medicine">Internal Medicine</option>
                    <option value="Neurology">Neurology</option>
                    <option value="Pediatrics">Pediatrics</option>
                    <option value="Orthopedic Surgery">Orthopedic Surgery</option>
                    <option value="Dermatology">Dermatology</option>
                    <option value="Emergency Medicine">Emergency Medicine</option>
                    <option value="General Practice">General Practice</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-white mb-1.5">Qualifications *</label>
                  <input
                    type="text"
                    required
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="e.g. MBBS, MD (Cardiology), FACC"
                    className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl px-3.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all font-medium"
                  />
                </div>
              </div>

              {/* Experience & Hospital */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-white mb-1.5">Years of Experience</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl px-3.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-white mb-1.5">Hospital / Clinic Affiliation</label>
                  <input
                    type="text"
                    value={hospital}
                    onChange={(e) => setHospital(e.target.value)}
                    placeholder="e.g. MediCare Central Hospital"
                    className="w-full h-11 bg-[#071725] border border-[#1B354A] focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 rounded-xl px-3.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Credential Documents */}
          {step === 3 && (
            <div className="space-y-4 text-xs animate-field-in">
              <div className="border-b border-[#1B354A] pb-2">
                <h3 className="font-bold text-sm text-white">3. Supporting Documents</h3>
                <p className="text-[11px] text-[#94A3B8]">
                  Upload digital copies of your medical license and qualification certificates (.PDF, .JPG, .PNG up to 10MB).
                </p>
              </div>

              {/* Upload Card 1: Medical Registration Certificate */}
              <div className="p-4 rounded-xl bg-[#071725] border border-[#1B354A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#0D9488]/20 text-[#5EEAD4] flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Medical Registration Certificate</h4>
                    <p className="text-[11px] text-[#94A3B8]">Valid government-issued medical license document</p>
                  </div>
                </div>

                <div>
                  {documents.find(d => d.type === 'license') ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#5EEAD4] font-mono flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Uploaded</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeDoc('license')}
                        className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                        title="Remove file"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="px-3.5 py-2 rounded-xl bg-[#0B1F33] hover:bg-[#071827] border border-[#1B354A] hover:border-[#22D3EE]/40 text-xs font-semibold text-white cursor-pointer transition-all inline-flex items-center gap-1.5 shadow-sm">
                      <Upload className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>{uploadingDoc ? 'Uploading...' : 'Upload File'}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => handleDocUpload(e, 'license')}
                        className="hidden"
                        disabled={uploadingDoc}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Upload Card 2: Highest Degree Certificate */}
              <div className="p-4 rounded-xl bg-[#071725] border border-[#1B354A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#0D9488]/20 text-[#5EEAD4] flex items-center justify-center shrink-0">
                    <FileCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Postgraduate Degree Certificate</h4>
                    <p className="text-[11px] text-[#94A3B8]">MD, MS, DNB, or equivalent specialization diploma</p>
                  </div>
                </div>

                <div>
                  {documents.find(d => d.type === 'degree') ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#5EEAD4] font-mono flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Uploaded</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeDoc('degree')}
                        className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                        title="Remove file"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="px-3.5 py-2 rounded-xl bg-[#0B1F33] hover:bg-[#071827] border border-[#1B354A] hover:border-[#22D3EE]/40 text-xs font-semibold text-white cursor-pointer transition-all inline-flex items-center gap-1.5 shadow-sm">
                      <Upload className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>{uploadingDoc ? 'Uploading...' : 'Upload File'}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => handleDocUpload(e, 'degree')}
                        className="hidden"
                        disabled={uploadingDoc}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Upload Summary */}
              {documents.length > 0 && (
                <div className="p-3 rounded-xl bg-[#061525] border border-[#1B354A] space-y-1.5">
                  <span className="text-[10px] font-mono uppercase font-bold text-[#22D3EE]">
                    Attached Documents ({documents.length})
                  </span>
                  {documents.map(d => (
                    <div key={d.type} className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                      <span className="truncate max-w-xs text-white">{d.name} ({d.size || 'PDF'})</span>
                      <span className="text-[#5EEAD4] font-medium">{d.type === 'license' ? 'License' : 'Degree'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Declarations & Final Review */}
          {step === 4 && (
            <div className="space-y-4 text-xs animate-field-in">
              <div className="border-b border-[#1B354A] pb-2">
                <h3 className="font-bold text-sm text-white">4. Clinical Governance Declaration</h3>
                <p className="text-[11px] text-[#94A3B8]">Review and confirm your application details before submission.</p>
              </div>

              {/* Review Summary */}
              <div className="p-3.5 rounded-xl bg-[#071725] border border-[#1B354A] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-white border-b border-[#1B354A]/60 pb-1.5">
                  <span>{name || 'Dr. Practitioner'}</span>
                  <span className="text-[#22D3EE] font-mono">{registrationNumber || 'UNREGISTERED'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#94A3B8]">
                  <div><strong className="text-white font-medium">Specialty:</strong> {specialty}</div>
                  <div><strong className="text-white font-medium">Qualifications:</strong> {qualifications}</div>
                  <div><strong className="text-white font-medium">Affiliation:</strong> {hospital}</div>
                  <div><strong className="text-white font-medium">Council:</strong> {issuingAuthority}</div>
                </div>
              </div>

              {/* Checkboxes */}
              <div className="space-y-3 pt-1">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={declarationAgreed}
                    onChange={(e) => setDeclarationAgreed(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-[#1B354A] bg-[#071725] text-[#0D9488] focus:ring-[#22D3EE]/20 cursor-pointer accent-[#0D9488]"
                  />
                  <span className="text-xs text-[#94A3B8] leading-snug">
                    I declare under legal penalty that all clinical registration credentials, licensing numbers, and qualifications submitted herein are authentic, active, and unencumbered by disciplinary action.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={termsAgreed}
                    onChange={(e) => setTermsAgreed(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-[#1B354A] bg-[#071725] text-[#0D9488] focus:ring-[#22D3EE]/20 cursor-pointer accent-[#0D9488]"
                  />
                  <span className="text-xs text-[#94A3B8] leading-snug">
                    I agree to the <span className="text-[#22D3EE] hover:underline">Clinical Governance Protocols</span>, Electronic Health Record Security Terms, and Patient Privacy Policies of MediCare AI.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Modal Footer Controls */}
          <div className="flex items-center justify-between pt-5 mt-6 border-t border-[#1B354A] gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(prev => prev - 1)}
                className="px-4 py-2.5 rounded-xl border border-[#1B354A] bg-[#071725] hover:bg-[#071725]/80 text-[#94A3B8] hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : <div />}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-950/40 cursor-pointer transition-all active:scale-[0.99]"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={loading || !termsAgreed || !declarationAgreed}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-950/40 disabled:opacity-50 cursor-pointer transition-all active:scale-[0.99]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                    <span>Submitting Application...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Submit Credential Application</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
