import React, { useState, useEffect } from 'react';
import LandingPage from './components/public/LandingPage';
import AuthLayout from './components/auth/AuthLayout';
import HealthProfileOnboarding from './components/auth/HealthProfileOnboarding';
import DashboardLayout from './components/dashboard/DashboardLayout';
import DoctorPendingStatusView from './components/dashboard/DoctorPendingStatusView';
import { authService } from './services/authService';
import { firestoreService } from './services/firestoreService';
import { ShieldAlert, Heart, ArrowLeft } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentPath, setCurrentPath] = useState(window.location.pathname || '/');

  // Synchronize browser history and path changes
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    // Listen for live Firebase Auth state changes & restore active session
    const unsubscribe = authService.onAuthStateChanged((user) => {
      setCurrentUser(user);
      setLoading(false);
      
      // Auto-redirect authenticated user if they land on /login or /register
      const path = window.location.pathname;
      if (user && (path === '/login' || path === '/register')) {
        const dest = user.role === 'hospital_admin' ? '/admin' : user.role === 'doctor' ? '/doctor' : '/patient';
        navigate(dest);
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  // Real-time listener for current user's profile changes (instantly reflects doctor approval)
  useEffect(() => {
    if (!currentUser?.uid) return;

    const unsub = firestoreService.subscribeUserProfile(currentUser.uid, (cloudProfile) => {
      if (cloudProfile) {
        setCurrentUser(prev => {
          if (!prev) return prev;
          if (
            cloudProfile.doctorStatus !== prev.doctorStatus ||
            cloudProfile.status !== prev.status ||
            cloudProfile.role !== prev.role ||
            cloudProfile.medicalId !== prev.medicalId
          ) {
            const merged = { ...prev, ...cloudProfile };
            localStorage.setItem('medicare_current_user_session', JSON.stringify(merged));
            return merged;
          }
          return prev;
        });
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [currentUser?.uid]);

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    const dest = user.role === 'hospital_admin' ? '/admin' : user.role === 'doctor' ? '/doctor' : '/patient';
    navigate(dest);
  };

  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    navigate('/');
  };

  const handleUpdateUser = (updatedUser) => {
    setCurrentUser(updatedUser);
    if (updatedUser) {
      localStorage.setItem('medicare_current_user_session', JSON.stringify(updatedUser));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020817] flex flex-col items-center justify-center text-white">
        <div className="w-10 h-10 rounded-full border-3 border-cyan-500/20 border-t-cyan-400 animate-spin mb-3"></div>
        <p className="text-sm font-medium text-slate-300">Loading MediCare AI...</p>
      </div>
    );
  }

  // Route 1: Public Landing Page
  if (currentPath === '/') {
    return (
      <LandingPage
        currentUser={currentUser}
        onNavigateLogin={() => {
          if (currentUser) {
            const dest = currentUser.role === 'hospital_admin' ? '/admin' : currentUser.role === 'doctor' ? '/doctor' : '/patient';
            navigate(dest);
          } else {
            navigate('/login');
          }
        }}
        onNavigateRegister={() => {
          if (currentUser) {
            const dest = currentUser.role === 'hospital_admin' ? '/admin' : currentUser.role === 'doctor' ? '/doctor' : '/patient';
            navigate(dest);
          } else {
            navigate('/register');
          }
        }}
      />
    );
  }

  // Route 2: Public Login
  if (currentPath === '/login') {
    if (currentUser) {
      const dest = currentUser.role === 'hospital_admin' ? '/admin' : currentUser.role === 'doctor' ? '/doctor' : '/patient';
      return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
          <DashboardLayout 
            user={currentUser} 
            onLogout={handleLogout} 
            onUpdateUser={handleUpdateUser} 
          />
        </div>
      );
    }
    return (
      <AuthLayout 
        initialView="login"
        onAuthSuccess={handleAuthSuccess}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  // Route 3: Public Registration
  if (currentPath === '/register') {
    if (currentUser) {
      const dest = currentUser.role === 'hospital_admin' ? '/admin' : currentUser.role === 'doctor' ? '/doctor' : '/patient';
      return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
          <DashboardLayout 
            user={currentUser} 
            onLogout={handleLogout} 
            onUpdateUser={handleUpdateUser} 
          />
        </div>
      );
    }
    return (
      <AuthLayout 
        initialView="register"
        onAuthSuccess={handleAuthSuccess}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  // Route 4: Protected Role-Enforced Dashboards
  if (currentUser) {
    // Check if user is attempting to access role-specific route
    const isPatientPath = currentPath.startsWith('/patient');
    const isDoctorPath = currentPath.startsWith('/doctor');
    const isAdminPath = currentPath.startsWith('/admin');

    // Role-authorization verification
    if (isAdminPath && currentUser.role !== 'hospital_admin') {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
            <h2 className="text-xl font-bold text-slate-900">Access Restricted</h2>
            <p className="text-xs text-slate-500">
              You do not have administrative clearance to access the Hospital Governance Console.
            </p>
            <button
              onClick={() => navigate(currentUser.role === 'doctor' ? '/doctor' : '/patient')}
              className="px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold"
            >
              Return to Authorized Portal
            </button>
          </div>
        </div>
      );
    }

    if (isDoctorPath && currentUser.role !== 'doctor') {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
            <h2 className="text-xl font-bold text-slate-900">Doctor Clearance Required</h2>
            <p className="text-xs text-slate-500">
              Only verified medical practitioners can access the Doctor Workstation.
            </p>
            <button
              onClick={() => navigate(currentUser.role === 'hospital_admin' ? '/admin' : '/patient')}
              className="px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold"
            >
              Return to Authorized Portal
            </button>
          </div>
        </div>
      );
    }

    // If doctor is pending approval, under review, or rejected, show the secure pending credential view
    if (currentUser.role === 'doctor' && currentUser.doctorStatus !== 'approved') {
      return (
        <DoctorPendingStatusView
          user={currentUser}
          onLogout={handleLogout}
          onRefreshUser={handleUpdateUser}
        />
      );
    }

    // If patient has not completed or acknowledged the health profile onboarding, show the wizard
    if (currentUser.role === 'patient' && !currentUser.onboardingCompleted) {
      return (
        <HealthProfileOnboarding
          user={currentUser}
          onComplete={handleUpdateUser}
          onSkip={handleUpdateUser}
        />
      );
    }

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
        <DashboardLayout 
          user={currentUser} 
          onLogout={handleLogout} 
          onUpdateUser={handleUpdateUser} 
        />
      </div>
    );
  }

  // If unauthenticated and accessing protected routes, redirect to login
  if (currentPath.startsWith('/patient') || currentPath.startsWith('/doctor') || currentPath.startsWith('/admin')) {
    return (
      <AuthLayout 
        initialView="login"
        onAuthSuccess={handleAuthSuccess}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  // Route 5: 404 Page Not Found
  return (
    <div className="min-h-screen bg-[#020817] text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4">
        <Heart className="w-6 h-6" />
      </div>
      <h1 className="text-4xl font-extrabold text-white mb-2">404</h1>
      <h2 className="text-lg font-bold text-slate-200 mb-2">Page Not Found</h2>
      <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
        The requested medical portal route does not exist or has been moved.
      </p>
      <button
        onClick={() => navigate('/')}
        className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return to Homepage</span>
      </button>
    </div>
  );
}
