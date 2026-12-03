import React, { useState } from 'react';
import { 
  Stethoscope, 
  User, 
  ShieldCheck, 
  ShieldAlert, 
  Building2, 
  Calendar, 
  Clock, 
  Phone, 
  Mail, 
  FileText, 
  Award, 
  Save, 
  CheckCircle2, 
  AlertCircle, 
  Camera, 
  Globe, 
  DollarSign,
  AlertTriangle,
  Lock,
  Sparkles,
  Edit3,
  RotateCcw
} from 'lucide-react';
import { firestoreService } from '../../services/firestoreService';
import { storageService } from '../../services/storageService';
import { authService } from '../../services/authService';

export default function DoctorProfileView({ user, onUpdateUser }) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Doctor Profile Form State
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
    specialty: user?.specialty || 'Cardiovascular Medicine',
    qualifications: user?.qualifications || 'MD, FACC, Harvard Medical School',
    registrationNumber: user?.registrationNumber || 'MCI-REG-849204',
    issuingAuthority: user?.issuingAuthority || 'Medical Council of India / State Board',
    experienceYears: user?.experienceYears || '14',
    hospital: user?.hospital || 'MediCare Central Hospital',
    department: user?.department || 'Cardiovascular Center',
    bio: user?.bio || 'Senior cardiologist specializing in interventional cardiology, preventive hypertension management, and non-invasive vascular diagnostics.',
    consultationTypes: user?.consultationTypes || ['Video Telehealth', 'In-Person Hospital Visit'],
    consultationFee: user?.consultationFee || '120',
    availableDays: user?.availableDays || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    workingHoursStart: user?.workingHoursStart || '09:00',
    workingHoursEnd: user?.workingHoursEnd || '17:00',
    slotDurationMinutes: user?.slotDurationMinutes || 30,
    phone: user?.phone || '+1 (555) 987-6543',
    languages: user?.languages || ['English', 'Spanish'],
    approvalStatus: user?.approvalStatus || user?.doctorStatus || 'approved'
  });

  const triggerFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toggleDay = (day) => {
    setFormData(prev => {
      const days = prev.availableDays.includes(day)
        ? prev.availableDays.filter(d => d !== day)
        : [...prev.availableDays, day];
      return { ...prev, availableDays: days };
    });
  };

  // Photo Upload
  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingPhoto(true);
      const uid = user?.id || user?.uid;
      const res = await storageService.uploadAvatar(file, uid);

      setFormData(prev => ({ ...prev, avatar: res.downloadUrl }));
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

  // Save changes
  const handleSave = async (e) => {
    if (e) e.preventDefault();

    try {
      setLoading(true);
      const uid = user?.id || user?.uid;

      const profilePayload = {
        name: formData.name.trim(),
        specialty: formData.specialty.trim(),
        qualifications: formData.qualifications.trim(),
        registrationNumber: formData.registrationNumber.trim(),
        issuingAuthority: formData.issuingAuthority.trim(),
        experienceYears: Number(formData.experienceYears) || 0,
        hospital: formData.hospital.trim(),
        department: formData.department.trim(),
        bio: formData.bio.trim(),
        consultationTypes: formData.consultationTypes,
        consultationFee: Number(formData.consultationFee) || 0,
        availableDays: formData.availableDays,
        workingHoursStart: formData.workingHoursStart,
        workingHoursEnd: formData.workingHoursEnd,
        slotDurationMinutes: Number(formData.slotDurationMinutes) || 30,
        phone: formData.phone.trim(),
        languages: formData.languages,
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
      triggerFeedback('success', 'Doctor credentials and schedule updated.');
    } catch (err) {
      triggerFeedback('error', err.message || 'Failed to save doctor profile.');
    } finally {
      setLoading(false);
    }
  };

  const allDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const getStatusBadge = (status) => {
    switch (status) {
      case 'approved':
        return { label: 'Verified & Approved', icon: ShieldCheck, color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
      case 'pending':
        return { label: 'Credential Review Pending', icon: Clock, color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'suspended':
        return { label: 'Suspended by Governance', icon: ShieldAlert, color: 'bg-rose-100 text-rose-800 border-rose-200' };
      default:
        return { label: 'Review Required', icon: AlertCircle, color: 'bg-slate-100 text-slate-800 border-slate-200' };
    }
  };

  const statusInfo = getStatusBadge(formData.approvalStatus);
  const StatusIcon = statusInfo.icon;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Toast Feedback */}
      {feedback.message && (
        <div className={`p-4 rounded-xl border flex items-center justify-between animate-fade-in ${
          feedback.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
            : 'bg-rose-50 border-rose-200 text-rose-900'
        }`}>
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
            <span>{feedback.message}</span>
          </div>
        </div>
      )}

      {/* 1. DOCTOR PROFILE HEADER */}
      <div className="med-card p-6 sm:p-8 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            {/* Avatar */}
            <div className="relative group shrink-0">
              <img
                src={formData.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(formData.name || 'Doctor')}`}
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

            {/* Doctor Credentials Summary */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{formData.name}</h1>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusInfo.color}`}>
                  <StatusIcon className="w-3 h-3" />
                  <span>{statusInfo.label}</span>
                </span>
              </div>
              <p className="text-xs font-bold text-teal-800">
                {formData.specialty} • {formData.hospital}
              </p>
              <p className="text-xs text-slate-500">
                Reg No: <span className="font-mono font-bold text-slate-700">{formData.registrationNumber}</span> • {formData.experienceYears} Years Experience
              </p>
            </div>
          </div>

          {/* Edit Actions */}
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
                  onClick={() => setIsEditing(false)}
                  disabled={loading}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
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
      </div>

      {/* 2. CREDENTIALS & CLINICAL DETAILS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Professional Details */}
        <div className="med-card p-6 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Award className="w-4 h-4 text-teal-600" />
            <span>Medical Qualifications & Registration</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Full Name & Honorific</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Medical Registration Number</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.registrationNumber}
                onChange={(e) => handleInputChange('registrationNumber', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-mono font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Issuing Authority / Medical Council</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.issuingAuthority}
                onChange={(e) => handleInputChange('issuingAuthority', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Qualifications & Academic Degrees</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.qualifications}
                onChange={(e) => handleInputChange('qualifications', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Years of Active Clinical Practice</label>
              <input
                type="number"
                disabled={!isEditing}
                value={formData.experienceYears}
                onChange={(e) => handleInputChange('experienceYears', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Practice & Affiliation */}
        <div className="med-card p-6 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="w-4 h-4 text-cyan-600" />
            <span>Hospital Affiliation & Practice</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Clinical Department</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.department}
                onChange={(e) => handleInputChange('department', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Affiliated Hospital / Medical Institute</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.hospital}
                onChange={(e) => handleInputChange('hospital', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Consultation Fee ($ / USD)</label>
              <input
                type="number"
                disabled={!isEditing}
                value={formData.consultationFee}
                onChange={(e) => handleInputChange('consultationFee', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-mono font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Clinic Phone Contact</label>
              <input
                type="tel"
                disabled={!isEditing}
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Professional Biography</label>
              <textarea
                rows={3}
                disabled={!isEditing}
                value={formData.bio}
                onChange={(e) => handleInputChange('bio', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 resize-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. SCHEDULE & APPOINTMENT SETTINGS */}
      <div className="med-card p-6 space-y-4">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Calendar className="w-4 h-4 text-teal-600" />
          <span>Available Working Days & Consultation Hours</span>
        </h3>

        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-2">Available Consulting Days</label>
            <div className="flex flex-wrap gap-2">
              {allDays.map((day) => {
                const isSelected = formData.availableDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={!isEditing}
                    onClick={() => toggleDay(day)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    } disabled:opacity-80`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Clinic Start Time</label>
              <input
                type="time"
                disabled={!isEditing}
                value={formData.workingHoursStart}
                onChange={(e) => handleInputChange('workingHoursStart', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Clinic End Time</label>
              <input
                type="time"
                disabled={!isEditing}
                value={formData.workingHoursEnd}
                onChange={(e) => handleInputChange('workingHoursEnd', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Slot Duration (Minutes)</label>
              <select
                disabled={!isEditing}
                value={formData.slotDurationMinutes}
                onChange={(e) => handleInputChange('slotDurationMinutes', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              >
                <option value={15}>15 Minutes (Brief Review)</option>
                <option value={30}>30 Minutes (Standard Consultation)</option>
                <option value={45}>45 Minutes (Comprehensive Assessment)</option>
                <option value={60}>60 Minutes (Initial Intake)</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
