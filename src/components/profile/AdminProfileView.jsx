import React, { useState } from 'react';
import { 
  Building2, 
  ShieldCheck, 
  User, 
  Mail, 
  Phone, 
  Lock, 
  Key, 
  Clock, 
  Award, 
  CheckCircle2, 
  AlertCircle, 
  Camera, 
  Save, 
  Edit3, 
  RotateCcw,
  Sparkles,
  Shield,
  FileText
} from 'lucide-react';
import { firestoreService } from '../../services/firestoreService';
import { storageService } from '../../services/storageService';
import { authService } from '../../services/authService';

export default function AdminProfileView({ user, onUpdateUser }) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Admin Profile State
  const [formData, setFormData] = useState({
    name: user?.name || 'Administrator',
    email: user?.email || '',
    avatar: user?.avatar || '',
    adminId: user?.adminId || `ADM-GOV-${(user?.id || user?.uid || '8492').slice(0, 6).toUpperCase()}`,
    organization: user?.organization || 'MediCare Health System & Hospitals Group',
    department: user?.department || 'Executive Hospital Administration & Clinical Governance',
    designation: user?.designation || 'Hospital System Administrator',
    phone: user?.phone || '+1 (555) 432-8900',
    assignedScope: 'Full Hospital Operational & Governance Clearance',
    twoFactorEnabled: true,
    notificationEmails: true,
    auditAlerts: true
  });

  const triggerFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Avatar Upload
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
      triggerFeedback('success', 'Admin profile photo updated.');
    } catch (err) {
      triggerFeedback('error', err.message || 'Failed to upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();

    try {
      setLoading(true);
      const uid = user?.id || user?.uid;

      const profilePayload = {
        name: formData.name.trim(),
        organization: formData.organization.trim(),
        department: formData.department.trim(),
        designation: formData.designation.trim(),
        phone: formData.phone.trim(),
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
      triggerFeedback('success', 'Administrator details saved.');
    } catch (err) {
      triggerFeedback('error', err.message || 'Failed to update administrator profile.');
    } finally {
      setLoading(false);
    }
  };

  const permissions = [
    { title: 'Clinician Credential Verification', desc: 'Approve, suspend, or reject physician registration documents and clinical practice privileges.' },
    { title: 'Department & Specialty Governance', desc: 'Configure hospital departments, clinical heads, and specialist availability.' },
    { title: 'Operational Appointment Audits', desc: 'Inspect scheduling queues, hospital capacity, and resolve double-booking anomalies.' },
    { title: 'Security & Audit Trail Log Access', desc: 'Immutable inspection of administrative actions and user permission changes.' }
  ];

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

      {/* 1. ADMIN HEADER */}
      <div className="med-card p-6 sm:p-8 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            <div className="relative group shrink-0">
              <img
                src={formData.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(formData.name || 'Admin')}`}
                alt={formData.name}
                className="w-24 h-24 rounded-2xl object-cover border-2 border-violet-500/30 shadow-md bg-slate-100"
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

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{formData.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-800 border border-violet-200">
                  {formData.adminId}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Authorized Hospital Governance</span>
                </span>
              </div>
              <p className="text-xs font-bold text-slate-700">
                {formData.designation} • {formData.organization}
              </p>
              <p className="text-xs text-slate-500">
                Official Email: <span className="font-mono text-slate-700 font-semibold">{formData.email}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="med-btn-primary px-5 py-2.5 text-xs flex items-center justify-center gap-1.5 w-full sm:w-auto cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Admin Profile</span>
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

      {/* 2. ADMINISTRATIVE CREDENTIALS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="med-card p-6 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="w-4 h-4 text-violet-600" />
            <span>Institutional Details</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Administrator Full Name</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Official Designation</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.designation}
                onChange={(e) => handleInputChange('designation', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Department / Branch</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.department}
                onChange={(e) => handleInputChange('department', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Healthcare Organization</label>
              <input
                type="text"
                disabled={!isEditing}
                value={formData.organization}
                onChange={(e) => handleInputChange('organization', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Official Contact Phone</label>
              <input
                type="tel"
                disabled={!isEditing}
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="w-full med-input p-3 disabled:bg-slate-50 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Access Scope & Permissions */}
        <div className="med-card p-6 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span>Assigned Permissions & Security Scope</span>
          </h3>

          <div className="space-y-3">
            {permissions.map((perm, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{perm.title}</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed pl-5">
                  {perm.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
