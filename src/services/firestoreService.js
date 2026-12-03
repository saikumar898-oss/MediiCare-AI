import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebaseConfig.js';

const LOCAL_STORAGE_PREFIX = 'medicare_firestore_cache_';

const memoryFallback = new Map();

function getLocalCache(key, fallback = []) {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_STORAGE_PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    }
  } catch {
    // ignore
  }
  return memoryFallback.has(key) ? memoryFallback.get(key) : fallback;
}

function setLocalCache(key, data) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_STORAGE_PREFIX + key, JSON.stringify(data));
      return;
    }
  } catch {
    // ignore
  }
  memoryFallback.set(key, data);
}

/**
 * Cloud Firestore Connection Test
 * Verifies connectivity to Cloud Firestore (default) database and outputs clear console status.
 */
export async function testFirestoreConnection() {
  if (!isFirebaseConfigured || !db) {
    console.info('[Firestore] Offline mode (Firebase API key not set in .env). Local storage cache active.');
    return { connected: false, message: 'Firebase not configured' };
  }

  try {
    const pingRef = doc(db, '_connection_test', 'ping');
    await getDoc(pingRef);
    console.info('[Firestore] ✅ Connected to Cloud Firestore `(default)` database successfully.');
    return { connected: true, message: 'Connected to Cloud Firestore' };
  } catch (err) {
    if (err.code === 'permission-denied') {
      console.info('[Firestore] ✅ Connected to Cloud Firestore `(default)` database (Security rules active).');
      return { connected: true, message: 'Connected to Cloud Firestore (Rules Active)' };
    }
    console.warn('[Firestore] ⚠️ Cloud Firestore connection test notice:', err.message);
    return { connected: false, error: err.message };
  }
}

// Automatically test connection when running in browser
if (typeof window !== 'undefined' && isFirebaseConfigured && db) {
  testFirestoreConnection();
}

