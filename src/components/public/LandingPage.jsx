import React, { useState, useEffect } from 'react';
import { 
  Heart, 
  ArrowRight, 
  Menu, 
  X, 
  Brain, 
  UserCheck, 
  ShieldCheck, 
  FileText,
  Stethoscope,
  CheckCircle2,
  Mail,
  Send,
  User,
  MessageSquare,
  AlertCircle,
  Calendar,
  Lock
} from 'lucide-react';
import GlowingEcgHeartVisual from '../common/GlowingEcgHeartVisual';
import ScrollReveal from '../common/ScrollReveal';
import DoctorRegistrationModal from '../auth/DoctorRegistrationModal';
import MediCareChatWidget from '../common/MediCareChatWidget';

export default function LandingPage({ onNavigateLogin, onNavigateRegister, currentUser }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('hero');

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('General Healthcare Inquiry');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  // Monitor scroll for active section highlight
  useEffect(() => {
    const handleScroll = () => {
      const sections = ['hero', 'find-care', 'how-it-works', 'contact'];
      for (const section of sections) {
        const el = document.getElementById(section);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160 && rect.bottom >= 160) {
            setActiveSection(section);
            break;
          }
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNavClick = (sectionId) => {
    setMobileMenuOpen(false);
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const navLinks = [
    { label: 'Home', section: 'hero' },
    { label: 'Find Care', section: 'find-care' },
    { label: 'How It Works', section: 'how-it-works' },
    { label: 'Contact', section: 'contact' }
  ];

  // 4 Core Find Care Capability Pillars (Section 2)
  const findCareFeatures = [
    {
      id: 'ai-triage',
      icon: Brain,
      title: 'AI Health Guidance & Triage',
      description: 'Explore preliminary symptom analysis and identify relevant medical departments before booking your consultation.',
      badge: 'Preliminary Assistant',
      actionText: 'Explore Symptom Assistant',
      action: onNavigateRegister
    },
    {
      id: 'doctor-discovery',
      icon: UserCheck,
      title: 'Find Verified Healthcare Professionals',
      description: 'Connect directly with credentialed physicians across cardiology, neurology, pediatrics, and primary care with conflict-free scheduling.',
      badge: 'Approved Clinicians',
      actionText: 'Find Specialists',
      action: onNavigateRegister
    },
    {
      id: 'health-records',
      icon: FileText,
      title: 'Manage Health Records & Prescriptions',
      description: 'Access doctor-signed digital prescriptions, diagnostic lab reports, and longitudinal medical history in one encrypted vault.',
      badge: 'Encrypted Vault',
      actionText: 'Access Health Records',
      action: onNavigateRegister
    },
    {
      id: 'doctor-verification',
      icon: Stethoscope,
      title: 'Doctor Credentialing & Practice',
      description: 'Licensed medical practitioners can register their institutional credentials and manage patient consultation queues.',
      badge: 'For Practitioners',
      actionText: 'Register as Doctor',
      action: () => setDoctorModalOpen(true)
    }
  ];

  // 3-Step Simple Workflow (Section 3)
  const workflowSteps = [
    {
      stepNumber: '01',
      title: 'Create an Account & Sign In',
      description: 'Sign up securely in under a minute with verified role-based access for patients and healthcare professionals.',
      details: 'Personalize your health profile with emergency contacts and medical background.'
    },
    {
      stepNumber: '02',
      title: 'Find Healthcare Services & Specialists',
      description: 'Explore clinical specialties, review verified doctor profiles, or use the AI symptom guide to choose the right care pathway.',
      details: 'Real-time calendar availability with automatic conflict prevention.'
    },
    {
      stepNumber: '03',
      title: 'Manage Care & Health Records',
      description: 'Manage appointments, access physician-signed e-prescriptions, and review diagnostic reports through your dashboard.',
      details: 'Encrypted and accessible anytime from your authorized portal.'
    }
  ];

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;

    setContactSubmitting(true);
    // Simulate safe local contact form acknowledgment
    setTimeout(() => {
      setContactSubmitting(false);
      setContactSubmitted(true);
      setContactName('');
      setContactEmail('');
      setContactMessage('');
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[#061321] text-[#FFFFFF] font-sans selection:bg-[#22D3EE]/25 selection:text-[#22D3EE] relative overflow-x-hidden">
      
      {/* 1. NAVBAR — ONLY 4 LINKS, LOGO LEFT, LANGUAGE + SIGN IN RIGHT */}
      <header 
        style={{
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(calc(100% - 32px), 1260px)',
          zIndex: 1000,
        }}
        className="h-[68px] sm:h-[72px] rounded-2xl bg-[#061321]/85 backdrop-blur-md border border-[#173044]/80 shadow-[0_15px_35px_-10px_rgba(0,0,0,0.6),0_0_20px_-5px_rgba(13,148,136,0.15)] transition-all px-4 sm:px-6"
      >
        <div className="w-full h-full flex items-center justify-between">
          
          {/* MediCare AI Logo (Left) */}
          <div 
            className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0" 
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] p-[1.5px] shadow-md shadow-cyan-950/50 group-hover:scale-105 transition-transform">
              <div className="w-full h-full bg-[#061321] rounded-[9px] flex items-center justify-center">
                <Heart className="w-4 h-4 text-[#22D3EE] fill-[#22D3EE]/20" />
              </div>
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-wider text-white uppercase flex items-center gap-1 font-mono">
                <span>MEDICARE</span>
                <span className="text-[#22D3EE]">AI</span>
              </div>
            </div>
          </div>

          {/* 4 Navigation Links (Center) */}
          <nav className="hidden lg:flex items-center gap-7 xl:gap-9 text-xs font-semibold text-[#94A3B8]">
            {navLinks.map((link) => {
              const isActive = activeSection === link.section;
              return (
                <a 
                  key={link.label}
                  href={`#${link.section}`}
                  onClick={(e) => { e.preventDefault(); handleNavClick(link.section); }}
                  className={`relative py-2 transition-colors duration-200 group focus:outline-none focus:text-[#22D3EE] ${
                    isActive ? 'text-[#22D3EE]' : 'hover:text-[#22D3EE]'
                  }`}
                >
                  <span>{link.label}</span>
                  <span className={`absolute bottom-0 left-0 h-[2px] bg-[#22D3EE] transition-all duration-200 rounded-full ${
                    isActive ? 'w-full' : 'w-0 group-hover:w-full'
                  }`} />
                </a>
              );
            })}
          </nav>

          {/* Language Selector + Sign In Button (Right) */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            
            {currentUser ? (
              <button
                onClick={onNavigateLogin}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] text-slate-950 font-bold text-xs shadow-md shadow-cyan-950/40 transition-all cursor-pointer flex items-center gap-1.5 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/50"
              >
                <span>Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={onNavigateLogin}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white hover:text-[#22D3EE] bg-[#071827] hover:bg-[#0B1F33] border border-[#173044] hover:border-[#22D3EE]/40 transition-all cursor-pointer active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/30"
              >
                Sign In
              </button>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-[#071827] border border-[#173044] text-slate-300 hover:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/40"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5 text-[#22D3EE]" />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden absolute top-[76px] left-0 right-0 bg-[#061321]/95 backdrop-blur-xl rounded-2xl border border-[#173044] p-4 space-y-3 shadow-2xl animate-fade-in z-50">
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#94A3B8]">
              {navLinks.map(link => (
                <button 
                  key={link.label}
                  onClick={() => handleNavClick(link.section)} 
                  className="p-2.5 rounded-lg bg-[#071827] hover:text-[#22D3EE] text-left transition-colors flex items-center justify-between"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="w-3 h-3 opacity-40" />
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-[#173044]">
              {currentUser ? (
                <button
                  onClick={() => { setMobileMenuOpen(false); onNavigateLogin(); }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] shadow-md"
                >
                  Go to Dashboard
                </button>
              ) : (
                <button
                  onClick={() => { setMobileMenuOpen(false); onNavigateLogin(); }}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold text-white hover:text-[#22D3EE] bg-[#071827] hover:bg-[#0B1F33] border border-[#173044]"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* SECTION 1: HOME (Hero Section with 50/50 Split & Animated Heart) */}
      <section 
        id="hero" 
        className="scroll-mt-28 relative pt-[115px] sm:pt-[125px] lg:pt-[135px] pb-14 sm:pb-18 lg:pb-22 min-h-[calc(100svh-72px)] flex items-center z-10"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 xl:gap-16 items-center w-full">
            
            {/* Left Column (50% Width): Heading, Subtitle, Actions, Benefits */}
            <div className="w-full space-y-4 sm:space-y-6 text-left">
              
              {/* Eyebrow Badge */}
              <ScrollReveal delay={0}>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#071827] border border-[#22D3EE]/30 text-[#22D3EE] text-[11px] font-semibold tracking-wider uppercase font-mono shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5EEAD4] animate-pulse" />
                  <span>MEDICARE AI · INTELLIGENT HEALTHCARE</span>
                </div>
              </ScrollReveal>

              {/* Main Heading */}
              <ScrollReveal delay={60}>
                <h1 className="text-4xl sm:text-5xl lg:text-[clamp(2.75rem,3.8vw,4rem)] font-extrabold tracking-tight text-[#FFFFFF] leading-[1.12]">
                  Better Care Starts Here.
                </h1>
              </ScrollReveal>

              {/* Subtitle */}
              <ScrollReveal delay={120}>
                <p className="text-[#94A3B8] text-sm sm:text-base max-w-lg leading-relaxed">
                  Find the right care, connect with healthcare professionals, and manage your health journey in one secure, unified platform.
                </p>
              </ScrollReveal>

              {/* Primary & Secondary Action CTAs */}
              <ScrollReveal delay={180}>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    onClick={onNavigateRegister}
                    className="px-6 py-3.5 rounded-xl text-xs sm:text-sm font-bold text-slate-950 bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] shadow-lg shadow-cyan-950/50 hover:shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer group active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/50"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  <button
                    onClick={() => handleNavClick('find-care')}
                    className="px-6 py-3.5 rounded-xl text-xs sm:text-sm font-semibold text-white hover:text-[#22D3EE] bg-[#071827] hover:bg-[#0B1F33] border border-[#173044] hover:border-[#22D3EE]/50 transition-all flex items-center justify-center cursor-pointer shadow-sm active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/30"
                  >
                    <span>Explore Services</span>
                  </button>
                </div>
              </ScrollReveal>

              {/* Three Feature Badges */}
              <ScrollReveal delay={240}>
                <div className="pt-4 sm:pt-6 border-t border-[#173044] grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-[#94A3B8]">
                    <div className="w-7 h-7 rounded-lg bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center shrink-0">
                      <Brain className="w-3.5 h-3.5 text-[#5EEAD4]" />
                    </div>
                    <span className="font-medium text-white">AI Health Guidance</span>
                  </div>

                  <div className="flex items-center gap-2.5 text-xs text-[#94A3B8]">
                    <div className="w-7 h-7 rounded-lg bg-[#22D3EE]/20 border border-[#22D3EE]/40 flex items-center justify-center shrink-0">
                      <UserCheck className="w-3.5 h-3.5 text-[#22D3EE]" />
                    </div>
                    <span className="font-medium text-white">Doctor Discovery</span>
                  </div>

                  <div className="flex items-center gap-2.5 text-xs text-[#94A3B8]">
                    <div className="w-7 h-7 rounded-lg bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#5EEAD4]" />
                    </div>
                    <span className="font-medium text-white">Health Records</span>
                  </div>
                </div>
              </ScrollReveal>

            </div>

            {/* Right Column (50% Width): Animated Glowing Heart */}
            <div className="w-full flex items-center justify-center relative">
              <ScrollReveal delay={100} className="w-full flex items-center justify-center">
                <GlowingEcgHeartVisual />
              </ScrollReveal>
            </div>

          </div>
        </div>
      </section>

      {/* SECTION 2: FIND CARE */}
      <section 
        id="find-care" 
        className="scroll-mt-28 py-16 sm:py-20 relative z-10 border-t border-[#173044] bg-[#061321]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          <ScrollReveal delay={40} className="text-center max-w-2xl mx-auto space-y-3">
            <span className="px-3.5 py-1 rounded-full text-[11px] font-semibold bg-[#22D3EE]/10 text-[#22D3EE] border border-[#22D3EE]/30 uppercase tracking-wider font-mono">
              Care Navigation
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
              Find Healthcare Services & Specialists
            </h2>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              Explore available clinical capabilities, match with approved doctors, and manage consultations through our secure portal.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {findCareFeatures.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <ScrollReveal key={feature.id} delay={idx * 60}>
                  <div className="p-6 sm:p-7 rounded-2xl bg-[#071827] border border-[#173044] hover:border-[#22D3EE]/40 h-full flex flex-col justify-between space-y-5 group transition-all duration-200 shadow-sm hover:shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)]">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 text-[#5EEAD4] flex items-center justify-center group-hover:bg-[#0D9488] group-hover:text-white transition-colors shadow-sm">
                          <Icon className="w-6 h-6" />
                        </div>
                        <span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#0B1F33] text-[#22D3EE] border border-[#173044]">
                          {feature.badge}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-lg font-bold text-[#FFFFFF] group-hover:text-[#22D3EE] transition-colors">
                          {feature.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                          {feature.description}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={feature.action}
                      className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-[#0B1F33] hover:bg-[#0E2742] border border-[#173044] hover:border-[#22D3EE]/30 transition-all flex items-center justify-center gap-1.5 group-hover:text-[#22D3EE] cursor-pointer active:scale-[0.98]"
                    >
                      <span>{feature.actionText}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>

        </div>
      </section>

      {/* SECTION 3: HOW IT WORKS */}
      <section 
        id="how-it-works" 
        className="scroll-mt-28 py-16 sm:py-20 relative z-10 border-t border-[#173044] bg-[#071827]/40"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          <ScrollReveal delay={40} className="text-center max-w-2xl mx-auto space-y-3">
            <span className="px-3.5 py-1 rounded-full text-[11px] font-semibold bg-[#22D3EE]/10 text-[#22D3EE] border border-[#22D3EE]/30 uppercase tracking-wider font-mono">
              Simple 3-Step Process
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
              How MediCare AI Works
            </h2>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              A straightforward healthcare workflow connecting you directly with the right clinical care.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {workflowSteps.map((step, idx) => (
              <ScrollReveal key={idx} delay={idx * 80}>
                <div className="p-6 sm:p-7 rounded-2xl bg-[#071827] border border-[#173044] hover:border-[#22D3EE]/40 h-full flex flex-col justify-between space-y-5 group transition-all duration-200 shadow-sm">
                  <div className="space-y-4">
                    <div className="text-3xl sm:text-4xl font-mono font-extrabold bg-gradient-to-r from-[#22D3EE] to-[#5EEAD4] bg-clip-text text-transparent">
                      {step.stepNumber}
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-[#FFFFFF] group-hover:text-[#22D3EE] transition-colors">
                      {step.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                      {step.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#173044]/60 text-[11px] text-[#5EEAD4] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{step.details}</span>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>

        </div>
      </section>

      {/* SECTION 4: CONTACT */}
      <section 
        id="contact" 
        className="scroll-mt-28 py-16 sm:py-20 relative z-10 border-t border-[#173044] bg-[#061321]"
      >
        <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          <ScrollReveal delay={40} className="text-center max-w-2xl mx-auto space-y-3">
            <span className="px-3.5 py-1 rounded-full text-[11px] font-semibold bg-[#22D3EE]/10 text-[#22D3EE] border border-[#22D3EE]/30 uppercase tracking-wider font-mono">
              Get in Touch
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
              Contact MediCare AI Support
            </h2>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              Have questions regarding patient access, clinician verification, or platform features? Reach out through the form below.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={80}>
            <div className="p-6 sm:p-8 rounded-2xl bg-[#071827] border border-[#173044] shadow-xl space-y-6">
              
              {contactSubmitted ? (
                <div className="p-6 rounded-xl bg-[#0D9488]/15 border border-[#0D9488]/40 text-center space-y-3 animate-fade-in">
                  <div className="w-12 h-12 rounded-full bg-[#0D9488]/30 text-[#5EEAD4] flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-white">Inquiry Received</h3>
                  <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
                    Thank you for reaching out. Your message has been received by our platform support team.
                  </p>
                  <button
                    onClick={() => setContactSubmitted(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#0B1F33] hover:bg-[#0E2742] border border-[#173044] transition-all cursor-pointer"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-300">Your Full Name</label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Dr. / Mr. / Ms. Full Name"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0B1F33] border border-[#173044] text-xs text-white placeholder-slate-500 focus:border-[#22D3EE] focus:outline-none focus:ring-1 focus:ring-[#22D3EE]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-300">Email Address</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0B1F33] border border-[#173044] text-xs text-white placeholder-slate-500 focus:border-[#22D3EE] focus:outline-none focus:ring-1 focus:ring-[#22D3EE]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Inquiry Topic</label>
                    <select
                      value={contactSubject}
                      onChange={(e) => setContactSubject(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#0B1F33] border border-[#173044] text-xs text-white focus:border-[#22D3EE] focus:outline-none focus:ring-1 focus:ring-[#22D3EE]"
                    >
                      <option value="General Healthcare Inquiry">General Healthcare Inquiry</option>
                      <option value="Doctor Credential Verification">Doctor Credential Verification</option>
                      <option value="Patient Account & Records Access">Patient Account & Records Access</option>
                      <option value="Institutional Hospital Governance">Institutional Hospital Governance</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Message</label>
                    <textarea
                      required
                      rows={4}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Please describe your question or support inquiry..."
                      className="w-full p-3 rounded-xl bg-[#0B1F33] border border-[#173044] text-xs text-white placeholder-slate-500 focus:border-[#22D3EE] focus:outline-none focus:ring-1 focus:ring-[#22D3EE]"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
                      <AlertCircle className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
                      <span>Inquiries are reviewed by platform support. For medical emergencies, call 911 / 112.</span>
                    </div>

                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-[#0D9488] via-[#22D3EE] to-[#5EEAD4] hover:from-[#0F766E] hover:to-[#22D3EE] shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{contactSubmitting ? 'Submitting...' : 'Send Inquiry'}</span>
                    </button>
                  </div>
                </form>
              )}

            </div>
          </ScrollReveal>

        </div>
      </section>

      {/* CLEAN FOOTER */}
      <footer className="py-8 border-t border-[#173044] bg-[#061321] text-xs text-[#94A3B8]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#22D3EE]" />
            <span className="font-semibold text-white">MediCare AI Systems</span>
            <span>· © 2026 All rights reserved.</span>
          </div>

          <div className="flex items-center gap-5 text-xs">
            <button 
              onClick={() => handleNavClick('hero')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Home
            </button>
            <button 
              onClick={() => handleNavClick('find-care')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Find Care
            </button>
            <button 
              onClick={() => handleNavClick('how-it-works')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              How It Works
            </button>
            <button 
              onClick={() => handleNavClick('contact')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Contact
            </button>
          </div>
        </div>
      </footer>

      {/* Doctor Registration Modal */}
      <DoctorRegistrationModal
        isOpen={doctorModalOpen}
        onClose={() => setDoctorModalOpen(false)}
        onSuccess={() => setDoctorModalOpen(false)}
      />

      {/* Floating Clinical AI Chatbot */}
      <MediCareChatWidget currentUser={currentUser} />
    </div>
  );
}
