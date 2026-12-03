import React, { useState, useEffect } from 'react';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import ForgotPasswordModal from './ForgotPasswordModal';
import DoctorRegistrationModal from './DoctorRegistrationModal';
import { Heart, ArrowLeft } from 'lucide-react';

export default function AuthLayout({ onAuthSuccess, initialView = 'login', onNavigateHome }) {
  const [authView, setAuthView] = useState(initialView); // 'login' | 'register'
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);

  useEffect(() => {
    if (initialView) {
      setAuthView(initialView);
    }
  }, [initialView]);

  return (
    <div className="min-h-screen w-full bg-[#061321] text-[#FFFFFF] flex flex-col justify-between relative selection:bg-[#22D3EE]/25 selection:text-[#22D3EE] overflow-x-hidden">
      
      {/* Subtle Navy-to-Teal Background Gradient */}
      <div 
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 80% 60% at 50% 25%, rgba(13, 148, 136, 0.08) 0%, rgba(6, 19, 33, 0) 70%), linear-gradient(180deg, #071827 0%, #061321 60%, #030B19 100%)'
        }} 
      />

      {/* TOP HEADER */}
      <header className="relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex items-center justify-between">
        {/* Brand Logo & Name */}
        <div 
          className="flex items-center gap-2.5 cursor-pointer group select-none" 
          onClick={onNavigateHome || (() => {})}
          title="Return to Landing Page"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] p-[1.5px] shadow-md shadow-cyan-950/40 group-hover:scale-105 transition-transform">
            <div className="w-full h-full bg-[#061321] rounded-[9px] flex items-center justify-center">
              <Heart className="w-4 h-4 text-[#22D3EE] fill-[#22D3EE]/20 group-hover:fill-[#22D3EE]/40 transition-colors" />
            </div>
          </div>
          <div className="text-sm font-extrabold tracking-wider text-white uppercase flex items-center gap-1 font-mono leading-none">
            <span>MEDICARE</span>
            <span className="text-[#22D3EE]">AI</span>
          </div>
        </div>

        {/* Right Header Navigation Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {onNavigateHome && (
            <button
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#FFFFFF] px-3 py-1.5 rounded-xl bg-[#0B1F33]/80 hover:bg-[#0B1F33] border border-[#1B354A] transition-all cursor-pointer shadow-sm hover:border-[#22D3EE]/40 active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span className="hidden sm:inline">Back to Home</span>
            </button>
          )}
        </div>
      </header>

      {/* CENTERED AUTHENTICATION CONTAINER */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-[460px] mx-auto animate-auth-in">
          
          {/* Centered Form Card */}
          <div className="bg-[#0B1F33] rounded-2xl sm:rounded-3xl border border-[#1B354A] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.6),0_0_25px_-8px_rgba(13,148,136,0.12)] p-6 sm:p-8">
            {authView === 'login' ? (
              <LoginForm 
                onSuccess={onAuthSuccess}
                onNavigateRegister={() => setAuthView('register')}
                onOpenForgotPassword={() => setForgotModalOpen(false || true)}
                onOpenDoctorRegistration={() => setDoctorModalOpen(true)}
              />
            ) : (
              <RegisterForm 
                onSuccess={onAuthSuccess}
                onNavigateLogin={() => setAuthView('login')}
                onOpenDoctorRegistration={() => setDoctorModalOpen(true)}
              />
            )}
          </div>

        </div>
      </main>

      {/* MINIMAL FOOTER */}
      <footer className="relative z-10 py-4 px-4 text-center text-xs text-[#94A3B8]/70">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© 2026 MediCare AI Systems. All rights reserved.</p>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="hover:text-white transition-colors cursor-pointer">Privacy Policy</span>
            <span>·</span>
            <span className="hover:text-white transition-colors cursor-pointer">Terms of Service</span>
            <span>·</span>
            <span className="hover:text-white transition-colors cursor-pointer">Security Protocol</span>
          </div>
        </div>
      </footer>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal 
        isOpen={forgotModalOpen} 
        onClose={() => setForgotModalOpen(false)} 
      />

      {/* Doctor Registration Wizard Modal */}
      <DoctorRegistrationModal
        isOpen={doctorModalOpen}
        onClose={() => setDoctorModalOpen(false)}
        onSuccess={(doctorUser) => {
          setDoctorModalOpen(false);
          if (onAuthSuccess && doctorUser) {
            onAuthSuccess(doctorUser);
          } else {
            setAuthView('login');
          }
        }}
      />
    </div>
  );
}
