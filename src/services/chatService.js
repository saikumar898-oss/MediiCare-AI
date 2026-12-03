import { httpsCallable } from 'firebase/functions';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  deleteDoc, 
  query, 
  orderBy, 
  limit, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, functions, isFirebaseConfigured } from '../config/firebaseConfig';

const LOCAL_STORAGE_CONV_KEY = 'medicare_chat_conversations_';
const LOCAL_STORAGE_MSG_KEY = 'medicare_chat_messages_';

function getLocalConversations(uid) {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_CONV_KEY + (uid || 'guest'));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setLocalConversations(uid, list) {
  try {
    localStorage.setItem(LOCAL_STORAGE_CONV_KEY + (uid || 'guest'), JSON.stringify(list));
  } catch (e) {
    console.warn('[ChatService] Local storage write failed:', e);
  }
}

function getLocalMessages(uid, convId) {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_MSG_KEY}${uid || 'guest'}_${convId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setLocalMessages(uid, convId, list) {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_MSG_KEY}${uid || 'guest'}_${convId}`, JSON.stringify(list));
  } catch (e) {
    console.warn('[ChatService] Local storage write failed:', e);
  }
}

export const chatService = {
  /**
   * Send Message to MediCare AI via Secure Backend (/api/chat or Cloud Function)
   */
  async sendMessage({ message, conversationId, language = 'en', user = null, clientHistory = [] }) {
    if (!message || !message.trim()) {
      throw new Error('Message cannot be empty.');
    }

    const uid = user?.id || user?.uid || null;
    const cleanMessage = message.trim();
    const activeConvId = conversationId || `conv-${Date.now()}`;

    const backendUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_CHAT_BACKEND_URL || '';

    // 1. Try local or custom backend endpoint (/api/chat) if backendUrl is configured or in local development
    const isLocalDev = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    if (backendUrl || isLocalDev) {
      try {
        const endpoint = backendUrl ? `${backendUrl.replace(/\/$/, '')}/api/chat` : '/api/chat';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: cleanMessage,
            conversationId: activeConvId,
            language,
            user: user ? {
              id: uid,
              name: user.name || user.displayName || 'User',
              role: user.role || 'patient'
            } : null,
            clientHistory
          })
        });

        const contentType = response.headers.get('content-type') || '';
        if (response.ok && contentType.includes('application/json')) {
          const data = await response.json();
          return {
            reply: data.reply || 'No response generated.',
            conversationId: data.conversationId || activeConvId,
            messageId: data.messageId || `msg-${Date.now()}`,
            role: data.role || (user?.role || 'patient'),
            createdAt: data.createdAt || new Date().toISOString()
          };
        } else {
          let errDetail = '';
          try {
            const errJson = await response.json();
            errDetail = errJson.error || errJson.message;
          } catch {
            // non-json response
          }
          if (!errDetail) {
            if (response.status === 500) {
              errDetail = 'Gemini API key is not configured on the backend server. Please configure GEMINI_API_KEY in your .env file.';
            } else if (response.status === 401) {
              errDetail = 'Invalid Gemini API key configured on backend server. Please verify GEMINI_API_KEY in .env.';
            } else {
              errDetail = `Backend server error (${response.status})`;
            }
          }
          throw new Error(errDetail);
        }
      } catch (fetchErr) {
        // If it is a known error returned by the server or thrown above, bubble it up directly
        if (
          fetchErr.message && 
          !fetchErr.message.includes('Failed to fetch') && 
          !fetchErr.message.includes('NetworkError') && 
          !fetchErr.message.includes('fetch failed') &&
          !fetchErr.message.includes('Unexpected token')
        ) {
          throw fetchErr;
        }

        // In local development, if proxy / server is offline, tell user to start the backend
        if (isLocalDev && !backendUrl) {
          throw new Error(
            'Could not connect to the MediCare AI backend server at http://localhost:5000. Please start the backend in a separate terminal using "npm run server".'
          );
        }

        console.warn('[ChatService] Custom backend unreachable, checking Cloud Functions...');
      }
    }

    // 2. Try Firebase Cloud Function if Firebase is configured
    if (isFirebaseConfigured && functions) {
      try {
        const chatCallable = httpsCallable(functions, 'chatWithMedicareAI');
        const result = await chatCallable({
          message: cleanMessage,
          conversationId: activeConvId,
          language,
          clientHistory
        });

        const data = result.data || {};
        return {
          reply: data.reply || 'No response generated.',
          conversationId: data.conversationId || activeConvId,
          messageId: data.messageId || `msg-${Date.now()}`,
          role: data.role || (user?.role || 'patient'),
          createdAt: data.createdAt || new Date().toISOString()
        };
      } catch (err) {
        console.warn('[ChatService] Cloud Function notice:', err.code, err.message);

        if (err.code === 'functions/failed-precondition' || err.message?.includes('API key')) {
          throw new Error('Gemini API key is not configured on the backend server. Please configure GEMINI_API_KEY in Firebase Secret Manager or your server .env file.');
        }
        if (err.code === 'functions/unauthenticated') {
          throw new Error('Invalid Gemini credentials or authentication session. Please verify the backend GEMINI_API_KEY.');
        }
        if (err.code === 'functions/resource-exhausted' || err.message?.includes('quota')) {
          throw new Error('Gemini service quota or rate limit reached. Please verify your Gemini API plan or try again later.');
        }
        if (err.code === 'functions/deadline-exceeded') {
          throw new Error('AI request timed out. Please check your network connection and try again.');
        }
        if (
          err.code === 'functions/not-found' || 
          err.code === 'functions/unavailable' || 
          err.code === 'functions/internal' || 
          err.message === 'internal' ||
          err.message?.includes('internal')
        ) {
          // Cloud Function is not deployed or unreachable on the hosting endpoint
          throw new Error(
            'The AI Assistant backend is not deployed on this static Firebase Hosting instance. On the free Spark tier, deploy server.js to a free Node host (e.g. Render/Railway) and set VITE_API_URL, or test locally using "npm run server" with GEMINI_API_KEY configured in your .env file.'
          );
        } else {
          throw new Error(err.message || 'An error occurred while generating clinical AI response with Gemini. Please try again later.');
        }
      }
    }

    // 3. Fallback when neither backend is reachable
    throw new Error(
      'The AI Assistant backend is not currently active. Please configure GEMINI_API_KEY in your server .env file and run "npm run server" for local testing, or connect a backend service.'
    );
  },

  /**
   * Load Conversations for authenticated user (Firestore first, local cache fallback)
   */
  async getConversations(uid) {
    if (!uid) {
      return getLocalConversations('guest');
    }

    if (isFirebaseConfigured && db) {
      try {
        const convCol = collection(db, 'users', uid, 'conversations');
        const q = query(convCol, orderBy('updatedAt', 'desc'), limit(30));
        const snap = await getDocs(q);

        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalConversations(uid, list);
          return list;
        }
      } catch (err) {
        console.warn('[ChatService] Could not fetch conversations from Firestore:', err.message);
      }
    }

    return getLocalConversations(uid);
  },

  /**
   * Load Messages for a specific conversation
   */
  async getMessages(uid, conversationId) {
    if (!conversationId) return [];

    if (uid && isFirebaseConfigured && db) {
      try {
        const msgCol = collection(db, 'users', uid, 'conversations', conversationId, 'messages');
        const q = query(msgCol, orderBy('createdAt', 'asc'), limit(100));
        const snap = await getDocs(q);

        if (!snap.empty) {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocalMessages(uid, conversationId, list);
          return list;
        }
      } catch (err) {
        console.warn('[ChatService] Could not fetch messages from Firestore:', err.message);
      }
    }

    return getLocalMessages(uid, conversationId);
  },

  /**
   * Save message to local cache and Cloud Firestore
   */
  async saveMessage(uid, conversationId, messageObj) {
    const current = getLocalMessages(uid, conversationId);
    const updated = [...current, messageObj];
    setLocalMessages(uid, conversationId, updated);

    // Update conversation list item preview
    const convs = getLocalConversations(uid);
    const exists = convs.find(c => c.id === conversationId);
    const now = new Date().toISOString();

    let updatedConvs;
    if (exists) {
      updatedConvs = convs.map(c => c.id === conversationId ? {
        ...c,
        updatedAt: now,
        lastMessagePreview: messageObj.content?.slice(0, 80) || ''
      } : c);
    } else {
      updatedConvs = [
        {
          id: conversationId,
          title: messageObj.content?.slice(0, 40) || 'Healthcare Inquiry',
          createdAt: now,
          updatedAt: now,
          lastMessagePreview: messageObj.content?.slice(0, 80) || ''
        },
        ...convs
      ];
    }
    setLocalConversations(uid, updatedConvs);

    // Persist to Cloud Firestore for Authenticated User
    if (uid && isFirebaseConfigured && db) {
      try {
        const convDocRef = doc(db, 'users', uid, 'conversations', conversationId);
        await setDoc(convDocRef, {
          id: conversationId,
          title: exists ? exists.title : (messageObj.content?.slice(0, 40) || 'Healthcare Inquiry'),
          updatedAt: now,
          createdAt: exists ? (exists.createdAt || now) : now,
          lastMessagePreview: messageObj.content?.slice(0, 80) || ''
        }, { merge: true });

        const msgDocRef = doc(db, 'users', uid, 'conversations', conversationId, 'messages', messageObj.id || `msg-${Date.now()}`);
        await setDoc(msgDocRef, {
          id: messageObj.id || `msg-${Date.now()}`,
          role: messageObj.role || 'user',
          content: messageObj.content || '',
          createdAt: messageObj.createdAt || now
        }, { merge: true });
      } catch (fsErr) {
        console.warn('[ChatService] Firestore save notice:', fsErr.message);
      }
    }
  },

  // Alias for backward compatibility
  async saveMessageLocally(uid, conversationId, messageObj) {
    return this.saveMessage(uid, conversationId, messageObj);
  },

  /**
   * Delete a conversation
   */
  async deleteConversation(uid, conversationId) {
    if (!conversationId) return;

    if (uid && isFirebaseConfigured && db) {
      try {
        // Delete messages subcollection
        const msgCol = collection(db, 'users', uid, 'conversations', conversationId, 'messages');
        const msgSnap = await getDocs(msgCol);
        for (const docSnap of msgSnap.docs) {
          await deleteDoc(docSnap.ref);
        }

        // Delete conversation doc
        const convRef = doc(db, 'users', uid, 'conversations', conversationId);
        await deleteDoc(convRef);
      } catch (err) {
        console.warn('[ChatService] Firestore delete warning:', err.message);
      }
    }

    // Remove from local cache
    const current = getLocalConversations(uid);
    const updated = current.filter(c => c.id !== conversationId);
    setLocalConversations(uid, updated);
    localStorage.removeItem(`${LOCAL_STORAGE_MSG_KEY}${uid || 'guest'}_${conversationId}`);
  }
};
