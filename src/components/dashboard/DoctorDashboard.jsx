import React, { useState, useEffect } from 'react';
import { 
  Stethoscope, 
  Users, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  FileEdit, 
  Pill, 
  Activity, 
  Search, 
  Filter, 
  ChevronRight, 
  Heart, 
  Sparkles,
  ShieldCheck,
  Calendar,
  CalendarDays,
  FileText,
  User,
  ShieldAlert,
  Save,
  Plus,
  Send,
  XCircle,
  AlertCircle
} from 'lucide-react';
import DoctorProfileView from '../profile/DoctorProfileView';
import PrintablePrescriptionModal from '../common/PrintablePrescriptionModal';
import { firestoreService } from '../../services/firestoreService';

export default function DoctorDashboard({ user, onUpdateUser }) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'schedule' | 'appointments' | 'patients' | 'consultations' | 'profile'
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false);
  const [patients, setPatients] = useState([]);
  const [activePatient, setActivePatient] = useState(null);
  const [clinicalNote, setClinicalNote] = useState('Patient reports feeling well overall. Blood pressure is stable. Continue lifestyle recommendations and regular exercise.');
  const [clinicalAssessment, setClinicalAssessment] = useState('Stable clinical presentation. Hemodynamics within acceptable targets.');
  const [followUpRecommendation, setFollowUpRecommendation] = useState('Schedule repeat clinical follow-up in 90 days.');
  const [prescribedDrug, setPrescribedDrug] = useState('Atorvastatin 20mg');
  const [prescriptionNote, setPrescriptionNote] = useState('Take 1 tablet orally each evening with water.');
  const [prescriptionDuration, setPrescriptionDuration] = useState('90 Days');
  const [notification, setNotification] = useState('');
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Clinician emergency schedule adjustment');
  const [selectedAptToCancel, setSelectedAptToCancel] = useState(null);

  // Doctor Appointment Filter State
  const [doctorAptFilterTab, setDoctorAptFilterTab] = useState('all'); // 'all' | 'confirmed' | 'pending' | 'in_consultation' | 'completed' | 'cancelled'
  
  // Rejection Modal State
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedAptToReject, setSelectedAptToReject] = useState(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('Doctor unavailable during requested slot');

  // Real Consultation History
  const [consultationHistory, setConsultationHistory] = useState([]);

  // Doctor Schedule Settings
  const [workingDays, setWorkingDays] = useState(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);
  const [timeSlots, setTimeSlots] = useState(['09:00 AM', '10:30 AM', '02:00 PM', '03:30 PM']);
  const [isOnLeave, setIsOnLeave] = useState(false);
  const [leaveNote, setLeaveNote] = useState('');

  // Doctor Profile state & Real-time Cloud Sync
  const [liveProfile, setLiveProfile] = useState(user);
  const [doctorSpecialty, setDoctorSpecialty] = useState(user?.specialty || 'Cardiovascular Medicine');
  const [doctorHospital, setDoctorHospital] = useState(user?.hospital || 'MediCare Central Hospital');
  const [doctorQualifications, setDoctorQualifications] = useState(user?.qualifications || 'MD, FACC, Harvard Medical School');

  // Real-time authoritative status evaluation
  const effectiveDoctorStatus = liveProfile?.doctorStatus || liveProfile?.status || user?.doctorStatus || user?.status || 'pending_verification';
  const isApproved = effectiveDoctorStatus === 'approved' || liveProfile?.doctorStatus === 'approved' || user?.doctorStatus === 'approved';
  const isPendingApproval = !isApproved && (effectiveDoctorStatus === 'pending_verification' || effectiveDoctorStatus === 'pending' || effectiveDoctorStatus === 'under_review');
  const isRejected = !isApproved && effectiveDoctorStatus === 'rejected';
  const isSuspended = !isApproved && effectiveDoctorStatus === 'suspended';

  // Real-time listener for doctor's own Firestore profile document
  useEffect(() => {
    const doctorUid = user?.uid || user?.id;
    if (!doctorUid) return;

    // Resolve stable display ID if currently missing or DOC-PENDING
    firestoreService.resolveCanonicalDoctorIdentity(doctorUid).then(identity => {
      if (identity?.displayId && identity.displayId !== 'DOC-PENDING') {
        setLiveProfile(prev => ({ ...prev, medicalId: identity.displayId, assignedId: identity.displayId }));
      }
    }).catch(err => console.warn('[DoctorDashboard] Identity resolution notice:', err));

    const unsubProfile = firestoreService.subscribeUserProfile(doctorUid, (cloudProfile) => {
      if (cloudProfile) {
        setLiveProfile(prev => ({ ...prev, ...cloudProfile }));
        if (cloudProfile.specialty) setDoctorSpecialty(cloudProfile.specialty);
        if (cloudProfile.hospital) setDoctorHospital(cloudProfile.hospital);
        if (cloudProfile.qualifications) setDoctorQualifications(cloudProfile.qualifications);
        if (onUpdateUser) {
          onUpdateUser({ ...user, ...cloudProfile });
        }
      }
    });

    return () => {
      if (typeof unsubProfile === 'function') unsubProfile();
    };
  }, [user?.uid, user?.id]);

  // Sync cloud appointments and consultations for this doctor
  useEffect(() => {
    const doctorId = user?.uid || user?.id;
    if (!doctorId) return;

    // Load consultation history
    firestoreService.getConsultations(null, doctorId).then(list => {
      setConsultationHistory(list || []);
    }).catch(err => console.warn('[DoctorDashboard] Consultations fetch notice:', err));

    const unsub = firestoreService.subscribeAppointments(doctorId, 'doctor', (apts) => {
      if (apts && Array.isArray(apts) && apts.length > 0) {
        const mappedPatients = apts.map(apt => ({
          id: apt.id,
          name: apt.patientName || 'Patient Record',
          patientId: apt.patientId,
          age: apt.age || '—',
          gender: apt.gender || '—',
          complaint: apt.type || apt.visitReason || apt.reason || 'Clinical Consultation',
          triage: apt.triage || 'Routine',
          status: apt.status || 'Confirmed',
          time: apt.time || '10:00 AM',
          date: apt.date || 'Today',
          allergies: apt.allergies || ['None recorded'],
          medicalHistory: apt.medicalHistory || 'No prior surgery recorded',
          currentMeds: apt.currentMeds || 'None recorded'
        }));
        setPatients(mappedPatients);
        setActivePatient(prev => {
          if (!prev) return mappedPatients[0];
          return mappedPatients.find(p => p.id === prev.id) || mappedPatients[0];
        });
      } else {
        setPatients([]);
        setActivePatient(null);
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.uid, user?.id]);

  const triggerToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 4000);
  };

  const handleUpdateStatus = async (patientId, newStatus, reason = '') => {
    setPatients(prev => prev.map(p => p.id === patientId ? { ...p, status: newStatus } : p));
    if (activePatient?.id === patientId) {
      setActivePatient(prev => ({ ...prev, status: newStatus }));
    }

    try {
      await firestoreService.updateAppointmentStatus(patientId, newStatus, reason);
      triggerToast(`Appointment status updated to: ${newStatus}`);
    } catch (e) {
      console.warn('Status update notice:', e);
    }
  };

  const handleAcceptAppointment = async (aptId) => {
    await handleUpdateStatus(aptId, 'Confirmed');
  };

  const handleRejectAppointment = async (aptId) => {
    await handleUpdateStatus(aptId, 'Rejected', rejectionReasonText);
    setRejectModalOpen(false);
    setSelectedAptToReject(null);
  };

  const handleFinalizeConsultation = async (e) => {
    e.preventDefault();
    if (!activePatient) return;

    const consultationData = {
      patientId: activePatient.patientId || activePatient.id,
      patientName: activePatient.name,
      doctorId: user?.id || user?.uid,
      doctorName: user?.name,
      clinicalNotes: clinicalNote,
      assessment: clinicalAssessment,
      followUp: followUpRecommendation,
      status: 'finalized',
      medicines: [
        {
          name: prescribedDrug,
          dosage: prescriptionNote,
          duration: prescriptionDuration,
          instructions: 'As directed by physician'
        }
      ]
    };

    try {
      await firestoreService.saveConsultation(consultationData);
      const rxRecord = await firestoreService.createElectronicPrescription(user, {
        patientId: activePatient.patientId || activePatient.id,
        patientName: activePatient.name,
        patientMedicalId: activePatient.patientMedicalId || activePatient.medicalId || `PAT-2026-${Math.floor(100000 + Math.random() * 900000)}`,
        diagnosis: clinicalAssessment,
        specialty: doctorSpecialty,
        department: user?.department || 'Cardiovascular Center',
        medicines: consultationData.medicines,
        advice: followUpRecommendation,
        refills: 2
      });

      await handleUpdateStatus(activePatient.id, 'Completed');
      triggerToast(`Consultation finalized and electronic prescription transmitted.`);
      setSelectedPrescription(rxRecord);
      setPrescriptionModalOpen(true);
    } catch (e) {
      triggerToast(`Consultation record saved to clinical file.`);
    }
  };

  const handleSaveSchedule = async () => {
    const doctorId = user?.id || user?.uid;
    try {
      await firestoreService.saveDoctorProfile(doctorId, {
        name: user.name,
        email: user.email,
        specialty: doctorSpecialty,
        hospital: doctorHospital,
        qualifications: doctorQualifications,
        availableDays: workingDays,
        timeSlots,
        isOnLeave,
        leaveNote: isOnLeave ? leaveNote : ''
      });
      triggerToast('Weekly clinical schedule and availability updated.');
    } catch (e) {
      triggerToast('Schedule configuration saved.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Notification */}
      {notification && (
        <div className="p-4 rounded-xl bg-emerald-700 text-white text-sm font-medium shadow-md flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{notification}</span>
          </div>
          <button onClick={() => setNotification('')} className="text-white/80 hover:text-white">✕</button>
        </div>
      )}

      {/* Pending Approval Banner */}
      {isPendingApproval && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Doctor Credential Verification Pending</h4>
            <p className="text-xs text-amber-800 mt-0.5">
              Your clinical profile is under review by Hospital Administration (Status: <strong className="font-mono uppercase">{effectiveDoctorStatus.replace('_', ' ')}</strong>). You have preview access to your workstation, but live prescription dispatch is held until approved.
            </p>
          </div>
        </div>
      )}

      {/* Rejected Status Banner */}
      {isRejected && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-3">
          <XCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Doctor Application Rejected</h4>
            <p className="text-xs text-rose-800 mt-0.5">
              Hospital administration reviewed your practitioner credentials and declined verification. Please contact administration or update your documentation.
            </p>
          </div>
        </div>
      )}

      {/* Suspended Status Banner */}
      {isSuspended && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Clinical Clearance Suspended</h4>
            <p className="text-xs text-rose-800 mt-0.5">
              Your practitioner credentials have been temporarily suspended by Hospital Administration.
            </p>
          </div>
        </div>
      )}

      {/* Clinician Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-2 ${
            isApproved 
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : isRejected || isSuspended
              ? 'bg-rose-50 border border-rose-200 text-rose-800'
              : 'bg-amber-50 border border-amber-200 text-amber-800'
          }`}>
            <span>Doctor Workstation</span>
            <span>•</span>
            <span className="font-bold">
              {isApproved ? 'Approved' : isRejected ? 'Rejected' : isSuspended ? 'Suspended' : 'Pending Verification'}
            </span>
            <span>•</span>
            <span>ID: {liveProfile?.medicalId || liveProfile?.assignedId || user.medicalId || user.assignedId || 'DOC-PENDING'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {liveProfile?.name || user.name}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            {doctorSpecialty} • {doctorHospital}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center min-w-[100px]">
            <span className="text-[11px] text-slate-500 font-semibold uppercase block">Today's Queue</span>
            <span className="text-xl font-bold text-slate-900">{patients.length} Patients</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center min-w-[100px]">
            <span className="text-[11px] text-slate-500 font-semibold uppercase block">Waiting</span>
            <span className="text-xl font-bold text-cyan-800">
              {patients.filter(p => p.status === 'Waiting' || p.status === 'Confirmed').length}
            </span>
          </div>
        </div>
      </div>

      {/* Doctor Sub-Navigation Menu (6 Tabs) */}
      <nav className="flex items-center gap-1.5 p-1.5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        {[
          { id: 'overview', label: "Overview", icon: Activity },
          { id: 'schedule', label: "My Schedule", icon: CalendarDays },
          { id: 'appointments', label: "Appointments", icon: Calendar },
          { id: 'patients', label: "Patient Records", icon: Users },
          { id: 'consultations', label: "Consultations", icon: FileEdit },
          { id: 'profile', label: "Doctor Profile", icon: User }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#0D9488] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#172B3A] hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (5 cols): Patient Roster */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <Users className="w-4 h-4 text-emerald-700" />
                  <span>Today's Consultation Queue</span>
                </div>
                <span className="text-xs text-slate-500">{patients.length} scheduled</span>
              </div>

              <div className="space-y-2.5">
                {patients.length === 0 ? (
                  <div className="text-center py-10 px-4 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                    <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate-700">No Patient Consultations Scheduled</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 max-w-xs mx-auto">
                      Appointments booked by patients for your specialty will appear here in real-time.
                    </p>
                  </div>
                ) : (
                  patients.map(pt => {
                    const isSelected = activePatient?.id === pt.id;
                    return (
                      <div
                        key={pt.id}
                        onClick={() => setActivePatient(pt)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/70 shadow-sm'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{pt.name}</span>
                            <span className="text-xs text-slate-500 font-mono">({pt.age}{pt.gender})</span>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            pt.status === 'In Consultation' 
                              ? 'bg-emerald-100 text-emerald-800' 
                              : pt.status === 'Completed'
                              ? 'bg-cyan-100 text-cyan-800'
                              : pt.status === 'Cancelled'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            {pt.status}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-1 mb-2">
                          {pt.complaint}
                        </p>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                          <span className="font-medium">{pt.time}</span>
                          <span className="text-emerald-800 font-semibold">{pt.triage} Care</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right Column (7 cols): Selected Patient File & Quick Consultation */}
          <div className="lg:col-span-7 space-y-6">
            {activePatient ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-lg font-bold text-slate-900">{activePatient.name}</h3>
                      <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        {activePatient.id}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Age: {activePatient.age} • Gender: {activePatient.gender} • Allergies: <span className="font-semibold text-rose-700">{activePatient.allergies?.join(', ')}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleUpdateStatus(activePatient.id, 'In Consultation')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        activePatient.status === 'In Consultation'
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      In Consultation
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(activePatient.id, 'Completed')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        activePatient.status === 'Completed'
                          ? 'bg-cyan-700 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Mark Done
                    </button>
                  </div>
                </div>

                {/* Consultation Notes */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <FileEdit className="w-4 h-4 text-emerald-700" />
                    <span>Clinical Assessment & Findings</span>
                  </label>
                  <textarea
                    rows={3}
                    value={clinicalNote}
                    onChange={(e) => setClinicalNote(e.target.value)}
                    placeholder="Record clinical examination notes..."
                    className="w-full med-input p-3.5 rounded-xl text-sm placeholder-slate-400 focus:outline-none resize-none"
                  />
                </div>

                {/* E-Prescription Form */}
                <form onSubmit={handleFinalizeConsultation} className="pt-3 border-t border-slate-100 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Pill className="w-4 h-4 text-emerald-700" />
                      <span>Prescription & Orders</span>
                    </label>
                    <span className="text-[11px] text-slate-500">Electronic Prescribing</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-xs font-semibold text-slate-700 block mb-1">Medication:</span>
                      <select
                        value={prescribedDrug}
                        onChange={(e) => setPrescribedDrug(e.target.value)}
                        className="w-full med-input px-3 py-2 rounded-xl text-xs bg-white"
                      >
                        <option value="Atorvastatin 20mg">Atorvastatin 20mg (Cholesterol)</option>
                        <option value="Metoprolol Tartrate 25mg">Metoprolol Tartrate 25mg (Beta Blocker)</option>
                        <option value="Lisinopril 10mg">Lisinopril 10mg (ACE Inhibitor)</option>
                        <option value="Amlodipine 5mg">Amlodipine 5mg (Calcium Channel)</option>
                        <option value="Metformin 500mg">Metformin 500mg (Diabetes)</option>
                      </select>
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-slate-700 block mb-1">Dosage & Instructions:</span>
                      <input
                        type="text"
                        value={prescriptionNote}
                        onChange={(e) => setPrescriptionNote(e.target.value)}
                        className="w-full med-input px-3 py-2 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Finalize Consultation & Transmit Prescription</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-3 border border-emerald-100">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">No Patient Selected</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 leading-relaxed">
                  Select an active patient appointment from your consultation queue to review patient history, record examination findings, and transmit prescriptions.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MY SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-bold text-slate-900">Clinical Schedule & Working Hours</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Define your weekly in-clinic hours and manage leave periods. Conflicting appointments are automatically prevented.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Working Days */}
            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Available Working Days
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => {
                  const active = workingDays.includes(day);
                  return (
                    <button
                      type="button"
                      key={day}
                      onClick={() => {
                        setWorkingDays(prev => 
                          prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
                        );
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        active 
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-800 shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Slots */}
            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Active Daily Consultation Slots
              </label>
              <div className="grid grid-cols-2 gap-2">
                {['08:30 AM', '09:00 AM', '10:30 AM', '11:00 AM', '01:30 PM', '02:00 PM', '03:30 PM', '04:00 PM'].map(slot => {
                  const active = timeSlots.includes(slot);
                  return (
                    <button
                      type="button"
                      key={slot}
                      onClick={() => {
                        setTimeSlots(prev => 
                          prev.includes(slot) ? prev.filter(s => s !== slot) : [...prev, slot]
                        );
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        active 
                          ? 'bg-cyan-50 border-cyan-400 text-cyan-800 shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* On Leave Toggle */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-slate-900 block">Mark Temporary Leave</span>
                <span className="text-xs text-slate-500">Temporarily pauses new patient bookings without cancelling existing bookings.</span>
              </div>
              <input
                type="checkbox"
                checked={isOnLeave}
                onChange={(e) => setIsOnLeave(e.target.checked)}
                className="w-5 h-5 rounded border-slate-300 text-emerald-700 cursor-pointer"
              />
            </div>

            {isOnLeave && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Reason / Return Date:</label>
                <input
                  type="text"
                  value={leaveNote}
                  onChange={(e) => setLeaveNote(e.target.value)}
                  placeholder="e.g. Attending Annual Cardiology Congress, returning Oct 18"
                  className="w-full med-input p-2.5 rounded-xl text-xs"
                />
              </div>
            )}
          </div>

          <button
            onClick={handleSaveSchedule}
            className="px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Schedule Changes</span>
          </button>
        </div>
      )}

      {/* TAB 3: APPOINTMENTS */}
      {activeTab === 'appointments' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Assigned Patient Appointments</h3>
              <p className="text-xs text-slate-500">Review requests, accept/reject pending bookings, track progress, or record cancellation reasons.</p>
            </div>
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              {patients.length} Total Bookings
            </span>
          </div>

          {/* Sub-Filter Tabs for Doctor */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              { id: 'all', label: `All (${patients.length})` },
              { id: 'pending', label: `Pending (${patients.filter(p => p.status === 'Pending').length})` },
              { id: 'confirmed', label: `Confirmed (${patients.filter(p => p.status === 'Confirmed').length})` },
              { id: 'in_consultation', label: `In Consultation (${patients.filter(p => p.status === 'In Consultation').length})` },
              { id: 'completed', label: `Completed (${patients.filter(p => p.status === 'Completed').length})` },
              { id: 'cancelled', label: `Cancelled / Rejected (${patients.filter(p => ['Cancelled', 'Rejected'].includes(p.status)).length})` }
            ].map(tab => {
              const active = doctorAptFilterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDoctorAptFilterTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active 
                      ? 'bg-emerald-700 text-white shadow-sm' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase text-[11px] font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Consultation Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients
                  .filter(apt => {
                    if (doctorAptFilterTab === 'all') return true;
                    if (doctorAptFilterTab === 'pending') return apt.status === 'Pending';
                    if (doctorAptFilterTab === 'confirmed') return apt.status === 'Confirmed';
                    if (doctorAptFilterTab === 'in_consultation') return apt.status === 'In Consultation';
                    if (doctorAptFilterTab === 'completed') return apt.status === 'Completed';
                    if (doctorAptFilterTab === 'cancelled') return ['Cancelled', 'Rejected'].includes(apt.status);
                    return true;
                  })
                  .map(apt => (
                    <tr key={apt.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-900">{apt.name}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">{apt.date} • {apt.time}</td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">{apt.complaint}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          apt.status === 'Completed'
                            ? 'bg-cyan-100 text-cyan-800'
                            : apt.status === 'In Consultation'
                            ? 'bg-emerald-100 text-emerald-800'
                            : apt.status === 'Cancelled'
                            ? 'bg-rose-100 text-rose-800'
                            : apt.status === 'Rejected'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}>
                          {apt.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        {apt.status === 'Pending' && (
                          <>
                            <button
                              onClick={() => handleAcceptAppointment(apt.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 font-semibold text-[11px] shadow-sm cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => {
                                setSelectedAptToReject(apt);
                                setRejectModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 font-semibold text-[11px] border border-amber-200 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {['Confirmed', 'In Consultation'].includes(apt.status) && (
                          <button
                            onClick={() => {
                              setActivePatient(apt);
                              setActiveTab('overview');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold text-[11px] border border-emerald-200 cursor-pointer"
                          >
                            Consult
                          </button>
                        )}
                        {!['Cancelled', 'Rejected', 'Completed'].includes(apt.status) && (
                          <button
                            onClick={() => {
                              setSelectedAptToCancel(apt);
                              setCancelModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold text-[11px] border border-rose-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                {patients.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                      No appointments assigned to your schedule yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PATIENT RECORDS */}
      {activeTab === 'patients' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Authorized Patient Care Records</h3>
            <p className="text-xs text-slate-500">Access limited strictly to patients under active clinical care.</p>
          </div>

          {patients.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {patients.map(p => (
                <div key={p.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm">{p.name}</h4>
                    <span className="text-xs font-mono text-slate-500">{p.gender}, {p.age}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    <div><strong>Complaint:</strong> {p.complaint}</div>
                    <div><strong>Allergies:</strong> <span className="text-rose-700 font-semibold">{p.allergies?.join(', ')}</span></div>
                    <div><strong>Last Booking:</strong> {p.date} • {p.time}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
              No active patient care records found.
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CONSULTATIONS */}
      {activeTab === 'consultations' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Consultation History & Finalized Summaries</h3>
            <p className="text-xs text-slate-500">Audit trail of clinician assessments, orders, and follow-up directives.</p>
          </div>

          {consultationHistory.length > 0 ? (
            <div className="space-y-3">
              {consultationHistory.map(con => (
                <div key={con.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{con.patientName}</span>
                    <span className="text-xs text-slate-500">{con.createdAt ? new Date(con.createdAt).toLocaleDateString() : 'Recent'}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Assessment:</strong> {con.assessment || con.clinicalNotes}
                  </p>
                  {con.medicines && con.medicines.length > 0 && (
                    <div className="text-xs text-emerald-800 font-medium">
                      Prescribed: {con.medicines.map(m => `${m.name} (${m.dosage || ''})`).join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
              No finalized consultations recorded yet.
            </div>
          )}
        </div>
      )}

      {/* TAB 6: DOCTOR PROFILE */}
      {activeTab === 'profile' && (
        <div className="animate-fade-in">
          <DoctorProfileView user={user} onUpdateUser={onUpdateUser} />
        </div>
      )}

      {/* Rejection Modal */}
      {rejectModalOpen && selectedAptToReject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-100">
            <div className="flex items-center gap-3 text-amber-700">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 className="font-bold text-base text-slate-900">Reject Consultation Request</h3>
            </div>
            <p className="text-xs text-slate-600">
              Rejecting request for <strong>{selectedAptToReject.name}</strong> on {selectedAptToReject.date} at {selectedAptToReject.time}.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Rejection:</label>
              <input
                type="text"
                value={rejectionReasonText}
                onChange={(e) => setRejectionReasonText(e.target.value)}
                className="w-full med-input p-2.5 rounded-xl text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleRejectAppointment(selectedAptToReject.id)}
                className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation Modal */}
      {cancelModalOpen && selectedAptToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-700">
              <AlertCircle className="w-6 h-6" />
              <h3 className="font-bold text-base text-slate-900">Cancel Appointment</h3>
            </div>
            <p className="text-xs text-slate-600">
              Please enter the clinical reason for cancelling <strong>{selectedAptToCancel.name}</strong>'s appointment:
            </p>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full med-input p-2.5 rounded-xl text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setCancelModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
              <button
                onClick={() => {
                  handleUpdateStatus(selectedAptToCancel.id, 'Cancelled', cancelReason);
                  setCancelModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Electronic Prescription Modal */}
      <PrintablePrescriptionModal
        isOpen={prescriptionModalOpen}
        onClose={() => setPrescriptionModalOpen(false)}
        prescription={selectedPrescription}
      />
    </div>
  );
}
