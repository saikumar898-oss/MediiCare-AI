/**
 * MediCare AI — Enterprise Firebase Cloud Functions
 * Zero-Trust Role Management, Atomic Sequential ID Generation, and Digital Credentialing
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { GoogleGenAI } = require('@google/genai');

admin.initializeApp();
const db = admin.firestore();
const auth = admin.auth();

/**
 * PHASE 1: ATOMIC UNIQUE IDENTIFIER GENERATOR
 * Format: PAT-YYYY-XXXXXX, DOC-YYYY-XXXXXX, ADM-YYYY-XXXXXX
 */
exports.generatePermanentIdentifier = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const role = data.role || 'patient';
  const prefix = role === 'hospital_admin' ? 'ADM' : role === 'doctor' ? 'DOC' : 'PAT';
  const currentYear = new Date().getFullYear();
  const counterDocRef = db.collection('counters').doc(`${role}_${currentYear}`);

  const identifier = await db.runTransaction(async (transaction) => {
    const counterDoc = await transaction.get(counterDocRef);
    let nextSeq = 1;
    if (counterDoc.exists) {
      nextSeq = (counterDoc.data().currentSequence || 0) + 1;
    }
    transaction.set(counterDocRef, {
      role,
      year: currentYear,
      currentSequence: nextSeq,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    const padded = String(nextSeq).padStart(6, '0');
    return `${prefix}-${currentYear}-${padded}`;
  });

  return { identifier };
});

/**
 * PHASE 2: DOCTOR VERIFICATION REVIEW & ROLE PROVISIONING TRIGGER
 */
exports.reviewDoctorApplicationTrigger = functions.firestore
  .document('doctorApplications/{appId}')
  .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();

    // Trigger only when reviewStatus changes
    if (beforeData.status !== afterData.status) {
      const doctorUid = afterData.doctorId || afterData.applicantId;
      if (!doctorUid) return null;

      if (afterData.status === 'approved') {
        // Set Custom Claims in Firebase Auth
        await auth.setCustomUserClaims(doctorUid, { role: 'doctor', verified: true });
        
        // Update user profile in Firestore
        await db.collection('users').doc(doctorUid).set({
          role: 'doctor',
          doctorStatus: 'approved',
          verifiedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        // Record immutable audit log
        await db.collection('auditLogs').add({
          action: 'DOCTOR_APPLICATION_APPROVED',
          target: doctorUid,
          performedBy: afterData.reviewedBy || 'hospital_admin',
          details: `Application ${context.params.appId} approved. Reason: ${afterData.reviewNotes || 'Credentials verified'}`,
          timestamp: new Date().toISOString()
        });
      } else if (afterData.status === 'rejected') {
        await db.collection('users').doc(doctorUid).set({
          doctorStatus: 'rejected',
          rejectionReason: afterData.reviewNotes || 'Verification criteria not met'
        }, { merge: true });

        await db.collection('auditLogs').add({
          action: 'DOCTOR_APPLICATION_REJECTED',
          target: doctorUid,
          performedBy: afterData.reviewedBy || 'hospital_admin',
          details: `Application ${context.params.appId} rejected. Reason: ${afterData.reviewNotes}`,
          timestamp: new Date().toISOString()
        });
      }
    }
    return null;
  });

/**
 * PHASE 3: ADMIN BOOTSTRAPPER & SINGLE-USE INVITATION VALIDATOR
 */
