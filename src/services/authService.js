import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
  updateProfile,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  onAuthStateChanged
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../config/firebaseConfig.js';
import { firestoreService } from './firestoreService.js';

const STORAGE_KEYS = {
  CURRENT_USER: 'medicare_current_user_session'
};

// Institutional passkeys for clinical & administrative verification
const INSTITUTIONAL_PASSKEYS = {
  doctor: ['DOC-MED-2026', 'MEDIC-VERIFY-77'],
  hospital_admin: ['ADMIN-CHIEF-99', 'MEDICARE-ROOT-2026']
};

/**
 * User-Friendly Error Code Translator
 * Transforms internal Firebase Auth error codes into safe, helpful messages.
 * Never reveals whether a particular email account exists through login errors.
 */
export function getFriendlyAuthErrorMessage(error) {
  if (!error) return 'An unexpected error occurred. Please try again.';
  const code = error.code || '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'Invalid email address or password. Please verify your credentials.';
    case 'auth/email-already-in-use':
      return 'An account is already registered with this email address. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters with letters and numbers.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This clinical account has been disabled. Please contact your hospital administrator.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was closed before completing.';
    case 'auth/cancelled-popup-request':
      return 'Google sign-in operation was cancelled.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site or try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication. Please enable Google / Email sign-in in Firebase Console.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Firebase Authentication. Please add it to Authorized Domains in Firebase Console.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Please sign in with email and password.';
    case 'auth/internal-error':
      return 'Firebase Authentication encountered an internal error. Please verify your OAuth client and API key configuration.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many failed login attempts. Access temporarily locked for security. Please try again later or reset your password.';
    case 'auth/requires-recent-login':
      return 'Please sign in again to complete this sensitive security operation.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid':
      return 'Firebase configuration is incomplete. Please check your VITE_FIREBASE_API_KEY environment variable.';
    default:
      if (error.message && !error.message.includes('Firebase:')) {
        return error.message;
      }
      return 'Authentication failed. Please verify your details and try again.';
  }
}

/**
 * Server-Enforced Role Validation
 * Ensures public registration cannot grant Doctor or Admin privileges without institutional passkey.
 */
export function validateRoleAuthorization(requestedRole, passkey = '') {
  if (requestedRole === 'patient' || !requestedRole) {
    return { authorized: true, role: 'patient' };
  }

  const validKeys = INSTITUTIONAL_PASSKEYS[requestedRole] || [];
  const trimmedKey = (passkey || '').trim().toUpperCase();

  if (validKeys.includes(trimmedKey)) {
    return { authorized: true, role: requestedRole };
  }

  return {
    authorized: false,
    role: 'patient', // Fallback to safe least-privilege role
    error: `Security Verification Failed: Unauthorized attempt to register with '${requestedRole}' privileges. Institutional passkey is missing or invalid.`
  };
}

const pendingSessionBuilds = new Map();
const registrationInProgressUids = new Map();

/**
 * Standardize Firebase User Object into MediCare Session Format
 * Deduplicates concurrent calls per UID to avoid profile creation race conditions.
 */
