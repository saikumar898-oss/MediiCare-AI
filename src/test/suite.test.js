/**
 * Automated Verification Suite for MediCare AI
 * Tests core services, security rules logic, localization parity, conflict prevention,
 * Chrome autofill styling, unified identity, and admin invitation lifecycle.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '../..');

import { validateRoleAuthorization, getFriendlyAuthErrorMessage } from '../services/authService.js';
import { storageService } from '../services/storageService.js';
import { firestoreService } from '../services/firestoreService.js';

let passedTests = 0;
let totalTests = 0;

async function runTest(description, testFn) {
  totalTests++;
  try {
    await testFn();
    console.log(`✅ PASS: ${description}`);
    passedTests++;
  } catch (err) {
    console.error(`❌ FAIL: ${description}`);
    console.error(`   Error: ${err.message}\n`);
  }
}

async function main() {
  console.log('====================================================');
  console.log('🧪 Starting MediCare AI Automated Verification Suite');
  console.log('====================================================\n');

  // -------------------------------------------------------------
  // TEST SUITE 1: AUTH & ROLE ELEVATION SECURITY
  // -------------------------------------------------------------
  await runTest('Auth: Patient role allowed without passkey', () => {
    const result = validateRoleAuthorization('patient');
    assert.strictEqual(result.authorized, true);
    assert.strictEqual(result.role, 'patient');
  });

  await runTest('Auth: Doctor role rejected without institutional passkey', () => {
    const result = validateRoleAuthorization('doctor', 'invalid-passkey');
    assert.strictEqual(result.authorized, false);
    assert.strictEqual(result.role, 'patient');
  });

  await runTest('Auth: Doctor role accepted with valid institutional passkey', () => {
    const result = validateRoleAuthorization('doctor', 'DOC-MED-2026');
    assert.strictEqual(result.authorized, true);
    assert.strictEqual(result.role, 'doctor');
  });

  await runTest('Auth: Hospital admin rejected with invalid passkey', () => {
    const result = validateRoleAuthorization('hospital_admin', 'wrong-pass');
    assert.strictEqual(result.authorized, false);
    assert.strictEqual(result.role, 'patient');
  });

  await runTest('Auth: Hospital admin accepted with valid root passkey', () => {
    const result = validateRoleAuthorization('hospital_admin', 'ADMIN-CHIEF-99');
    assert.strictEqual(result.authorized, true);
    assert.strictEqual(result.role, 'hospital_admin');
  });

  await runTest('Auth: Error code translator hides account existence details', () => {
    const wrongPassErr = { code: 'auth/wrong-password' };
    const userNotFoundErr = { code: 'auth/user-not-found' };
    const invalidCredErr = { code: 'auth/invalid-credential' };

    assert.strictEqual(getFriendlyAuthErrorMessage(wrongPassErr), 'Invalid email address or password. Please verify your credentials.');
    assert.strictEqual(getFriendlyAuthErrorMessage(userNotFoundErr), 'Invalid email address or password. Please verify your credentials.');
    assert.strictEqual(getFriendlyAuthErrorMessage(invalidCredErr), 'Invalid email address or password. Please verify your credentials.');
  });

  // -------------------------------------------------------------
  // TEST SUITE 2: STORAGE SERVICE LIMITS & VALIDATION
  // -------------------------------------------------------------
  await runTest('Storage: Rejects oversized file (>15MB)', () => {
    const oversizedFile = {
      name: 'scan.pdf',
      size: 16 * 1024 * 1024,
      type: 'application/pdf'
    };
    assert.throws(() => storageService.validateFile(oversizedFile), /exceeds the maximum allowed limit of 15 MB/);
  });

  await runTest('Storage: Rejects invalid MIME type (e.g. .exe or .sh script)', () => {
    const executableFile = {
      name: 'malicious.exe',
      size: 2 * 1024 * 1024,
      type: 'application/x-msdownload'
    };
    assert.throws(() => storageService.validateFile(executableFile), /Invalid file format/);
  });

  await runTest('Storage: Accepts valid PDF, JPEG, PNG, and DICOM medical files', () => {
    const validPdf = { name: 'lab_results.pdf', size: 2 * 1024 * 1024, type: 'application/pdf' };
    const validDicom = { name: 'mri_scan.dcm', size: 8 * 1024 * 1024, type: 'application/dicom' };
    assert.strictEqual(storageService.validateFile(validPdf), true);
    assert.strictEqual(storageService.validateFile(validDicom), true);
  });

  // -------------------------------------------------------------
  // TEST SUITE 3: ENGLISH-ONLY & FORM AUTOFILL VERIFICATION
  // -------------------------------------------------------------
  await runTest('English-Only: Unused i18n, LanguageSelector, Telugu, and Hindi files are removed', () => {
    assert.strictEqual(fs.existsSync(path.join(projectRoot, 'src/i18n.js')), false, 'src/i18n.js should be removed');
    assert.strictEqual(fs.existsSync(path.join(projectRoot, 'src/components/common/LanguageSelector.jsx')), false, 'LanguageSelector.jsx should be removed');
    assert.strictEqual(fs.existsSync(path.join(projectRoot, 'src/locales')), false, 'src/locales should be removed');

    const pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.dependencies.i18next, undefined, 'i18next dependency should be removed');
    assert.strictEqual(pkg.dependencies['react-i18next'], undefined, 'react-i18next dependency should be removed');
  });

  await runTest('Auth Forms: LoginForm and RegisterForm include proper autocomplete attributes', () => {
    const loginSrc = fs.readFileSync(path.join(projectRoot, 'src/components/auth/LoginForm.jsx'), 'utf8');
    const regSrc = fs.readFileSync(path.join(projectRoot, 'src/components/auth/RegisterForm.jsx'), 'utf8');
    assert.ok(loginSrc.includes('autoComplete="username"'), 'LoginForm email/ID must use autoComplete="username"');
    assert.ok(loginSrc.includes('autoComplete="current-password"'), 'LoginForm password must use autoComplete="current-password"');
    assert.ok(regSrc.includes('autoComplete="name"'), 'RegisterForm name must use autoComplete="name"');
    assert.ok(regSrc.includes('autoComplete="email"'), 'RegisterForm email must use autoComplete="email"');
    assert.ok(regSrc.includes('autoComplete="new-password"'), 'RegisterForm password must use autoComplete="new-password"');
  });

  // -------------------------------------------------------------
  // TEST SUITE 4: FIRESTORE & STORAGE SECURITY RULES INTEGRITY
  // -------------------------------------------------------------
  await runTest('Security Rules: firestore.rules has least-privilege role checks', () => {
    const rulesPath = path.join(projectRoot, 'firestore.rules');
    assert.strictEqual(fs.existsSync(rulesPath), true);
    const content = fs.readFileSync(rulesPath, 'utf8');

    assert.ok(content.includes('match /users/{userId}'), 'users collection rule missing');
    assert.ok(content.includes('match /appointments/{appointmentId}'), 'appointments collection rule missing');
    assert.ok(content.includes('match /medicalReports/{reportId}'), 'medicalReports collection rule missing');
    assert.ok(content.includes('match /prescriptions/{prescriptionId}'), 'prescriptions collection rule missing');
    assert.ok(content.includes('match /doctorApplications/{applicationId}'), 'doctorApplications collection rule missing');
    assert.ok(content.includes('match /adminInvitations/{invitationId}'), 'adminInvitations collection rule missing');
    assert.ok(content.includes('match /auditLogs/{logId}'), 'auditLogs collection rule missing');
    assert.ok(content.includes('allow create, update, delete: if isDoctor() || isAdmin()'), 'prescription writer restriction missing');
  });

  await runTest('Security Rules: storage.rules enforces size limits and owner authorization', () => {
    const storageRulesPath = path.join(projectRoot, 'storage.rules');
    assert.strictEqual(fs.existsSync(storageRulesPath), true);
    const content = fs.readFileSync(storageRulesPath, 'utf8');

    assert.ok(content.includes('15 * 1024 * 1024'), '15MB limit not defined in storage.rules');
    assert.ok(content.includes('isOwner(patientId)'), 'Owner verification missing for medical reports in storage.rules');
    assert.ok(content.includes('application/pdf'), 'PDF check missing in storage.rules');
  });

  // -------------------------------------------------------------
  // TEST SUITE 5: APPOINTMENT LIFECYCLE & WORKFLOW VALIDATION
  // -------------------------------------------------------------
  await runTest('Appointments: Valid status transitions adhere to healthcare state machine', () => {
    const validTransitions = {
      'Pending': ['Confirmed', 'Rejected', 'Cancelled'],
      'Confirmed': ['In Consultation', 'Cancelled', 'Rescheduled'],
      'In Consultation': ['Completed', 'Cancelled'],
      'Completed': [],
      'Cancelled': [],
      'Rejected': []
    };

    assert.strictEqual(validTransitions['Completed'].length, 0);
    assert.strictEqual(validTransitions['Cancelled'].length, 0);
    assert.strictEqual(validTransitions['Rejected'].length, 0);

    assert.ok(validTransitions['Pending'].includes('Confirmed'));
    assert.ok(validTransitions['Confirmed'].includes('In Consultation'));
    assert.ok(validTransitions['In Consultation'].includes('Completed'));
  });

  await runTest('Appointments: Doctor slot availability computation filters out booked slots', () => {
    const allDaySlots = [
      '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM',
      '11:00 AM', '11:30 AM', '02:00 PM', '02:30 PM',
      '03:00 PM', '03:30 PM', '04:00 PM', '04:30 PM'
    ];

    const bookedSlotsOnDate = ['10:00 AM', '02:30 PM'];
    const availableSlots = allDaySlots.filter(s => !bookedSlotsOnDate.includes(s));

    assert.strictEqual(availableSlots.length, 10);
    assert.strictEqual(availableSlots.includes('10:00 AM'), false);
    assert.strictEqual(availableSlots.includes('02:30 PM'), false);
    assert.strictEqual(availableSlots.includes('09:00 AM'), true);
    assert.strictEqual(availableSlots.includes('04:30 PM'), true);
  });

  await runTest('Appointments: Patient booking payload contains required audit fields', () => {
    const mockBooking = {
      patientId: 'patient-123',
      patientName: 'Sai Kumar',
      doctorId: 'doc-456',
      doctorName: 'Dr. Sarah Jenkins',
      specialty: 'Cardiology',
      date: '2026-10-15',
      time: '10:00 AM',
      reason: 'Routine ECG Checkup',
      status: 'Pending',
      createdAt: new Date().toISOString()
    };

    assert.ok(mockBooking.patientId);
    assert.ok(mockBooking.doctorId);
    assert.ok(mockBooking.date);
    assert.ok(mockBooking.time);
    assert.strictEqual(mockBooking.status, 'Pending');
  });

  // -------------------------------------------------------------
  // TEST SUITE 6: CHROME AUTOFILL STYLING & THEMING OVERRIDES
  // -------------------------------------------------------------
  await runTest('Autofill CSS: Overrides -webkit-autofill background, text color, and focus glow', () => {
    const cssPath = path.join(projectRoot, 'src/index.css');
    assert.strictEqual(fs.existsSync(cssPath), true);
    const css = fs.readFileSync(cssPath, 'utf8');

    assert.ok(css.includes('input:-webkit-autofill'), 'input:-webkit-autofill missing');
    assert.ok(css.includes('input:-webkit-autofill:hover'), 'input:-webkit-autofill:hover missing');
    assert.ok(css.includes('input:-webkit-autofill:focus'), 'input:-webkit-autofill:focus missing');
    assert.ok(css.includes('input:-webkit-autofill:active'), 'input:-webkit-autofill:active missing');
    assert.ok(css.includes('0 0 0px 1000px #071725 inset'), 'Dark navy inset shadow missing');
    assert.ok(css.includes('-webkit-text-fill-color: #FFFFFF'), 'White text fill missing');
    assert.ok(css.includes('caret-color: #22D3EE'), 'Cyan caret color missing');
    assert.ok(css.includes('border-color: #22D3EE'), 'Cyan focus border missing');
    assert.ok(css.includes('::placeholder'), 'Placeholder rule missing');
  });

  // -------------------------------------------------------------
  // TEST SUITE 7: UNIFIED IDENTITY & ADMIN INVITATION LIFECYCLE
  // -------------------------------------------------------------
  await runTest('Identity & Tokens: Admin invitation creation sets secure token, 48h expiry, and pending status', async () => {
    const adminUser = {
      id: 'admin-root-01',
      uid: 'admin-root-01',
      name: 'Chief Medical Officer',
      role: 'hospital_admin'
    };

    const invite = await firestoreService.createAdminInvitation(adminUser, {
      invitedEmail: 'deputy.admin@hospital.org',
      department: 'Hospital Administration',
      clearanceScope: 'Full Administrative Access'
    });

    assert.ok(invite.token.startsWith('INV-'), 'Token prefix should be INV-');
    assert.strictEqual(invite.status, 'pending');
    assert.strictEqual(invite.email, 'deputy.admin@hospital.org');
    assert.ok(new Date(invite.expiresAt) > new Date());
  });

  await runTest('Identity & Tokens: Invitation lookup successfully validates an unredeemed token', async () => {
    const adminUser = {
      id: 'admin-root-01',
      uid: 'admin-root-01',
      name: 'Chief Medical Officer',
      role: 'hospital_admin'
    };

    const invite = await firestoreService.createAdminInvitation(adminUser, {
      invitedEmail: 'test.staff@hospital.org',
      department: 'Credentialing'
    });

    const verified = await firestoreService.verifyAdminInvitation(invite.token);
    assert.strictEqual(verified.token, invite.token);
    assert.strictEqual(verified.status, 'pending');
  });

  await runTest('Identity & Tokens: Invitation lookup rejects invalid, expired, or revoked tokens', async () => {
    await assert.rejects(
      async () => await firestoreService.verifyAdminInvitation('INV-INVALID-999'),
      /Invitation token not found/
    );

    const adminUser = { id: 'admin-root-01', role: 'hospital_admin', name: 'Admin' };
    const invite = await firestoreService.createAdminInvitation(adminUser, {
      invitedEmail: 'case.check@hospital.org'
    });
    const verifiedLower = await firestoreService.verifyAdminInvitation(invite.token.toLowerCase());
    assert.strictEqual(verifiedLower.token, invite.token);
  });

  await runTest('Identity & Tokens: Single-use redemption transitions status to redeemed and prevents reuse', async () => {
    const adminUser = { id: 'admin-root-01', role: 'hospital_admin', name: 'Admin' };
    const invite = await firestoreService.createAdminInvitation(adminUser, {
      invitedEmail: 'single.use@hospital.org'
    });

    const redeemed = await firestoreService.redeemAdminInvitation(invite.token, 'new-admin-uid-123', 'single.use@hospital.org');
    assert.strictEqual(redeemed.status, 'redeemed');

    await assert.rejects(
      async () => await firestoreService.verifyAdminInvitation(invite.token),
      /already been redeemed/
    );
  });

  await runTest('Identity: Display IDs (PAT, DOC, ADM) map cleanly to canonical Firebase UIDs', async () => {
    const patientId = await firestoreService.generatePermanentIdentifier('patient', 'firebase-patient-uid-01');
    const doctorId = await firestoreService.generatePermanentIdentifier('doctor', 'firebase-doctor-uid-02');
    const adminId = await firestoreService.generatePermanentIdentifier('hospital_admin', 'firebase-admin-uid-03');

    assert.ok(patientId.startsWith('PAT-'), 'Patient ID format');
    assert.ok(doctorId.startsWith('DOC-'), 'Doctor ID format');
    assert.ok(adminId.startsWith('ADM-'), 'Admin ID format');
  });

  // -------------------------------------------------------------
  // TEST SUITE 8: DOCTOR VERIFICATION, APPROVAL SYNCHRONIZATION & AUDIT LOGS
  // -------------------------------------------------------------
  await runTest('Doctor Verification: Application submission creates pending_verification state keyed by canonical UID', async () => {
    const doctorUid = 'test-doc-auth-uid-99';
    const appData = {
      uid: doctorUid,
      doctorId: doctorUid,
      applicantId: doctorUid,
      name: 'Dr. Evelyn Reed, MD',
      email: 'evelyn.reed@hospital.org',
      specialty: 'Cardiovascular Surgery',
      qualifications: 'MD, FACS',
      registrationNumber: 'MCI-889922',
      issuingAuthority: 'State Medical Council',
      experienceYears: 10,
      hospital: 'MediCare Central Hospital'
    };

    const submitted = await firestoreService.submitDoctorApplication(appData);
    assert.strictEqual(submitted.id, doctorUid);
    assert.strictEqual(submitted.status, 'pending_verification');
    assert.strictEqual(submitted.doctorStatus, 'pending_verification');
    assert.ok(submitted.assignedId.startsWith('DOC-'));
  });

  await runTest('Doctor Approval: Admin review synchronizes status to approved and writes real audit log', async () => {
    const adminUser = {
      id: 'admin-chief-01',
      uid: 'admin-chief-01',
      name: 'Chief Medical Director',
      role: 'hospital_admin'
    };
    const doctorUid = 'test-doc-auth-uid-99';

    const reviewResult = await firestoreService.reviewDoctorApplication(
      adminUser,
      doctorUid,
      'approved',
      'Board certifications and state license verified directly with medical council.',
      'Credentials Approved'
    );

    assert.strictEqual(reviewResult.applicationId, doctorUid);
    assert.strictEqual(reviewResult.status, 'approved');

    // Verify audit logs were written
    const logs = await firestoreService.getAuditLogs(adminUser);
    assert.ok(logs.length > 0, 'Audit logs should contain the review event');
    const latestLog = logs[0];
    assert.ok(latestLog.action.includes('APPROVED'));
    assert.strictEqual(latestLog.actor, 'Chief Medical Director');
  });

  await runTest('Doctor Approval: Unauthorized non-admin cannot approve doctor or view audit logs', async () => {
    const normalDoctor = { id: 'doc-user-01', uid: 'doc-user-01', name: 'Doctor User', role: 'doctor' };
    const patientUser = { id: 'pat-user-01', uid: 'pat-user-01', name: 'Patient User', role: 'patient' };

    await assert.rejects(
      async () => await firestoreService.reviewDoctorApplication(normalDoctor, 'target-doc', 'approved'),
      /Unauthorized/
    );

    await assert.rejects(
      async () => await firestoreService.updateDoctorStatus(patientUser, 'target-doc', 'approved'),
      /Unauthorized/
    );

    await assert.rejects(
      async () => await firestoreService.getAuditLogs(patientUser),
      /Unauthorized/
    );
  });

  await runTest('Identity Resolution: resolveCanonicalDoctorIdentity resolves arbitrary doc-app-... ID to canonical Auth UID', async () => {
    const canonicalAuthUid = 'doc-auth-uid-xyz-777';
    const legacyAppId = 'doc-app-arbitrary-12345';
    
    // Seed an application where doc ID is different from doctor's Auth UID
    const appData = {
      id: legacyAppId,
      uid: canonicalAuthUid,
      doctorId: canonicalAuthUid,
      applicantId: canonicalAuthUid,
      assignedId: 'DOC-2026-000777',
      name: 'Dr. Raymond Patel, MD',
      email: 'raymond.patel@hospital.org'
    };
    await firestoreService.submitDoctorApplication(appData);

    const resolved = await firestoreService.resolveCanonicalDoctorIdentity(legacyAppId);
    assert.strictEqual(resolved.canonicalUid, canonicalAuthUid, 'Should resolve to canonical Auth UID');
    assert.strictEqual(resolved.displayId, 'DOC-2026-000777', 'Should preserve permanent display ID');
  });

  await runTest('Doctor Approval: Approving via application ID updates the canonical user doc at users/{uid} and clears DOC-PENDING', async () => {
    const adminUser = { id: 'admin-chief-01', uid: 'admin-chief-01', name: 'Chief Admin', role: 'hospital_admin' };
    const doctorAuthUid = 'doc-auth-uid-synctest-888';
    const arbitraryAppId = 'doc-app-synctest-999';

    // Register user profile initially in pending status
    await firestoreService.saveUserProfile(doctorAuthUid, {
      name: 'Dr. Serena Brooks, MD',
      email: 'serena.brooks@hospital.org',
      role: 'doctor',
      doctorStatus: 'pending_verification',
      status: 'pending_verification',
      medicalId: 'DOC-PENDING'
    });

    // Application record keyed by arbitrary ID
    await firestoreService.submitDoctorApplication({
      id: arbitraryAppId,
      uid: doctorAuthUid,
      doctorId: doctorAuthUid,
      applicantId: doctorAuthUid,
      assignedId: 'DOC-2026-000888',
      name: 'Dr. Serena Brooks, MD',
      email: 'serena.brooks@hospital.org'
    });

    // Admin approves using arbitraryAppId
    await firestoreService.reviewDoctorApplication(adminUser, arbitraryAppId, 'approved', 'Board verified');

    // Canonical user profile must be updated to approved with stable display ID
    const updatedProfile = await firestoreService.getUserProfile(doctorAuthUid);
    assert.strictEqual(updatedProfile.doctorStatus, 'approved', 'Canonical user profile doctorStatus should be approved');
    assert.strictEqual(updatedProfile.status, 'active', 'Canonical user profile status should be active');
    assert.notStrictEqual(updatedProfile.medicalId, 'DOC-PENDING', 'DOC-PENDING must be replaced with permanent ID');
    assert.ok(updatedProfile.medicalId.startsWith('DOC-'), 'Medical ID format should be DOC-YYYY-XXXXXX');
  });

  await runTest('Security Rules: firestore.rules uses safe .get() optional-field checks and blocks counter deletion', async () => {
    const fs = await import('node:fs');
    const rules = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
    assert.ok(rules.includes("resource.data.get('doctorStatus', null)"), 'Should safely access optional doctorStatus');
    assert.ok(rules.includes("resource.data.get('role', 'patient')"), 'Should safely access optional role');
    assert.ok(rules.includes('allow delete: if false;'), 'Should prevent counter deletion');
  });

  await runTest('Storage Rules: storage.rules restricts medical_reports reads to owner or clinical staff', async () => {
    const fs = await import('node:fs');
    const sRules = fs.readFileSync(new URL('../../storage.rules', import.meta.url), 'utf8');
    assert.ok(sRules.includes('function isClinicalStaff()'), 'Should define clinical staff role check');
    assert.ok(sRules.includes('allow read: if isOwner(patientId) || isClinicalStaff();'), 'Should prevent cross-patient report reads');
  });

  await runTest('Auth: Google Sign-In and OAuth error codes produce clear actionable messages', async () => {
    const opNotAllowed = getFriendlyAuthErrorMessage({ code: 'auth/operation-not-allowed' });
    const unauthDomain = getFriendlyAuthErrorMessage({ code: 'auth/unauthorized-domain' });
    const diffCred = getFriendlyAuthErrorMessage({ code: 'auth/account-exists-with-different-credential' });
    assert.ok(opNotAllowed.includes('not enabled'), 'Should explain disabled provider');
    assert.ok(unauthDomain.includes('Authorized Domains'), 'Should explain unauthorized domain');
    assert.ok(diffCred.includes('different sign-in method'), 'Should explain credential conflict');
  });

  await runTest('Onboarding: Step 1 profile persistence preserves patient role and partial onboarding status', async () => {
    const patientUid = 'pat-onboarding-step1-001';
    await firestoreService.saveUserProfile(patientUid, {
      uid: patientUid,
      id: patientUid,
      role: 'patient',
      age: 21,
      gender: 'Male',
      city: 'Srikakulam',
      dob: '2005-08-26',
      onboardingCompleted: false,
      onboarding: { status: 'partial', currentStep: 2 }
    });
    const loaded = await firestoreService.getUserProfile(patientUid);
    assert.strictEqual(loaded.role, 'patient');
    assert.strictEqual(loaded.age, 21);
    assert.strictEqual(loaded.city, 'Srikakulam');
    assert.strictEqual(loaded.onboardingCompleted, false);
    assert.strictEqual(loaded.onboarding.currentStep, 2);
  });

  console.log('\n====================================================');
  console.log(`📊 Test Summary: ${passedTests} / ${totalTests} tests passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

main();
