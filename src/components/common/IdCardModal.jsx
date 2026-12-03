import React, { useState } from 'react';
import { 
  Heart, 
  Printer, 
  Copy, 
  Check, 
  X, 
  ShieldCheck, 
  QrCode, 
  Building2, 
  User, 
  Calendar,
  Sparkles
} from 'lucide-react';

export default function IdCardModal({ isOpen, onClose, user }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !user) return null;

  const role = user.role || 'patient';
  const assignedId = user.assignedId || user.medicalId || (
    role === 'doctor' 
      ? `DOC-${new Date().getFullYear()}-000101` 
      : role === 'hospital_admin' 
      ? `ADM-${new Date().getFullYear()}-000001` 
      : `PAT-${new Date().getFullYear()}-000101`
  );

  const handleCopyId = () => {
    navigator.clipboard.writeText(assignedId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const getRoleHeader = () => {
    switch (role) {
      case 'doctor':
        return {
          title: 'Practitioner Clinical Credential ID',
          badge: 'bg-emerald-700 text-white',
          themeColor: 'from-emerald-800 to-teal-900',
          accentBorder: 'border-emerald-500/40'
        };
      case 'hospital_admin':
        return {
          title: 'Hospital Governance Clearance ID',
          badge: 'bg-violet-700 text-white',
          themeColor: 'from-violet-900 to-indigo-950',
          accentBorder: 'border-violet-500/40'
        };
      default:
        return {
          title: 'Patient Health Identification Card',
          badge: 'bg-teal-700 text-white',
          themeColor: 'from-[#0B1F33] via-[#0D9488] to-[#061525]',
          accentBorder: 'border-teal-400/40'
        };
    }
  };

  const headerInfo = getRoleHeader();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm animate-fade-in print:p-0 print:bg-white">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden print:border-0 print:shadow-none">
        
        {/* Modal Controls (Hidden in Print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>Official MediCare AI Identification</span>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PRINTABLE ID CARD CONTAINER */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className={`rounded-2xl p-6 text-white bg-gradient-to-br ${headerInfo.themeColor} shadow-xl relative overflow-hidden border ${headerInfo.accentBorder}`}>
            
            {/* Background pattern */}
            <div 
              className="absolute inset-0 opacity-10 pointer-events-none"
              style={{
                backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
                backgroundSize: '16px 16px'
              }}
            />

            {/* Header: Logo & Role */}
            <div className="flex items-center justify-between border-b border-white/15 pb-4 relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center">
                  <Heart className="w-5 h-5 text-cyan-300 fill-cyan-300/30" />
                </div>
                <div>
                  <div className="text-sm font-extrabold tracking-wider text-white font-mono uppercase">
                    MediCare <span className="text-cyan-300">AI</span>
                  </div>
                  <div className="text-[10px] text-slate-300">{headerInfo.title}</div>
                </div>
              </div>

              <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${headerInfo.badge}`}>
                {role.replace('_', ' ')}
              </span>
            </div>

            {/* Center Identity Information */}
            <div className="flex items-center gap-4 py-5 relative z-10">
              <img
                src={user.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name || 'User')}`}
                alt={user.name}
                className="w-20 h-20 rounded-xl object-cover border-2 border-white/30 bg-slate-900 shadow-md shrink-0"
              />
              <div className="space-y-1 min-w-0">
                <h3 className="text-lg font-bold text-white tracking-tight truncate">{user.name}</h3>
                <p className="text-xs text-cyan-200 font-medium truncate">
                  {user.specialty || user.department || 'Primary Healthcare Enrollee'}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-300 pt-1">
                  <Building2 className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                  <span className="truncate">{user.hospital || 'MediCare Health Network'}</span>
                </div>
              </div>
            </div>

            {/* Footer: ID & Verification */}
            <div className="pt-3 border-t border-white/15 flex items-center justify-between relative z-10">
              <div>
                <span className="block text-[9px] uppercase tracking-wider text-slate-300">Permanent System ID</span>
                <span className="text-sm font-mono font-extrabold text-cyan-300 tracking-wider">
                  {assignedId}
                </span>
              </div>

              <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified Active</span>
              </div>
            </div>
          </div>

          {/* Quick Details List */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] uppercase font-bold">Registered Contact</span>
              <span className="text-slate-900 font-semibold truncate block mt-0.5">{user.email}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] uppercase font-bold">Issue / Verification Date</span>
              <span className="text-slate-900 font-semibold block mt-0.5 font-mono">
                {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Current Active Term'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls (Hidden in Print) */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={handleCopyId}
            className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700 font-bold">Copied Permanent ID</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-500" />
                <span>Copy ID: {assignedId}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 py-2.5 px-3 rounded-xl med-btn-primary text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Official ID Card</span>
          </button>
        </div>
      </div>
    </div>
  );
}
