import React, { useState, useEffect } from 'react';
import { 
  User, 
  Heart, 
  Activity, 
  ShieldAlert, 
  Pill, 
  Calendar, 
  Phone, 
  MapPin, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  RotateCcw, 
  Edit3, 
  Camera, 
  Lock, 
  Download, 
  Trash2, 
  Plus, 
  X, 
  Clock, 
  Sparkles,
  HelpCircle,
  FileText,
  Settings,
  ShieldCheck,
  AlertTriangle,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { firestoreService } from '../../services/firestoreService';
import { storageService } from '../../services/storageService';
import { authService } from '../../services/authService';

export default function PatientProfileView({ user, onUpdateUser, onOpenSymptomChecker }) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'personal' | 'medical' | 'meds_allergies' | 'measurements' | 'emergency' | 'preferences' | 'account'
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Profile Form State
  const [formData, setFormData] = useState({
    // Personal
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
    phone: user?.phone || '',
    altPhone: user?.altPhone || '',
    dob: user?.dob || '',
    gender: user?.gender || 'prefer_not_to_say',
    address: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
    postalCode: user?.postalCode || '',
    country: user?.country || '',
    preferredLanguage: user?.preferredLanguage || 'en',
    occupation: user?.occupation || '',
    bloodGroup: user?.bloodGroup || '',

    // Medical History
    previousIllnesses: user?.previousIllnesses || '',
    surgeries: user?.surgeries || [],
    familyHistory: user?.familyHistory || '',
    currentSymptoms: user?.currentSymptoms || '',
    vaccinations: user?.vaccinations || [],
    accessibilityNeeds: user?.accessibilityNeeds || '',

    // Allergies & Meds & Conditions
    allergies: user?.allergiesList || (user?.allergies?.map(a => typeof a === 'string' ? { allergen: a, reaction: 'Mild', severity: 'Mild' } : a) || []),
    medications: user?.medicationsList || (user?.medications?.map(m => typeof m === 'string' ? { drug: m, dosage: '', frequency: 'Daily', reason: '' } : m) || []),
    chronicConditions: user?.conditionsList || (user?.chronicConditions?.map(c => typeof c === 'string' ? { condition: c, diagnosedYear: '', status: 'Active' } : c) || []),

    // Measurements
    height: user?.height || '',
    weight: user?.weight || '',
    systolicBP: user?.systolicBP || '',
    diastolicBP: user?.diastolicBP || '',
    heartRate: user?.heartRate || '',
    temperature: user?.temperature || '',
    spo2: user?.spo2 || '',
    measurementDate: user?.measurementDate || '',

    // Emergency Contact
    emergencyName: user?.emergencyContact?.name || user?.emergencyName || '',
    emergencyRelation: user?.emergencyContact?.relation || user?.emergencyRelation || '',
    emergencyPhone: user?.emergencyContact?.phone || user?.emergencyPhone || '',
    emergencyAltPhone: user?.emergencyContact?.altPhone || user?.emergencyAltPhone || '',
    emergencyAddress: user?.emergencyContact?.address || '',

    // Preferences
    preferredHospital: user?.preferredHospital || 'MediCare Central Hospital',
    preferredDoctor: user?.preferredDoctor || '',
    preferredConsultationType: user?.preferredConsultationType || 'Video Telehealth',
    reminderEmail: user?.reminderEmail ?? true,
    reminderSms: user?.reminderSms ?? true,
    dataConsent: user?.dataConsent ?? true
  });

  // Calculate age from DOB
  const calculateAge = (dobString) => {
    if (!dobString) return null;
    const birthDate = new Date(dobString);
    if (isNaN(birthDate.getTime())) return null;
    const diffMs = Date.now() - birthDate.getTime();
    const ageDt = new Date(diffMs);
    return Math.abs(ageDt.getUTCFullYear() - 1970);
  };

  const currentAge = calculateAge(formData.dob) ?? (user?.age || null);

  // Calculate BMI
  const calculateBMI = (h, w) => {
    const heightM = Number(h) / 100;
    const weightKg = Number(w);
    if (!heightM || !weightKg || heightM <= 0 || weightKg <= 0) return null;
    const bmi = weightKg / (heightM * heightM);
    return bmi.toFixed(1);
  };

  const currentBMI = calculateBMI(formData.height, formData.weight);

  const getBMICategory = (bmiVal) => {
    if (!bmiVal) return null;
    const val = Number(bmiVal);
    if (val < 18.5) return { label: 'Underweight', color: 'text-amber-700 bg-amber-50 border-amber-200' };
    if (val < 25.0) return { label: 'Healthy Range', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    if (val < 30.0) return { label: 'Overweight', color: 'text-amber-700 bg-amber-50 border-amber-200' };
    return { label: 'Obesity Screening Indicator', color: 'text-rose-700 bg-rose-50 border-rose-200' };
  };

  // Calculate Profile Completeness
  const calculateCompleteness = () => {
    const fields = [
      formData.name,
      formData.email,
      formData.phone,
      formData.dob,
      formData.gender,
      formData.bloodGroup,
      formData.city,
      formData.emergencyName,
      formData.emergencyPhone,
      formData.allergies.length > 0,
      formData.chronicConditions.length > 0 || formData.previousIllnesses
    ];
    const filled = fields.filter(Boolean).length;
    return Math.round((filled / fields.length) * 100);
  };

  const completeness = calculateCompleteness();

  const triggerFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Profile Avatar Upload
  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingPhoto(true);
      const uid = user?.id || user?.uid;
      const res = await storageService.uploadAvatar(file, uid);
      
      setFormData(prev => ({ ...prev, avatar: res.downloadUrl }));
      
      // Update Firestore immediately
      await firestoreService.saveUserProfile(uid, { avatar: res.downloadUrl });
      if (onUpdateUser) {
        onUpdateUser({ ...user, avatar: res.downloadUrl });
      }
      triggerFeedback('success', 'Profile photo updated successfully.');
    } catch (err) {
      triggerFeedback('error', err.message || 'Failed to upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Repeatable field handlers
  const addAllergy = () => {
    setFormData(prev => ({
      ...prev,
      allergies: [...prev.allergies, { allergen: '', reaction: '', severity: 'Mild' }]
    }));
  };

  const updateAllergy = (index, field, value) => {
    setFormData(prev => {
      const list = [...prev.allergies];
      list[index] = { ...list[index], [field]: value };
      return { ...prev, allergies: list };
    });
  };

  const removeAllergy = (index) => {
    setFormData(prev => ({
      ...prev,
      allergies: prev.allergies.filter((_, i) => i !== index)
    }));
  };

  const addMedication = () => {
    setFormData(prev => ({
      ...prev,
      medications: [...prev.medications, { drug: '', dosage: '', frequency: 'Once daily', reason: '' }]
    }));
  };

  const updateMedication = (index, field, value) => {
    setFormData(prev => {
      const list = [...prev.medications];
      list[index] = { ...list[index], [field]: value };
      return { ...prev, medications: list };
    });
  };

  const removeMedication = (index) => {
    setFormData(prev => ({
      ...prev,
      medications: prev.medications.filter((_, i) => i !== index)
    }));
  };

  const addCondition = () => {
    setFormData(prev => ({
      ...prev,
      chronicConditions: [...prev.chronicConditions, { condition: '', diagnosedYear: new Date().getFullYear().toString(), status: 'Active' }]
    }));
  };

  const updateCondition = (index, field, value) => {
    setFormData(prev => {
      const list = [...prev.chronicConditions];
      list[index] = { ...list[index], [field]: value };
      return { ...prev, chronicConditions: list };
    });
  };

  const removeCondition = (index) => {
    setFormData(prev => ({
      ...prev,
      chronicConditions: prev.chronicConditions.filter((_, i) => i !== index)
    }));
  };

  // Save profile to Firestore
  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();

    if (!formData.name.trim()) {
      triggerFeedback('error', 'Full Name is required.');
      return;
    }

    try {
      setLoading(true);
      const uid = user?.id || user?.uid;

      const profilePayload = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        altPhone: formData.altPhone.trim(),
        dob: formData.dob || null,
        age: currentAge,
        gender: formData.gender,
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        postalCode: formData.postalCode.trim(),
        country: formData.country.trim(),
        preferredLanguage: formData.preferredLanguage,
        occupation: formData.occupation.trim(),
        bloodGroup: formData.bloodGroup,
        
        // Medical
        previousIllnesses: formData.previousIllnesses.trim(),
        surgeries: formData.surgeries,
        familyHistory: formData.familyHistory.trim(),
        currentSymptoms: formData.currentSymptoms.trim(),
        vaccinations: formData.vaccinations,
        accessibilityNeeds: formData.accessibilityNeeds.trim(),
        
        // Lists
        allergies: formData.allergies.map(a => a.allergen).filter(Boolean),
        allergiesList: formData.allergies.filter(a => a.allergen.trim()),
        medications: formData.medications.map(m => m.drug).filter(Boolean),
        medicationsList: formData.medications.filter(m => m.drug.trim()),
        chronicConditions: formData.chronicConditions.map(c => c.condition).filter(Boolean),
        conditionsList: formData.chronicConditions.filter(c => c.condition.trim()),
        
        // Measurements
        height: formData.height ? Number(formData.height) : null,
        weight: formData.weight ? Number(formData.weight) : null,
        bmi: currentBMI ? Number(currentBMI) : null,
        systolicBP: formData.systolicBP ? Number(formData.systolicBP) : null,
        diastolicBP: formData.diastolicBP ? Number(formData.diastolicBP) : null,
        heartRate: formData.heartRate ? Number(formData.heartRate) : null,
        temperature: formData.temperature ? Number(formData.temperature) : null,
        spo2: formData.spo2 ? Number(formData.spo2) : null,
        measurementDate: formData.measurementDate || new Date().toISOString().split('T')[0],

        // Emergency
        emergencyContact: {
          name: formData.emergencyName.trim(),
          relation: formData.emergencyRelation.trim(),
          phone: formData.emergencyPhone.trim(),
          altPhone: formData.emergencyAltPhone.trim(),
          address: formData.emergencyAddress.trim()
        },
        emergencyName: formData.emergencyName.trim(),
        emergencyPhone: formData.emergencyPhone.trim(),
        emergencyRelation: formData.emergencyRelation.trim(),

        // Preferences
        preferredHospital: formData.preferredHospital,
        preferredDoctor: formData.preferredDoctor,
        preferredConsultationType: formData.preferredConsultationType,
        reminderEmail: formData.reminderEmail,
        reminderSms: formData.reminderSms,
        dataConsent: formData.dataConsent,

        profileStatus: completeness >= 80 ? 'completed' : 'partial',
        onboardingCompleted: true,
        onboarding: {
          status: 'completed',
          completedAt: user?.onboarding?.completedAt || new Date().toISOString(),
          currentStep: 3
        },
        updatedAt: new Date().toISOString()
      };

      await firestoreService.saveUserProfile(uid, profilePayload);
      
      const updatedUser = {
        ...user,
        ...profilePayload
      };

      if (onUpdateUser) {
        onUpdateUser(updatedUser);
      }

      setIsEditing(false);
      triggerFeedback('success', 'Health profile saved and synchronized securely.');
    } catch (err) {
      triggerFeedback('error', err.message || 'Failed to update health profile.');
    } finally {
      setLoading(false);
    }
  };

  // Reset Form
  const handleReset = () => {
    setFormData({
      name: user?.name || '',
      email: user?.email || '',
      avatar: user?.avatar || '',
      phone: user?.phone || '',
      altPhone: user?.altPhone || '',
      dob: user?.dob || '',
      gender: user?.gender || 'prefer_not_to_say',
      address: user?.address || '',
      city: user?.city || '',
      state: user?.state || '',
      postalCode: user?.postalCode || '',
      country: user?.country || '',
      preferredLanguage: user?.preferredLanguage || 'en',
      occupation: user?.occupation || '',
      bloodGroup: user?.bloodGroup || '',
      previousIllnesses: user?.previousIllnesses || '',
      surgeries: user?.surgeries || [],
      familyHistory: user?.familyHistory || '',
      currentSymptoms: user?.currentSymptoms || '',
      vaccinations: user?.vaccinations || [],
      accessibilityNeeds: user?.accessibilityNeeds || '',
      allergies: user?.allergiesList || [],
      medications: user?.medicationsList || [],
      chronicConditions: user?.conditionsList || [],
      height: user?.height || '',
      weight: user?.weight || '',
      systolicBP: user?.systolicBP || '',
      diastolicBP: user?.diastolicBP || '',
      heartRate: user?.heartRate || '',
      temperature: user?.temperature || '',
      spo2: user?.spo2 || '',
      measurementDate: user?.measurementDate || '',
      emergencyName: user?.emergencyContact?.name || user?.emergencyName || '',
      emergencyRelation: user?.emergencyContact?.relation || user?.emergencyRelation || '',
      emergencyPhone: user?.emergencyContact?.phone || user?.emergencyPhone || '',
      emergencyAltPhone: user?.emergencyContact?.altPhone || user?.emergencyAltPhone || '',
      emergencyAddress: user?.emergencyContact?.address || '',
      preferredHospital: user?.preferredHospital || 'MediCare Central Hospital',
      preferredDoctor: user?.preferredDoctor || '',
      preferredConsultationType: user?.preferredConsultationType || 'Video Telehealth',
      reminderEmail: user?.reminderEmail ?? true,
      reminderSms: user?.reminderSms ?? true,
      dataConsent: user?.dataConsent ?? true
    });
    setIsEditing(false);
    triggerFeedback('info', 'Form reset to saved profile data.');
  };

  // Export Data Download
  const handleExportData = () => {
    const patientData = {
      patientId: `MED-PT-${(user?.id || user?.uid || '0000').slice(0, 8).toUpperCase()}`,
      exportedAt: new Date().toISOString(),
      personal: {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        dob: formData.dob,
        age: currentAge,
        gender: formData.gender,
        bloodGroup: formData.bloodGroup,
        city: formData.city,
        country: formData.country
      },
      medicalProfile: {
        allergies: formData.allergies,
        medications: formData.medications,
        chronicConditions: formData.chronicConditions,
        previousIllnesses: formData.previousIllnesses,
        familyHistory: formData.familyHistory,
        accessibilityNeeds: formData.accessibilityNeeds
      },
      vitalsAndMeasurements: {
        heightCm: formData.height,
        weightKg: formData.weight,
        calculatedBMI: currentBMI,
        bloodPressure: formData.systolicBP && formData.diastolicBP ? `${formData.systolicBP}/${formData.diastolicBP} mmHg` : 'Not provided',
        heartRateBpm: formData.heartRate || 'Not provided',
        temperature: formData.temperature || 'Not provided',
        spo2Percent: formData.spo2 || 'Not provided'
      },
      emergencyContact: {
        name: formData.emergencyName,
        relation: formData.emergencyRelation,
        phone: formData.emergencyPhone
      }
    };

    const blob = new Blob([JSON.stringify(patientData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `medicare-health-record-${formData.name.toLowerCase().replace(/\s+/g, '_')}.json`;
    link.click();
    URL.revokeObjectURL(url);
    triggerFeedback('success', 'Personal Health Record downloaded successfully.');
  };

  // Password reset
  const handlePasswordReset = async () => {
    if (!user?.email) return;
    try {
      await authService.sendPasswordReset(user.email);
      triggerFeedback('success', `Password reset instructions sent to ${user.email}.`);
    } catch (err) {
      triggerFeedback('error', err.message || 'Failed to send password reset email.');
    }
  };

  const patientIdFormatted = `MED-PT-${(user?.id || user?.uid || 'PATIENT').slice(0, 6).toUpperCase()}`;

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Heart },
    { id: 'personal', label: 'Personal Details', icon: User },
    { id: 'medical', label: 'Medical History', icon: Activity },
    { id: 'meds_allergies', label: 'Medications & Allergies', icon: Pill },
    { id: 'measurements', label: 'Health Measurements', icon: Sparkles },
    { id: 'emergency', label: 'Emergency Contact', icon: Phone },
    { id: 'preferences', label: 'Preferences', icon: Settings },
    { id: 'account', label: 'Account & Security', icon: Lock }
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Toast Feedback */}
      {feedback.message && (
        <div className={`p-4 rounded-xl border flex items-center justify-between animate-fade-in ${
          feedback.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
            : feedback.type === 'error'
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-cyan-50 border-cyan-200 text-cyan-900'
        }`}>
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            {feedback.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600" />}
            {feedback.type === 'info' && <Sparkles className="w-4 h-4 text-cyan-600" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: '', message: '' })} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. PROFILE HEADER CARD */}
      <div className="med-card p-6 sm:p-8 relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-teal-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            {/* Avatar with Upload */}
            <div className="relative group shrink-0">
              <img
                src={formData.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(formData.name || 'User')}`}
                alt={formData.name}
                className="w-24 h-24 rounded-2xl object-cover border-2 border-teal-500/30 shadow-md bg-slate-100"
              />
              <label className="absolute inset-0 bg-navy-950/60 rounded-2xl flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                <Camera className="w-5 h-5 mb-1 text-cyan-300" />
                <span className="text-[10px] font-bold">
                  {uploadingPhoto ? 'Uploading...' : 'Change'}
                </span>
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handlePhotoUpload} 
                  disabled={uploadingPhoto}
                  className="hidden" 
                />
              </label>
            </div>

            {/* Identity Info */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{formData.name || 'Patient'}</h1>
                <span className="med-badge-teal px-2.5 py-0.5 rounded-full text-xs font-bold">
                  {patientIdFormatted}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Verified Patient</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                {formData.email} {formData.phone ? `• ${formData.phone}` : ''} {formData.city ? `• ${formData.city}` : ''}
              </p>

              {/* Profile Completion Bar */}
              <div className="pt-2 flex items-center gap-3 max-w-sm">
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                  <div 
                    className="bg-gradient-to-r from-teal-500 to-cyan-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${completeness}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-teal-800 font-mono">{completeness}% Complete</span>
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="med-btn-primary px-5 py-2.5 text-xs flex items-center justify-center gap-1.5 w-full sm:w-auto cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={loading}
                  className="med-btn-primary px-5 py-2.5 text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{loading ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 mt-6 pt-4 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. TAB CONTENT PANELS */}
      <div className="space-y-6">

        {/* ------------------------------------------------------------- */}
        {/* TAB 1: OVERVIEW */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
            {/* Quick Stats Column 1 */}
            <div className="med-card p-5 space-y-4">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <User className="w-4 h-4 text-teal-600" />
                <span>Personal Summary</span>
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Biological Sex</span>
                  <span className="font-bold text-slate-900 capitalize">{formData.gender?.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Age</span>
                  <span className="font-bold text-slate-900">{currentAge ? `${currentAge} Years` : 'Not provided'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Blood Group</span>
                  <span className="font-bold text-rose-700 font-mono">{formData.bloodGroup || 'Not provided'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Language</span>
                  <span className="font-bold text-slate-900 uppercase font-mono">{formData.preferredLanguage}</span>
                </div>
              </div>
            </div>

            {/* Quick Stats Column 2: Vitals & BMI */}
            <div className="med-card p-5 space-y-4">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-600" />
                <span>Vitals & Body Metrics</span>
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Height / Weight</span>
                  <span className="font-bold text-slate-900">
                    {formData.height ? `${formData.height} cm` : '—'} / {formData.weight ? `${formData.weight} kg` : '—'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Calculated BMI</span>
                  <div className="text-right">
                    <span className="font-bold text-slate-900 font-mono">{currentBMI || 'Not provided'}</span>
                    {currentBMI && (
                      <span className={`block text-[10px] font-semibold px-2 py-0.5 rounded mt-0.5 ${getBMICategory(currentBMI)?.color}`}>
                        {getBMICategory(currentBMI)?.label}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Blood Pressure</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {formData.systolicBP && formData.diastolicBP ? `${formData.systolicBP}/${formData.diastolicBP} mmHg` : 'Not provided'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Resting Heart Rate</span>
                  <span className="font-bold text-slate-900 font-mono">{formData.heartRate ? `${formData.heartRate} bpm` : 'Not provided'}</span>
                </div>
              </div>
            </div>

            {/* Quick Stats Column 3: Emergency Contact */}
            <div className="med-card p-5 space-y-4">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Phone className="w-4 h-4 text-rose-600" />
                <span>Emergency Contact</span>
              </h3>
              {formData.emergencyName ? (
                <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-100 space-y-1.5 text-xs">
                  <div className="font-bold text-rose-950 text-sm">{formData.emergencyName}</div>
                  <div className="text-rose-800 text-[11px] font-medium">Relationship: {formData.emergencyRelation || 'Not specified'}</div>
                  <div className="text-rose-900 font-mono font-bold pt-1">{formData.emergencyPhone}</div>
                </div>
              ) : (
                <div className="text-center py-6 text-xs text-slate-400">
                  No emergency contact registered yet.
                </div>
              )}

              <button
                type="button"
                onClick={() => { setIsEditing(true); setActiveTab('emergency'); }}
                className="w-full py-2 rounded-xl text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 transition-colors cursor-pointer"
              >
                Update Emergency Contact
              </button>
            </div>

            {/* Full Width Clinical Overview Card */}
            <div className="med-card p-6 md:col-span-3 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <span>Clinical Snapshot & Active Alerts</span>
                </h3>
                <span className="text-xs text-slate-400">
                  Last updated: {user?.updatedAt ? new Date(user.updatedAt).toLocaleDateString() : 'Today'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Allergies */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold text-rose-800 flex items-center gap-1.5 mb-2">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Allergies ({formData.allergies.length})</span>
                  </div>
                  {formData.allergies.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {formData.allergies.map((all, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                          {all.allergen || all}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No known drug/food allergies recorded.</p>
                  )}
                </div>

                {/* Chronic Conditions */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold text-cyan-800 flex items-center gap-1.5 mb-2">
                    <Activity className="w-4 h-4" />
                    <span>Chronic Conditions ({formData.chronicConditions.length})</span>
                  </div>
                  {formData.chronicConditions.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {formData.chronicConditions.map((cond, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-cyan-100 text-cyan-800 border border-cyan-200">
                          {cond.condition || cond}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No chronic medical conditions listed.</p>
                  )}
                </div>

                {/* Current Medications */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold text-teal-800 flex items-center gap-1.5 mb-2">
                    <Pill className="w-4 h-4" />
                    <span>Current Medications ({formData.medications.length})</span>
                  </div>
                  {formData.medications.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {formData.medications.map((med, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-100 text-teal-800 border border-teal-200">
                          {med.drug || med}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No daily active medications recorded.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: PERSONAL DETAILS */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'personal' && (
          <div className="med-card p-6 sm:p-8 space-y-6 animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Personal & Contact Information</h2>
              <p className="text-xs text-slate-500 mt-0.5">Manage your core identity, contact details, and location.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
              {/* Full Name */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Full Name *</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50 disabled:text-slate-600"
                />
              </div>

              {/* Email Address */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Email Address</label>
                <input
                  type="email"
                  disabled
                  value={formData.email}
                  className="w-full med-input p-3 bg-slate-50 text-slate-500 cursor-not-allowed"
                />
              </div>

              {/* Date of Birth */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Date of Birth</label>
                <input
                  type="date"
                  disabled={!isEditing}
                  value={formData.dob}
                  onChange={(e) => handleInputChange('dob', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>

              {/* Age (Calculated) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Calculated Age</label>
                <input
                  type="text"
                  disabled
                  value={currentAge ? `${currentAge} Years` : 'Auto-calculated from DOB'}
                  className="w-full med-input p-3 bg-slate-50 text-slate-700 font-semibold"
                />
              </div>

              {/* Gender */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Biological Sex / Gender</label>
                <select
                  disabled={!isEditing}
                  value={formData.gender}
                  onChange={(e) => handleInputChange('gender', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </div>

              {/* Blood Group */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Blood Group</label>
                <select
                  disabled={!isEditing}
                  value={formData.bloodGroup}
                  onChange={(e) => handleInputChange('bloodGroup', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                >
                  <option value="">Select Blood Group</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>

              {/* Phone */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Primary Mobile Phone</label>
                <input
                  type="tel"
                  disabled={!isEditing}
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>

              {/* Alternate Phone */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Alternate Phone</label>
                <input
                  type="tel"
                  disabled={!isEditing}
                  value={formData.altPhone}
                  onChange={(e) => handleInputChange('altPhone', e.target.value)}
                  placeholder="Optional backup number"
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>

              {/* Occupation */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Occupation</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.occupation}
                  onChange={(e) => handleInputChange('occupation', e.target.value)}
                  placeholder="e.g. Software Engineer"
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>

              {/* Address */}
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block font-bold text-slate-700 mb-1.5">Residential Address</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  placeholder="Street Address, Apartment or Suite"
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>

              {/* City */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">City / Town</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.city}
                  onChange={(e) => handleInputChange('city', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>

              {/* State */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">State / Province</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.state}
                  onChange={(e) => handleInputChange('state', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>

              {/* Postal Code & Country */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Postal Code & Country</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={formData.postalCode}
                    onChange={(e) => handleInputChange('postalCode', e.target.value)}
                    placeholder="Postal Code"
                    className="w-full med-input p-3 disabled:bg-slate-50"
                  />
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={formData.country}
                    onChange={(e) => handleInputChange('country', e.target.value)}
                    placeholder="Country"
                    className="w-full med-input p-3 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 3: MEDICAL HISTORY */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'medical' && (
          <div className="med-card p-6 sm:p-8 space-y-6 animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Medical Background & History</h2>
              <p className="text-xs text-slate-500 mt-0.5">Essential context for attending doctors during consultations.</p>
            </div>

            <div className="space-y-5 text-xs">
              {/* Previous Illnesses */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Previous Major Illnesses / Hospitalizations</label>
                <textarea
                  rows={2}
                  disabled={!isEditing}
                  value={formData.previousIllnesses}
                  onChange={(e) => handleInputChange('previousIllnesses', e.target.value)}
                  placeholder="e.g. Pneumonia (2022), Kidney Stone (2024)..."
                  className="w-full med-input p-3 disabled:bg-slate-50 resize-none"
                />
              </div>

              {/* Family Medical History */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Family Health History (Optional)</label>
                <textarea
                  rows={2}
                  disabled={!isEditing}
                  value={formData.familyHistory}
                  onChange={(e) => handleInputChange('familyHistory', e.target.value)}
                  placeholder="e.g. Father had Type 2 Diabetes; Mother had hypertension..."
                  className="w-full med-input p-3 disabled:bg-slate-50 resize-none"
                />
              </div>

              {/* Current Ongoing Health Concerns */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Current Symptoms / Ongoing Health Concerns</label>
                <textarea
                  rows={2}
                  disabled={!isEditing}
                  value={formData.currentSymptoms}
                  onChange={(e) => handleInputChange('currentSymptoms', e.target.value)}
                  placeholder="e.g. Mild shortness of breath during brisk walking..."
                  className="w-full med-input p-3 disabled:bg-slate-50 resize-none"
                />
              </div>

              {/* Accessibility & Special Requirements */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Disability or Accessibility Requirements</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.accessibilityNeeds}
                  onChange={(e) => handleInputChange('accessibilityNeeds', e.target.value)}
                  placeholder="e.g. Wheelchair assistance required, Hearing support needed..."
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 4: MEDICATIONS & ALLERGIES */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'meds_allergies' && (
          <div className="space-y-6 animate-fade-in">
            {/* Allergies Section */}
            <div className="med-card p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Known Allergies</h3>
                    <p className="text-xs text-slate-500">Record drug, food, or environmental allergies.</p>
                  </div>
                </div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={addAllergy}
                    className="med-btn-primary px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Allergy</span>
                  </button>
                )}
              </div>

              {formData.allergies.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400">
                  No known allergies listed. {isEditing && 'Click "+ Add Allergy" to record one.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {formData.allergies.map((all, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center gap-3 text-xs">
                      <div className="flex-1 w-full sm:w-auto">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Allergen</label>
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={all.allergen}
                          onChange={(e) => updateAllergy(idx, 'allergen', e.target.value)}
                          placeholder="e.g. Penicillin, Peanuts"
                          className="w-full med-input p-2 disabled:bg-white font-semibold"
                        />
                      </div>
                      <div className="flex-1 w-full sm:w-auto">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Reaction</label>
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={all.reaction}
                          onChange={(e) => updateAllergy(idx, 'reaction', e.target.value)}
                          placeholder="e.g. Skin Rash, Hives"
                          className="w-full med-input p-2 disabled:bg-white"
                        />
                      </div>
                      <div className="w-full sm:w-36">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Severity</label>
                        <select
                          disabled={!isEditing}
                          value={all.severity || 'Mild'}
                          onChange={(e) => updateAllergy(idx, 'severity', e.target.value)}
                          className="w-full med-input p-2 disabled:bg-white"
                        >
                          <option value="Mild">Mild</option>
                          <option value="Moderate">Moderate</option>
                          <option value="Severe / Anaphylactic">Severe</option>
                        </select>
                      </div>
                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => removeAllergy(idx)}
                          className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg self-end sm:self-center mt-2 sm:mt-4 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Current Medications Section */}
            <div className="med-card p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Pill className="w-5 h-5 text-teal-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Current Daily Medications</h3>
                    <p className="text-xs text-slate-500">Track active prescription and over-the-counter medications.</p>
                  </div>
                </div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={addMedication}
                    className="med-btn-primary px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Medication</span>
                  </button>
                )}
              </div>

              {formData.medications.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400">
                  No daily medications listed. {isEditing && 'Click "+ Add Medication" to record.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {formData.medications.map((med, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-center">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Medication Name</label>
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={med.drug}
                          onChange={(e) => updateMedication(idx, 'drug', e.target.value)}
                          placeholder="e.g. Atorvastatin"
                          className="w-full med-input p-2 disabled:bg-white font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Dosage</label>
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={med.dosage}
                          onChange={(e) => updateMedication(idx, 'dosage', e.target.value)}
                          placeholder="e.g. 10mg"
                          className="w-full med-input p-2 disabled:bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Frequency</label>
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={med.frequency}
                          onChange={(e) => updateMedication(idx, 'frequency', e.target.value)}
                          placeholder="e.g. Once daily at bedtime"
                          className="w-full med-input p-2 disabled:bg-white"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Condition / Reason</label>
                          <input
                            type="text"
                            disabled={!isEditing}
                            value={med.reason}
                            onChange={(e) => updateMedication(idx, 'reason', e.target.value)}
                            placeholder="e.g. Cholesterol"
                            className="w-full med-input p-2 disabled:bg-white"
                          />
                        </div>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => removeMedication(idx)}
                            className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg mt-4 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chronic Conditions Section */}
            <div className="med-card p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-cyan-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Chronic Medical Conditions</h3>
                    <p className="text-xs text-slate-500">Document long-term health conditions under clinical monitoring.</p>
                  </div>
                </div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={addCondition}
                    className="med-btn-primary px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Condition</span>
                  </button>
                )}
              </div>

              {formData.chronicConditions.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400">
                  No chronic conditions listed.
                </div>
              ) : (
                <div className="space-y-3">
                  {formData.chronicConditions.map((cond, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-center">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Condition Name</label>
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={cond.condition}
                          onChange={(e) => updateCondition(idx, 'condition', e.target.value)}
                          placeholder="e.g. Hypertension, Asthma"
                          className="w-full med-input p-2 disabled:bg-white font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Diagnosis Year</label>
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={cond.diagnosedYear}
                          onChange={(e) => updateCondition(idx, 'diagnosedYear', e.target.value)}
                          placeholder="e.g. 2021"
                          className="w-full med-input p-2 disabled:bg-white"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Status</label>
                          <select
                            disabled={!isEditing}
                            value={cond.status || 'Active'}
                            onChange={(e) => updateCondition(idx, 'status', e.target.value)}
                            className="w-full med-input p-2 disabled:bg-white"
                          >
                            <option value="Active">Active / Managed</option>
                            <option value="Controlled">Controlled</option>
                            <option value="In Remission">In Remission</option>
                          </select>
                        </div>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => removeCondition(idx)}
                            className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg mt-4 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 5: HEALTH MEASUREMENTS */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'measurements' && (
          <div className="med-card p-6 sm:p-8 space-y-6 animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Health Measurements & Vitals</h2>
              <p className="text-xs text-slate-500 mt-0.5">Track key physiological metrics and screening measurements.</p>
            </div>

            {/* Medical Disclaimer on BMI */}
            <div className="p-3.5 rounded-xl bg-cyan-50/60 border border-cyan-200 text-xs text-cyan-900 flex items-start gap-2.5">
              <HelpCircle className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
              <div>
                <strong>Clinical Note: </strong>
                Body Mass Index (BMI) is a general screening indicator based on height and weight. It is not a definitive clinical medical diagnosis and does not directly measure body composition or cardiovascular risk.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
              {/* Height */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Height (cm)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={formData.height}
                  onChange={(e) => handleInputChange('height', e.target.value)}
                  placeholder="e.g. 175"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              {/* Weight */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!isEditing}
                  value={formData.weight}
                  onChange={(e) => handleInputChange('weight', e.target.value)}
                  placeholder="e.g. 72.5"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              {/* Auto Calculated BMI */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Calculated BMI</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    disabled
                    value={currentBMI ? `${currentBMI} kg/m²` : 'Requires height & weight'}
                    className="w-full med-input p-3 bg-slate-50 text-slate-800 font-bold font-mono"
                  />
                  {currentBMI && (
                    <span className={`px-2.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap ${getBMICategory(currentBMI)?.color}`}>
                      {getBMICategory(currentBMI)?.label}
                    </span>
                  )}
                </div>
              </div>

              {/* Blood Pressure Systolic */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Systolic Blood Pressure (mmHg)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={formData.systolicBP}
                  onChange={(e) => handleInputChange('systolicBP', e.target.value)}
                  placeholder="e.g. 120"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              {/* Blood Pressure Diastolic */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Diastolic Blood Pressure (mmHg)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={formData.diastolicBP}
                  onChange={(e) => handleInputChange('diastolicBP', e.target.value)}
                  placeholder="e.g. 80"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              {/* Heart Rate */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Resting Heart Rate (bpm)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={formData.heartRate}
                  onChange={(e) => handleInputChange('heartRate', e.target.value)}
                  placeholder="e.g. 72"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              {/* Body Temp */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Body Temperature (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!isEditing}
                  value={formData.temperature}
                  onChange={(e) => handleInputChange('temperature', e.target.value)}
                  placeholder="e.g. 36.8"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              {/* SpO2 */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Blood Oxygen Saturation (SpO2 %)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={formData.spo2}
                  onChange={(e) => handleInputChange('spo2', e.target.value)}
                  placeholder="e.g. 99"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              {/* Measurement Date */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Measurement Date</label>
                <input
                  type="date"
                  disabled={!isEditing}
                  value={formData.measurementDate}
                  onChange={(e) => handleInputChange('measurementDate', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 6: EMERGENCY CONTACT */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'emergency' && (
          <div className="med-card p-6 sm:p-8 space-y-6 animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Emergency Contact Information</h2>
              <p className="text-xs text-slate-500 mt-0.5">Primary individual to contact in case of critical healthcare emergencies.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Contact Name *</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.emergencyName}
                  onChange={(e) => handleInputChange('emergencyName', e.target.value)}
                  placeholder="e.g. Jane Doe"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Relationship *</label>
                <select
                  disabled={!isEditing}
                  value={formData.emergencyRelation}
                  onChange={(e) => handleInputChange('emergencyRelation', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                >
                  <option value="">Select Relationship</option>
                  <option value="Spouse">Spouse / Partner</option>
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Child">Adult Child</option>
                  <option value="Friend">Close Friend</option>
                  <option value="Guardian">Legal Guardian</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Primary Emergency Phone *</label>
                <input
                  type="tel"
                  disabled={!isEditing}
                  value={formData.emergencyPhone}
                  onChange={(e) => handleInputChange('emergencyPhone', e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Alternate Emergency Phone</label>
                <input
                  type="tel"
                  disabled={!isEditing}
                  value={formData.emergencyAltPhone}
                  onChange={(e) => handleInputChange('emergencyAltPhone', e.target.value)}
                  placeholder="Optional second number"
                  className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1.5">Emergency Contact Address / Notes</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.emergencyAddress}
                  onChange={(e) => handleInputChange('emergencyAddress', e.target.value)}
                  placeholder="Street address or specific instructions"
                  className="w-full med-input p-3 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 7: HEALTHCARE PREFERENCES */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'preferences' && (
          <div className="med-card p-6 sm:p-8 space-y-6 animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Healthcare & Communication Preferences</h2>
              <p className="text-xs text-slate-500 mt-0.5">Customize your care experience and notification channels.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Preferred Hospital / Clinic Center</label>
                <select
                  disabled={!isEditing}
                  value={formData.preferredHospital}
                  onChange={(e) => handleInputChange('preferredHospital', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                >
                  <option value="MediCare Central Hospital">MediCare Central Hospital</option>
                  <option value="MediCare Cardiology Institute">MediCare Cardiology Institute</option>
                  <option value="MediCare Wellness Clinic">MediCare Wellness Clinic</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Default Consultation Mode</label>
                <select
                  disabled={!isEditing}
                  value={formData.preferredConsultationType}
                  onChange={(e) => handleInputChange('preferredConsultationType', e.target.value)}
                  className="w-full med-input p-3 disabled:bg-slate-50"
                >
                  <option value="Video Telehealth">Video Telehealth Consultation</option>
                  <option value="In-Person Hospital Visit">In-Person Hospital Visit</option>
                </select>
              </div>

              <div className="sm:col-span-2 pt-4 border-t border-slate-100 space-y-3">
                <h4 className="font-bold text-slate-900">Appointment Reminder Channels</h4>
                
                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!isEditing}
                    checked={formData.reminderEmail}
                    onChange={(e) => handleInputChange('reminderEmail', e.target.checked)}
                    className="w-4 h-4 accent-teal-600 rounded"
                  />
                  <div>
                    <div className="font-bold text-slate-900">Email Notifications</div>
                    <div className="text-[11px] text-slate-500">Receive appointment confirmations, reminders, and digital reports via email.</div>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!isEditing}
                    checked={formData.reminderSms}
                    onChange={(e) => handleInputChange('reminderSms', e.target.checked)}
                    className="w-4 h-4 accent-teal-600 rounded"
                  />
                  <div>
                    <div className="font-bold text-slate-900">SMS / Mobile Reminders</div>
                    <div className="text-[11px] text-slate-500">Receive critical SMS reminders 2 hours before scheduled consultations.</div>
                  </div>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 8: ACCOUNT & SECURITY */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'account' && (
          <div className="space-y-6 animate-fade-in">
            {/* Account Credentials */}
            <div className="med-card p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-900">Account Credentials & Security</h2>
                <p className="text-xs text-slate-500 mt-0.5">Manage login credentials, password updates, and session security.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Registered Email Address</label>
                  <input
                    type="text"
                    disabled
                    value={formData.email}
                    className="w-full med-input p-3 bg-slate-50 text-slate-700 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Security Role</label>
                  <input
                    type="text"
                    disabled
                    value="Verified Patient (Role: patient)"
                    className="w-full med-input p-3 bg-slate-50 text-teal-800 font-bold"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Password Security</h4>
                  <p className="text-[11px] text-slate-500">We recommend updating your password periodically.</p>
                </div>
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Send Password Reset Email
                </button>
              </div>
            </div>

            {/* Data Export & Privacy */}
            <div className="med-card p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-900">Health Data Export & Portability</h2>
                <p className="text-xs text-slate-500 mt-0.5">Download a complete copy of your personal medical records in structured JSON format.</p>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-teal-50/60 border border-teal-200">
                <div>
                  <div className="font-bold text-xs text-teal-950">Download Personal Health Record (JSON)</div>
                  <div className="text-[11px] text-teal-800 mt-0.5">Includes personal details, allergies, daily medications, and recorded vitals.</div>
                </div>
                <button
                  type="button"
                  onClick={handleExportData}
                  className="med-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Health Record</span>
                </button>
              </div>
            </div>

            {/* Account Deletion Request */}
            <div className="med-card p-6 sm:p-8 border-rose-200 space-y-4">
              <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
                <AlertTriangle className="w-4 h-4" />
                <span>Account Deletion & Data Removal</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Deleting your account removes all active health records, scheduled appointments, and diagnostic reports from MediCare AI in accordance with patient data retention regulations.
              </p>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                Request Account Deletion
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Account Deletion Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="med-card p-6 max-w-md w-full shadow-2xl space-y-4 animate-fade-in border-rose-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">Confirm Account Deletion Request</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Are you sure you want to request deletion of patient profile <strong className="text-slate-900">{formData.name}</strong> ({formData.email})?
              </p>
            </div>
            <div className="p-3 bg-rose-50 rounded-xl text-[11px] text-rose-900">
              For security compliance, an administrative confirmation link will be transmitted to your registered email address.
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteModalOpen(false);
                  triggerFeedback('info', 'Account deletion request submitted. Check your email for confirmation.');
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm"
              >
                Confirm Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
