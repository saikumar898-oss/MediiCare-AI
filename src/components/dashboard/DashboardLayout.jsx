import React, { useState } from 'react';
import { 
  Heart, 
  LogOut, 
  AlertTriangle, 
  CheckCircle2, 
  Stethoscope, 
  Building2, 
  User, 
  ShieldAlert
} from 'lucide-react';
import PatientDashboard from './PatientDashboard';
import DoctorDashboard from './DoctorDashboard';
import AdminDashboard from './AdminDashboard';
import IdCardModal from '../common/IdCardModal';
import MediCareChatWidget from '../common/MediCareChatWidget';
import { isFirebaseConfigured } from '../../config/firebaseConfig';
import { authService } from '../../services/authService';
import { CreditCard } from 'lucide-react';

export default function DashboardLayout({ user, onLogout, onUpdateUser }) {
  const [emailVerified, setEmailVerified] = useState(user?.emailVerified ?? true);
  const [verificationFeedback, setVerificationFeedback] = useState('');
  const [idCardOpen, setIdCardOpen] = useState(false);

  const handleVerifyEmailNow = async () => {
    if (!user) return;
    const success = await authService.verifyEmail(user.id);
    if (success) {
      setEmailVerified(true);
      setVerificationFeedback('Email address verified successfully!');
      setTimeout(() => setVerificationFeedback(''), 4000);
      if (onUpdateUser) {
        onUpdateUser({ ...user, emailVerified: true });
      }
    }
  };

  const getPortalLabel = (role) => {
    switch (role) {
      case 'doctor':
        return { label: "Doctor Workstation", badge: 'bg-emerald-50 text-emerald-800 border border-emerald-200' };
      case 'hospital_admin':
        return { label: "Hospital Administration", badge: 'bg-slate-100 text-[#0B1F33] border border-slate-300' };
      default:
        return { label: "Patient Portal", badge: 'bg-teal-50 text-[#0D9488] border border-teal-200' };
    }
  };

  const portalInfo = getPortalLabel(user?.role);

  return (
    <div className="min-h-screen bg-[#F5F8FA] text-[#172B3A] flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#DCE5EC] px-4 sm:px-8 py-3 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-teal-400 p-[1px] shadow-sm shrink-0">
              <div className="w-full h-full bg-[#0B1F33] rounded-[10px] flex items-center justify-center">
                <Heart className="w-5 h-5 text-cyan-400 fill-cyan-400/20" />
              </div>
            </div>
            <div>
              <div className="text-base font-extrabold tracking-wider text-[#0B1F33] uppercase flex items-center gap-1 font-mono">
                <span>MEDICARE</span>
                <span className="text-[#0D9488]">AI</span>
              </div>
              <div className="text-[11px] text-[#64748B] font-medium hidden sm:block">Healthcare Platform</div>
            </div>
          </div>

          {/* Current Portal Badge & Language Selector */}
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${portalInfo.badge}`}>
              {portalInfo.label}
            </span>
            <div className="hidden md:block">
            </div>
          </div>

          {/* Right Area: User Identity & Sign Out */}
          <div className="flex items-center gap-3">
            {/* User Profile Info */}
            <div className="flex items-center gap-2.5 pl-2 sm:border-l sm:border-[#DCE5EC]">
              <img
                src={user?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user?.name || 'User')}`}
                alt={user?.name || 'User'}
                className="w-8 h-8 rounded-lg object-cover border border-[#DCE5EC] shrink-0"
              />
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-[#172B3A] truncate max-w-[140px]">{user?.name}</div>
                <div className="text-[10px] text-[#64748B] capitalize">{user?.role?.replace('_', ' ')}</div>
              </div>
            </div>

            {/* ID Card Action */}
            <button
              onClick={() => setIdCardOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-[#0D9488] border border-teal-200 text-xs font-semibold cursor-pointer transition-colors"
              title="View & Print Official Medical ID Card"
            >
              <CreditCard className="w-3.5 h-3.5 text-[#0D9488]" />
              <span className="hidden sm:inline">Medical ID</span>
            </button>

            {/* Sign Out Action */}
            <button
              onClick={onLogout}
              className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-[#64748B] hover:text-rose-700 border border-[#DCE5EC] transition-colors cursor-pointer"
              title={"Sign Out"}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Email Verification Reminder Banner (if unverified) */}
      {!emailVerified && user && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between max-w-7xl mx-auto w-full">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Your account email (<span className="font-semibold text-slate-900">{user.email}</span>) is pending verification.
            </span>
          </div>
          <button
            onClick={handleVerifyEmailNow}
            className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            Verify Email
          </button>
        </div>
      )}

      {verificationFeedback && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs text-emerald-800 flex items-center justify-center max-w-7xl mx-auto w-full">
          <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600" />
          <span>{verificationFeedback}</span>
        </div>
      )}

      {/* Main Content Viewport — Strictly rendered according to authenticated user.role */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {user?.role === 'patient' && <PatientDashboard user={user} onUpdateUser={onUpdateUser} />}
        {user?.role === 'doctor' && <DoctorDashboard user={user} onUpdateUser={onUpdateUser} />}
        {user?.role === 'hospital_admin' && <AdminDashboard user={user} onUpdateUser={onUpdateUser} />}
        {(!user || !['patient', 'doctor', 'hospital_admin'].includes(user.role)) && (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
            <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-2" />
            <h3 className="text-base font-bold text-slate-900">Unauthorized Portal Access</h3>
            <p className="text-xs text-slate-500 mt-1">Please log in with an authorized account.</p>
          </div>
        )}
      </main>

      {/* ID Card Modal */}
      <IdCardModal
        user={user}
        isOpen={idCardOpen}
        onClose={() => setIdCardOpen(false)}
      />

      {/* Footer */}
      <footer className="border-t border-[#DCE5EC] py-5 px-6 text-center text-xs text-[#64748B] bg-white">
        MediCare AI Platform • Role-Enforced Healthcare Ecosystem
      </footer>

      {/* Production-Ready Google Gemini MediCare AI Chatbot */}
      <MediCareChatWidget currentUser={user} />
    </div>
  );
}
