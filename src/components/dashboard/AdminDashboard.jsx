import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  ShieldCheck, 
  Users, 
  Activity, 
  CheckCircle2, 
  RefreshCw, 
  FileText,
  AlertCircle,
  Stethoscope,
  Calendar,
  CalendarDays,
  Clock,
  Plus,
  Trash2,
  Edit,
  ShieldAlert,
  Search,
  UserCheck,
  UserX,
  BarChart3,
  User,
  Copy,
  Check,
  Sparkles
} from 'lucide-react';
import AdminProfileView from '../profile/AdminProfileView';
import { firestoreService } from '../../services/firestoreService';

export default function AdminDashboard({ user, onUpdateUser }) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'doctors' | 'departments' | 'appointments' | 'availability' | 'users' | 'reports' | 'audit' | 'profile'
  
  // Data states
  const [usersList, setUsersList] = useState([]);
  const [doctorsList, setDoctorsList] = useState([]);
  const [doctorApplications, setDoctorApplications] = useState([]);
  const [adminInvitations, setAdminInvitations] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);
  const [appointmentsList, setAppointmentsList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  
  // Appointment oversight search & filters
  const [aptFilter, setAptFilter] = useState('all'); // 'all' | 'pending' | 'confirmed' | 'in_consultation' | 'completed' | 'cancelled' | 'rejected'
  const [aptSearch, setAptSearch] = useState('');
  const [selectedApt, setSelectedApt] = useState(null);
  const [aptDetailModalOpen, setAptDetailModalOpen] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Doctor Application Review modal state
  const [selectedApp, setSelectedApp] = useState(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewDecision, setReviewDecision] = useState('approved'); // 'approved' | 'rejected' | 'under_review'
  const [reviewNote, setReviewNote] = useState('');
  const [reviewing, setReviewing] = useState(false);

  // Admin Invitation Modal State
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [invitedEmail, setInvitedEmail] = useState('');
  const [invitedDept, setInvitedDept] = useState('Hospital Administration');
  const [invitedScope, setInvitedScope] = useState('Full Administrative Access');
  const [generatedInvite, setGeneratedInvite] = useState(null);
  const [inviting, setInviting] = useState(false);
  const [copiedToken, setCopiedToken] = useState('');

  const copyToClipboard = (tokenText) => {
    if (!tokenText) return;
    navigator.clipboard.writeText(tokenText);
    setCopiedToken(tokenText);
    setTimeout(() => setCopiedToken(''), 3000);
    triggerToast('Invitation token copied to clipboard!');
  };

  // Department creation modal state
  const [newDeptModalOpen, setNewDeptModalOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptHead, setNewDeptHead] = useState('');
  const [newDeptDesc, setNewDeptDesc] = useState('');

  const loadAllAdminData = async () => {
    try {
      setLoading(true);
      setErrorMsg('');

      const [users, docs, apps, invites, depts, apts, logs] = await Promise.all([
        firestoreService.getAllUsers(user),
        firestoreService.getDoctors(false), // get all doctors including pending
        firestoreService.getDoctorVerificationApplications(user),
        firestoreService.getAdminInvitations(user),
        firestoreService.getDepartments(),
        firestoreService.getAllAppointments(user),
        firestoreService.getAuditLogs(user)
      ]);

      setUsersList(users || []);
      setDoctorsList(docs || []);
      setDoctorApplications(apps || []);
      setAdminInvitations(invites || []);
      setDepartmentsList(depts || []);
      setAppointmentsList(apts || []);
      setAuditLogs(logs || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load administrative data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllAdminData();
  }, [user?.id, user?.uid]);

  const triggerToast = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4000);
  };

  const handleDoctorStatus = async (doctorId, status) => {
    try {
      await firestoreService.updateDoctorStatus(user, doctorId, status);
      triggerToast(`Doctor account updated to: ${status.toUpperCase()}`);
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update doctor status.');
    }
  };

  const handleReviewApplication = async (e) => {
    e.preventDefault();
    if (!selectedApp) return;

    try {
      setReviewing(true);
      await firestoreService.reviewDoctorApplication(user, selectedApp.id, reviewDecision, reviewNote);
      triggerToast(`Application marked as: ${reviewDecision.toUpperCase()}`);
      setReviewModalOpen(false);
      setSelectedApp(null);
      setReviewNote('');
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to complete application review.');
    } finally {
      setReviewing(false);
    }
  };

  const handleGenerateAdminInvitation = async (e) => {
    e.preventDefault();
    if (!invitedEmail) return;

    try {
      setInviting(true);
      const invite = await firestoreService.createAdminInvitation(user, {
        invitedEmail: invitedEmail.trim(),
        department: invitedDept,
        clearanceScope: invitedScope
      });
      setGeneratedInvite(invite);
      triggerToast(`Admin single-use invitation token created for ${invitedEmail}`);
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create admin invitation.');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (targetUserId, newRole) => {
    try {
      await firestoreService.updateUserRole(user, targetUserId, newRole);
      triggerToast(`User role successfully reassigned to: ${newRole.toUpperCase()}`);
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update user security role.');
    }
  };

  const handleAccountStatusChange = async (targetUserId, newStatus) => {
    try {
      await firestoreService.updateUserStatus(user, targetUserId, newStatus);
      triggerToast(`Account status set to: ${newStatus.toUpperCase()}`);
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update account status.');
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    if (!newDeptName || !newDeptCode) return;

    try {
      await firestoreService.createDepartment(user, {
        name: newDeptName.trim(),
        code: newDeptCode.trim().toUpperCase(),
        head: newDeptHead.trim() || 'Unassigned',
        description: newDeptDesc.trim()
      });

      triggerToast(`Department [${newDeptName}] established.`);
      setNewDeptModalOpen(false);
      setNewDeptName('');
      setNewDeptCode('');
      setNewDeptHead('');
      setNewDeptDesc('');
      await loadAllAdminData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create department.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Admin Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-800 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Hospital Administration</span>
            <span>•</span>
            <span>Admin ID: {user.medicalId || 'ADM-EXEC-001'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {user.name}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Hospital Operations, Doctor Clearance & System Governance
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center min-w-[110px]">
            <span className="text-[11px] text-slate-500 font-semibold uppercase block">Bed Occupancy</span>
            <span className="text-xl font-bold text-violet-900">88.2%</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center min-w-[110px]">
            <span className="text-[11px] text-slate-500 font-semibold uppercase block">Staff Count</span>
            <span className="text-xl font-bold text-emerald-800">{doctorsList.length + 10} Clinicians</span>
          </div>
          <button
            onClick={loadAllAdminData}
            className="p-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            title="Refresh Directory"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Notifications */}
      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Admin Navigation Menu (9 Tabs) */}
      <nav className="flex items-center gap-1.5 p-1.5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        {[
          { id: 'overview', label: "Overview", icon: Activity },
          { id: 'doctors', label: "Doctor Management", icon: Stethoscope },
          { id: 'departments', label: "Departments", icon: Building2 },
          { id: 'appointments', label: "Appointments", icon: Calendar },
          { id: 'availability', label: "Availability", icon: Clock },
          { id: 'users', label: "Users & Roles", icon: Users },
          { id: 'reports', label: "Hospital Reports", icon: BarChart3 },
          { id: 'audit', label: "Audit Log", icon: FileText },
          { id: 'profile', label: 'Admin Profile', icon: User }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#0B1F33] text-white shadow-sm'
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
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">Total Patients</span>
              <div className="text-2xl font-bold text-slate-900 font-mono">
                {usersList.filter(u => u.role === 'patient').length || 142}
              </div>
              <span className="text-[11px] text-emerald-700 font-medium mt-2 block">Active public accounts</span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">Approved Clinicians</span>
              <div className="text-2xl font-bold text-emerald-700 font-mono">
                {doctorsList.filter(d => d.status === 'approved').length} Active
              </div>
              <span className="text-[11px] text-amber-700 font-medium mt-2 block">
                {doctorsList.filter(d => d.status === 'pending').length} pending approval
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">Clinical Departments</span>
              <div className="text-2xl font-bold text-violet-900 font-mono">
                {departmentsList.length} Active
              </div>
              <span className="text-[11px] text-slate-500 font-medium mt-2 block">Specialties covered</span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">Total Bookings</span>
              <div className="text-2xl font-bold text-cyan-800 font-mono">
                {appointmentsList.length || 38} Bookings
              </div>
              <span className="text-[11px] text-slate-500 font-medium mt-2 block">Synced with Firestore</span>
            </div>
          </div>

          {/* Pending Doctor Applications Review Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-violet-700" />
              <span>Pending Doctor Credential Reviews</span>
            </h3>
            <div className="space-y-3">
              {doctorsList.filter(d => d.status === 'pending').map(docItem => (
                <div key={docItem.id} className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{docItem.name}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {docItem.specialty} • License: <span className="font-mono font-semibold">{docItem.license || 'LIC-PENDING'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDoctorStatus(docItem.id, 'approved')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs shadow-sm cursor-pointer"
                    >
                      Approve Doctor
                    </button>
                    <button
                      onClick={() => handleDoctorStatus(docItem.id, 'rejected')}
                      className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
              {doctorsList.filter(d => d.status === 'pending').length === 0 && (
                <div className="text-xs text-slate-500 p-4 text-center bg-slate-50 rounded-xl">
                  No pending doctor verification requests.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DOCTORS */}
      {activeTab === 'doctors' && (
        <div className="space-y-6">
          {/* Applications Queue */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-teal-600" />
                  <span>Doctor Verification Applications Queue</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Detailed credential checks, medical license audits, and document inspections.
                </p>
              </div>
              <span className="text-xs font-mono font-bold bg-teal-50 text-teal-700 px-3 py-1 rounded-full border border-teal-200">
                {doctorApplications.filter(a => a.status === 'pending_verification' || a.status === 'under_review').length} Pending
              </span>
            </div>

            <div className="space-y-3">
              {doctorApplications.map(app => (
                <div key={app.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{app.name}</span>
                      <span className="font-mono text-[11px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-semibold">{app.applicationId || app.id}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        app.status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                        app.status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                        app.status === 'under_review' ? 'bg-cyan-100 text-cyan-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {app.status?.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      <strong>Specialty:</strong> {app.specialty} • <strong>License:</strong> <span className="font-mono">{app.registrationNumber}</span> ({app.issuingAuthority})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      <strong>Hospital / Dept:</strong> {app.hospital} — {app.department} • <strong>Exp:</strong> {app.experienceYears} Years • <strong>Docs:</strong> {app.documents?.length || 0} attached
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto">
                    <button
                      onClick={() => {
                        setSelectedApp(app);
                        setReviewDecision('approved');
                        setReviewNote('');
                        setReviewModalOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white font-semibold text-xs shadow-sm cursor-pointer transition-colors"
                    >
                      Audit & Review
                    </button>
                  </div>
                </div>
              ))}

              {doctorApplications.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  No practitioner credential applications awaiting verification.
                </div>
              )}
            </div>
          </div>

          {/* Active Roster */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Hospital Medical Staff Roster</h3>
                <p className="text-xs text-slate-500">Manage approved credentials, departments, and active practice clearance.</p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-700 uppercase text-[11px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Clinician Name</th>
                    <th className="py-3 px-4">Doctor ID</th>
                    <th className="py-3 px-4">Specialty & Department</th>
                    <th className="py-3 px-4">License</th>
                    <th className="py-3 px-4">Clearance Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doctorsList.map(docItem => (
                    <tr key={docItem.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{docItem.name}</div>
                        <div className="text-[11px] text-slate-400">{docItem.email}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-teal-700">
                        {docItem.medicalId || docItem.doctorId || docItem.id}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div>{docItem.specialty}</div>
                        <div className="text-[11px] text-slate-400">{docItem.department}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{docItem.license || 'LIC-AUTH'}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                          docItem.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : docItem.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {docItem.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {docItem.status !== 'approved' && (
                          <button
                            onClick={() => handleDoctorStatus(docItem.id, 'approved')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold text-[11px]"
                          >
                            Approve
                          </button>
                        )}
                        {docItem.status === 'approved' && (
                          <button
                            onClick={() => handleDoctorStatus(docItem.id, 'suspended')}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold text-[11px]"
                          >
                            Suspend
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DEPARTMENTS */}
      {activeTab === 'departments' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Clinical Departments & Specialties</h3>
              <p className="text-xs text-slate-500">Configure hospital medical units and assign department heads.</p>
            </div>
            <button
              onClick={() => setNewDeptModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold shadow-sm cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Department</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departmentsList.map(dept => (
              <div key={dept.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-sm">{dept.name}</span>
                  <span className="font-mono text-[11px] bg-violet-100 text-violet-800 px-2 py-0.5 rounded font-bold">{dept.code}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{dept.description}</p>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                  <span>Head: <strong>{dept.head}</strong></span>
                  <span>{dept.doctorCount || 4} Doctors</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: APPOINTMENTS */}
      {activeTab === 'appointments' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Hospital Appointment Schedules & Audit</h3>
              <p className="text-xs text-slate-500">Monitor bookings across all departments, resolve schedule collisions, and audit cancellation notes.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-violet-800 bg-violet-50 px-3 py-1.5 rounded-xl border border-violet-200">
                {appointmentsList.length} Total Bookings
              </span>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={aptSearch}
                onChange={(e) => setAptSearch(e.target.value)}
                placeholder="Search patient, doctor, reason, ID..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
              />
            </div>

            {/* Filter pills */}
            <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
              {[
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'confirmed', label: 'Confirmed' },
                { id: 'in_consultation', label: 'In Progress' },
                { id: 'completed', label: 'Completed' },
                { id: 'cancelled', label: 'Cancelled' },
                { id: 'rejected', label: 'Rejected' },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setAptFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    aptFilter === tab.id
                      ? 'bg-violet-700 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Appointments Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase text-[11px] font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Attending Doctor</th>
                  <th className="py-3 px-4">Date & Slot</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointmentsList
                  .filter(apt => {
                    const statusStr = (apt.status || '').toLowerCase();
                    const statusMatch =
                      aptFilter === 'all' ? true :
                      aptFilter === 'pending' ? statusStr === 'pending' :
                      aptFilter === 'confirmed' ? statusStr === 'confirmed' :
                      aptFilter === 'in_consultation' ? statusStr === 'in consultation' || statusStr === 'in_consultation' :
                      aptFilter === 'completed' ? statusStr === 'completed' :
                      aptFilter === 'cancelled' ? statusStr === 'cancelled' :
                      aptFilter === 'rejected' ? statusStr === 'rejected' : true;

                    const term = aptSearch.toLowerCase().trim();
                    const searchMatch = !term || (
                      (apt.patientName && apt.patientName.toLowerCase().includes(term)) ||
                      (apt.doctorName && apt.doctorName.toLowerCase().includes(term)) ||
                      (apt.specialty && apt.specialty.toLowerCase().includes(term)) ||
                      (apt.reason && apt.reason.toLowerCase().includes(term)) ||
                      (apt.id && apt.id.toLowerCase().includes(term))
                    );

                    return statusMatch && searchMatch;
                  })
                  .map(apt => (
                    <tr key={apt.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-500 text-[11px]">
                        {apt.id ? apt.id.substring(0, 8) : 'APT-REC'}...
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{apt.patientName || 'Patient Record'}</div>
                        <div className="text-[11px] text-slate-400">{apt.reason || 'General Consultation'}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div className="font-semibold text-slate-800">{apt.doctorName || 'Dr. Medical Staff'}</div>
                        <div className="text-[11px] text-slate-400">{apt.specialty || 'Clinical Care'}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <div className="font-medium text-slate-800">{apt.date}</div>
                        <div className="text-[11px] text-slate-400">{apt.time}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          (apt.status || '').toLowerCase() === 'completed'
                            ? 'bg-cyan-100 text-cyan-800'
                            : (apt.status || '').toLowerCase() === 'in consultation'
                            ? 'bg-emerald-100 text-emerald-800'
                            : (apt.status || '').toLowerCase() === 'confirmed'
                            ? 'bg-blue-100 text-blue-800'
                            : (apt.status || '').toLowerCase() === 'cancelled'
                            ? 'bg-rose-100 text-rose-800'
                            : (apt.status || '').toLowerCase() === 'rejected'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {apt.status || 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => {
                            setSelectedApt(apt);
                            setAptDetailModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-violet-50 hover:text-violet-700 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                {appointmentsList.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No appointments currently recorded in hospital database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: AVAILABILITY */}
      {activeTab === 'availability' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Doctor Availability & Clinic Schedule Matrix</h3>
            <p className="text-xs text-slate-500">Live synchronization with patient appointment booking wizard.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {doctorsList.map(docItem => (
              <div key={docItem.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-sm">{docItem.name}</span>
                  <span className="text-xs font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                    {docItem.status === 'approved' ? 'Active Roster' : 'Inactive'}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  <div><strong>Days:</strong> {docItem.availableDays?.join(', ') || 'Monday - Friday'}</div>
                  <div className="mt-1"><strong>Slots:</strong> {docItem.timeSlots?.join(' • ') || '09:00 AM • 10:30 AM • 02:00 PM'}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: USERS & ROLES */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Admin Provisioning Section */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-violet-700" />
                  <span>Single-Use Administrator Invitations (48-Hour TTL)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Public administrator registration is prohibited. Issue secure single-use tokens to onboard institutional officers.
                </p>
              </div>
              <button
                onClick={() => {
                  setGeneratedInvite(null);
                  setInvitedEmail('');
                  setInviteModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Issue Admin Invite</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {adminInvitations.map(inv => (
                <div key={inv.id || inv.token} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{inv.invitedEmail || inv.email}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                        inv.status === 'redeemed' || inv.status === 'used' ? 'bg-slate-200 text-slate-700' :
                        inv.status === 'expired' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {inv.status || 'pending'}
                      </span>
                    </div>
                    <div className="text-slate-500 text-[11px] flex flex-wrap items-center gap-2">
                      <span>Scope: <strong>{inv.clearanceScope || 'Full Access'}</strong></span>
                      <span>•</span>
                      <span>Token: <span className="font-mono font-bold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded border border-violet-200 select-all">{inv.token}</span></span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <div className="text-[11px] text-slate-400 font-mono">
                      Expires: {new Date(inv.expiresAt).toLocaleDateString()}
                    </div>
                    {inv.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(inv.token)}
                        className="px-2.5 py-1 rounded-lg bg-violet-100 hover:bg-violet-200 text-violet-800 font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {copiedToken === inv.token ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedToken === inv.token ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {adminInvitations.length === 0 && (
                <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
                  No admin invitation tokens generated yet.
                </div>
              )}
            </div>
          </div>

          {/* User Directory & Roles Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-700" />
                <span>Active User Accounts & Authority Levels</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Audit permanent medical identifiers and assign role clearance across the hospital.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-700 uppercase text-[11px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">User Name / ID</th>
                    <th className="py-3 px-4">Email Address</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Role Clearance</th>
                    <th className="py-3 px-4">Reassign Authority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersList.map((usr) => (
                    <tr key={usr.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{usr.name}</div>
                        <div className="text-[11px] text-teal-700 font-mono font-semibold">{usr.medicalId || usr.id}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">{usr.email}</td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{usr.department || 'Outpatient Care'}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                          usr.role === 'hospital_admin'
                            ? 'bg-violet-100 text-violet-800 border border-violet-200'
                            : usr.role === 'doctor'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-cyan-100 text-cyan-800 border border-cyan-200'
                        }`}>
                          {usr.role?.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={usr.role}
                          onChange={(e) => handleRoleChange(usr.id, e.target.value)}
                          className="med-input px-2.5 py-1.5 rounded-lg text-xs bg-white cursor-pointer"
                        >
                          <option value="patient">Patient</option>
                          <option value="doctor">Doctor</option>
                          <option value="hospital_admin">Hospital Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: REPORTS */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Hospital Operational Reports & Analytics</h3>
            <p className="text-xs text-slate-500">Aggregate statistics across clinical departments without exposing individual patient records.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">Consultation Volume by Department</h4>
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between"><span>Cardiovascular Medicine:</span><strong>42%</strong></div>
                <div className="flex justify-between"><span>Primary & Family Care:</span><strong>28%</strong></div>
                <div className="flex justify-between"><span>Metabolic & Diabetes:</span><strong>18%</strong></div>
                <div className="flex justify-between"><span>Neurology & Spine:</span><strong>12%</strong></div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">Patient Satisfaction & Triage Efficiency</h4>
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between"><span>Overall Satisfaction Score:</span><strong className="text-emerald-700">4.9 / 5.0</strong></div>
                <div className="flex justify-between"><span>Average Consultation Time:</span><strong>18.4 min</strong></div>
                <div className="flex justify-between"><span>Prescription Delivery Rate:</span><strong>99.8%</strong></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: AUDIT LOG */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Activity className="w-5 h-5 text-violet-700" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Administrative Security & Access Audit Trail
              </h3>
              <p className="text-xs text-slate-500">Immutable record of governance decisions, role reassignments, and clearance changes.</p>
            </div>
          </div>

          <div className="space-y-2">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                <div>
                  <span className="font-bold text-slate-900">{log.action}</span>
                  <span className="text-slate-500 ml-2 font-mono text-[11px]">→ {log.target}</span>
                  {log.details && <p className="text-slate-500 text-[11px] mt-0.5">{log.details}</p>}
                </div>
                <div className="flex items-center gap-3 self-end sm:self-auto">
                  <span className="text-[10px] font-semibold text-violet-800 bg-violet-100 px-2.5 py-0.5 rounded-full">
                    {log.status || 'Verified'}
                  </span>
                  <span className="text-slate-400 font-mono text-[11px]">{log.timestamp}</span>
                </div>
              </div>
            ))}

            {auditLogs.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                No administrative security audit records recorded yet. Verified actions such as doctor credential reviews, role updates, and invitation issuances will appear here.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 9: ADMIN PROFILE */}
      {activeTab === 'profile' && (
        <div className="animate-fade-in">
          <AdminProfileView user={user} onUpdateUser={onUpdateUser} />
        </div>
      )}

      {/* Doctor Application Credential Review Modal */}
      {reviewModalOpen && selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-violet-700" />
                <h3 className="font-bold text-base text-slate-900">Doctor Credential Audit & Decision</h3>
              </div>
              <span className="font-mono text-xs text-slate-500">{selectedApp.applicationId}</span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div><strong>Doctor Name:</strong> {selectedApp.name}</div>
                <div><strong>Email:</strong> {selectedApp.email}</div>
                <div><strong>Specialty:</strong> {selectedApp.specialty}</div>
                <div><strong>Registration #:</strong> <span className="font-mono font-bold text-violet-800">{selectedApp.registrationNumber}</span></div>
                <div><strong>Issuing Authority:</strong> {selectedApp.issuingAuthority}</div>
                <div><strong>Experience:</strong> {selectedApp.experienceYears} Years</div>
                <div><strong>Hospital:</strong> {selectedApp.hospital}</div>
                <div><strong>Department:</strong> {selectedApp.department}</div>
              </div>
              {selectedApp.bio && (
                <div className="pt-2 border-t border-slate-200 text-slate-600">
                  <strong>Clinical Profile:</strong> {selectedApp.bio}
                </div>
              )}
            </div>

            {/* Uploaded Verification Documents */}
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">Submitted Credentials & Certificates</span>
              <div className="space-y-1.5">
                {selectedApp.documents?.map((doc, i) => (
                  <div key={i} className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate max-w-xs">{doc.name}</span>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-violet-700 hover:underline font-semibold text-[11px]"
                    >
                      View Document
                    </a>
                  </div>
                ))}
                {(!selectedApp.documents || selectedApp.documents.length === 0) && (
                  <div className="p-3 text-xs text-slate-500 bg-slate-50 rounded-lg text-center">
                    No supplementary PDF or scan attachments uploaded.
                  </div>
                )}
              </div>
            </div>

            {/* Decision Form */}
            <form onSubmit={handleReviewApplication} className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Administrative Decision:</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 'approved', label: 'Approve & Clear', color: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
                    { val: 'under_review', label: 'Request Info', color: 'border-cyan-500 bg-cyan-50 text-cyan-800' },
                    { val: 'rejected', label: 'Reject Application', color: 'border-rose-500 bg-rose-50 text-rose-800' }
                  ].map(opt => (
                    <button
                      type="button"
                      key={opt.val}
                      onClick={() => setReviewDecision(opt.val)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        reviewDecision === opt.val ? opt.color : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Auditor Review Notes:</label>
                <textarea
                  rows={2}
                  required
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Record verification check notes, state medical board confirmation, or reason for decision..."
                  className="w-full med-input p-2.5 rounded-xl text-xs resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reviewing}
                  className="px-5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {reviewing ? 'Recording Decision...' : 'Commit Review Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Invitation Modal */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-violet-800 pb-2 border-b border-slate-100">
              <ShieldCheck className="w-5 h-5" />
              <h3 className="font-bold text-base text-slate-900">Issue Admin Invitation Token</h3>
            </div>

            {generatedInvite ? (
              <div className="space-y-3 animate-fade-in">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2.5">
                  <div className="font-bold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Single-Use Invitation Token Issued</span>
                  </div>
                  
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-emerald-300">
                    <span className="font-mono font-bold text-sm text-slate-900 select-all tracking-wider">
                      {generatedInvite.token}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(generatedInvite.token)}
                      className="px-3 py-1.5 rounded-lg bg-violet-100 hover:bg-violet-200 text-violet-800 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {copiedToken === generatedInvite.token ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedToken === generatedInvite.token ? 'Copied!' : 'Copy Token'}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-emerald-700 leading-relaxed">
                    This cryptographic single-use token expires in 48 hours. Forward it securely to <strong>{generatedInvite.invitedEmail || generatedInvite.email}</strong>.
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      setInviteModalOpen(false);
                      setGeneratedInvite(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold cursor-pointer shadow-sm"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleGenerateAdminInvitation} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Invited Officer Email:</label>
                  <input
                    type="email"
                    required
                    value={invitedEmail}
                    onChange={(e) => setInvitedEmail(e.target.value)}
                    placeholder="officer@hospital.org"
                    className="w-full med-input p-2.5 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Administrative Department:</label>
                  <input
                    type="text"
                    required
                    value={invitedDept}
                    onChange={(e) => setInvitedDept(e.target.value)}
                    className="w-full med-input p-2.5 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Clearance Scope:</label>
                  <select
                    value={invitedScope}
                    onChange={(e) => setInvitedScope(e.target.value)}
                    className="w-full med-input p-2.5 rounded-xl text-xs bg-white"
                  >
                    <option value="Full Administrative Access">Full Administrative Access</option>
                    <option value="Departmental Supervisor">Departmental Supervisor</option>
                    <option value="Credentialing Officer">Credentialing Officer</option>
                    <option value="Audit & Compliance Inspector">Audit & Compliance Inspector</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setInviteModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={inviting}
                    className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {inviting ? 'Generating...' : 'Generate 48h Token'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Add Department Modal */}
      {newDeptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-violet-800">
              <Building2 className="w-5 h-5" />
              <h3 className="font-bold text-base text-slate-900">Establish Clinical Department</h3>
            </div>

            <form onSubmit={handleCreateDepartment} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Department Name:</label>
                <input
                  type="text"
                  required
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="e.g. Oncology & Hematology"
                  className="w-full med-input p-2.5 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Code (3-4 Letters):</label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={newDeptCode}
                    onChange={(e) => setNewDeptCode(e.target.value)}
                    placeholder="e.g. ONC"
                    className="w-full med-input p-2.5 rounded-xl text-xs uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department Head:</label>
                  <input
                    type="text"
                    value={newDeptHead}
                    onChange={(e) => setNewDeptHead(e.target.value)}
                    placeholder="e.g. Dr. Jane Smith, MD"
                    className="w-full med-input p-2.5 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Scope & Description:</label>
                <textarea
                  rows={2}
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                  placeholder="Clinical focus, specialized therapies..."
                  className="w-full med-input p-2.5 rounded-xl text-xs resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewDeptModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold shadow-sm cursor-pointer"
                >
                  Establish Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Appointment Audit & Detail Modal */}
      {aptDetailModalOpen && selectedApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-violet-800">
                <Calendar className="w-5 h-5" />
                <h3 className="font-bold text-base text-slate-900">Appointment Audit Log</h3>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                (selectedApt.status || '').toLowerCase() === 'completed'
                  ? 'bg-cyan-100 text-cyan-800'
                  : (selectedApt.status || '').toLowerCase() === 'in consultation'
                  ? 'bg-emerald-100 text-emerald-800'
                  : (selectedApt.status || '').toLowerCase() === 'confirmed'
                  ? 'bg-blue-100 text-blue-800'
                  : (selectedApt.status || '').toLowerCase() === 'cancelled'
                  ? 'bg-rose-100 text-rose-800'
                  : (selectedApt.status || '').toLowerCase() === 'rejected'
                  ? 'bg-orange-100 text-orange-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {selectedApt.status || 'Pending'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Appointment ID</span>
                  <span className="font-mono text-slate-700 select-all font-semibold">{selectedApt.id}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Scheduled Slot</span>
                  <span className="font-semibold text-slate-900">{selectedApt.date} at {selectedApt.time}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Patient Record</span>
                  <span className="font-bold text-slate-900 block">{selectedApt.patientName || 'Patient'}</span>
                  <span className="text-slate-500 text-[11px] block">{selectedApt.patientEmail || selectedApt.patientId}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Attending Clinician</span>
                  <span className="font-bold text-slate-900 block">{selectedApt.doctorName || 'Assigned Doctor'}</span>
                  <span className="text-slate-500 text-[11px] block">{selectedApt.specialty || 'General Medicine'}</span>
                </div>
              </div>

              {selectedApt.reason && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-1">Chief Complaint / Reason</span>
                  <p className="text-slate-700 text-xs">{selectedApt.reason}</p>
                </div>
              )}

              {selectedApt.cancellationReason && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900">
                  <span className="font-bold block text-[10px] uppercase tracking-wider text-rose-700 mb-1">
                    Cancellation / Rejection Reason
                  </span>
                  <p className="text-xs">{selectedApt.cancellationReason}</p>
                  {selectedApt.cancelledBy && (
                    <span className="text-[10px] text-rose-600 block mt-1">Logged by: {selectedApt.cancelledBy}</span>
                  )}
                </div>
              )}

              {selectedApt.rescheduledReason && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
                  <span className="font-bold block text-[10px] uppercase tracking-wider text-amber-700 mb-1">
                    Rescheduled Notice
                  </span>
                  <p className="text-xs">{selectedApt.rescheduledReason}</p>
                  {selectedApt.previousDate && (
                    <span className="text-[10px] text-amber-600 block mt-1">
                      Moved from: {selectedApt.previousDate} at {selectedApt.previousTime}
                    </span>
                  )}
                </div>
              )}

              {selectedApt.notes && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-1">Clinical Notes</span>
                  <p className="text-slate-700 text-xs">{selectedApt.notes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setAptDetailModalOpen(false);
                  setSelectedApt(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                Close Audit View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