export const firestoreService = {
  testFirestoreConnection,

  // ==========================================
  // 1. USER PROFILES & DIRECTORY
  // ==========================================
  async generatePermanentIdentifier(role = 'patient', uid = null) {
    const prefix = role === 'hospital_admin' ? 'ADM' : role === 'doctor' ? 'DOC' : 'PAT';
    const year = new Date().getFullYear();

    if (isFirebaseConfigured && db) {
      try {
        if (uid) {
          const userRef = doc(db, 'users', uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists() && (userSnap.data().medicalId || userSnap.data().assignedId)) {
            return userSnap.data().medicalId || userSnap.data().assignedId;
          }
        }

        const counterRef = doc(db, 'counters', `${role}_${year}`);
        const nextSeq = await runTransaction(db, async (transaction) => {
          const counterSnap = await transaction.get(counterRef);
          const seq = counterSnap.exists()
            ? (counterSnap.data().currentSequence || counterSnap.data().lastSequence || 0) + 1
            : 1;
          transaction.set(counterRef, {
            role,
            year,
            currentSequence: seq,
            lastSequence: seq,
            updatedAt: new Date().toISOString()
          }, { merge: true });
          return seq;
        });

        const formattedId = `${prefix}-${year}-${String(nextSeq).padStart(6, '0')}`;
        return formattedId;
      } catch (err) {
        console.warn('[Firestore] Permanent ID assignment fallback:', err.message);
      }
    }

    // Fallback sequential counter
    const cacheKey = `counter_${role}_${year}`;
    const currentCount = parseInt(getLocalCache(cacheKey, 100).toString(), 10) + 1;
    setLocalCache(cacheKey, currentCount);
    return `${prefix}-${year}-${String(currentCount).padStart(6, '0')}`;
  },

  /**
   * Resolve Canonical Doctor Identity across Firebase Auth UID, Application ID, and Display IDs
   * Bridges any divergence between doc-app-..., legacy doc-5, DOC-YYYY-XXXXXX, and the real Auth UID.
   */
  async resolveCanonicalDoctorIdentity(targetIdentifier) {
    if (!targetIdentifier) return null;
    const cleanId = String(targetIdentifier).trim();

    let resolvedUid = null;
    let resolvedDisplayId = null;
    let resolvedAppDocId = null;
    let doctorDetails = {};

    if (isFirebaseConfigured && db) {
      // 1. Direct check in users collection: is targetIdentifier already a Firebase Auth UID?
      try {
        const userRef = doc(db, 'users', cleanId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const uData = userSnap.data();
          if (uData.role === 'doctor' || uData.doctorStatus) {
            resolvedUid = cleanId;
            resolvedDisplayId = uData.medicalId || uData.assignedId;
            doctorDetails = { ...uData };
          }
        }
      } catch (err) {
        console.warn('[Firestore] Users lookup notice:', err.message);
      }

      // 2. Direct check in doctorApplications collection by document ID
      if (!resolvedUid) {
        try {
          const appRef = doc(db, 'doctorApplications', cleanId);
          const appSnap = await getDoc(appRef);
          if (appSnap.exists()) {
            const aData = appSnap.data();
            resolvedAppDocId = cleanId;
            resolvedUid = aData.uid || aData.doctorId || aData.applicantId;
            resolvedDisplayId = aData.assignedId || aData.applicationId;
            doctorDetails = { ...aData };

            // If uid wasn't in application doc, lookup user by email
            if (!resolvedUid && aData.email) {
              const usersCol = collection(db, 'users');
              const q = query(usersCol, where('email', '==', aData.email.trim().toLowerCase()), limit(1));
              const uSnap = await getDocs(q);
              if (!uSnap.empty) {
                resolvedUid = uSnap.docs[0].id;
                resolvedDisplayId = resolvedDisplayId || uSnap.docs[0].data().medicalId || uSnap.docs[0].data().assignedId;
              }
            }
          }
        } catch (err) {
          console.warn('[Firestore] App lookup notice:', err.message);
        }
      }

      // 3. Direct check in doctors collection by document ID
      if (!resolvedUid) {
        try {
          const docRef = doc(db, 'doctors', cleanId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const dData = docSnap.data();
            resolvedUid = dData.uid || dData.doctorId;
            resolvedDisplayId = dData.assignedId;
            doctorDetails = { ...doctorDetails, ...dData };

            if (!resolvedUid && dData.email) {
              const usersCol = collection(db, 'users');
              const q = query(usersCol, where('email', '==', dData.email.trim().toLowerCase()), limit(1));
              const uSnap = await getDocs(q);
              if (!uSnap.empty) {
                resolvedUid = uSnap.docs[0].id;
                resolvedDisplayId = resolvedDisplayId || uSnap.docs[0].data().medicalId || uSnap.docs[0].data().assignedId;
              }
            }
          }
        } catch (err) {
          console.warn('[Firestore] Doctors collection lookup notice:', err.message);
        }
      }

      // 4. Query users by medicalId / assignedId
      if (!resolvedUid) {
        try {
          const usersCol = collection(db, 'users');
          const q = query(usersCol, where('medicalId', '==', cleanId), limit(1));
          const uSnap = await getDocs(q);
          if (!uSnap.empty) {
            resolvedUid = uSnap.docs[0].id;
            resolvedDisplayId = cleanId;
            doctorDetails = { ...uSnap.docs[0].data() };
          }
        } catch (err) {
          console.warn('[Firestore] Users medicalId query notice:', err.message);
        }
      }

      // 5. Query doctorApplications by assignedId or applicationId
      if (!resolvedUid) {
        try {
          const appCol = collection(db, 'doctorApplications');
          const q = query(appCol, where('assignedId', '==', cleanId), limit(1));
          const aSnap = await getDocs(q);
          if (!aSnap.empty) {
            const aData = aSnap.docs[0].data();
            resolvedAppDocId = aSnap.docs[0].id;
            resolvedUid = aData.uid || aData.doctorId || aData.applicantId;
            resolvedDisplayId = cleanId;
            doctorDetails = { ...aData };
          }
        } catch (err) {
          console.warn('[Firestore] App query notice:', err.message);
        }
      }
    }

    // Local cache fallback resolution
    if (!resolvedUid) {
      const directUser = getLocalCache(`user_${cleanId}`, null);
      if (directUser && (directUser.role === 'doctor' || directUser.doctorStatus)) {
        resolvedUid = cleanId;
        resolvedDisplayId = directUser.medicalId || directUser.assignedId;
        doctorDetails = { ...directUser };
      }
    }

    if (!resolvedUid) {
      const apps = getLocalCache('doctor_applications_queue', []);
      const matchedApp = apps.find(a => a.id === cleanId || a.uid === cleanId || a.assignedId === cleanId || a.applicationId === cleanId);
      if (matchedApp) {
        resolvedAppDocId = matchedApp.id || matchedApp.applicationId;
        resolvedUid = matchedApp.uid || matchedApp.doctorId || matchedApp.applicantId;
        resolvedDisplayId = matchedApp.assignedId || matchedApp.medicalId || matchedApp.applicationId;
        doctorDetails = { ...matchedApp };
      }

      const docs = getLocalCache('doctors_directory', []);
      const matchedDoc = docs.find(d => d.id === cleanId || d.uid === cleanId || d.assignedId === cleanId);
      if (matchedDoc) {
        resolvedUid = resolvedUid || matchedDoc.uid || matchedDoc.doctorId || matchedDoc.id;
        resolvedDisplayId = resolvedDisplayId || matchedDoc.assignedId;
        doctorDetails = { ...doctorDetails, ...matchedDoc };
      }
    }

    if (resolvedUid) {
      const uCache = getLocalCache(`user_${resolvedUid}`, null);
      if (uCache) {
        if (uCache.medicalId && uCache.medicalId !== 'DOC-PENDING') {
          resolvedDisplayId = resolvedDisplayId || uCache.medicalId;
        }
        doctorDetails = { ...uCache, ...doctorDetails };
      }
    }

    resolvedUid = resolvedUid || cleanId;

    if (!resolvedDisplayId || resolvedDisplayId === 'DOC-PENDING') {
      resolvedDisplayId = await this.generatePermanentIdentifier('doctor', resolvedUid);
    }

    return {
      canonicalUid: resolvedUid,
      displayId: resolvedDisplayId,
      applicationDocId: resolvedAppDocId || cleanId,
      details: doctorDetails
    };
  },

  async isInitialAdminBootstrapAvailable() {
    if (isFirebaseConfigured && db) {
      try {
        const usersCol = collection(db, 'users');
        const q = query(usersCol, where('role', '==', 'hospital_admin'), limit(1));
        const snap = await getDocs(q);
        return snap.empty;
      } catch (err) {
        console.warn('[Firestore] Bootstrap check notice:', err.message);
      }
    }
    const allUsers = getLocalCache('all_users', []);
    const hasAdmin = allUsers.some(u => u.role === 'hospital_admin');
    return !hasAdmin;
  },

  async getUserByMedicalId(medicalId) {
    if (!medicalId) return null;
    const cleanId = medicalId.trim().toUpperCase();

    if (isFirebaseConfigured && db) {
      try {
        const usersCol = collection(db, 'users');
        const q = query(usersCol, where('medicalId', '==', cleanId));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const docData = snap.docs[0];
          return { id: docData.id, ...docData.data() };
        }
      } catch (e) {
        console.warn('[Firestore] Medical ID query notice:', e.message);
      }
    }

    const allUsers = getLocalCache('all_users', []);
    const found = allUsers.find(u => (u.medicalId || '').toUpperCase() === cleanId);
    return found || null;
  },

  async getUserProfile(uid) {
    if (!uid) return null;
    if (isFirebaseConfigured && db) {
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const profileData = { id: snap.id, ...snap.data() };
          console.info(`[Firestore] Loaded user profile from cloud for UID: ${uid} (Role: ${profileData.role || 'patient'})`);
          setLocalCache(`user_${uid}`, profileData);
          return profileData;
        } else {
          console.info(`[Firestore] User profile document does not exist yet for UID: ${uid}`);
          return null;
        }
      } catch (err) {
        console.warn('[Firestore] Failed to get user profile from cloud, reading cache:', err.message);
      }
    }
    return getLocalCache(`user_${uid}`, null);
  },

  subscribeUserProfile(uid, callback) {
    if (!uid) return () => {};

    if (isFirebaseConfigured && db) {
      try {
        const userRef = doc(db, 'users', uid);
        const unsubscribe = onSnapshot(userRef, (snap) => {
          if (snap.exists()) {
            const profileData = { id: snap.id, ...snap.data() };
            setLocalCache(`user_${uid}`, profileData);
            callback(profileData);
          } else {
            callback(null);
          }
        }, (err) => {
          console.warn('[Firestore] User profile subscription notice:', err.message);
          callback(getLocalCache(`user_${uid}`, null));
        });
        return unsubscribe;
      } catch (err) {
        console.warn('[Firestore] Failed to attach user profile listener:', err.message);
      }
    }

    const cached = getLocalCache(`user_${uid}`, null);
    callback(cached);
    return () => {};
  },

  async saveUserProfile(uid, data) {
    if (!uid) throw new Error('Missing user identification key for profile save operation.');
    const cleanData = {
      ...data,
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const userRef = doc(db, 'users', uid);
        await setDoc(userRef, cleanData, { merge: true });
        console.info(`[Firestore] User profile document successfully saved for UID: ${uid}`);
      } catch (err) {
        console.error('[Firestore] Failed to save user profile to cloud:', err);
        throw new Error(err.message || 'Failed to save patient profile to Firestore.');
      }
    }

    const prevCache = getLocalCache(`user_${uid}`, {}) || {};
    const mergedCache = { ...prevCache, ...cleanData };
    setLocalCache(`user_${uid}`, mergedCache);
    return mergedCache;
  },

  async getAllUsers(adminUser) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Access Denied: Only hospital administrators can access the system user directory.');
    }

    if (isFirebaseConfigured && db) {
      try {
        const usersCol = collection(db, 'users');
        const snap = await getDocs(usersCol);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache('all_users', list);
          return list;
        }
      } catch (err) {
        console.warn('[Firestore] Failed to list all users from cloud:', err.message);
      }
    }

    return getLocalCache('all_users', [
      {
        id: adminUser.id || 'adm-01',
        name: adminUser.name || 'Hospital Administrator',
        email: adminUser.email || 'admin@medicare.ai',
        role: 'hospital_admin',
        status: 'active',
        department: 'Hospital Administration',
        medicalId: adminUser.medicalId || 'ADM-EXEC-001'
      }
    ]);
  },

  async updateUserRole(adminUser, targetUserId, newRole) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can modify security roles.');
    }

    const validRoles = ['patient', 'doctor', 'hospital_admin'];
    if (!validRoles.includes(newRole)) {
      throw new Error(`Invalid role requested: '${newRole}'`);
    }

    const department = newRole === 'doctor' ? 'Clinical Staff' : newRole === 'hospital_admin' ? 'Hospital Administration' : 'Outpatient Care';

    if (isFirebaseConfigured && db) {
      try {
        const userRef = doc(db, 'users', targetUserId);
        await updateDoc(userRef, {
          role: newRole,
          department,
          roleUpdatedBy: adminUser.id || adminUser.uid,
          roleUpdatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('[Firestore] Could not update role in cloud:', err.message);
      }
    }

    const currentList = getLocalCache('all_users', []);
    const updatedList = currentList.map(u => 
      u.id === targetUserId 
        ? { ...u, role: newRole, department } 
        : u
    );
    setLocalCache('all_users', updatedList);

    await this.logAdminAction(
      adminUser,
      `Reassigned Role to [${newRole.toUpperCase()}]`,
      `User ID: ${targetUserId}`,
      `Department set to ${department}`
    );

    return { id: targetUserId, role: newRole };
  },

  async updateUserStatus(adminUser, targetUserId, newStatus) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can modify account status.');
    }

    if (isFirebaseConfigured && db) {
      try {
        const userRef = doc(db, 'users', targetUserId);
        await updateDoc(userRef, {
          status: newStatus,
          statusUpdatedBy: adminUser.id || adminUser.uid,
          statusUpdatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('[Firestore] Could not update user status in cloud:', err.message);
      }
    }

    const currentList = getLocalCache('all_users', []);
    const updatedList = currentList.map(u => 
      u.id === targetUserId ? { ...u, status: newStatus } : u
    );
    setLocalCache('all_users', updatedList);

    await this.logAdminAction(
      adminUser,
      `Updated Account Status to [${newStatus.toUpperCase()}]`,
      `User ID: ${targetUserId}`,
      `Status changed to ${newStatus}`
    );

    return { id: targetUserId, status: newStatus };
  },

  // ==========================================
  // 2. DOCTOR PROFILES & APPROVALS
  // ==========================================
  async getDoctors(approvedOnly = true) {
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'doctors');
        const q = approvedOnly 
          ? query(col, where('status', '==', 'approved'))
          : query(col, orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache('doctors_directory', list);
          return list;
        }
        return [];
      } catch (err) {
        console.warn('[Firestore] Failed to get doctors from cloud:', err.message);
      }
    }

    const cached = getLocalCache('doctors_directory', []);
    return approvedOnly ? cached.filter(d => d.status === 'approved') : cached;
  },

  async updateDoctorStatus(adminUser, doctorId, status) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only hospital administrators can approve or suspend doctor credentials.');
    }

    const normalizedStatus = (status || '').toLowerCase();
    const identity = await this.resolveCanonicalDoctorIdentity(doctorId);
    const doctorUid = identity?.canonicalUid || doctorId;
    const displayId = identity?.displayId || await this.generatePermanentIdentifier('doctor', doctorUid);
    const appDocId = identity?.applicationDocId || doctorId;

    const updatePayload = {
      status: normalizedStatus === 'approved' ? 'approved' : normalizedStatus,
      doctorStatus: normalizedStatus,
      assignedId: displayId,
      doctorId: doctorUid,
      uid: doctorUid,
      verifiedBy: adminUser.name || 'Hospital Administrator',
      verifiedById: adminUser.assignedId || adminUser.uid || adminUser.id || 'admin-root',
      verifiedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        // 1. Update canonical doctors directory entry
        const docRef = doc(db, 'doctors', doctorUid);
        await setDoc(docRef, updatePayload, { merge: true });
        if (doctorId !== doctorUid) {
          const legacyDocRef = doc(db, 'doctors', doctorId);
          await setDoc(legacyDocRef, updatePayload, { merge: true });
        }

        // 2. Update canonical user document
        const userRef = doc(db, 'users', doctorUid);
        await setDoc(userRef, {
          role: 'doctor',
          doctorStatus: normalizedStatus,
          status: normalizedStatus === 'approved' ? 'active' : normalizedStatus,
          accountStatus: normalizedStatus === 'approved' ? 'active' : normalizedStatus,
          medicalId: displayId,
          assignedId: displayId,
          approvedAt: new Date().toISOString(),
          approvedBy: adminUser.name || 'Hospital Administrator',
          approvedById: adminUser.assignedId || adminUser.uid || 'admin-root',
          updatedAt: new Date().toISOString()
        }, { merge: true });

        // 3. Update application record if exists
        const appRef = doc(db, 'doctorApplications', appDocId);
        await setDoc(appRef, updatePayload, { merge: true });
        if (appDocId !== doctorUid) {
          const appUidRef = doc(db, 'doctorApplications', doctorUid);
          await setDoc(appUidRef, updatePayload, { merge: true });
        }
      } catch (err) {
        console.error('[Firestore] Failed to update doctor status in cloud:', err);
        throw new Error(err.message || 'Failed to update doctor status in Firestore.');
      }
    }

    const currentList = getLocalCache('doctors_directory', []);
    const updated = currentList.map(d => (d.id === doctorId || d.uid === doctorId || d.id === doctorUid || d.uid === doctorUid) ? { ...d, ...updatePayload } : d);
    setLocalCache('doctors_directory', updated);

    const userCached = getLocalCache(`user_${doctorUid}`, null);
    if (userCached) {
      setLocalCache(`user_${doctorUid}`, {
        ...userCached,
        doctorStatus: normalizedStatus,
        status: normalizedStatus === 'approved' ? 'active' : normalizedStatus,
        accountStatus: normalizedStatus === 'approved' ? 'active' : normalizedStatus,
        medicalId: displayId,
        assignedId: displayId
      });
    }

    const currentApps = getLocalCache('doctor_applications_queue', []);
    const updatedApps = currentApps.map(app => 
      (app.id === appDocId || app.uid === doctorUid || app.doctorId === doctorUid)
        ? { ...app, ...updatePayload }
        : app
    );
    setLocalCache('doctor_applications_queue', updatedApps);

    await this.logAdminAction(
      adminUser,
      `Doctor Status Set to [${normalizedStatus.toUpperCase()}]`,
      `Doctor ID: ${displayId} (UID: ${doctorUid})`,
      `Credential verification status set to ${normalizedStatus}. Target key: ${doctorId}`
    );

    return { id: doctorUid, displayId, status: normalizedStatus };
  },

  async saveDoctorProfile(doctorId, profileData) {
    const cleanData = {
      ...profileData,
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const docRef = doc(db, 'doctors', doctorId);
        await setDoc(docRef, cleanData, { merge: true });
      } catch (err) {
        console.warn('[Firestore] Failed to save doctor profile in cloud:', err.message);
      }
    }

    const currentList = getLocalCache('doctors_directory', []);
    const exists = currentList.find(d => d.id === doctorId);
    const updated = exists 
      ? currentList.map(d => d.id === doctorId ? { ...d, ...cleanData } : d)
      : [{ id: doctorId, ...cleanData }, ...currentList];
    setLocalCache('doctors_directory', updated);
    return cleanData;
  },

  // ==========================================
  // 3. DEPARTMENTS & SPECIALTIES
  // ==========================================
  async getDepartments() {
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'departments');
        const snap = await getDocs(col);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache('departments_list', list);
          return list;
        }
      } catch (err) {
        console.warn('[Firestore] Failed to get departments from cloud:', err.message);
      }
    }

    return getLocalCache('departments_list', [
      { id: 'dept-1', name: 'Cardiology', code: 'CARD', head: 'Dr. Marcus Vance, MD', doctorCount: 6, active: true, description: 'Heart, arrhythmia, and vascular interventions' },
      { id: 'dept-2', name: 'Endocrinology', code: 'ENDO', head: 'Dr. Alisha Chen, MD', doctorCount: 4, active: true, description: 'Diabetes, thyroid, and metabolic disorders' },
      { id: 'dept-3', name: 'General Practice', code: 'GEN', head: 'Dr. David Kim, MD', doctorCount: 8, active: true, description: 'Primary care, preventive screenings, family health' },
      { id: 'dept-4', name: 'Neurology', code: 'NEUR', head: 'Dr. Elena Rostova, MD', doctorCount: 5, active: true, description: 'Brain, neuromuscular, and spine care' },
      { id: 'dept-5', name: 'Pediatrics', code: 'PED', head: 'Dr. Sarah Patel, MD', doctorCount: 7, active: true, description: 'Neonatal, infant, and adolescent medicine' },
      { id: 'dept-6', name: 'Orthopedics', code: 'ORTH', head: 'Dr. Thomas Sterling, MD', doctorCount: 4, active: true, description: 'Bone, joint surgery, and sports medicine' }
    ]);
  },

  async createDepartment(adminUser, deptData) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can create clinical departments.');
    }

    const newDept = {
      ...deptData,
      active: true,
      doctorCount: deptData.doctorCount || 0,
      createdAt: new Date().toISOString()
    };

    let docId = `dept-${Date.now()}`;
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'departments');
        const res = await addDoc(col, {
          ...newDept,
          serverTimestamp: serverTimestamp()
        });
        docId = res.id;
      } catch (err) {
        console.warn('[Firestore] Failed to create department in cloud:', err.message);
      }
    }

    const completeDept = { id: docId, ...newDept };
    const list = getLocalCache('departments_list', []);
    setLocalCache('departments_list', [...list, completeDept]);

    await this.logAdminAction(
      adminUser,
      `Created Clinical Department [${newDept.name}]`,
      `Dept Code: ${newDept.code}`,
      newDept.description || ''
    );

    return completeDept;
  },

  // ==========================================
  // 4. APPOINTMENTS & CONFLICT PREVENTION
  // ==========================================
  subscribeAppointments(userId, role, callback) {
    if (!userId) return () => {};

    if (isFirebaseConfigured && db) {
      try {
        const appointmentsCol = collection(db, 'appointments');
        const filterField = role === 'doctor' ? 'doctorId' : 'patientId';
        const q = query(
          appointmentsCol,
          where(filterField, '==', userId),
          orderBy('createdAt', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache(`appointments_${userId}`, list);
          callback(list);
        }, (err) => {
          console.warn('[Firestore] Appointments snapshot notice:', err.message);
          callback(getLocalCache(`appointments_${userId}`, []));
        });

        return unsubscribe;
      } catch (err) {
        console.warn('[Firestore] Failed to set up appointments subscription:', err.message);
      }
    }

    const cached = getLocalCache(`appointments_${userId}`, []);
    callback(cached);
    return () => {};
  },

  async getAllAppointments(adminUser) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can view hospital-wide appointments.');
    }

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'appointments');
        const q = query(col, orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache('all_hospital_appointments', list);
          return list;
        }
      } catch (err) {
        console.warn('[Firestore] Failed to load all appointments:', err.message);
      }
    }

    return getLocalCache('all_hospital_appointments', []);
  },

  async checkAppointmentConflict(doctorId, date, time) {
    if (!doctorId || !date || !time) return false;

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'appointments');
        const q = query(
          col,
          where('doctorId', '==', doctorId),
          where('date', '==', date),
          where('time', '==', time),
          where('status', 'in', ['Confirmed', 'In Consultation'])
        );
        const snap = await getDocs(q);
        return !snap.empty;
      } catch (err) {
        console.warn('[Firestore] Conflict check error:', err.message);
      }
    }

    const cached = getLocalCache('all_hospital_appointments', []);
    return cached.some(a => 
      a.doctorId === doctorId && 
      a.date === date && 
      a.time === time && 
      ['Confirmed', 'In Consultation'].includes(a.status)
    );
  },

  async createAppointment(appointmentData) {
    // Conflict Prevention Check
    const hasConflict = await this.checkAppointmentConflict(
      appointmentData.doctorId,
      appointmentData.date,
      appointmentData.time
    );

    if (hasConflict) {
      throw new Error(`Scheduling Conflict: Dr. ${appointmentData.doctorName || 'Doctor'} already has a confirmed booking on ${appointmentData.date} at ${appointmentData.time}. Please select an alternative slot.`);
    }

    const docData = {
      ...appointmentData,
      status: appointmentData.status || 'Confirmed',
      createdAt: new Date().toISOString()
    };

    let docId = `apt-${Date.now()}`;
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'appointments');
        const res = await addDoc(col, {
          ...docData,
          serverTimestamp: serverTimestamp()
        });
        docId = res.id;
        console.info(`[Firestore] Appointment booked with ID: ${docId}`);
      } catch (err) {
        console.warn('[Firestore] Failed to create appointment in cloud:', err.message);
      }
    }

    const newApt = { id: docId, ...docData };
    const key = `appointments_${appointmentData.patientId}`;
    const list = getLocalCache(key, []);
    setLocalCache(key, [newApt, ...list]);

    // Also update hospital appointments cache
    const allApts = getLocalCache('all_hospital_appointments', []);
    setLocalCache('all_hospital_appointments', [newApt, ...allApts]);

    return newApt;
  },

  async getDoctorBookedSlots(doctorId, date) {
    if (!doctorId || !date) return [];

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'appointments');
        const q = query(
          col,
          where('doctorId', '==', doctorId),
          where('date', '==', date),
          where('status', 'in', ['Pending', 'Confirmed', 'In Consultation'])
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          return snap.docs.map(d => d.data().time).filter(Boolean);
        }
      } catch (err) {
        console.warn('[Firestore] Failed to get booked slots:', err.message);
      }
    }

    const cached = getLocalCache('all_hospital_appointments', []);
    return cached
      .filter(a => a.doctorId === doctorId && a.date === date && ['Pending', 'Confirmed', 'In Consultation'].includes(a.status))
      .map(a => a.time)
      .filter(Boolean);
  },

  async rescheduleAppointment(appointmentId, patientId, doctorId, newDate, newTime, reason = 'Patient requested reschedule') {
    if (!appointmentId || !newDate || !newTime) {
      throw new Error('Appointment ID, new date, and new time slot are required for rescheduling.');
    }

    // Check if the new target slot is already booked
    const hasConflict = await this.checkAppointmentConflict(doctorId, newDate, newTime);
    if (hasConflict) {
      throw new Error(`Scheduling Conflict: Selected time slot (${newTime} on ${newDate}) is already occupied. Please select an alternate slot.`);
    }

    const updatePayload = {
      date: newDate,
      time: newTime,
      status: 'Confirmed',
      rescheduledAt: new Date().toISOString(),
      rescheduleReason: reason,
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const aptRef = doc(db, 'appointments', appointmentId);
        await updateDoc(aptRef, updatePayload);
      } catch (err) {
        console.warn('[Firestore] Failed to reschedule appointment in cloud:', err.message);
      }
    }

    // Update caches
    const allApts = getLocalCache('all_hospital_appointments', []);
    const updatedAll = allApts.map(a => a.id === appointmentId ? { ...a, ...updatePayload } : a);
    setLocalCache('all_hospital_appointments', updatedAll);

    if (patientId) {
      const pKey = `appointments_${patientId}`;
      const pList = getLocalCache(pKey, []);
      setLocalCache(pKey, pList.map(a => a.id === appointmentId ? { ...a, ...updatePayload } : a));
    }

    return { id: appointmentId, ...updatePayload };
  },

  async updateAppointmentStatus(appointmentId, status, reason = '') {
    if (isFirebaseConfigured && db) {
      try {
        const aptRef = doc(db, 'appointments', appointmentId);
        await updateDoc(aptRef, { 
          status, 
          cancellationReason: reason || null,
          rejectionReason: status === 'Rejected' ? (reason || 'Doctor unavailable') : null,
          updatedAt: new Date().toISOString() 
        });
      } catch (err) {
        console.warn('[Firestore] Failed to update appointment status in cloud:', err.message);
      }
    }

    // Update caches
    const allApts = getLocalCache('all_hospital_appointments', []);
    const updatedAll = allApts.map(a => a.id === appointmentId ? { 
      ...a, 
      status, 
      cancellationReason: status === 'Cancelled' ? reason : a.cancellationReason,
      rejectionReason: status === 'Rejected' ? reason : a.rejectionReason
    } : a);
    setLocalCache('all_hospital_appointments', updatedAll);

    return { id: appointmentId, status, reason };
  },

  async cancelAppointment(appointmentId, patientId, reason = 'Patient requested cancellation') {
    return this.updateAppointmentStatus(appointmentId, 'Cancelled', reason);
  },

  async acceptAppointment(appointmentId) {
    return this.updateAppointmentStatus(appointmentId, 'Confirmed');
  },

  async rejectAppointment(appointmentId, reason = 'Clinical schedule adjustment') {
    return this.updateAppointmentStatus(appointmentId, 'Rejected', reason);
  },

  // ==========================================
  // 5. MEDICAL REPORTS
  // ==========================================
  subscribeReports(patientId, callback) {
    if (!patientId) return () => {};

    if (isFirebaseConfigured && db) {
      try {
        const reportsCol = collection(db, 'medicalReports');
        const q = query(
          reportsCol,
          where('patientId', '==', patientId),
          orderBy('uploadedAt', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache(`reports_${patientId}`, list);
          callback(list);
        }, (err) => {
          console.warn('[Firestore] Reports snapshot notice:', err.message);
          callback(getLocalCache(`reports_${patientId}`, []));
        });

        return unsubscribe;
      } catch (err) {
        console.warn('[Firestore] Failed to set up reports subscription:', err.message);
      }
    }

    const cached = getLocalCache(`reports_${patientId}`, []);
    callback(cached);
    return () => {};
  },

  async createReport(reportData) {
    const docData = {
      ...reportData,
      status: reportData.status || 'Verified',
      uploadedAt: new Date().toISOString()
    };

    let docId = `rep-${Date.now()}`;
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'medicalReports');
        const res = await addDoc(col, {
          ...docData,
          serverTimestamp: serverTimestamp()
        });
        docId = res.id;
      } catch (err) {
        console.warn('[Firestore] Failed to save medical report to cloud:', err.message);
      }
    }

    const newReport = { id: docId, ...docData };
    const key = `reports_${reportData.patientId}`;
    const list = getLocalCache(key, []);
    setLocalCache(key, [newReport, ...list]);
    return newReport;
  },

  async deleteReport(reportId, patientId) {
    if (isFirebaseConfigured && db) {
      try {
        const reportRef = doc(db, 'medicalReports', reportId);
        await deleteDoc(reportRef);
      } catch (err) {
        console.warn('[Firestore] Failed to delete report from cloud:', err.message);
      }
    }

    const key = `reports_${patientId}`;
    const list = getLocalCache(key, []);
    setLocalCache(key, list.filter(r => r.id !== reportId && r.reportId !== reportId));
  },

  // ==========================================
  // 6. CONSULTATIONS & CLINICAL NOTES
  // ==========================================
  async getConsultations(patientId = null, doctorId = null) {
    const cacheKey = patientId ? `consultations_${patientId}` : doctorId ? `consultations_doc_${doctorId}` : 'all_consultations';

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'consultations');
        let q;
        if (patientId && doctorId) {
          q = query(col, where('patientId', '==', patientId), where('doctorId', '==', doctorId), orderBy('createdAt', 'desc'));
        } else if (patientId) {
          q = query(col, where('patientId', '==', patientId), orderBy('createdAt', 'desc'));
        } else if (doctorId) {
          q = query(col, where('doctorId', '==', doctorId), orderBy('createdAt', 'desc'));
        } else {
          q = query(col, orderBy('createdAt', 'desc'));
        }

        const snap = await getDocs(q);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache(cacheKey, list);
          return list;
        }
      } catch (err) {
        console.warn('[Firestore] Failed to load consultations:', err.message);
      }
    }

    return getLocalCache(cacheKey, []);
  },

  async saveConsultation(consultationData) {
    const record = {
      ...consultationData,
      status: consultationData.status || 'finalized',
      createdAt: new Date().toISOString()
    };

    let docId = `con-${Date.now()}`;
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'consultations');
        const res = await addDoc(col, {
          ...record,
          serverTimestamp: serverTimestamp()
        });
        docId = res.id;
      } catch (err) {
        console.warn('[Firestore] Failed to save consultation notes:', err.message);
      }
    }

    const saved = { id: docId, ...record };
    const key = `consultations_${consultationData.patientId}`;
    const list = getLocalCache(key, []);
    setLocalCache(key, [saved, ...list]);
    return saved;
  },

  // ==========================================
  // 7. PRESCRIPTIONS & ORDERS
  // ==========================================
  async getPrescriptions(patientId) {
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'prescriptions');
        const q = query(col, where('patientId', '==', patientId));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const list = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
          setLocalCache(`prescriptions_${patientId}`, list);
          return list;
        }
      } catch (err) {
        console.warn('[Firestore] Failed to get prescriptions:', err.message);
      }
    }

    return getLocalCache(`prescriptions_${patientId}`, [
      {
        id: 'rx-1',
        patientId,
        doctorName: 'Dr. Marcus Vance, MD',
        specialty: 'Cardiology',
        department: 'Cardiovascular Center',
        date: 'Oct 04, 2026',
        diagnosis: 'Hyperlipidemia & Mild Hypertension Stage 1',
        medicines: [
          { name: 'Atorvastatin Calcium', dosage: '20mg', frequency: 'Once daily at bedtime', duration: '90 Days', instructions: 'Take with or without food. Avoid grapefruit juice.' },
          { name: 'Metoprolol Tartrate', dosage: '25mg', frequency: 'Twice daily with meals', duration: '90 Days', instructions: 'Do not stop abruptly without clinician guidance.' }
        ],
        followUp: 'Follow-up consultation scheduled in 90 days with repeat lipid profile.'
      }
    ]);
  },

  async createPrescription(prescriptionData) {
    const record = {
      ...prescriptionData,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      createdAt: new Date().toISOString()
    };

    let docId = `rx-${Date.now()}`;
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'prescriptions');
        const res = await addDoc(col, {
          ...record,
          serverTimestamp: serverTimestamp()
        });
        docId = res.id;
      } catch (err) {
        console.warn('[Firestore] Failed to save prescription to cloud:', err.message);
      }
    }

    const saved = { id: docId, ...record };
    const key = `prescriptions_${prescriptionData.patientId}`;
    const list = getLocalCache(key, []);
    setLocalCache(key, [saved, ...list]);
    return saved;
  },

  // ==========================================
  // 8. SYMPTOM EVALUATION LOGS
  // ==========================================
  async saveSymptomEvaluation(evaluationData) {
    const record = {
      ...evaluationData,
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'symptomLogs');
        await addDoc(col, {
          ...record,
          serverTimestamp: serverTimestamp()
        });
      } catch (err) {
        console.warn('[Firestore] Failed to save symptom evaluation log:', err.message);
      }
    }

    const key = `symptom_logs_${evaluationData.patientId}`;
    const list = getLocalCache(key, []);
    setLocalCache(key, [record, ...list]);
    return record;
  },

  // ==========================================
  // 9. AUDIT LOGS
  // ==========================================
  async getAuditLogs(adminUser) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can review security audit logs.');
    }

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'auditLogs');
        const q = query(col, orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache('admin_audit_logs', list);
          return list;
        }
        return [];
      } catch (err) {
        console.warn('[Firestore] Failed to load audit logs:', err.message);
      }
    }

    return getLocalCache('admin_audit_logs', []);
  },

  async logAdminAction(adminUser, action, target, details = '') {
    const record = {
      action,
      target,
      details,
      actor: adminUser?.name || 'Administrator',
      actorId: adminUser?.assignedId || adminUser?.uid || adminUser?.id || 'admin-root',
      status: 'Verified',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdAt: new Date().toISOString()
    };

    let docId = `log-${Date.now()}`;
    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'auditLogs');
        const res = await addDoc(col, {
          ...record,
          serverTimestamp: serverTimestamp()
        });
        docId = res.id;
      } catch (err) {
        console.warn('[Firestore] Failed to write audit log to cloud:', err.message);
      }
    }

    const saved = { id: docId, ...record };
    const current = getLocalCache('admin_audit_logs', []);
    setLocalCache('admin_audit_logs', [saved, ...current.filter(l => l.id !== docId)]);
    return saved;
  },

  // ==========================================
  // 11. DOCTOR APPLICATION & VERIFICATION LIFECYCLE (PHASE 2)
  // ==========================================
  async submitDoctorApplication(doctorData) {
    const docAppId = doctorData.id || doctorData.applicationId || doctorData.uid || doctorData.doctorId || `doc-app-${Date.now()}`;
    const uid = doctorData.uid || doctorData.doctorId || doctorData.applicantId || doctorData.id || docAppId;
    const assignedId = doctorData.assignedId || doctorData.applicationId || await this.generatePermanentIdentifier('doctor', uid);

    const applicationRecord = {
      id: docAppId,
      applicationId: docAppId,
      uid,
      doctorId: uid,
      applicantId: uid,
      assignedId,
      name: doctorData.name,
      email: doctorData.email,
      phone: doctorData.phone,
      specialty: doctorData.specialty,
      qualifications: doctorData.qualifications,
      registrationNumber: doctorData.registrationNumber,
      issuingAuthority: doctorData.issuingAuthority,
      experienceYears: Number(doctorData.experienceYears) || 0,
      hospital: doctorData.hospital,
      department: doctorData.department || 'Clinical Staff',
      bio: doctorData.bio || '',
      languages: doctorData.languages || ['English'],
      consultationTypes: doctorData.consultationTypes || ['Video Telehealth', 'In-Person Hospital Visit'],
      consultationFee: Number(doctorData.consultationFee) || 100,
      availableDays: doctorData.availableDays || ['Monday', 'Wednesday', 'Friday'],
      workingHoursStart: doctorData.workingHoursStart || '09:00',
      workingHoursEnd: doctorData.workingHoursEnd || '17:00',
      documents: doctorData.documents || [],
      declarationsAccepted: true,
      status: 'pending_verification',
      doctorStatus: 'pending_verification',
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const appRef = doc(db, 'doctorApplications', docAppId);
        await setDoc(appRef, applicationRecord, { merge: true });
        if (docAppId !== uid) {
          const appUidRef = doc(db, 'doctorApplications', uid);
          await setDoc(appUidRef, applicationRecord, { merge: true });
        }

        // Sync into doctors directory with pending status
        const docRef = doc(db, 'doctors', uid);
        await setDoc(docRef, { ...applicationRecord, id: uid, status: 'pending', doctorStatus: 'pending_verification' }, { merge: true });

        // Update user profile status
        const userRef = doc(db, 'users', uid);
        await setDoc(userRef, {
          role: 'doctor',
          doctorStatus: 'pending_verification',
          status: 'pending_verification',
          accountStatus: 'pending_verification',
          assignedId,
          medicalId: assignedId,
          specialty: doctorData.specialty,
          hospital: doctorData.hospital
        }, { merge: true });
      } catch (err) {
        console.warn('[Firestore] Failed to submit doctor application to cloud:', err.message);
      }
    }

    const currentApps = getLocalCache('doctor_applications_queue', []);
    setLocalCache('doctor_applications_queue', [applicationRecord, ...currentApps.filter(a => a.id !== docAppId && a.id !== uid && a.uid !== uid)]);
    return applicationRecord;
  },

  async getDoctorVerificationApplications(adminUser) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can access doctor verification applications.');
    }

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'doctorApplications');
        const snap = await getDocs(col);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache('doctor_applications_queue', list);
          return list;
        }
        return [];
      } catch (err) {
        console.warn('[Firestore] Failed to fetch doctor applications from cloud:', err.message);
      }
    }

    return getLocalCache('doctor_applications_queue', []);
  },

  async reviewDoctorApplication(adminUser, applicationId, action, notes = '', reason = '') {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can approve or reject doctor credentials.');
    }

    const validActions = ['approved', 'rejected', 'under_review', 'request_info', 'suspended'];
    if (!validActions.includes(action)) {
      throw new Error(`Invalid review action: '${action}'`);
    }

    // 1. Resolve canonical doctor identity across all ID schemes
    const identity = await this.resolveCanonicalDoctorIdentity(applicationId);
    const doctorUid = identity?.canonicalUid || applicationId;
    const displayId = identity?.displayId || await this.generatePermanentIdentifier('doctor', doctorUid);
    const appDocId = identity?.applicationDocId || applicationId;

    const reviewPayload = {
      status: action,
      doctorStatus: action,
      reviewNotes: notes,
      reviewReason: reason,
      assignedId: displayId,
      doctorId: doctorUid,
      uid: doctorUid,
      reviewedBy: adminUser.name || 'Admin Officer',
      reviewedById: adminUser.assignedId || adminUser.uid || adminUser.id || 'admin-root',
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        // A. Update application document(s)
        const appRef = doc(db, 'doctorApplications', appDocId);
        await setDoc(appRef, reviewPayload, { merge: true });
        if (appDocId !== doctorUid) {
          const appUidRef = doc(db, 'doctorApplications', doctorUid);
          await setDoc(appUidRef, reviewPayload, { merge: true });
        }

        // B. Update corresponding doctors collection
        const docRef = doc(db, 'doctors', doctorUid);
        await setDoc(docRef, { 
          id: doctorUid,
          uid: doctorUid,
          doctorId: doctorUid,
          assignedId: displayId,
          status: action === 'approved' ? 'approved' : action,
          doctorStatus: action,
          verifiedBy: adminUser.name || 'Hospital Administrator',
          verifiedById: adminUser.assignedId || adminUser.uid || adminUser.id || 'admin-root',
          verifiedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }, { merge: true });
        if (applicationId !== doctorUid) {
          const docLegacyRef = doc(db, 'doctors', applicationId);
          await setDoc(docLegacyRef, { 
            status: action === 'approved' ? 'approved' : action,
            doctorStatus: action,
            assignedId: displayId,
            doctorId: doctorUid,
            uid: doctorUid,
            updatedAt: new Date().toISOString()
          }, { merge: true });
        }

        // C. Update canonical user profile document in users collection!
        const userRef = doc(db, 'users', doctorUid);
        await setDoc(userRef, {
          role: 'doctor',
          doctorStatus: action,
          status: action === 'approved' ? 'active' : action,
          accountStatus: action === 'approved' ? 'active' : action,
          medicalId: displayId,
          assignedId: displayId,
          approvedAt: new Date().toISOString(),
          approvedBy: adminUser.name || 'Hospital Administrator',
          approvedById: adminUser.assignedId || adminUser.uid || 'admin-root',
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (err) {
        console.error('[Firestore] Failed to update application review in cloud:', err);
        throw new Error(err.message || 'Failed to complete application review in Firestore.');
      }
    }

    const currentApps = getLocalCache('doctor_applications_queue', []);
    const updatedApps = currentApps.map(app => 
      (app.id === appDocId || app.uid === doctorUid || app.doctorId === doctorUid || app.id === applicationId) 
        ? { ...app, ...reviewPayload } 
        : app
    );
    setLocalCache('doctor_applications_queue', updatedApps);

    // Update doctors cache
    const currentDocs = getLocalCache('doctors_directory', []);
    const updatedDocs = currentDocs.map(d => 
      (d.id === applicationId || d.id === doctorUid || d.uid === doctorUid)
        ? { ...d, status: action === 'approved' ? 'approved' : action, doctorStatus: action, assignedId: displayId }
        : d
    );
    setLocalCache('doctors_directory', updatedDocs);

    // Update user profile cache
    const userCached = getLocalCache(`user_${doctorUid}`, null);
    if (userCached) {
      setLocalCache(`user_${doctorUid}`, {
        ...userCached,
        doctorStatus: action,
        status: action === 'approved' ? 'active' : action,
        accountStatus: action === 'approved' ? 'active' : action,
        medicalId: displayId,
        assignedId: displayId
      });
    }

    await this.logAdminAction(
      adminUser,
      `Doctor Credential Review: [${action.toUpperCase()}]`,
      `Doctor ID: ${displayId} (UID: ${doctorUid})`,
      `Application ID: ${applicationId}. Reason: ${reason || notes || 'Verified by hospital administration'}`
    );

    return { applicationId, doctorUid, displayId, status: action };
  },

  // ==========================================
  // 12. ADMIN INVITATION & PROVISIONING (PHASE 3)
  // ==========================================
  async createAdminInvitation(adminUser, invitationData) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only authorized administrators can generate staff invitations.');
    }

    const email = (invitationData.email || invitationData.invitedEmail || '').trim().toLowerCase();
    if (!email) {
      throw new Error('Invited staff email address is required.');
    }

    const token = ('INV-' + Math.random().toString(36).substring(2, 8) + '-' + Math.random().toString(36).substring(2, 8)).toUpperCase();
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(); // 48 Hours Expiry

    const invitationRecord = {
      token,
      email,
      invitedEmail: email,
      role: invitationData.role || 'hospital_admin',
      department: invitationData.department || 'Hospital Administration',
      clearanceScope: invitationData.clearanceScope || 'Full Administrative Access',
      permissions: invitationData.permissions || ['doctor_verification', 'department_management', 'appointment_oversight', 'audit_logs'],
      invitedBy: adminUser.name || 'Hospital Administrator',
      invitedById: adminUser.assignedId || adminUser.id || adminUser.uid,
      status: 'pending', // pending | redeemed | expired | revoked
      expiresAt,
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const invRef = doc(db, 'adminInvitations', token);
        await setDoc(invRef, invitationRecord);
      } catch (err) {
        console.warn('[Firestore] Failed to save admin invitation to cloud:', err.message);
      }
    }

    const currentList = getLocalCache('admin_invitations', []);
    setLocalCache('admin_invitations', [invitationRecord, ...currentList.filter(i => i.token !== token)]);

    await this.logAdminAction(
      adminUser,
      `Issued Staff Admin Invitation`,
      `Invited Email: ${email}`,
      `Token: ${token} (Expires in 48h)`
    );

    return invitationRecord;
  },

  async getAdminInvitations(adminUser) {
    if (!adminUser || adminUser.role !== 'hospital_admin') {
      throw new Error('Unauthorized: Only administrators can view invitation tokens.');
    }

    if (isFirebaseConfigured && db) {
      try {
        const col = collection(db, 'adminInvitations');
        const snap = await getDocs(col);
        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalCache('admin_invitations', list);
          return list;
        }
      } catch (err) {
        console.warn('[Firestore] Failed to load invitations from cloud:', err.message);
      }
    }

    return getLocalCache('admin_invitations', []);
  },

  async verifyAdminInvitation(token) {
    const cleanToken = (token || '').trim().toUpperCase();
    if (!cleanToken) throw new Error('Invitation token is required.');

    if (isFirebaseConfigured && db) {
      try {
        const invRef = doc(db, 'adminInvitations', cleanToken);
        const snap = await getDoc(invRef);
        if (snap.exists()) {
          const inv = snap.data();
          if (inv.status !== 'pending' && inv.status !== 'issued') {
            throw new Error(`Invitation token has already been ${inv.status}.`);
          }
          if (inv.expiresAt && new Date(inv.expiresAt) < new Date()) {
            throw new Error('Invitation token has expired.');
          }
          return inv;
        }
      } catch (err) {
        if (err.message && (err.message.includes('already been') || err.message.includes('expired'))) {
          throw err;
        }
        console.warn('[Firestore] Remote token lookup notice:', err.message);
      }
    }

    const cachedList = getLocalCache('admin_invitations', []);
    const found = cachedList.find(i => (i.token || '').toUpperCase() === cleanToken);
    if (!found) {
      throw new Error('Invitation token not found in hospital directory.');
    }
    if (found.status !== 'pending' && found.status !== 'issued') {
      throw new Error(`Invitation token has already been ${found.status}.`);
    }
    if (found.expiresAt && new Date(found.expiresAt) < new Date()) {
      throw new Error('Invitation token has expired.');
    }
    return found;
  },

  async redeemAdminInvitation(token, uid, email) {
    const cleanToken = (token || '').trim().toUpperCase();
    if (!cleanToken) throw new Error('Invitation token is required.');

    const redemptionData = {
      status: 'redeemed',
      redeemedBy: uid,
      redeemedEmail: email,
      redeemedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const invRef = doc(db, 'adminInvitations', cleanToken);
        await setDoc(invRef, redemptionData, { merge: true });
      } catch (err) {
        console.warn('[Firestore] Failed to update token redemption in cloud:', err.message);
      }
    }

    const cachedList = getLocalCache('admin_invitations', []);
    const updatedList = cachedList.map(i => 
      (i.token || '').toUpperCase() === cleanToken ? { ...i, ...redemptionData } : i
    );
    setLocalCache('admin_invitations', updatedList);

    return { token: cleanToken, ...redemptionData };
  },

  // ==========================================
  // 13. ELECTRONIC PRESCRIPTIONS (PHASE 4)
  // ==========================================
  async createElectronicPrescription(doctorUser, rxData) {
    if (!doctorUser || doctorUser.role !== 'doctor') {
      throw new Error('Unauthorized: Only verified medical doctors can author electronic prescriptions.');
    }

    const rxId = `RX-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900000) + 100000)}`;

    const prescriptionRecord = {
      id: rxId,
      rxNumber: rxId,
      doctorId: doctorUser.id || doctorUser.uid,
      doctorName: doctorUser.name,
      doctorRegistration: doctorUser.registrationNumber || doctorUser.medicalId || 'MCI-VERIFIED',
      doctorSpecialty: doctorUser.specialty || 'General Medicine',
      hospital: doctorUser.hospital || 'MediCare Central Hospital',
      patientId: rxData.patientId,
      patientName: rxData.patientName,
      patientAge: rxData.patientAge || '—',
      patientGender: rxData.patientGender || '—',
      appointmentId: rxData.appointmentId || null,
      diagnosis: rxData.diagnosis || 'Clinical Assessment',
      medicines: rxData.medicines || [
        {
          name: rxData.drugName || 'Medication',
          dosage: rxData.dosage || '10mg',
          frequency: rxData.frequency || 'Once daily',
          duration: rxData.duration || '30 Days',
          instructions: rxData.instructions || 'Take with water after meals.'
        }
      ],
      clinicalNotes: rxData.clinicalNotes || '',
      warnings: rxData.warnings || 'Take strictly as advised. Consult physician if adverse symptoms develop.',
      status: 'active',
      issuedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && db) {
      try {
        const rxRef = doc(db, 'prescriptions', rxId);
        await setDoc(rxRef, prescriptionRecord);
      } catch (err) {
        console.warn('[Firestore] Failed to save electronic prescription to cloud:', err.message);
      }
    }

    const key = `patient_rx_${rxData.patientId}`;
    const currentList = getLocalCache(key, []);
    setLocalCache(key, [prescriptionRecord, ...currentList]);

    return prescriptionRecord;
  }
};