exports.redeemAdminInvitation = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const { token, invitedEmail } = data;
  if (!token) {
    throw new functions.https.HttpsError('invalid-argument', 'Invitation token required.');
  }

  const invQuery = await db.collection('adminInvitations')
    .where('token', '==', token)
    .where('status', '==', 'active')
    .limit(1)
    .get();

  if (invQuery.empty) {
    throw new functions.https.HttpsError('not-found', 'Invalid or expired invitation token.');
  }

  const invDoc = invQuery.docs[0];
  const invData = invDoc.data();

  if (new Date(invData.expiresAt).getTime() < Date.now()) {
    await invDoc.ref.update({ status: 'expired' });
    throw new functions.https.HttpsError('deadline-exceeded', 'Invitation token has expired.');
  }

  const userUid = context.auth.uid;

  // Set Admin Custom Claims
  await auth.setCustomUserClaims(userUid, { role: 'hospital_admin', clearance: invData.clearanceScope });

  // Update user profile in Firestore
  await db.collection('users').doc(userUid).set({
    role: 'hospital_admin',
    department: invData.department || 'Hospital Administration',
    clearanceScope: invData.clearanceScope || 'Full Administrative Access',
    invitedBy: invData.createdBy,
    redeemedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  // Mark token as used
  await invDoc.ref.update({
    status: 'used',
    usedBy: userUid,
    usedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  // Audit Log
  await db.collection('auditLogs').add({
    action: 'ADMIN_INVITATION_REDEEMED',
    target: userUid,
    performedBy: userUid,
    details: `Admin clearance provisioned via single-use token ${token}`,
    timestamp: new Date().toISOString()
  });

  return { success: true, message: 'Administrator authority provisioned successfully.' };
});

/**
 * PHASE 4: PRODUCTION-READY GEMINI HEALTHCARE CHATBOT FUNCTION
 * 
 * Secure backend callable function:
 * - Validates authentication, verified role, request length, and message structure
 * - Uses server-side secret GEMINI_API_KEY (never exposed to client)
 * - Clinical system prompt with emergency safety triage and multilingual directives
 * - Dual persistence in Firestore (/users/{uid}/conversations/{id}/messages)
 */
exports.chatWithMedicareAI = functions
  .runWith({ secrets: ['GEMINI_API_KEY'] })
  .https.onCall(async (data, context) => {
  const {
    message,
    conversationId,
    language = 'en',
    clientHistory = []
  } = data || {};

  // 1. Validate Input Message
  if (!message || typeof message !== 'string' || !message.trim()) {
    throw new functions.https.HttpsError('invalid-argument', 'Message content is required.');
  }

  const cleanMessage = message.trim();
  if (cleanMessage.length > 2000) {
    throw new functions.https.HttpsError('invalid-argument', 'Message exceeds maximum length of 2000 characters.');
  }

  // 2. Identify Authenticated User & Trusted Role
  let uid = null;
  let userRole = 'guest';
  let userName = 'Visitor';

  if (context.auth && context.auth.uid) {
    uid = context.auth.uid;
    try {
      const userDoc = await db.collection('users').doc(uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        userRole = userData.role || 'patient';
        userName = userData.name || 'User';
      }
    } catch (err) {
      console.warn('[Cloud Function] Could not fetch user document for role check:', err.message);
    }
  }

  // 3. Obtain Gemini API Key from Firebase Secret Manager or Environment
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim() || apiKey === 'YOUR_GEMINI_API_KEY' || apiKey.includes('PASTE_')) {
    throw new functions.https.HttpsError(
      'failed-precondition',
      'Gemini API key is not configured on the backend server. Please configure GEMINI_API_KEY in Firebase Secret Manager or environment variables.'
    );
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  // 4. Construct Clinical Safety System Prompt tailored to Role & Language
  const langDirectives = {
    te: 'Respond in natural, fluent Telugu (తెలుగు script). You may include common clinical medical terms in English parentheses when helpful for clarity.',
    hi: 'Respond in natural, fluent Hindi (हिन्दी / Devanagari script). You may include common clinical medical terms in English parentheses when helpful for clarity.',
    en: 'Respond in clear, professional English.'
  };

  const roleDirectives = {
    patient: `The user is an authenticated PATIENT named ${userName}. Provide supportive health information, wellness education, and help them understand how to locate their doctor appointments, diagnostic reports, and prescriptions within the MediCare AI portal.`,
    doctor: `The user is a verified MEDICAL DOCTOR named Dr. ${userName}. Provide concise evidence-based clinical summaries, pharmacology reference information, and workflow navigation for their consultation queue.`,
    hospital_admin: `The user is a HOSPITAL ADMINISTRATOR named ${userName}. Provide operational assistance regarding hospital department oversight, bed management metrics, and clinician credentialing workflows.`,
    guest: `The user is a PUBLIC GUEST exploring MediCare AI. Provide friendly overviews of platform capabilities, explain patient and doctor features, and guide them on how to create an account or sign in.`
  };

  const systemPrompt = `
You are the official MediCare AI Healthcare Assistant on the MediCare AI platform.
Current Platform Role Context: ${roleDirectives[userRole] || roleDirectives.guest}
Language Directive: ${langDirectives[language] || langDirectives.en}

CRITICAL HEALTHCARE SAFETY GUIDELINES:
1. You provide general clinical information, wellness guidance, and platform navigation assistance. You do NOT replace a qualified licensed medical doctor or healthcare provider.
2. NEVER claim to provide a definitive clinical diagnosis or write a binding prescription.
3. NEVER instruct a patient to abruptly alter, increase, or discontinue prescribed medications without consulting their physician.
4. EMERGENCY TRIAGE: If the user describes severe or life-threatening symptoms (e.g. crushing chest pain, difficulty breathing, stroke warning signs like facial droop or arm weakness, severe uncontrolled bleeding, sudden confusion, or anaphylaxis), immediately prioritize an EMERGENCY ADVISORY instructing them to contact local emergency medical services (e.g. 911 / 108 / 112) or go to the nearest hospital emergency room without delay.
5. Keep responses concise, compassionate, structured with clean bullet points, and easy to read on mobile and desktop devices.
`.trim();

  // 5. Sanitize & Bound Conversation Context for Gemini (Max 6 recent messages)
  const contents = [];

  if (Array.isArray(clientHistory) && clientHistory.length > 0) {
    const recent = clientHistory.slice(-6);
    for (const msg of recent) {
      if (msg && msg.content && (msg.role === 'user' || msg.role === 'assistant' || msg.role === 'model')) {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(msg.content).slice(0, 1000) }]
        });
      }
    }
  }

  // Append current user message
  contents.push({
    role: 'user',
    parts: [{ text: cleanMessage }]
  });

  // 6. Invoke Google Gemini API
  let assistantReply = '';

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.5,
        maxOutputTokens: 800
      }
    });

    assistantReply = response.text || 'I am sorry, but I was unable to generate a response. Please try again.';
  } catch (err) {
    console.error('[Cloud Function] Gemini API Error:', err.status || err.code || err.message);
    const errMsg = String(err.message || '');
    if (err.status === 400 || err.status === 401 || errMsg.includes('API_KEY_INVALID') || errMsg.includes('401') || errMsg.includes('400')) {
      throw new functions.https.HttpsError('unauthenticated', 'Invalid Gemini API key configured on backend server.');
    }
    if (err.status === 429 || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
      throw new functions.https.HttpsError('resource-exhausted', 'Gemini quota limit or rate limit reached. Please check your API plan or try again later.');
    }
    throw new functions.https.HttpsError('internal', 'An error occurred while generating clinical AI response with Gemini. Please try again later.');
  }

  const targetConvId = conversationId || `conv-${Date.now()}`;
  const messageId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const nowISO = new Date().toISOString();

  // 7. Persist to Firestore for Authenticated Users
  if (uid) {
    try {
      const convRef = db.collection('users').doc(uid).collection('conversations').doc(targetConvId);
      const messagesRef = convRef.collection('messages');

      // Title derivation from first message if new conversation
      const convDoc = await convRef.get();
      const isNew = !convDoc.exists;
      const title = isNew ? cleanMessage.slice(0, 45) + (cleanMessage.length > 45 ? '...' : '') : convDoc.data().title || 'Healthcare Conversation';

      const batch = db.batch();

      // Save user message
      const userMsgRef = messagesRef.doc(`user-${Date.now()}`);
      batch.set(userMsgRef, {
        role: 'user',
        content: cleanMessage,
        createdAt: nowISO,
        language
      });

      // Save assistant message
      const assistantMsgRef = messagesRef.doc(messageId);
      batch.set(assistantMsgRef, {
        role: 'assistant',
        content: assistantReply,
        createdAt: new Date().toISOString(),
        model,
        language
      });

      // Update conversation metadata
      batch.set(convRef, {
        title,
        updatedAt: nowISO,
        createdAt: isNew ? nowISO : (convDoc.data().createdAt || nowISO),
        lastMessagePreview: assistantReply.slice(0, 90),
        messageCount: admin.firestore.FieldValue.increment(2)
      }, { merge: true });

      await batch.commit();
    } catch (dbErr) {
      console.warn('[Cloud Function] Firestore message persistence warning:', dbErr.message);
    }
  }

  return {
    reply: assistantReply,
    conversationId: targetConvId,
    messageId,
    role: userRole,
    createdAt: nowISO
  };
});
