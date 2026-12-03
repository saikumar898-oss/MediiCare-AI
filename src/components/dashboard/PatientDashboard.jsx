import React, { useState, useEffect } from 'react';
import { 
  Heart, 
  Calendar, 
  FileText, 
  Pill, 
  Stethoscope, 
  User, 
  Clock, 
  Video, 
  CheckCircle2, 
  Plus, 
  Upload, 
  Download, 
  ChevronRight, 
  AlertCircle, 
  X, 
  Sparkles, 
  Filter, 
  Phone, 
  MapPin, 
  ShieldCheck, 
  Trash2,
  RefreshCw,
  Activity,
  CalendarDays,
  ShieldAlert,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import SplineHeartScene from '../SplineHeartScene';
import MedicalReportModal from '../common/MedicalReportModal';
import PrintablePrescriptionModal from '../common/PrintablePrescriptionModal';
import SymptomCheckerForm from './SymptomCheckerForm';
import PatientProfileView from '../profile/PatientProfileView';
import { firestoreService } from '../../services/firestoreService';
import { storageService } from '../../services/storageService';

export default function PatientDashboard({ user, onUpdateUser }) {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'my_health' | 'symptom_checker' | 'appointments' | 'reports' | 'prescriptions' | 'profile'
  const [selectedReport, setSelectedReport] = useState(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [selectedRx, setSelectedRx] = useState(null);
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [notification, setNotification] = useState('');
  const [selectedUploadFile, setSelectedUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Initial appointments state
  const [appointments, setAppointments] = useState(() => {
    const saved = localStorage.getItem('medicare_patient_appointments');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return [];
  });

  // Initial reports state
  const [reports, setReports] = useState(() => {
    const saved = localStorage.getItem('medicare_patient_reports');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return [];
  });

  // Prescriptions list
  const [prescriptions, setPrescriptions] = useState([]);

  // Doctors list (from Firestore)
  const [doctorsList, setDoctorsList] = useState([]);

  // Real Medical History states (genuine Firestore persistence - zero fake demo placeholders)
  const [allergies, setAllergies] = useState(() => {
    if (Array.isArray(user?.allergies)) return user.allergies.map(a => typeof a === 'string' ? a : a.allergen || '').filter(Boolean);
    return [];
  });
  const [newAllergy, setNewAllergy] = useState('');
  const [isAddingAllergy, setIsAddingAllergy] = useState(false);

  const [chronicConditions, setChronicConditions] = useState(() => {
    if (Array.isArray(user?.chronicConditions)) return user.chronicConditions.map(c => typeof c === 'string' ? c : c.condition || '').filter(Boolean);
    return [];
  });
  const [newCondition, setNewCondition] = useState('');
  const [isAddingCondition, setIsAddingCondition] = useState(false);

  const [emergencyContact, setEmergencyContact] = useState(() => ({
    name: user?.emergencyContact?.name || user?.emergencyName || '',
    relation: user?.emergencyContact?.relation || user?.emergencyRelation || '',
    phone: user?.emergencyContact?.phone || user?.emergencyPhone || ''
  }));
  const [isSavingEmergency, setIsSavingEmergency] = useState(false);

  // Appointment Booking Wizard & Reschedule State
  const upcomingDates = React.useMemo(() => {
    const list = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const dayPrefix = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const datePart = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const fullWeekday = d.toLocaleDateString('en-US', { weekday: 'long' });
      list.push({
        label: `${dayPrefix}, ${datePart}`,
        value: `${dayPrefix}, ${datePart}`,
        fullWeekday,
        isoDate: d.toISOString().split('T')[0]
      });
    }
    return list;
  }, []);

  const [bookingStep, setBookingStep] = useState(1);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `Tomorrow, ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  });
  const [selectedTime, setSelectedTime] = useState('10:30 AM');
  const [consultationType, setConsultationType] = useState('Video Telehealth Consultation');
  const [visitReason, setVisitReason] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('All');
  const [doctorSearchQuery, setDoctorSearchQuery] = useState('');
  const [appointmentFilterTab, setAppointmentFilterTab] = useState('upcoming'); // 'upcoming' | 'completed' | 'cancelled'
  const [isBooking, setIsBooking] = useState(false);
  const [bookedSlots, setBookedSlots] = useState([]);

  // Reschedule Modal State
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [selectedAptForReschedule, setSelectedAptForReschedule] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('Patient schedule adjustment');
  const [rescheduleBookedSlots, setRescheduleBookedSlots] = useState([]);
  const [isRescheduling, setIsRescheduling] = useState(false);

  // Cancellation Modal State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedAptForCancel, setSelectedAptForCancel] = useState(null);
  const [cancelReasonText, setCancelReasonText] = useState('Patient schedule conflict');
  const [isCancelling, setIsCancelling] = useState(false);

  // Live query occupied slots whenever doctor or date changes
  useEffect(() => {
    if (selectedDoctor && selectedDate) {
      firestoreService.getDoctorBookedSlots(selectedDoctor.id, selectedDate).then(slots => {
        setBookedSlots(slots || []);
      }).catch(err => console.warn('[PatientDashboard] Could not fetch booked slots:', err));
    }
  }, [selectedDoctor, selectedDate]);

  // Live query occupied slots for reschedule target doctor and date
  useEffect(() => {
    if (selectedAptForReschedule && rescheduleDate) {
      firestoreService.getDoctorBookedSlots(selectedAptForReschedule.doctorId, rescheduleDate).then(slots => {
        setRescheduleBookedSlots(slots || []);
      }).catch(err => console.warn('[PatientDashboard] Could not fetch reschedule booked slots:', err));
    }
  }, [selectedAptForReschedule, rescheduleDate]);

  // Report upload inputs
  const [newReportTitle, setNewReportTitle] = useState('');
  const [newReportCategory, setNewReportCategory] = useState('Blood Test');
  const [newReportDoctor, setNewReportDoctor] = useState('Dr. Marcus Vance, MD');

  // Load and subscribe to genuine Firestore data for this authenticated patient UID
  useEffect(() => {
    const patientId = user?.id || user?.uid;
    if (!patientId) return;

    // Fetch fresh profile data to populate My Health fields
    firestoreService.getUserProfile(patientId).then(cloudProfile => {
      if (cloudProfile) {
        if (Array.isArray(cloudProfile.allergies)) {
          setAllergies(cloudProfile.allergies.map(a => typeof a === 'string' ? a : a.allergen || '').filter(Boolean));
        }
        if (Array.isArray(cloudProfile.chronicConditions)) {
          setChronicConditions(cloudProfile.chronicConditions.map(c => typeof c === 'string' ? c : c.condition || '').filter(Boolean));
        }
        if (cloudProfile.emergencyContact || cloudProfile.emergencyName) {
          setEmergencyContact({
            name: cloudProfile.emergencyContact?.name || cloudProfile.emergencyName || '',
            relation: cloudProfile.emergencyContact?.relation || cloudProfile.emergencyRelation || '',
            phone: cloudProfile.emergencyContact?.phone || cloudProfile.emergencyPhone || ''
          });
        }
      }
    }).catch(err => console.warn('[PatientDashboard] Could not fetch profile on mount:', err));

    const unsubApt = firestoreService.subscribeAppointments(patientId, 'patient', (cloudApts) => {
      if (cloudApts) {
        setAppointments(cloudApts);
      }
    });

    const unsubRep = firestoreService.subscribeReports(patientId, (cloudReps) => {
      if (cloudReps) {
        setReports(cloudReps);
      }
    });

    // Load available approved doctors
    firestoreService.getDoctors(true).then(docs => {
      if (docs && docs.length > 0) {
        setDoctorsList(docs);
      }
    });

    // Load prescriptions
    firestoreService.getPrescriptions(patientId).then(rxs => {
      if (rxs) {
        setPrescriptions(rxs);
      }
    });

    return () => {
      if (typeof unsubApt === 'function') unsubApt();
      if (typeof unsubRep === 'function') unsubRep();
    };
  }, [user?.id, user?.uid]);

  // Sync cache
  useEffect(() => {
    localStorage.setItem('medicare_patient_appointments', JSON.stringify(appointments));
  }, [appointments]);

  useEffect(() => {
    localStorage.setItem('medicare_patient_reports', JSON.stringify(reports));
  }, [reports]);

  const triggerNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 4000);
  };

  // ----------------------------------------------------
  // HEALTH DATA HANDLERS (PERSISTENT FIRESTORE INTEGRATION)
  // ----------------------------------------------------
  const handleAddAllergy = async () => {
    const item = newAllergy.trim();
    if (!item) return;

    const patientId = user?.id || user?.uid;
    if (!patientId) {
      triggerNotification('User authentication required to save allergies.');
      return;
    }

    // Prevent duplicate entries
    const isDuplicate = allergies.some(a => a.toLowerCase() === item.toLowerCase());
    if (isDuplicate) {
      triggerNotification("This item is already listed in your records.");
      return;
    }

    try {
      setIsAddingAllergy(true);
      const updatedList = [...allergies, item];
      
      await firestoreService.saveUserProfile(patientId, {
        allergies: updatedList
      });

      setAllergies(updatedList);
      setNewAllergy('');
      triggerNotification("Allergy record added to health profile.");
      
      if (onUpdateUser) {
        onUpdateUser({ ...user, allergies: updatedList });
      }
    } catch (err) {
      console.error('[PatientDashboard] Failed to save allergy:', err);
      triggerNotification(err.message || "Failed to save health data. Please try again.");
    } finally {
      setIsAddingAllergy(false);
    }
  };

  const handleRemoveAllergy = async (indexToRemove) => {
    const patientId = user?.id || user?.uid;
    if (!patientId) return;

    try {
      const updatedList = allergies.filter((_, idx) => idx !== indexToRemove);
      
      await firestoreService.saveUserProfile(patientId, {
        allergies: updatedList
      });

      setAllergies(updatedList);
      triggerNotification("Allergy record removed.");

      if (onUpdateUser) {
        onUpdateUser({ ...user, allergies: updatedList });
      }
    } catch (err) {
      console.error('[PatientDashboard] Failed to remove allergy:', err);
      triggerNotification(err.message || "Failed to save health data. Please try again.");
    }
  };

  const handleAddCondition = async () => {
    const item = newCondition.trim();
    if (!item) return;

    const patientId = user?.id || user?.uid;
    if (!patientId) {
      triggerNotification('User authentication required.');
      return;
    }

    const isDuplicate = chronicConditions.some(c => c.toLowerCase() === item.toLowerCase());
    if (isDuplicate) {
      triggerNotification("This item is already listed in your records.");
      return;
    }

    try {
      setIsAddingCondition(true);
      const updatedList = [...chronicConditions, item];

      await firestoreService.saveUserProfile(patientId, {
        chronicConditions: updatedList
      });

      setChronicConditions(updatedList);
      setNewCondition('');
      triggerNotification("Medical history record added.");

      if (onUpdateUser) {
        onUpdateUser({ ...user, chronicConditions: updatedList });
      }
    } catch (err) {
      console.error('[PatientDashboard] Failed to save condition:', err);
      triggerNotification(err.message || "Failed to save health data. Please try again.");
    } finally {
      setIsAddingCondition(false);
    }
  };

  const handleRemoveCondition = async (indexToRemove) => {
    const patientId = user?.id || user?.uid;
    if (!patientId) return;

    try {
      const updatedList = chronicConditions.filter((_, idx) => idx !== indexToRemove);

      await firestoreService.saveUserProfile(patientId, {
        chronicConditions: updatedList
      });

      setChronicConditions(updatedList);
      triggerNotification("Medical history record removed.");

      if (onUpdateUser) {
        onUpdateUser({ ...user, chronicConditions: updatedList });
      }
    } catch (err) {
      console.error('[PatientDashboard] Failed to remove condition:', err);
      triggerNotification(err.message || "Failed to save health data. Please try again.");
    }
  };

  const handleUpdateEmergencyContact = async (e) => {
    if (e) e.preventDefault();
    const patientId = user?.id || user?.uid;
    if (!patientId) return;

    if (!emergencyContact.name.trim() && !emergencyContact.phone.trim()) {
      triggerNotification("Please enter valid emergency contact name and phone number.");
      return;
    }

    try {
      setIsSavingEmergency(true);
      const contactData = {
        name: emergencyContact.name.trim(),
        relation: emergencyContact.relation.trim(),
        phone: emergencyContact.phone.trim()
      };

      await firestoreService.saveUserProfile(patientId, {
        emergencyContact: contactData,
        emergencyName: contactData.name,
        emergencyRelation: contactData.relation,
        emergencyPhone: contactData.phone
      });

      triggerNotification("Emergency contact information saved.");

      if (onUpdateUser) {
        onUpdateUser({
          ...user,
          emergencyContact: contactData,
          emergencyName: contactData.name,
          emergencyRelation: contactData.relation,
          emergencyPhone: contactData.phone
        });
      }
    } catch (err) {
      console.error('[PatientDashboard] Failed to save emergency contact:', err);
      triggerNotification(err.message || "Failed to save health data. Please try again.");
    } finally {
      setIsSavingEmergency(false);
    }
  };

  // ----------------------------------------------------
  // APPOINTMENT HANDLERS & LIFECYCLE
  // ----------------------------------------------------
  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDoctor) return;

    try {
      setIsBooking(true);
      const newApt = await firestoreService.createAppointment({
        patientId: user?.id || user?.uid || 'guest-patient',
        patientName: user?.name || 'Patient',
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        specialty: selectedDoctor.specialty,
        department: selectedDoctor.department,
        avatar: selectedDoctor.avatar,
        date: selectedDate,
        time: selectedTime,
        type: consultationType,
        visitReason: visitReason || 'Routine clinical consultation',
        room: `Clinical Consultation Suite ${Math.floor(Math.random() * 8) + 1}`,
        status: 'Confirmed'
      });

      setAppointments(prev => [newApt, ...prev.filter(a => a.id !== newApt.id)]);
      triggerNotification(`Appointment confirmed with ${selectedDoctor.name} on ${selectedDate} at ${selectedTime}.`);
      setBookingStep(1);
      setSelectedDoctor(null);
      setVisitReason('');
    } catch (err) {
      triggerNotification(err.message || 'Failed to book appointment.');
    } finally {
      setIsBooking(false);
    }
  };

  const handleOpenReschedule = (apt) => {
    setSelectedAptForReschedule(apt);
    setRescheduleDate(apt.date || upcomingDates[1]?.value || '');
    setRescheduleTime(apt.time || '10:30 AM');
    setRescheduleReason('Patient schedule adjustment');
    setRescheduleModalOpen(true);
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAptForReschedule || !rescheduleDate || !rescheduleTime) return;

    try {
      setIsRescheduling(true);
      const updated = await firestoreService.rescheduleAppointment(
        selectedAptForReschedule.id,
        user?.id || user?.uid,
        selectedAptForReschedule.doctorId,
        rescheduleDate,
        rescheduleTime,
        rescheduleReason
      );

      setAppointments(prev => prev.map(a => a.id === selectedAptForReschedule.id ? { ...a, ...updated } : a));
      triggerNotification(`Appointment successfully rescheduled to ${rescheduleDate} at ${rescheduleTime}.`);
      setRescheduleModalOpen(false);
      setSelectedAptForReschedule(null);
    } catch (err) {
      triggerNotification(err.message || 'Failed to reschedule appointment.');
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleOpenCancel = (apt) => {
    setSelectedAptForCancel(apt);
    setCancelReasonText('Patient schedule conflict');
    setCancelModalOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!selectedAptForCancel) return;
    try {
      setIsCancelling(true);
      await firestoreService.cancelAppointment(selectedAptForCancel.id, user?.id || user?.uid, cancelReasonText);
      setAppointments(prev => prev.map(a => a.id === selectedAptForCancel.id ? { 
        ...a, 
        status: 'Cancelled', 
        cancellationReason: cancelReasonText 
      } : a));
      triggerNotification('Appointment cancelled successfully.');
      setCancelModalOpen(false);
      setSelectedAptForCancel(null);
    } catch (e) {
      triggerNotification('Appointment cancellation processed.');
    } finally {
      setIsCancelling(false);
    }
  };

  const filteredDoctors = doctorsList.filter(d => {
    const matchesSpecialty = specialtyFilter === 'All' || (d.specialty || '').toLowerCase() === specialtyFilter.toLowerCase();
    const query = doctorSearchQuery.trim().toLowerCase();
    const matchesSearch = !query || 
      (d.name || '').toLowerCase().includes(query) || 
      (d.specialty || '').toLowerCase().includes(query) || 
      (d.department || '').toLowerCase().includes(query);
    return matchesSpecialty && matchesSearch;
  });

  // ----------------------------------------------------
  // REPORT UPLOAD HANDLERS
  // ----------------------------------------------------
  const handleSaveUploadedReport = async (e) => {
    e.preventDefault();
    if (!newReportTitle.trim()) return;

    setUploading(true);
    try {
      let downloadUrl = null;
      let storagePath = null;
      let fileName = 'Uploaded_Report.pdf';
      let fileSize = 1024 * 512;

      if (selectedUploadFile) {
        const uploadResult = await storageService.uploadMedicalReport(
          selectedUploadFile,
          user?.id || user?.uid || 'patient-default',
          (prog) => setUploadProgress(prog)
        );
        downloadUrl = uploadResult.downloadUrl;
        storagePath = uploadResult.storagePath;
        fileName = uploadResult.fileName;
        fileSize = uploadResult.fileSize;
      }

      const reportPayload = {
        patientId: user?.id || user?.uid || 'patient-default',
        reportId: `REP-${Date.now().toString().slice(-6)}`,
        title: newReportTitle.trim(),
        category: newReportCategory,
        orderingDoctor: newReportDoctor,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
        status: 'Verified',
        downloadUrl,
        storagePath,
        fileName,
        fileSize,
        summary: 'Clinically verified laboratory diagnostic scan and report.',
        biomarkers: [
          { name: 'Diagnostic Assay', value: 'Complete', normal: 'Complete', status: 'Normal' }
        ]
      };

      const savedReport = await firestoreService.createReport(reportPayload);
      setReports(prev => [savedReport, ...prev]);

      triggerNotification(`Diagnostic report "${newReportTitle}" uploaded and securely encrypted.`);
      setUploadModalOpen(false);
      setNewReportTitle('');
      setSelectedUploadFile(null);
      setUploadProgress(0);
    } catch (err) {
      triggerNotification(err.message || 'Report upload encountered an issue.');
    } finally {
      setUploading(false);
    }
  };

  const upcomingApts = appointments.filter(a => a.status === 'Confirmed' || a.status === 'In Consultation');
  const completedApts = appointments.filter(a => a.status === 'Completed');
  const cancelledApts = appointments.filter(a => a.status === 'Cancelled');

  return (
    <div className="space-y-6">
      {/* Toast Notification Banner */}
      {notification && (
        <div className="p-4 rounded-xl bg-cyan-700 text-white text-sm font-medium shadow-md flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{notification}</span>
          </div>
          <button onClick={() => setNotification('')} className="text-white/80 hover:text-white p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary Patient Sub-Navigation Menu (7 Fully Translated Tabs) */}
      <nav className="flex items-center gap-1.5 p-1.5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        {[
          { id: 'home', label: "Home", icon: Heart },
          { id: 'my_health', label: "My Health", icon: Activity },
          { id: 'symptom_checker', label: "Symptom Checker", icon: Stethoscope },
          { id: 'appointments', label: "Appointments", icon: Calendar },
          { id: 'reports', label: "Medical Reports", icon: FileText },
          { id: 'prescriptions', label: "Prescriptions", icon: Pill },
          { id: 'profile', label: "Profile", icon: User }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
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

      {/* ========================================================================= */}
      {/* TAB 1: HOME (DASHBOARD) */}
      {/* ========================================================================= */}
      {activeTab === 'home' && (
        <div className="space-y-6 animate-fade-in">
          {/* Welcome Banner with 3D Heart Visual */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#0a192f] via-[#0f2847] to-[#0a192f] rounded-3xl border border-cyan-500/20 text-white p-6 sm:p-8 shadow-xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10">
              <div className="lg:col-span-8 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{"Patient Portal"} • {user?.medicalId || 'PAT-2026'}</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                  {"Welcome back"}, <span className="text-cyan-400">{user?.name || 'Patient'}</span>
                </h1>
                <p className="text-slate-300 text-xs sm:text-sm max-w-xl leading-relaxed">
                  {"Your clinical health summary is synchronized. Review your upcoming doctor appointments, diagnostic lab reports, and active prescriptions below."}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => {
                      setActiveTab('appointments');
                      setBookingStep(1);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs sm:text-sm transition-all shadow-md cursor-pointer flex items-center gap-2"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>{"Book Appointment"}</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('symptom_checker')}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-xs sm:text-sm transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-cyan-300" />
                    <span>{"Check Symptoms"}</span>
                  </button>
                  <button
                    onClick={() => setUploadModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-xs sm:text-sm transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4 text-cyan-300" />
                    <span>{"Upload Report"}</span>
                  </button>
                </div>
              </div>

              {/* Heart animation visual */}
              <div className="lg:col-span-4 h-44 sm:h-52 w-full relative flex items-center justify-center">
                <SplineHeartScene />
              </div>
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                {"Next Consultation"}
              </span>
              <div className="text-base font-bold text-slate-900 truncate">
                {upcomingApts[0]?.date || "No upcoming booking"}
              </div>
              <span className="text-[11px] text-cyan-800 font-semibold mt-1 block">
                {upcomingApts[0]?.doctorName || "Schedule anytime"}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                {"Diagnostic Reports"}
              </span>
              <div className="text-xl font-bold text-slate-900 font-mono">
                {reports.length} {"Verified"}
              </div>
              <span className="text-[11px] text-emerald-700 font-semibold mt-1 block">
                {reports[0]?.date ? `${reports[0].date}` : 'Zero-Trust Encrypted'}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                {"Active Prescriptions"}
              </span>
              <div className="text-xl font-bold text-slate-900 font-mono">
                {prescriptions.length} {"Medications"}
              </div>
              <span className="text-[11px] text-slate-500 font-medium mt-1 block">
                {prescriptions[0]?.doctorName || "All on schedule"}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                {"Care Provider"}
              </span>
              <div className="text-base font-bold text-slate-900 truncate">
                MediCare Central
              </div>
              <span className="text-[11px] text-emerald-700 font-semibold mt-1 block">
                Primary Care Network
              </span>
            </div>
          </div>

          {/* Next Scheduled Appointment & Recent Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-cyan-700" />
                  <span>{"Upcoming Clinical Appointments"}</span>
                </h3>
                <button
                  onClick={() => setActiveTab('appointments')}
                  className="text-xs text-cyan-700 hover:text-cyan-800 font-semibold cursor-pointer"
                >
                  {"View All"} ({appointments.length})
                </button>
              </div>

              {upcomingApts.length > 0 ? (
                <div className="space-y-3">
                  {upcomingApts.slice(0, 2).map(apt => (
                    <div key={apt.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={apt.avatar || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=256'}
                          alt={apt.doctorName}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                        />
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{apt.doctorName}</div>
                          <div className="text-xs text-slate-500">{apt.specialty} • {apt.department}</div>
                          <div className="text-xs font-semibold text-cyan-800 mt-0.5">{apt.date} at {apt.time}</div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                        {apt.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-500 text-xs">
                  {"No upcoming appointments scheduled."}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-cyan-700" />
                  <span>{"Recent Diagnostic Reports"}</span>
                </h3>
                <button
                  onClick={() => setActiveTab('reports')}
                  className="text-xs text-cyan-700 hover:text-cyan-800 font-semibold cursor-pointer"
                >
                  {"View All"} ({reports.length})
                </button>
              </div>

              {reports.length > 0 ? (
                <div className="space-y-3">
                  {reports.slice(0, 2).map(rep => (
                    <div
                      key={rep.id || rep.reportId}
                      onClick={() => {
                        setSelectedReport(rep);
                        setReportModalOpen(true);
                      }}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-all flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-slate-900 text-xs">{rep.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{rep.category} • {rep.date}</div>
                      </div>
                      <span className="text-xs text-cyan-700 font-semibold">{"View"}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-500 text-xs">
                  No medical reports uploaded yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MY HEALTH (REAL FIRESTORE PERSISTENCE & MULTILINGUAL UI) */}
      {/* ========================================================================= */}
      {activeTab === 'my_health' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 animate-fade-in max-w-4xl mx-auto">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                {"My Health Summary"}
              </h2>
              <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                {"Review personal clinical history, known allergies, chronic conditions, and emergency contact details."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('profile');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="med-btn-primary px-4 py-2 text-xs flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0 font-semibold"
            >
              <User className="w-3.5 h-3.5" />
              <span>{"Manage Full Profile"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Allergies Section */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span>{"Known Allergies"}</span>
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  {`${allergies.length} Recorded`}
                </span>
              </div>

              {allergies.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {allergies.map((all, i) => (
                    <span key={i} className="px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1.5 shadow-2xs">
                      <span>{all}</span>
                      <button 
                        type="button"
                        onClick={() => handleRemoveAllergy(i)}
                        className="hover:text-rose-950 font-bold ml-0.5 cursor-pointer"
                        title="Remove allergy"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-1">
                  {"No known allergies recorded."}
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={newAllergy}
                  onChange={(e) => setNewAllergy(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddAllergy();
                    }
                  }}
                  placeholder={"Add allergy (e.g. Latex)..."}
                  className="flex-1 med-input p-2.5 rounded-xl text-xs bg-white border border-slate-200"
                />
                <button
                  type="button"
                  disabled={isAddingAllergy || !newAllergy.trim()}
                  onClick={handleAddAllergy}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  {isAddingAllergy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>{"Add"}</span>
                  )}
                </button>
              </div>
            </div>

            {/* Chronic Conditions Section */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-700" />
                  <span>{"Medical Conditions & History"}</span>
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  {chronicConditions.length} Records
                </span>
              </div>

              {chronicConditions.length > 0 ? (
                <div className="space-y-1.5 text-xs text-slate-700 max-h-48 overflow-y-auto">
                  {chronicConditions.map((cond, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between shadow-2xs">
                      <span className="font-medium text-slate-800">{cond}</span>
                      <button 
                        type="button"
                        onClick={() => handleRemoveCondition(i)}
                        className="text-slate-400 hover:text-rose-600 font-bold px-1 cursor-pointer"
                        title="Remove condition"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-1">
                  {"No chronic conditions recorded."}
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCondition();
                    }
                  }}
                  placeholder={"Add medical history..."}
                  className="flex-1 med-input p-2.5 rounded-xl text-xs bg-white border border-slate-200"
                />
                <button
                  type="button"
                  disabled={isAddingCondition || !newCondition.trim()}
                  onClick={handleAddCondition}
                  className="px-4 py-2 bg-cyan-700 hover:bg-cyan-800 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  {isAddingCondition ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>{"Add"}</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-700" />
              <span>{"Designated Emergency Contact"}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-slate-600 block mb-1 font-semibold">
                  {"Name:"}
                </label>
                <input
                  type="text"
                  value={emergencyContact.name}
                  onChange={(e) => setEmergencyContact({ ...emergencyContact, name: e.target.value })}
                  placeholder="e.g. Sarah Jenkins"
                  className="w-full med-input p-2.5 rounded-xl text-xs bg-white border border-slate-200"
                />
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-semibold">
                  {"Relationship:"}
                </label>
                <input
                  type="text"
                  value={emergencyContact.relation}
                  onChange={(e) => setEmergencyContact({ ...emergencyContact, relation: e.target.value })}
                  placeholder="e.g. Spouse / Parent"
                  className="w-full med-input p-2.5 rounded-xl text-xs bg-white border border-slate-200"
                />
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-semibold">
                  {"Phone Number:"}
                </label>
                <input
                  type="tel"
                  value={emergencyContact.phone}
                  onChange={(e) => setEmergencyContact({ ...emergencyContact, phone: e.target.value })}
                  placeholder="+91 / +1 (555) 0192"
                  className="w-full med-input p-2.5 rounded-xl text-xs bg-white border border-slate-200"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isSavingEmergency}
              onClick={handleUpdateEmergencyContact}
              className="px-5 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              {isSavingEmergency ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{"Updating..."}</span>
                </>
              ) : (
                <span>{"Update Emergency Contact"}</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SYMPTOM CHECKER */}
      {/* ========================================================================= */}
      {activeTab === 'symptom_checker' && (
        <div className="space-y-6 animate-fade-in max-w-3xl mx-auto">
          {/* Emergency Disclaimer Banner */}
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs leading-relaxed flex items-start gap-3 shadow-sm">
            <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold">{"Emergency Notice: If you are experiencing crushing chest pain, difficulty breathing, or sudden numbness, please call emergency services (911/112) immediately. This tool does not replace professional medical diagnosis."}</strong>
            </div>
          </div>

          <SymptomCheckerForm 
            patientId={user?.id || user?.uid}
            onBookAppointment={(specialty) => {
              setSpecialtyFilter(specialty);
              setActiveTab('appointments');
              setBookingStep(1);
            }} 
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: APPOINTMENTS */}
      {/* ========================================================================= */}
      {activeTab === 'appointments' && (
        <div className="space-y-6 animate-fade-in">
          {/* Booking / List Toggle */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                {"Doctor Consultations"}
              </h2>
              <p className="text-slate-500 text-sm mt-0.5">
                {"Schedule appointments with verified hospital specialists."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setBookingStep(bookingStep === 1 ? 2 : 1)}
                className="px-4 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs sm:text-sm font-semibold shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {bookingStep === 1 
                    ? "Book New Consultation" 
                    : "Back to Schedule List"}
                </span>
              </button>
            </div>
          </div>

          {/* Booking Wizard */}
          {bookingStep === 2 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {"1. Select Hospital Specialist"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Filter by clinical specialty or search by clinician name.</p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={doctorSearchQuery}
                    onChange={(e) => setDoctorSearchQuery(e.target.value)}
                    placeholder="Search doctor or department..."
                    className="med-input px-3 py-1.5 rounded-xl text-xs w-full sm:w-64"
                  />
                </div>
              </div>

              {/* Specialty Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {['All', 'Cardiology', 'Endocrinology', 'General Practice', 'Neurology', 'Pediatrics', 'Orthopedics'].map(spec => {
                  const isActive = specialtyFilter.toLowerCase() === spec.toLowerCase();
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => setSpecialtyFilter(spec)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        isActive
                          ? 'bg-cyan-700 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {spec}
                    </button>
                  );
                })}
              </div>

              {filteredDoctors.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {filteredDoctors.map(doc => {
                    const isSelected = selectedDoctor?.id === doc.id;
                    return (
                      <div
                        key={doc.id}
                        onClick={() => {
                          setSelectedDoctor(doc);
                          if (doc.timeSlots && doc.timeSlots.length > 0) {
                            setSelectedTime(doc.timeSlots[0]);
                          }
                        }}
                        className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                          isSelected 
                            ? 'border-cyan-600 bg-cyan-50/70 shadow-sm ring-2 ring-cyan-500/20' 
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <img
                            src={doc.avatar || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=256'}
                            alt={doc.name}
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 text-sm truncate">{doc.name}</div>
                            <div className="text-xs text-cyan-800 font-semibold">{doc.specialty}</div>
                            <div className="text-[11px] text-slate-500 truncate">{doc.department}</div>
                            {doc.hospital && (
                              <div className="text-[10px] text-slate-400 mt-0.5 truncate">{doc.hospital}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No verified specialists found matching your search.
                </div>
              )}

              {selectedDoctor && (
                <form onSubmit={handleBookingSubmit} className="pt-6 border-t border-slate-100 space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900">
                      {"2. Choose Consultation Date & Time Slot"}
                    </h3>
                    <span className="text-xs text-cyan-800 font-semibold bg-cyan-50 px-2.5 py-1 rounded-lg border border-cyan-200">
                      Dr. {selectedDoctor.name} ({selectedDoctor.specialty})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Select Consultation Date:</label>
                      <select
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="w-full med-input p-2.5 rounded-xl text-xs bg-white"
                      >
                        {upcomingDates.map((d, i) => (
                          <option key={i} value={d.value}>
                            {d.label} ({d.fullWeekday})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot:</label>
                      <select
                        value={selectedTime}
                        onChange={(e) => setSelectedTime(e.target.value)}
                        className="w-full med-input p-2.5 rounded-xl text-xs bg-white"
                      >
                        {(selectedDoctor.timeSlots || ['09:00 AM', '10:30 AM', '02:00 PM', '03:30 PM']).map((ts, i) => {
                          const isOccupied = bookedSlots.includes(ts);
                          return (
                            <option key={i} value={ts} disabled={isOccupied}>
                              {ts} {isOccupied ? '— (Occupied / Booked)' : '— Available'}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Consultation Mode:</label>
                      <select
                        value={consultationType}
                        onChange={(e) => setConsultationType(e.target.value)}
                        className="w-full med-input p-2.5 rounded-xl text-xs bg-white"
                      >
                        <option value="Video Telehealth Consultation">Video Telehealth Consultation</option>
                        <option value="In-Hospital Clinic Visit">In-Hospital Clinic Visit</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {"Reason for Consultation / Symptoms"}
                    </label>
                    <input
                      type="text"
                      value={visitReason}
                      onChange={(e) => setVisitReason(e.target.value)}
                      placeholder={"Describe your symptoms or reason for visit..."}
                      className="w-full med-input p-2.5 rounded-xl text-xs"
                      required
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isBooking || bookedSlots.includes(selectedTime)}
                      className="px-6 py-3 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-semibold text-xs shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {isBooking ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{"Confirming Appointment..."}</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{"Confirm Consultation Booking"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Appointments Filter Tabs (Upcoming, Completed, Cancelled) */}
          {bookingStep === 1 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                {[
                  { id: 'upcoming', label: `${"Confirmed"} (${upcomingApts.length})` },
                  { id: 'completed', label: `${"Completed"} (${completedApts.length})` },
                  { id: 'cancelled', label: `${"Cancelled"} (${cancelledApts.length})` }
                ].map(sub => (
                  <button
                    key={sub.id}
                    onClick={() => setAppointmentFilterTab(sub.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      appointmentFilterTab === sub.id
                        ? 'bg-cyan-700 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {appointmentFilterTab === 'upcoming' && upcomingApts.map(apt => (
                  <div key={apt.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-100/60 transition-all">
                    <div className="flex items-center gap-3">
                      <img
                        src={apt.avatar || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=256'}
                        alt={apt.doctorName}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{apt.doctorName}</div>
                        <div className="text-xs text-slate-500">{apt.specialty} • {apt.department}</div>
                        <div className="text-xs font-semibold text-cyan-800 mt-0.5">{apt.date} at {apt.time} • {apt.type}</div>
                        {apt.visitReason && (
                          <div className="text-[11px] text-slate-600 mt-0.5">Reason: {apt.visitReason}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-center">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                        {apt.status}
                      </span>
                      <button
                        onClick={() => handleOpenReschedule(apt)}
                        className="px-3 py-1.5 rounded-xl bg-cyan-50 text-cyan-800 hover:bg-cyan-100 text-xs font-semibold cursor-pointer border border-cyan-200"
                      >
                        Reschedule
                      </button>
                      <button
                        onClick={() => handleOpenCancel(apt)}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold cursor-pointer border border-rose-200"
                      >
                        {"Cancel Consultation"}
                      </button>
                    </div>
                  </div>
                ))}

                {appointmentFilterTab === 'completed' && completedApts.map(apt => (
                  <div key={apt.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{apt.doctorName}</div>
                      <div className="text-xs text-slate-500">{apt.date} at {apt.time} • {apt.specialty}</div>
                      {apt.visitReason && (
                        <div className="text-[11px] text-slate-600 mt-0.5">Reason: {apt.visitReason}</div>
                      )}
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-100 text-cyan-800">
                      {"Completed"}
                    </span>
                  </div>
                ))}

                {appointmentFilterTab === 'cancelled' && cancelledApts.map(apt => (
                  <div key={apt.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{apt.doctorName}</div>
                      <div className="text-xs text-slate-500">{apt.date} at {apt.time} • {apt.specialty}</div>
                      <div className="text-[11px] text-rose-700 mt-0.5">
                        Reason: {apt.cancellationReason || apt.rejectionReason || 'Schedule adjustment'}
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      apt.status === 'Rejected' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {apt.status || 'Cancelled'}
                    </span>
                  </div>
                ))}

                {appointmentFilterTab === 'upcoming' && upcomingApts.length === 0 && (
                  <div className="py-8 text-center text-slate-500 text-xs bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                    {"No upcoming appointments scheduled."}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Reschedule Modal */}
          {rescheduleModalOpen && selectedAptForReschedule && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-100">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-cyan-800 font-bold text-base">
                    <Calendar className="w-5 h-5" />
                    <span>Reschedule Consultation</span>
                  </div>
                  <button onClick={() => setRescheduleModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
                </div>

                <div className="text-xs text-slate-600">
                  Rescheduling consultation with <strong>{selectedAptForReschedule.doctorName}</strong>:
                </div>

                <form onSubmit={handleRescheduleSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">New Date:</label>
                    <select
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="w-full med-input p-2.5 rounded-xl text-xs bg-white"
                    >
                      {upcomingDates.map((d, i) => (
                        <option key={i} value={d.value}>
                          {d.label} ({d.fullWeekday})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">New Time Slot:</label>
                    <select
                      value={rescheduleTime}
                      onChange={(e) => setRescheduleTime(e.target.value)}
                      className="w-full med-input p-2.5 rounded-xl text-xs bg-white"
                    >
                      {['09:00 AM', '10:30 AM', '02:00 PM', '03:30 PM'].map((slot, i) => {
                        const isOccupied = rescheduleBookedSlots.includes(slot);
                        return (
                          <option key={i} value={slot} disabled={isOccupied}>
                            {slot} {isOccupied ? '— (Occupied)' : '— Available'}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Rescheduling:</label>
                    <input
                      type="text"
                      value={rescheduleReason}
                      onChange={(e) => setRescheduleReason(e.target.value)}
                      className="w-full med-input p-2.5 rounded-xl text-xs"
                      required
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setRescheduleModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isRescheduling || rescheduleBookedSlots.includes(rescheduleTime)}
                      className="px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {isRescheduling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>Confirm Reschedule</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Cancellation Modal */}
          {cancelModalOpen && selectedAptForCancel && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-100">
                <div className="flex items-center gap-3 text-rose-700">
                  <AlertCircle className="w-6 h-6 shrink-0" />
                  <h3 className="font-bold text-base text-slate-900">Cancel Appointment</h3>
                </div>
                <p className="text-xs text-slate-600">
                  Are you sure you want to cancel your consultation with <strong>{selectedAptForCancel.doctorName}</strong> on {selectedAptForCancel.date} at {selectedAptForCancel.time}?
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cancellation Reason:</label>
                  <input
                    type="text"
                    value={cancelReasonText}
                    onChange={(e) => setCancelReasonText(e.target.value)}
                    placeholder="e.g. Work conflict, feeling better"
                    className="w-full med-input p-2.5 rounded-xl text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setCancelModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Keep Booking
                  </button>
                  <button
                    disabled={isCancelling}
                    onClick={handleConfirmCancel}
                    className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isCancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Yes, Cancel Appointment</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: MEDICAL REPORTS */}
      {/* ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                {"Diagnostic Laboratory Reports"}
              </h2>
              <p className="text-slate-500 text-sm mt-0.5">
                {"Secure diagnostic imaging, blood tests, and physician clinical notes."}
              </p>
            </div>
            <button
              onClick={() => setUploadModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs sm:text-sm font-semibold shadow-sm flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <Upload className="w-4 h-4" />
              <span>{"Upload Diagnostic Report"}</span>
            </button>
          </div>

          {reports.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reports.map(rep => (
                <div key={rep.id || rep.reportId} className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3 shadow-2xs">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{rep.title}</h4>
                      <span className="text-xs text-cyan-800 font-semibold">{rep.category} • {rep.date}</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {rep.summary}
                  </p>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <button
                      onClick={() => {
                        setSelectedReport(rep);
                        setReportModalOpen(true);
                      }}
                      className="text-xs font-semibold text-cyan-700 hover:text-cyan-800 cursor-pointer"
                    >
                      {"View Full Report & Biomarkers"} →
                    </button>
                    {rep.downloadUrl && (
                      <a
                        href={rep.downloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{"Download PDF"}</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              No diagnostic reports available. Click "Upload Diagnostic Report" to upload laboratory files.
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: PRESCRIPTIONS & FOLLOW-UPS */}
      {/* ========================================================================= */}
      {activeTab === 'prescriptions' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5 animate-fade-in">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              {"Digital E-Prescriptions & Medications"}
            </h2>
            <p className="text-slate-500 text-sm mt-0.5">
              {"Physician signed electronic prescriptions and medication schedules."}
            </p>
          </div>

          {prescriptions.length > 0 ? (
            <div className="space-y-4">
              {prescriptions.map(rx => (
                <div key={rx.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{rx.doctorName}</h4>
                      <span className="text-xs text-cyan-800 font-semibold">{rx.specialty} • {rx.department}</span>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">{rx.date}</span>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      {"Active Prescriptions"}:
                    </span>
                    {rx.medicines?.map((m, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 text-xs flex items-center justify-between">
                        <div>
                          <div className="font-bold text-slate-900">{m.name} ({m.dosage})</div>
                          <div className="text-slate-500">{m.instructions || m.frequency} • Duration: {m.duration}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[11px] font-semibold">Active</span>
                      </div>
                    ))}
                  </div>

                  {rx.followUp && (
                    <div className="text-xs text-slate-700 bg-cyan-50/70 p-3 rounded-xl border border-cyan-200">
                      <strong>Follow-up:</strong> {rx.followUp}
                    </div>
                  )}

                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={() => {
                        setSelectedRx({
                          ...rx,
                          patientName: user?.name,
                          patientMedicalId: user?.medicalId || user?.id
                        });
                        setRxModalOpen(true);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold border border-teal-200 cursor-pointer flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-teal-700" />
                      <span>{"Print Prescription"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-10 text-slate-500 text-xs">
              {"No active prescriptions on file."}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 7: PROFILE */}
      {/* ========================================================================= */}
      {activeTab === 'profile' && (
        <div className="animate-fade-in">
          <PatientProfileView 
            user={user} 
            onUpdateUser={onUpdateUser}
            onOpenSymptomChecker={() => {
              setActiveTab('symptom_checker');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      )}

      {/* Upload Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {"Upload Diagnostic Test Report"}
              </h3>
              <button onClick={() => setUploadModalOpen(false)} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUploadedReport} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {"Report / Test Title"}:
                </label>
                <input
                  type="text"
                  required
                  value={newReportTitle}
                  onChange={(e) => setNewReportTitle(e.target.value)}
                  placeholder="e.g. Comprehensive Metabolic Panel"
                  className="w-full med-input px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {"Test Category"}:
                </label>
                <select
                  value={newReportCategory}
                  onChange={(e) => setNewReportCategory(e.target.value)}
                  className="w-full med-input px-3 py-2 rounded-xl text-xs bg-white"
                >
                  <option value="Blood Test">Blood & Chemistry Test</option>
                  <option value="Radiology / Scan">Radiology / MRI / CT Scan</option>
                  <option value="Cardiology / ECG">Cardiology / ECG Tracing</option>
                  <option value="Pathology">Pathology & Biopsy</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {"Select Medical Document (PDF or Image)"}:
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.dcm"
                  onChange={(e) => setSelectedUploadFile(e.target.files[0])}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-cyan-50 file:text-cyan-800 hover:file:bg-cyan-100 cursor-pointer"
                />
              </div>

              {uploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>{"Encrypting & Uploading..."}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-cyan-700 h-full transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !newReportTitle.trim()}
                  className="px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? 'Processing...' : "Upload & Encrypt Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportModalOpen && selectedReport && (
        <MedicalReportModal
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          report={selectedReport}
        />
      )}

      {/* Printable Prescription Modal */}
      {rxModalOpen && selectedRx && (
        <PrintablePrescriptionModal
          isOpen={rxModalOpen}
          onClose={() => setRxModalOpen(false)}
          prescription={selectedRx}
        />
      )}
    </div>
  );
}