export async function buildSessionUser(fbUser, customRole) {
  if (!fbUser) return null;

  // If a registration method is actively writing the initial profile for this UID, wait for it first
  if (!customRole && registrationInProgressUids.has(fbUser.uid)) {
    try {
      await registrationInProgressUids.get(fbUser.uid);
    } catch {
      // ignore and proceed
    }
  }

  const cacheKey = fbUser.uid;
  if (pendingSessionBuilds.has(cacheKey)) {
    return pendingSessionBuilds.get(cacheKey);
  }

  const buildPromise = (async () => {
    // Retrieve stored profile from Firestore if available
    let cloudProfile = null;
    try {
      cloudProfile = await firestoreService.getUserProfile(fbUser.uid);
    } catch (e) {
      console.warn('[Auth] Could not fetch cloud profile:', e);
    }

    const role = customRole || cloudProfile?.role || 'patient';
    const name = cloudProfile?.name || fbUser.displayName || fbUser.email?.split('@')[0] || 'User';
    const email = fbUser.email || cloudProfile?.email || '';

    // Doctor Approval Self-Healing:
    // If doctor's profile in users/{uid} is pending but their application was approved by admin, synchronize immediately
    if (role === 'doctor' && cloudProfile && cloudProfile.doctorStatus !== 'approved') {
      try {
        const identity = await firestoreService.resolveCanonicalDoctorIdentity(fbUser.uid);
        const appDoc = identity?.details;
        if (appDoc && (appDoc.status === 'approved' || appDoc.doctorStatus === 'approved')) {
          cloudProfile.doctorStatus = 'approved';
          cloudProfile.status = 'active';
          cloudProfile.accountStatus = 'active';
          if (identity.displayId && identity.displayId !== 'DOC-PENDING') {
            cloudProfile.medicalId = identity.displayId;
            cloudProfile.assignedId = identity.displayId;
          }
          await firestoreService.saveUserProfile(fbUser.uid, cloudProfile);
        }
      } catch (healErr) {
        console.warn('[Auth] Doctor approval self-heal check notice:', healErr);
      }
    }

    // Ensure persistent permanent medical identifier exists (never leave as DOC-PENDING or regenerate on login)
    let medicalId = cloudProfile?.medicalId || cloudProfile?.assignedId;
    if (!medicalId || medicalId === 'DOC-PENDING') {
      medicalId = await firestoreService.generatePermanentIdentifier(role, fbUser.uid);
      if (cloudProfile) {
        cloudProfile.medicalId = medicalId;
        cloudProfile.assignedId = medicalId;
        try {
          await firestoreService.saveUserProfile(fbUser.uid, { medicalId, assignedId: medicalId });
        } catch (idSaveErr) {
          console.warn('[Auth] Could not persist medicalId to existing profile:', idSaveErr?.message);
        }
      }
    }

    // Evaluate onboarding completion with safe migration:
    const isCompletedFromData = Boolean(
      role !== 'patient' ||
      cloudProfile?.onboarding?.status === 'completed' ||
      cloudProfile?.onboardingCompleted === true ||
      (role === 'patient' && (cloudProfile?.age || cloudProfile?.dob) && cloudProfile?.gender && (cloudProfile?.city || cloudProfile?.bloodGroup))
    );

    const onboardingStatus = isCompletedFromData ? 'completed' : (cloudProfile?.onboarding?.status || 'pending');
    const onboardingCurrentStep = cloudProfile?.onboarding?.currentStep ? Number(cloudProfile.onboarding.currentStep) : (isCompletedFromData ? 3 : 1);

    const onboardingObj = {
      status: onboardingStatus,
      currentStep: onboardingCurrentStep,
      ...(cloudProfile?.onboarding || {}),
      ...(isCompletedFromData && !cloudProfile?.onboarding?.completedAt ? { completedAt: cloudProfile?.updatedAt || new Date().toISOString() } : {})
    };

    // If authenticated via Firebase but profile document is missing in Firestore, initialize it once
    if (!cloudProfile && isFirebaseConfigured) {
      try {
        const initialProfile = {
          uid: fbUser.uid,
          id: fbUser.uid,
          name,
          email,
          role,
          department: role === 'doctor' ? 'Clinical Staff' : role === 'hospital_admin' ? 'Hospital Administration' : 'Outpatient Care',
          medicalId,
          assignedId: medicalId,
          avatar: fbUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`,
          doctorStatus: role === 'doctor' ? 'pending_verification' : 'active',
          accountStatus: 'active',
          onboardingCompleted: isCompletedFromData,
          onboarding: onboardingObj,
          createdAt: new Date().toISOString()
        };
        await firestoreService.saveUserProfile(fbUser.uid, initialProfile);
        cloudProfile = initialProfile;
      } catch (createErr) {
        console.warn('[Auth] Could not auto-initialize missing profile doc:', createErr);
      }
    }

    return {
      ...cloudProfile,
      id: fbUser.uid,
      uid: fbUser.uid,
      email,
      name,
      role,
      emailVerified: fbUser.emailVerified,
      avatar: cloudProfile?.avatar || fbUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`,
      department: cloudProfile?.department || (role === 'doctor' ? 'Clinical Staff' : role === 'hospital_admin' ? 'Hospital Administration' : 'Outpatient Care'),
      medicalId,
      assignedId: cloudProfile?.assignedId || medicalId,
      doctorStatus: cloudProfile?.doctorStatus || (role === 'doctor' ? 'pending_verification' : 'active'),
      accountStatus: cloudProfile?.accountStatus || 'active',
      specialty: cloudProfile?.specialty || '',
      hospital: cloudProfile?.hospital || '',
      qualifications: cloudProfile?.qualifications || '',
      clearanceScope: cloudProfile?.clearanceScope || '',
      onboarding: onboardingObj,
      onboardingCompleted: isCompletedFromData
    };
  })();

  pendingSessionBuilds.set(cacheKey, buildPromise);
  try {
    return await buildPromise;
  } finally {
    pendingSessionBuilds.delete(cacheKey);
  }
}

export const authService = {
  /**
   * Listen to Firebase Auth state changes (and resolve any pending OAuth redirect result)
   */
  onAuthStateChanged(callback) {
    if (!isFirebaseConfigured || !auth) {
      const cached = this.getCurrentUser();
      callback(cached);
      return () => {};
    }

    setPersistence(auth, browserLocalPersistence).catch((err) => {
      console.warn('[Auth] Persistence setup notice:', err?.message);
    });

    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user) {
          const user = await buildSessionUser(result.user);
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
          callback(user);
        }
      })
      .catch((err) => {
        console.warn('[Auth] Google redirect result notice:', err?.code || err?.message);
      });

    return onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const user = await buildSessionUser(fbUser);
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
        callback(user);
      } else {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        callback(null);
      }
    });
  },

  /**
   * Get cached session
   */
  getCurrentUser() {
    const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  /**
   * Sign In with Email OR Medical ID (PAT-..., DOC-..., ADM-...) & Password
   */
  async login(identifierOrEmail, password) {
    const cleanInput = identifierOrEmail.trim();
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    let resolvedEmail = cleanInput.toLowerCase();

    // Check if input is a Medical ID format (PAT-..., DOC-..., ADM-..., MED-...)
    const isMedicalId = /^(PAT|DOC|ADM|MED)-/i.test(cleanInput);
    if (isMedicalId) {
      const userDoc = await firestoreService.getUserByMedicalId(cleanInput);
      if (!userDoc || !userDoc.email) {
        throw new Error(`No account found registered under Medical ID: ${cleanInput}`);
      }
      resolvedEmail = userDoc.email.toLowerCase();
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth, resolvedEmail, password);
      const user = await buildSessionUser(userCredential.user);
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      return { user, authSource: 'firebase' };
    } catch (error) {
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  },

  /**
   * Sign In with Google Popup (with automatic Redirect fallback if popup is blocked)
   */
  async loginWithGoogle() {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    try {
      await setPersistence(auth, browserLocalPersistence).catch(() => {});
      const userCredential = await signInWithPopup(auth, googleProvider);
      const fbUser = userCredential.user;

      // buildSessionUser retrieves existing profile without overwriting custom fields,
      // or initializes a new canonical patient profile once if missing.
      const user = await buildSessionUser(fbUser);

      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      return { user, authSource: 'google' };
    } catch (error) {
      if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/operation-not-supported-in-this-browser') {
        await signInWithRedirect(auth, googleProvider);
        return { redirecting: true, authSource: 'google_redirect' };
      }
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  },

  /**
   * Register Patient Account
   */
  async registerPatient({ name, email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    try {
      await setPersistence(auth, browserLocalPersistence).catch(() => {});
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const fbUser = userCredential.user;

      let resolveReg;
      const regPromise = new Promise((r) => { resolveReg = r; });
      registrationInProgressUids.set(fbUser.uid, regPromise);

      try {
        if (cleanName) {
          await updateProfile(fbUser, { displayName: cleanName });
        }

        try {
          await sendEmailVerification(fbUser);
        } catch (evErr) {
          console.warn('Email verification notice:', evErr);
        }

        // Generate atomic permanent Patient ID (PAT-YYYY-XXXXXX) linked to canonical UID
        const patientId = await firestoreService.generatePermanentIdentifier('patient', fbUser.uid);

        const profileData = {
          uid: fbUser.uid,
          id: fbUser.uid,
          name: cleanName,
          email: cleanEmail,
          role: 'patient',
          doctorStatus: 'active',
          accountStatus: 'active',
          department: 'Outpatient Care',
          medicalId: patientId,
          assignedId: patientId,
          onboardingCompleted: false,
          onboarding: { status: 'pending', currentStep: 1 },
          avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanName)}`,
          createdAt: new Date().toISOString()
        };

        await firestoreService.saveUserProfile(fbUser.uid, profileData);
      } finally {
        registrationInProgressUids.delete(fbUser.uid);
        resolveReg?.();
      }

      const user = await buildSessionUser(fbUser, 'patient');
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));

      return { user, authSource: 'firebase' };
    } catch (error) {
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  },

  /**
   * Register Doctor Application with Credential Submissions
   */
  async registerDoctorApplication(doctorData) {
    const {
      name,
      email,
      password,
      phone,
      specialty,
      qualifications,
      registrationNumber,
      issuingAuthority,
      experienceYears,
      hospital,
      department,
      bio,
      languages,
      consultationFee,
      documents
    } = doctorData;

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const fbUser = userCredential.user;

      if (cleanName) {
        await updateProfile(fbUser, { displayName: cleanName });
      }

      try {
        await sendEmailVerification(fbUser);
      } catch (evErr) {
        console.warn('Email verification notice:', evErr);
      }

      // Generate atomic permanent Doctor ID (DOC-YYYY-XXXXXX)
      const doctorId = await firestoreService.generatePermanentIdentifier('doctor', fbUser.uid);

      const applicationRecord = {
        id: fbUser.uid,
        uid: fbUser.uid,
        applicationId: doctorId,
        doctorId: fbUser.uid,
        applicantId: fbUser.uid,
        assignedId: doctorId,
        name: cleanName,
        email: cleanEmail,
        phone,
        specialty,
        qualifications,
        registrationNumber,
        issuingAuthority,
        experienceYears,
        hospital,
        department: department || 'Clinical Staff',
        bio: bio || '',
        languages: languages || ['English'],
        consultationFee,
        documents: documents || [],
        status: 'pending_verification',
        doctorStatus: 'pending_verification',
        submittedAt: new Date().toISOString()
      };

      await firestoreService.submitDoctorApplication(applicationRecord);

      // Save user profile in pending verification state
      const profileData = {
        name: cleanName,
        email: cleanEmail,
        role: 'doctor',
        doctorStatus: 'pending_verification',
        accountStatus: 'pending_verification',
        status: 'pending_verification',
        department: department || 'Clinical Staff',
        specialty,
        hospital,
        qualifications,
        registrationNumber,
        issuingAuthority,
        medicalId: doctorId,
        assignedId: doctorId,
        avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanName)}`,
        createdAt: new Date().toISOString()
      };

      await firestoreService.saveUserProfile(fbUser.uid, profileData);

      const user = await buildSessionUser(fbUser, 'doctor');
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));

      return { user, application: applicationRecord, authSource: 'firebase' };
    } catch (error) {
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  },

  /**
   * Register Administrator with Single-Use 48h Invitation Token
   */
  async registerAdminWithInvitation({ token, name, email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanToken = token.trim().toUpperCase();

    if (!cleanToken) {
      throw new Error('Please enter your administrator invitation token.');
    }

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    // 1. Pre-verify invitation token validity
    const invitation = await firestoreService.verifyAdminInvitation(cleanToken);
    if (!invitation) {
      throw new Error('Invalid, revoked, or expired administrator invitation token.');
    }

    try {
      // 2. Create authenticated Firebase user account
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const fbUser = userCredential.user;

      if (cleanName) {
        await updateProfile(fbUser, { displayName: cleanName });
      }

      try {
        await sendEmailVerification(fbUser);
      } catch (evErr) {
        console.warn('Email verification notice:', evErr);
      }

      // 3. Generate atomic permanent Admin ID (ADM-YYYY-XXXXXX) mapped to canonical UID
      const adminId = await firestoreService.generatePermanentIdentifier('hospital_admin', fbUser.uid);

      // 4. Save canonical user profile document in users/{uid}
      const profileData = {
        uid: fbUser.uid,
        id: fbUser.uid,
        name: cleanName,
        email: cleanEmail,
        role: 'hospital_admin',
        accountStatus: 'active',
        department: invitation.department || 'Hospital Administration',
        clearanceScope: invitation.clearanceScope || 'Full Administrative Access',
        invitedBy: invitation.invitedBy || 'System Administrator',
        invitationToken: cleanToken,
        medicalId: adminId,
        assignedId: adminId,
        avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanName)}`,
        createdAt: new Date().toISOString()
      };

      await firestoreService.saveUserProfile(fbUser.uid, profileData);

      // 5. Mark invitation token as redeemed atomically to prevent reuse
      await firestoreService.redeemAdminInvitation(cleanToken, fbUser.uid, cleanEmail);

      const user = await buildSessionUser(fbUser, 'hospital_admin');
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));

      return { user, authSource: 'firebase' };
    } catch (error) {
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  },

  /**
   * Authorized Initial Administrator Bootstrap
   * Allowed ONLY when zero administrators currently exist in the database.
   */
  async registerInitialBootstrapAdmin({ name, email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    const isAvailable = await firestoreService.isInitialAdminBootstrapAvailable();
    if (!isAvailable) {
      throw new Error('Initial administrator bootstrap is locked. An active administrator already exists in the hospital database. Please obtain an invitation token.');
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const fbUser = userCredential.user;

      if (cleanName) {
        await updateProfile(fbUser, { displayName: cleanName });
      }

      try {
        await sendEmailVerification(fbUser);
      } catch (evErr) {
        console.warn('Email verification notice:', evErr);
      }

      const adminId = await firestoreService.generatePermanentIdentifier('hospital_admin', fbUser.uid);

      const profileData = {
        uid: fbUser.uid,
        id: fbUser.uid,
        name: cleanName,
        email: cleanEmail,
        role: 'hospital_admin',
        accountStatus: 'active',
        department: 'Hospital Administration & Executive Directorate',
        clearanceScope: 'Full Administrative Access (Root System Director)',
        invitedBy: 'System Bootstrap Initializer',
        medicalId: adminId,
        assignedId: adminId,
        avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanName)}`,
        createdAt: new Date().toISOString()
      };

      await firestoreService.saveUserProfile(fbUser.uid, profileData);

      await firestoreService.logAdminAction(
        { name: cleanName, id: fbUser.uid, role: 'hospital_admin' },
        'Initial Root Administrator Bootstrapped',
        `Admin ID: ${adminId}`,
        `Initialized root system director account for ${cleanEmail}`
      );

      const user = await buildSessionUser(fbUser, 'hospital_admin');
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));

      return { user, authSource: 'firebase' };
    } catch (error) {
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  },

  /**
   * General register (Fallback)
   */
  async register({ name, email, password, requestedRole = 'patient', institutionalPasskey = '' }) {
    if (requestedRole === 'patient') {
      return this.registerPatient({ name, email, password });
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    const authCheck = validateRoleAuthorization(requestedRole, institutionalPasskey);
    if (!authCheck.authorized) {
      throw new Error(authCheck.error);
    }

    const assignedRole = authCheck.role;
    const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const fbUser = userCredential.user;

    const medicalId = await firestoreService.generatePermanentIdentifier(assignedRole);
    const profileData = {
      name: cleanName,
      email: cleanEmail,
      role: assignedRole,
      department: assignedRole === 'doctor' ? 'Clinical Staff' : assignedRole === 'hospital_admin' ? 'Hospital Administration' : 'Outpatient Care',
      medicalId,
      avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanName)}`
    };

    await firestoreService.saveUserProfile(fbUser.uid, profileData);
    const user = await buildSessionUser(fbUser, assignedRole);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    return { user, authSource: 'firebase' };
  },

  /**
   * Send Password Reset Email
   */
  async sendPasswordReset(email) {
    const cleanEmail = email.trim().toLowerCase();
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase configuration key is missing. Please set VITE_FIREBASE_API_KEY in your .env file.');
    }

    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return { 
        success: true, 
        message: `If an account is associated with ${cleanEmail}, a secure password reset link has been dispatched. Please check your inbox and spam folder.` 
      };
    } catch (error) {
      // For security, don't reveal if user does not exist
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-email') {
        return {
          success: true,
          message: `If an account is associated with ${cleanEmail}, a secure password reset link has been dispatched. Please check your inbox and spam folder.`
        };
      }
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  },

  /**
   * Send Email Verification
   */
  async verifyEmail() {
    if (auth && auth.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser);
        return true;
      } catch (e) {
        console.warn('Verification dispatch notice:', e);
      }
    }
    return false;
  },

  /**
   * Admin Role Elevation
   */
  async elevateRoleByAdmin(targetUserId, newRole) {
    const currentUser = this.getCurrentUser();
    return firestoreService.updateUserRole(currentUser, targetUserId, newRole);
  },

  /**
   * Get All Users (Admin only)
   */
  async getAllUsers() {
    const currentUser = this.getCurrentUser();
    return firestoreService.getAllUsers(currentUser);
  },

  /**
   * Update Profile in Firestore and sync session user
   */
  async updateProfileData(uid, updatedFields) {
    if (!uid) throw new Error('Missing UID for profile update');
    const saved = await firestoreService.saveUserProfile(uid, updatedFields);
    const currentUser = this.getCurrentUser() || {};
    const mergedUser = {
      ...currentUser,
      ...saved,
      ...(updatedFields.onboardingCompleted !== undefined ? { onboardingCompleted: updatedFields.onboardingCompleted } : {})
    };
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(mergedUser));
    return mergedUser;
  },

  /**
   * Sign Out
   */
  async logout() {
    if (auth) {
      try {
        await signOut(auth);
      } catch (e) {
        console.warn('Sign out notice:', e);
      }
    }
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  }
};
