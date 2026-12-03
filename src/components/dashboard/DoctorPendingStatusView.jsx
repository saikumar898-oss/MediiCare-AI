import React, { useState, useEffect } from 'react';
import { 
  Stethoscope, 
  Clock, 
  ShieldCheck, 
  FileText, 
  AlertCircle, 
  LogOut, 
  Heart, 
  CheckCircle2, 
  PhoneCall, 
  Building2,
  Lock,
  RefreshCw
} from 'lucide-react';
import { firestoreService } from '../../services/firestoreService';

export default function DoctorPendingStatusView({ user, onLogout, onRefreshUser }) {
  const [profile, setProfile] = useState(user);
  const [refreshing, setRefreshing] = useState(false);
  const [resolvedDisplayId, setResolvedDisplayId] = useState(user?.medicalId || user?.assignedId || '');

  const status = profile?.doctorStatus || profile?.status || user?.doctorStatus || user?.status || 'pending_verification';
  const isApproved = status === 'approved';
  const isRejected = status === 'rejected';
  const isSuspended = status === 'suspended';
  const isUnderReview = status === 'under_review';

  // Real-time listener for doctor's approval in Firestore
  useEffect(() => {
    const doctorUid = user?.uid || user?.id;
    if (!doctorUid) return;

    // Resolve stable display ID if currently missing or DOC-PENDING
    firestoreService.resolveCanonicalDoctorIdentity(doctorUid).then(identity => {
      if (identity?.displayId && identity.displayId !== 'DOC-PENDING') {
        setResolvedDisplayId(identity.displayId);
      }
      if (identity?.details?.doctorStatus === 'approved' || identity?.details?.status === 'approved') {
        setProfile(prev => ({ ...prev, ...identity.details, doctorStatus: 'approved' }));
        if (onRefreshUser) onRefreshUser({ ...user, ...identity.details, doctorStatus: 'approved' });
      }
    }).catch(err => console.warn('[DoctorPendingView] Identity resolution notice:', err));

    const unsub = firestoreService.subscribeUserProfile(doctorUid, (cloudProfile) => {
      if (cloudProfile) {
        setProfile(prev => ({ ...prev, ...cloudProfile }));
        if (cloudProfile.medicalId && cloudProfile.medicalId !== 'DOC-PENDING') {
          setResolvedDisplayId(cloudProfile.medicalId);
        }
        if (cloudProfile.doctorStatus === 'approved') {
          if (onRefreshUser) onRefreshUser({ ...user, ...cloudProfile });
        }
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.uid, user?.id]);

  const handleManualRefresh = async () => {
    const doctorUid = user?.uid || user?.id;
    if (!doctorUid) {
      window.location.reload();
      return;
    }

    try {
      setRefreshing(true);
      const identity = await firestoreService.resolveCanonicalDoctorIdentity(doctorUid);
      const latestUserDoc = await firestoreService.getUserProfile(doctorUid);

      const merged = {
        ...user,
        ...(latestUserDoc || {}),
        doctorStatus: latestUserDoc?.doctorStatus || identity?.details?.doctorStatus || identity?.details?.status || status,
        medicalId: identity?.displayId || latestUserDoc?.medicalId || resolvedDisplayId
      };

      setProfile(merged);
      if (identity?.displayId) setResolvedDisplayId(identity.displayId);

      if (onRefreshUser) {
        onRefreshUser(merged);
      }

      if (merged.doctorStatus === 'approved') {
        return;
      }
    } catch (err) {
      console.warn('Manual refresh check notice:', err);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020817] text-slate-100 flex flex-col justify-between p-4 sm:p-8 selection:bg-cyan-500 selection:text-slate-950 relative">
      {/* Top Header */}
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between py-2 border-b border-white/10 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-teal-400 p-[1px] shadow-sm">
            <div className="w-full h-full bg-[#020817] rounded-[10px] flex items-center justify-center">
              <Heart className="w-5 h-5 text-cyan-400 fill-cyan-400/20" />
            </div>
          </div>
          <div>
            <div className="text-base font-extrabold tracking-wider text-white uppercase flex items-center gap-1 font-mono">
              <span>MEDICARE</span>
              <span className="text-cyan-400">AI</span>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">Clinician Credentialing Gateway</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 border border-white/10 transition-colors text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Status Container */}
      <main className="max-w-2xl mx-auto w-full my-8 space-y-6 relative z-10">
        <div className="p-6 sm:p-8 rounded-3xl bg-white/5 border border-white/10 shadow-2xl backdrop-blur-md space-y-6">
          
          {/* Status Icon & Banner */}
          <div className="text-center space-y-3">
            {isRejected || isSuspended ? (
              <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto animate-pulse">
                <AlertCircle className="w-8 h-8" />
              </div>
            ) : isUnderReview ? (
              <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto animate-pulse">
                <Clock className="w-8 h-8" />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto animate-pulse">
                <ShieldCheck className="w-8 h-8" />
              </div>
            )}

            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider border shadow-sm"
              style={{
                backgroundColor: isRejected || isSuspended ? 'rgba(244, 63, 94, 0.1)' : isUnderReview ? 'rgba(6, 182, 212, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                borderColor: isRejected || isSuspended ? 'rgba(244, 63, 94, 0.3)' : isUnderReview ? 'rgba(6, 182, 212, 0.3)' : 'rgba(245, 158, 11, 0.3)',
                color: isRejected || isSuspended ? '#fda4af' : isUnderReview ? '#67e8f9' : '#fde047'
              }}
            >
              <span>Application Status: {status.replace('_', ' ')}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {isRejected
                ? 'Credential Verification Unsuccessful'
                : isSuspended
                ? 'Doctor Account Temporarily Suspended'
                : isUnderReview
                ? 'Application Under Active Review'
                : 'Doctor Credential Verification in Progress'}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
              {isRejected
                ? 'Our administrative board was unable to verify the submitted state medical board documents. Please contact hospital relations.'
                : isSuspended
                ? 'Access to the Doctor Workstation and prescribing tools has been temporarily restricted by hospital administration.'
                : isUnderReview
                ? 'A credentialing officer is currently reviewing your medical license and qualification degrees. Protected clinical operations are restricted until approved.'
                : 'Thank you for applying to practice on MediCare AI. Your credentials have been queued for administrative audit.'}
            </p>
          </div>

          {/* Clinician Application Details Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#030d1b] border border-white/10 space-y-3 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="font-bold text-white uppercase text-[11px] tracking-wider">Application Summary</span>
              <span className="font-mono font-bold text-teal-400 bg-teal-950/80 px-2.5 py-0.5 rounded border border-teal-800/50">
                {resolvedDisplayId || profile?.medicalId || user?.medicalId || 'DOC-PENDING'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-slate-300">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Applicant</span>
                <span className="font-bold text-white">{profile?.name || user?.name}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Registered Email</span>
                <span className="font-mono text-slate-300">{profile?.email || user?.email}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Specialty & Dept</span>
                <span>{profile?.specialty || user?.specialty || 'Cardiovascular Medicine'} — {profile?.department || user?.department || 'Cardiovascular Center'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Hospital Affiliation</span>
                <span>{profile?.hospital || user?.hospital || 'MediCare Central Hospital'}</span>
              </div>
            </div>
          </div>

          {/* Security Notice */}
          <div className="p-4 rounded-xl bg-cyan-950/40 border border-cyan-500/20 text-xs text-cyan-200 flex items-start gap-3">
            <Lock className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold block">Patient Safety & Zero-Trust Governance</span>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                To prevent unauthorized prescribing or unverified clinical consultations, Doctor Workstation tools remain locked until state board clearance is confirmed. Turnaround typically takes 12–24 hours.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-lg transition-all cursor-pointer text-center flex items-center justify-center gap-2 disabled:opacity-70"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Verifying Credentials with Cloud...' : 'Refresh Verification Status'}</span>
            </button>
            <button
              onClick={onLogout}
              className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              Log Out
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center text-[11px] text-slate-500 py-3 border-t border-white/10">
        MediCare AI Clinical Governance • Credentialing & Medical Standards Board
      </footer>
    </div>
  );
}
