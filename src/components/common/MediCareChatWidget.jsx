import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
   Heart, 
   Send, 
   Bot, 
   User, 
   Sparkles, 
   X, 
   RotateCcw, 
   MessageSquare, 
   History, 
   Plus, 
   Trash2, 
   AlertTriangle, 
   ChevronDown, 
   Loader2, 
   Info, 
   CheckCircle2, 
   ArrowRight 
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { chatService } from '../../services/chatService';

export default function MediCareChatWidget({ currentUser = null }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'history'
  
  // Conversation & Messages State
  const [conversations, setConversations] = useState([]);
  const [currentConversationId, setCurrentConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  
  // Input & Status State
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [consentAcknowledged, setConsentAcknowledged] = useState(() => {
    return localStorage.getItem('medicare_chat_consent_accepted') === 'true';
  });

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const currentLang = 'en';

  const userRole = currentUser?.role || 'guest';
  const uid = currentUser?.id || currentUser?.uid || null;

  // Auto scroll message thread to bottom
  const scrollToBottom = (smooth = true) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      scrollToBottom();
    }
  }, [messages, loading, isOpen, activeTab]);

  // Load conversation list on mount or when user changes
  const loadConversations = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const list = await chatService.getConversations(uid);
      setConversations(list || []);
    } catch (err) {
      console.warn('[MediCareChat] Failed to load conversations:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, [uid]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load messages when currentConversationId changes
  useEffect(() => {
    if (!currentConversationId) {
      const welcomeText = userRole === 'doctor' 
        ? "Welcome, Doctor. I am your clinical reference assistant for medical summaries, pharmacology inquiries, and consultation workflows." 
        : userRole === 'hospital_admin' 
        ? "Welcome, Administrator. I can assist you with hospital operations, doctor verification workflows, and platform metrics." 
        : userRole === 'patient' 
        ? "Hello! I am your MediCare AI health assistant. Ask me about your health information, doctor appointments, or wellness guidance." 
        : "Hello! I am the MediCare AI assistant. How can I help you explore our healthcare ecosystem today?";

      setMessages([
        {
          id: 'welcome-initial',
          role: 'assistant',
          content: welcomeText,
          createdAt: new Date().toISOString()
        }
      ]);
      return;
    }

    const fetchMessages = async () => {
      try {
        setLoading(true);
        const msgs = await chatService.getMessages(uid, currentConversationId);
        if (msgs && msgs.length > 0) {
          setMessages(msgs);
        } else {
          setMessages([]);
        }
      } catch (err) {
        console.warn('[MediCareChat] Could not load messages:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [currentConversationId, uid, userRole]);

  const handleStartNewChat = () => {
    const newId = `conv-${Date.now()}`;
    setCurrentConversationId(newId);
    setErrorMsg('');
    setActiveTab('chat');
    
    const welcomeText = userRole === 'doctor' 
      ? "Welcome, Doctor. I am your clinical reference assistant for medical summaries, pharmacology inquiries, and consultation workflows." 
      : userRole === 'hospital_admin' 
      ? "Welcome, Administrator. I can assist you with hospital operations, doctor verification workflows, and platform metrics." 
      : userRole === 'patient' 
      ? "Hello! I am your MediCare AI health assistant. Ask me about your health information, doctor appointments, or wellness guidance." 
      : "Hello! I am the MediCare AI assistant. How can I help you explore our healthcare ecosystem today?";

    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        content: welcomeText,
        createdAt: new Date().toISOString()
      }
    ]);

    setTimeout(() => {
      if (inputRef.current) inputRef.current.focus();
    }, 100);
  };

  const handleSendMessage = async (textToSend = null) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    setErrorMsg('');
    const nowISO = new Date().toISOString();
    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: nowISO
    };

    const targetConvId = currentConversationId || `conv-${Date.now()}`;
    if (!currentConversationId) {
      setCurrentConversationId(targetConvId);
    }

    // Optimistically update UI
    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setLoading(true);

    try {
      // Save locally
      await chatService.saveMessage(uid, targetConvId, userMsg);

      // Call backend Gemini AI API
      const clientHistory = messages.filter(m => m.id !== 'welcome-initial').map(m => ({
        role: m.role,
        content: m.content
      }));

      const res = await chatService.sendMessage({
        message: text,
        conversationId: targetConvId,
        language: currentLang,
        user: currentUser,
        clientHistory
      });

      const assistantMsg = {
        id: res.messageId || `msg-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        createdAt: res.createdAt || new Date().toISOString()
      };

      setMessages(prev => [...prev, assistantMsg]);
      await chatService.saveMessage(uid, targetConvId, assistantMsg);
      await loadConversations();
    } catch (err) {
      console.error('[MediCareChat] Message error:', err);
      let errText = err.message || "Unable to receive AI response. Please try again.";
      if (errText === 'internal' || errText.includes('internal [0]') || errText.includes('functions/internal')) {
        errText = 'The AI Assistant backend is currently not active on this deployment. Please verify that the Gemini API backend is running with GEMINI_API_KEY.';
      }
      setErrorMsg(errText);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleDeleteConversation = async (convId) => {
    try {
      await chatService.deleteConversation(uid, convId);
      if (currentConversationId === convId) {
        handleStartNewChat();
      }
      setDeleteTargetId(null);
      await loadConversations();
    } catch (err) {
      console.error('[MediCareChat] Delete error:', err);
    }
  };

  const handleAcceptConsent = () => {
    setConsentAcknowledged(true);
    localStorage.setItem('medicare_chat_consent_accepted', 'true');
  };

  const getRoleBadge = () => {
    switch (userRole) {
      case 'doctor':
        return { label: 'Doctor AI', bg: 'bg-emerald-950/70 text-emerald-300 border-emerald-500/30' };
      case 'hospital_admin':
        return { label: 'Admin AI', bg: 'bg-indigo-950/70 text-indigo-300 border-indigo-500/30' };
      case 'patient':
        return { label: 'Patient AI', bg: 'bg-cyan-950/70 text-cyan-300 border-cyan-500/30' };
      default:
        return { label: 'Healthcare AI', bg: 'bg-teal-950/70 text-teal-300 border-teal-500/30' };
    }
  };

  const roleBadge = getRoleBadge();

  const suggestedQuestions = [
    "How do I book a doctor consultation?",
    "Where can I view my diagnostic reports?",
    "How do electronic prescriptions work?",
    "What should I do in a medical emergency?"
  ];

  return (
    <>
      {/* 1. FLOATING CHAT LAUNCHER BUTTON */}
      {!isOpen && (
        <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 pointer-events-auto animate-fade-in">
          <button
            onClick={() => setIsOpen(true)}
            className="group relative flex items-center gap-2.5 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full bg-[#061321]/95 backdrop-blur-md text-white shadow-xl shadow-black/50 border border-[#163654] hover:border-[#12D6E8]/60 hover:shadow-[0_0_22px_rgba(18,214,232,0.22)] transition-all duration-300 cursor-pointer"
            title={"Chat with MediCare AI"}
            aria-label="Open MediCare AI Assistant"
          >
            {/* Pulsing indicator ring */}
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#12D6E8] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#12D6E8]"></span>
            </span>

            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-[#12D6E8] to-[#00BFA6] p-[1px] shrink-0">
              <div className="w-full h-full bg-[#061321] rounded-[7px] flex items-center justify-center">
                <Heart className="w-3.5 h-3.5 text-[#12D6E8] fill-[#12D6E8]/20" />
              </div>
            </div>

            <span className="text-xs font-semibold tracking-wide text-[#F5FAFF] group-hover:text-[#12D6E8] transition-colors font-mono">
              MediCare AI
            </span>
          </button>
        </div>
      )}

      {/* 2. EXPANDABLE CHAT PANEL */}
      {isOpen && (
        <div 
          className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[410px] h-[550px] max-h-[calc(100vh-5.5rem)] bg-[#061321] rounded-2xl border border-[#163654] shadow-2xl shadow-black/80 ring-1 ring-cyan-500/20 flex flex-col overflow-hidden animate-fade-in font-sans"
          role="dialog"
          aria-labelledby="chat-widget-title"
        >
          {/* HEADER */}
          <div className="bg-[#0A1D30] text-[#F5FAFF] px-3.5 py-3 sm:px-4 sm:py-3.5 shrink-0 flex items-center justify-between border-b border-[#163654]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-8.5 sm:h-8.5 rounded-xl bg-gradient-to-tr from-[#12D6E8] to-[#00BFA6] p-[1px] shadow-sm shrink-0">
                <div className="w-full h-full bg-[#061321] rounded-[10px] flex items-center justify-center">
                  <Heart className="w-4 h-4 text-[#12D6E8] fill-[#12D6E8]/20" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 id="chat-widget-title" className="text-xs sm:text-sm font-bold text-[#F5FAFF] tracking-wide whitespace-nowrap truncate">
                    MediCare AI Assistant
                  </h3>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full border font-mono font-semibold ${roleBadge.bg}`}>
                    {roleBadge.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#12D6E8] animate-pulse"></span>
                  <p className="text-[10px] sm:text-[11px] text-[#9BAFC3] truncate">
                    Healthcare guidance & support
                  </p>
                </div>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => setActiveTab(activeTab === 'chat' ? 'history' : 'chat')}
                className={`p-1.5 sm:p-2 rounded-lg text-[#9BAFC3] hover:text-[#12D6E8] transition-colors cursor-pointer ${
                  activeTab === 'history' ? 'bg-[#122A42] text-[#12D6E8]' : 'hover:bg-[#0E2740]'
                }`}
                title={"Conversations"}
                aria-label="View Conversations"
              >
                <History className="w-4 h-4" />
              </button>
              <button
                onClick={handleStartNewChat}
                className="p-1.5 sm:p-2 rounded-lg text-[#9BAFC3] hover:text-[#12D6E8] hover:bg-[#0E2740] transition-colors cursor-pointer"
                title={"New Conversation"}
                aria-label="Start New Conversation"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 sm:p-2 rounded-lg text-[#9BAFC3] hover:text-[#12D6E8] hover:bg-[#0E2740] transition-colors cursor-pointer"
                title="Minimize Chat"
                aria-label="Close Chat"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* SAFETY CONSENT BANNER */}
          {!consentAcknowledged && (
            <div className="bg-[#081B2B] border-b border-cyan-500/20 px-3 py-2 text-[11px] text-[#9BAFC3] flex items-start justify-between gap-2 shrink-0 animate-fade-in">
              <div className="flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#12D6E8] shrink-0 mt-0.5" />
                <span className="leading-snug text-[10.5px]">
                  {"MediCare AI provides general health information and portal navigation. It does not replace professional clinical diagnosis or emergency care."}
                </span>
              </div>
              <button
                onClick={handleAcceptConsent}
                className="px-2 py-0.5 rounded bg-gradient-to-r from-[#12D6E8] to-[#00BFA6] hover:brightness-110 text-slate-950 font-bold text-[10px] shrink-0 transition-all cursor-pointer shadow-xs"
              >
                OK
              </button>
            </div>
          )}

          {/* TAB 1: CONVERSATION HISTORY DRAWER */}
          {activeTab === 'history' && (
            <div className="flex-1 p-3.5 bg-[#061321] overflow-y-auto space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-[#163654]">
                <span className="text-xs font-bold text-[#F5FAFF] uppercase tracking-wider">
                  {"Conversations"}
                </span>
                <button
                  onClick={handleStartNewChat}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#12D6E8] hover:text-[#5EEAD4] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{"New Conversation"}</span>
                </button>
              </div>

              {loadingHistory ? (
                <div className="py-8 flex flex-col items-center justify-center text-[#9BAFC3] text-xs">
                  <Loader2 className="w-5 h-5 animate-spin text-[#12D6E8] mb-2" />
                  <span>Loading conversations...</span>
                </div>
              ) : conversations.length === 0 ? (
                <div className="py-12 text-center text-[#9BAFC3] text-xs space-y-2">
                  <MessageSquare className="w-8 h-8 mx-auto text-slate-600" />
                  <p>{"No previous conversations"}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {conversations.map((conv) => {
                    const isActive = conv.id === currentConversationId;
                    return (
                      <div
                        key={conv.id}
                        className={`p-2.5 sm:p-3 rounded-xl border transition-all flex items-center justify-between gap-2 group cursor-pointer ${
                          isActive 
                            ? 'bg-[#0B2538] border-[#12D6E8] text-[#12D6E8] shadow-sm' 
                            : 'bg-[#0A1D30] border-[#163654] hover:border-cyan-500/40 text-[#F5FAFF]'
                        }`}
                        onClick={() => {
                          setCurrentConversationId(conv.id);
                          setActiveTab('chat');
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate text-[#F5FAFF]">
                            {conv.title || 'Healthcare Conversation'}
                          </div>
                          <div className="text-[10px] text-[#9BAFC3] truncate mt-0.5">
                            {conv.lastMessagePreview || 'Conversation transcript'}
                          </div>
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTargetId(conv.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete Conversation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ACTIVE CHAT THREAD */}
          {activeTab === 'chat' && (
            <div className="flex-1 bg-[#061321] overflow-y-auto p-3.5 space-y-3.5 flex flex-col">
              {/* Message Bubbles */}
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2.5 max-w-[90%] sm:max-w-[86%] ${
                      isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-6.5 h-6.5 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs ${
                        isUser
                          ? 'bg-[#0A1D30] border border-cyan-500/30 text-[#12D6E8]'
                          : 'bg-gradient-to-tr from-[#12D6E8] to-[#00BFA6] text-slate-950 shadow-sm font-bold'
                      }`}
                    >
                      {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                    </div>

                    {/* Bubble Content */}
                    <div
                      className={`p-3 sm:p-3.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed break-words shadow-md max-w-full ${
                        isUser
                          ? 'bg-gradient-to-r from-[#12D6E8] to-[#00BFA6] text-slate-950 font-medium rounded-tr-xs shadow-cyan-500/10'
                          : 'bg-[#0B2238] border border-[#173656] text-[#F5FAFF] rounded-tl-xs'
                      }`}
                    >
                      {isUser ? (
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      ) : (
                        <div className="prose-chat text-xs sm:text-[13px] leading-relaxed text-[#F5FAFF]">
                          <ReactMarkdown 
                            remarkPlugins={[remarkGfm]}
                            components={{
                              h1: ({node, ...props}) => <h1 className="text-sm font-bold text-[#F5FAFF] mt-2 mb-1 border-b border-[#163654] pb-1" {...props} />,
                              h2: ({node, ...props}) => <h2 className="text-xs sm:text-sm font-bold text-[#F5FAFF] mt-2 mb-1" {...props} />,
                              h3: ({node, ...props}) => <h3 className="text-xs font-bold text-[#12D6E8] mt-1.5 mb-0.5" {...props} />,
                              h4: ({node, ...props}) => <h4 className="text-xs font-semibold text-[#5EEAD4] mt-1 mb-0.5" {...props} />,
                              p: ({node, ...props}) => <p className="mb-2 last:mb-0 text-[#F5FAFF]" {...props} />,
                              ul: ({node, ...props}) => <ul className="list-disc pl-4 space-y-1 my-1.5 text-[#E2EDF8]" {...props} />,
                              ol: ({node, ...props}) => <ol className="list-decimal pl-4 space-y-1 my-1.5 text-[#E2EDF8]" {...props} />,
                              li: ({node, ...props}) => <li className="pl-0.5 leading-normal" {...props} />,
                              strong: ({node, ...props}) => <strong className="font-bold text-[#12D6E8]" {...props} />,
                              hr: ({node, ...props}) => <hr className="my-2 border-[#163654]" {...props} />,
                              a: ({node, ...props}) => (
                                <a 
                                  className="text-[#12D6E8] hover:text-[#5EEAD4] underline font-medium" 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  {...props} 
                                />
                              ),
                              blockquote: ({node, ...props}) => (
                                <blockquote className="border-l-2 border-[#12D6E8] pl-2.5 my-1.5 italic text-[#9BAFC3] bg-[#071827] py-1 rounded-r" {...props} />
                              ),
                              code: ({node, inline, ...props}) => (
                                inline 
                                  ? <code className="bg-[#071827] text-cyan-300 border border-cyan-500/20 px-1 py-0.5 rounded text-[11px] font-mono" {...props} />
                                  : <code className="block bg-[#071827] text-cyan-200 border border-cyan-500/20 p-2 rounded-lg text-[11px] font-mono my-1.5 overflow-x-auto" {...props} />
                              )
                            }}
                          >
                            {msg.content}
                          </ReactMarkdown>
                        </div>
                      )}
                      
                      {msg.createdAt && (
                        <div
                          className={`text-[9px] mt-1 font-mono text-right ${
                            isUser ? 'text-slate-900/80 font-semibold' : 'text-[#9BAFC3]'
                          }`}
                        >
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Typing / Loading Indicator */}
              {loading && (
                <div className="flex items-center gap-2 text-[#12D6E8] text-xs py-1">
                  <div className="w-6.5 h-6.5 rounded-lg bg-[#0B2238] border border-cyan-500/30 flex items-center justify-center">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#12D6E8]" />
                  </div>
                  <span className="text-[#9BAFC3] font-medium text-[11px] animate-pulse">
                    {"MediCare AI is analyzing..."}
                  </span>
                </div>
              )}

              {/* Error Banner */}
              {errorMsg && (
                <div className="p-2.5 sm:p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between gap-2 animate-fade-in shadow-sm">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span className="leading-tight text-[11.5px]">{errorMsg}</span>
                  </div>
                  <button
                    onClick={() => handleSendMessage()}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-[11px] shrink-0 cursor-pointer transition-colors"
                  >
                    {"Retry"}
                  </button>
                </div>
              )}

              {/* Suggested Questions */}
              {messages.length <= 1 && (
                <div className="pt-1.5 space-y-1.5">
                  <span className="text-[10.5px] font-semibold text-[#9BAFC3] uppercase tracking-wider block">
                    {"Suggested Inquiries"}
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {suggestedQuestions.map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(q)}
                        className="text-left p-2.5 rounded-xl bg-[#0A1D30] hover:bg-[#0E2740] border border-[#163654] hover:border-cyan-500/50 text-xs text-[#F5FAFF] hover:text-[#12D6E8] transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-xs"
                      >
                        <span className="truncate pr-2">{q}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#9BAFC3] group-hover:text-[#12D6E8] shrink-0 transition-transform group-hover:translate-x-1" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}

          {/* INPUT AREA */}
          {activeTab === 'chat' && (
            <div className="p-3 bg-[#0A1D30] border-t border-[#163654] shrink-0">
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={"Ask a health question or portal inquiry..."}
                  disabled={loading}
                  maxLength={2000}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#061321] border border-[#163654] text-xs text-[#F5FAFF] placeholder:text-[#9BAFC3] focus:outline-none focus:border-[#12D6E8] focus:ring-1 focus:ring-[#12D6E8] transition-all"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!inputMessage.trim() || loading}
                  className="p-2.5 rounded-xl bg-gradient-to-r from-[#12D6E8] to-[#00BFA6] hover:from-[#22D3EE] hover:to-[#2DD4BF] disabled:bg-none disabled:bg-[#122A42] text-slate-950 disabled:text-slate-600 font-bold shadow-md shadow-cyan-500/20 disabled:shadow-none transition-all cursor-pointer disabled:cursor-not-allowed shrink-0"
                  aria-label="Send Message"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {/* DELETE CONVERSATION CONFIRMATION DIALOG */}
          {deleteTargetId && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              <div className="bg-[#0A1D30] border border-[#163654] rounded-2xl p-5 max-w-xs w-full shadow-2xl space-y-3 text-center animate-fade-in text-[#F5FAFF]">
                <div className="w-10 h-10 rounded-xl bg-rose-950/60 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
                  <Trash2 className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-[#F5FAFF]">Delete Conversation?</h4>
                <p className="text-xs text-[#9BAFC3]">
                  {"Delete this conversation history?"}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => setDeleteTargetId(null)}
                    className="flex-1 py-2 rounded-xl bg-[#122A42] hover:bg-[#183550] text-[#F5FAFF] font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleDeleteConversation(deleteTargetId)}
                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
