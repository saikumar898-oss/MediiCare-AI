import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { storage, isFirebaseConfigured } from '../config/firebaseConfig.js';

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15MB limit
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/dicom'
];

export const storageService = {
  /**
   * Validate file size and type
   */
  validateFile(file) {
    if (!file) {
      throw new Error('No file selected for upload.');
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new Error(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the maximum allowed limit of 15 MB.`);
    }

    // Check MIME type or extension
    const isAllowedMime = ALLOWED_MIME_TYPES.includes(file.type);
    const isDicomExt = file.name.toLowerCase().endsWith('.dcm') || file.name.toLowerCase().endsWith('.dicom');
    
    if (!isAllowedMime && !isDicomExt && file.type !== '') {
      throw new Error('Invalid file format. Please upload a clinical PDF document, JPEG/PNG diagnostic scan, or DICOM imaging file.');
    }

    return true;
  },

  /**
   * Upload a medical report document or scan to Firebase Storage
   */
  async uploadMedicalReport(file, patientId, onProgress) {
    this.validateFile(file);

    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const timestamp = Date.now();
    const storagePath = `medical_reports/${patientId}/${timestamp}_${safeName}`;

    if (!isFirebaseConfigured || !storage) {
      console.info('[Storage] Firebase not configured; using local simulated object URL');
      if (typeof onProgress === 'function') onProgress(100);
      return {
        downloadUrl: URL.createObjectURL(file),
        storagePath,
        fileName: file.name,
        fileSize: file.size,
        contentType: file.type || 'application/pdf',
        isLocalPreview: true
      };
    }

    try {
      const storageRef = ref(storage, storagePath);
      const metadata = {
        contentType: file.type || 'application/pdf',
        customMetadata: {
          patientId,
          originalName: file.name,
          uploadedAt: new Date().toISOString()
        }
      };

      const uploadTask = uploadBytesResumable(storageRef, file, metadata);

      return new Promise((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            if (typeof onProgress === 'function') {
              onProgress(Math.round(progress));
            }
          },
          (error) => {
            console.error('[Storage Upload Error]', error);
            reject(new Error(error.message || 'Failed to upload medical report to cloud storage.'));
          },
          async () => {
            try {
              const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
              resolve({
                downloadUrl,
                storagePath,
                fileName: file.name,
                fileSize: file.size,
                contentType: file.type || 'application/pdf',
                isLocalPreview: false
              });
            } catch (urlErr) {
              reject(new Error('Failed to retrieve cloud document URL.'));
            }
          }
        );
      });
    } catch (err) {
      throw new Error(err.message || 'File upload encountered an error.');
    }
  },

  /**
   * Upload user profile avatar photo
   */
  async uploadAvatar(file, userId, onProgress) {
    if (!file) throw new Error('No image file selected.');
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Profile photo size exceeds 5MB limit.');
    }
    if (!file.type.startsWith('image/')) {
      throw new Error('Please select a valid image file (JPEG, PNG, or WebP).');
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storagePath = `avatars/${userId}/${Date.now()}_${safeName}`;

    if (!isFirebaseConfigured || !storage) {
      if (typeof onProgress === 'function') onProgress(100);
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          resolve({
            downloadUrl: reader.result,
            storagePath,
            isLocalPreview: true
          });
        };
        reader.readAsDataURL(file);
      });
    }

    try {
      const storageRef = ref(storage, storagePath);
      const uploadTask = uploadBytesResumable(storageRef, file, { contentType: file.type });

      return new Promise((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            if (typeof onProgress === 'function') onProgress(Math.round(progress));
          },
          (error) => reject(new Error(error.message || 'Failed to upload profile photo.')),
          async () => {
            try {
              const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
              resolve({ downloadUrl, storagePath, isLocalPreview: false });
            } catch (err) {
              reject(new Error('Failed to retrieve uploaded avatar URL.'));
            }
          }
        );
      });
    } catch (err) {
      throw new Error(err.message || 'Avatar upload failed.');
    }
  },

  /**
   * Delete report file from Storage
   */
  async deleteFile(storagePath) {
    if (!storagePath || !isFirebaseConfigured || !storage) return;
    try {
      const fileRef = ref(storage, storagePath);
      await deleteObject(fileRef);
    } catch (err) {
      console.warn('[Storage] Could not delete cloud file:', err.message);
    }
  }
};
