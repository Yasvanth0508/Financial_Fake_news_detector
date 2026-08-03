import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Search, History, Send, Image as ImageIcon, Link as LinkIcon, 
  Shield, User, LogOut, MessageSquare, AlertCircle, CheckCircle2, 
  AlertTriangle, ExternalLink, Info, Loader2
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useNavigate } from 'react-router-dom';

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  attachments?: {
    image?: string;
    links?: string[];
  };
  result?: {
    status: 'scam' | 'real' | 'misleading';
    confidence: number;
    explanation: string;
    sources: string[];
  };
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'ai',
      content: "Welcome to FINGUARD AI. I'm ready to analyze any financial text, link, or image for potential threats. What would you like me to check today?"
    }
  ]);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedLinks, setAttachedLinks] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [isSystemOnline, setIsSystemOnline] = useState(true);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
        const response = await fetch(`${apiUrl}/health`);
        if (response.ok) {
          setIsSystemOnline(true);
        } else {
          setIsSystemOnline(false);
        }
      } catch (error) {
        setIsSystemOnline(false);
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const getUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate('/auth');
      } else {
        setCurrentUser(session.user);
        fetchHistory(session.user.id);
      }
    };
    getUser();
  }, [navigate]);

  const fetchHistory = async (userId: string) => {
    const { data, error } = await supabase
      .from('analyses')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (!error && data) {
      setHistory(data);
    }
  };

  const loadHistoryItem = (item: any) => {
    const userMsg: Message = {
      id: `user-${item.id || Date.now()}`,
      type: 'user',
      content: item.input_text || "Image/Link Analysis (Historical)",
    };

    const statusMap: Record<string, 'real' | 'scam' | 'misleading'> = {
       'REAL': 'real',
       'FAKE': 'scam',
       'UNVERIFIED': 'misleading'
    };

    const sources = item.claim_results
      ? item.claim_results.map((c: any) => c.source).filter((s: string) => s && s.trim() !== "")
      : [];
    const uniqueSources = Array.from(new Set(sources)) as string[];

    const explanations = item.claim_results
      ? item.claim_results.map((c: any) => c.explanation).filter(Boolean).join(" ")
      : "";

    const aiMsg: Message = {
      id: `ai-${item.id || Date.now()}`,
      type: 'ai',
      content: "Analysis retrieved from your history.",
      result: {
        status: statusMap[item.verdict] || 'misleading',
        confidence: item.confidence || 0,
        explanation: (item.summary ? item.summary + "\n\n" : "") + explanations,
        sources: uniqueSources
      }
    };

    setMessages([userMsg, aiMsg]);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAttachedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const addLink = () => {
    if (linkInput.trim()) {
      setAttachedLinks(prev => [...prev, linkInput.trim()]);
      setLinkInput('');
      setShowLinkInput(false);
    }
  };

  const removeLink = (index: number) => {
    setAttachedLinks(prev => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if (!input.trim() && !attachedImage && attachedLinks.length === 0) return;

    const currentInput = input;
    const currentLinks = attachedLinks;
    const currentImage = attachedImage;

    const userMsg: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: currentInput,
      attachments: {
        image: currentImage || undefined,
        links: currentLinks.length > 0 ? currentLinks : undefined
      }
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setAttachedImage(null);
    setAttachedLinks([]);
    setIsAnalyzing(true);

    try {
      const isYouTube = (url: string) => url.includes('youtu.be') || url.includes('youtube.com');
      const youtubeLinks = currentLinks.filter(isYouTube);
      const youtubeUrl = youtubeLinks.length > 0 ? youtubeLinks[0] : "";
      
      let imageBlob: Blob | null = null;
      if (currentImage) {
        const response = await fetch(currentImage);
        imageBlob = await response.blob();
      }

      const formData = new FormData();
      
      const otherLinks = currentLinks.filter(l => !isYouTube(l));
      let textToSend = currentInput;
      if (otherLinks.length > 0) {
          textToSend += (textToSend ? "\n" : "") + otherLinks.join("\n");
      }
      formData.append('text', textToSend);

      if (youtubeUrl) {
          formData.append('youtube_url', youtubeUrl);
      }

      if (imageBlob) {
        formData.append('image', imageBlob, 'upload.png');
      }

      if (currentUser) {
        formData.append('user_id', currentUser.id);
      }

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/analyze`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.detail || `Analysis failed: ${response.statusText}`);
      }

      const data = await response.json();
      
      const statusMap: Record<string, 'real' | 'scam' | 'misleading'> = {
         'REAL': 'real',
         'FAKE': 'scam',
         'UNVERIFIED': 'misleading'
      };

      const sources = data.claim_results
        ? data.claim_results.map((c: any) => c.source).filter((s: string) => s && s.trim() !== "")
        : [];
      const uniqueSources = Array.from(new Set(sources)) as string[];

      const explanations = data.claim_results
        ? data.claim_results.map((c: any) => c.explanation).filter(Boolean).join(" ")
        : "";

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: "Analysis complete. Here are my findings regarding the provided information.",
        result: {
          status: statusMap[data.verdict] || 'misleading',
          confidence: data.confidence || 0,
          explanation: (data.summary ? data.summary + "\n\n" : "") + explanations,
          sources: uniqueSources
        }
      };

      setMessages(prev => [...prev, aiMsg]);
      
      // refresh history after a new analysis
      if (currentUser) fetchHistory(currentUser.id);
      
    } catch (error: any) {
      console.error('Error in handleSend:', error);
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: `Error: ${error.message || "Failed to connect to the backend. Please ensure the server is running."}`
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scam': return 'text-red-400 bg-red-400/10 border-red-400/20';
      case 'real': return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
      case 'misleading': return 'text-amber-400 bg-amber-400/10 border-amber-400/20';
      default: return 'text-white/60';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'scam': return <AlertCircle className="w-5 h-5" />;
      case 'real': return <CheckCircle2 className="w-5 h-5" />;
      case 'misleading': return <AlertTriangle className="w-5 h-5" />;
      default: return null;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 glass border-r border-white/10 hidden lg:flex flex-col">
        <div className="p-6">
          <div className="flex items-center gap-2 mb-8">
            <Shield className="text-neon-blue w-8 h-8" />
            <span className="font-bold text-xl tracking-tighter">FINGUARD AI</span>
          </div>
          
          <button 
            onClick={() => setMessages([{ id: '1', type: 'ai', content: "Welcome to FINGUARD AI. I'm ready to analyze any financial text, link, or image for potential threats. What would you like me to check today?" }])}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-white/10 hover:bg-white/5 transition-colors mb-6"
          >
            <Plus className="w-4 h-4" />
            <span>New Scan</span>
          </button>

          <div className="space-y-1">
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-2 px-2">Recent Scans</p>
            {history.length > 0 ? history.map((item, i) => (
              <button 
                key={item.id || i} 
                onClick={() => loadHistoryItem(item)}
                className="w-full flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-white/5 text-sm text-white/60 transition-colors text-left" 
                title={item.summary}
              >
                <History className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.input_text || "Image/Link Analysis"}</span>
              </button>
            )) : <p className="text-xs text-white/40 px-2">No previous scans.</p>}
          </div>
        </div>

        <div className="mt-auto p-6 border-t border-white/10">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
            <div className="w-10 h-10 rounded-full bg-linear-to-br from-neon-blue to-neon-purple flex items-center justify-center font-bold text-white uppercase">
              {currentUser?.user_metadata?.full_name?.substring(0, 2) || currentUser?.email?.substring(0, 2) || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate">{currentUser?.user_metadata?.full_name || currentUser?.email || 'User'}</p>
              <p className="text-xs text-white/40 truncate">Free Plan</p>
            </div>
            <button 
              className="text-white/40 hover:text-white transition-colors"
              onClick={async () => {
                await supabase.auth.signOut();
                navigate('/auth');
              }}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative">
        {/* Header */}
        <header className="h-16 glass border-b border-white/10 flex items-center justify-between px-8 z-10">
          <h2 className="font-bold">Welcome to FINGUARD AI</h2>
          <div className="flex items-center gap-4">
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full border text-xs ${
              isSystemOnline 
                ? 'bg-emerald-400/10 border-emerald-400/20 text-emerald-400' 
                : 'bg-red-400/10 border-red-400/20 text-red-400'
            }`}>
              <div className={`w-2 h-2 rounded-full animate-pulse ${
                isSystemOnline ? 'bg-emerald-400' : 'bg-red-400'
              }`} />
              {isSystemOnline ? 'System Online' : 'System Offline'}
            </div>
            <User className="w-5 h-5 text-white/40" />
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
          <AnimatePresence>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-2xl flex gap-4 ${msg.type === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    msg.type === 'user' ? 'bg-white/10' : 'bg-neon-blue/20 text-neon-blue'
                  }`}>
                    {msg.type === 'user' ? <User className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
                  </div>
                  
                  <div className="space-y-4">
                    <div className={`p-4 rounded-2xl ${
                      msg.type === 'user' ? 'bg-neon-blue/10 border border-neon-blue/20' : 'glass'
                    }`}>
                      {msg.attachments?.image && (
                        <div className="mb-3 rounded-lg overflow-hidden border border-white/10">
                          <img src={msg.attachments.image} alt="User attachment" className="max-w-full h-auto" />
                        </div>
                      )}
                      {msg.attachments?.links && (
                        <div className="mb-3 flex flex-wrap gap-2">
                          {msg.attachments.links.map((link, i) => (
                            <div key={i} className="flex items-center gap-1 text-xs bg-white/10 px-2 py-1 rounded-full border border-white/10 text-neon-blue">
                              <LinkIcon className="w-3 h-3" />
                              {link}
                            </div>
                          ))}
                        </div>
                      )}
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                    </div>

                    {msg.result && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className={`p-6 rounded-2xl border ${getStatusColor(msg.result.status)}`}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2 font-bold uppercase tracking-tighter text-lg">
                            {getStatusIcon(msg.result.status)}
                            {msg.result.status} DETECTED
                          </div>
                          <div className="text-sm font-mono">
                            CONFIDENCE: {msg.result.confidence}%
                          </div>
                        </div>

                        <div className="w-full h-1.5 bg-white/10 rounded-full mb-6">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${msg.result.confidence}%` }}
                            className={`h-full rounded-full ${
                              msg.result.status === 'scam' ? 'bg-red-400' : 
                              msg.result.status === 'real' ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                          />
                        </div>

                        <div className="space-y-4">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-2">AI Explanation</p>
                            <p className="text-sm text-white/80 leading-relaxed">{msg.result.explanation}</p>
                          </div>

                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Verified Sources</p>
                            <div className="flex flex-wrap gap-2">
                              {msg.result.sources.map((source, i) => (
                                <a key={i} href={source} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs bg-white/5 px-2 py-1 rounded hover:bg-white/10 transition-colors">
                                  <ExternalLink className="w-3 h-3" />
                                  Source {i + 1}
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
            {isAnalyzing && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-start"
              >
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-lg bg-neon-blue/20 text-neon-blue flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                  <div className="glass p-4 rounded-2xl">
                    <p className="text-sm animate-pulse">Analyzing financial data patterns...</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 md:p-8">
          <div className="max-w-4xl mx-auto relative">
            <div className="glass-morphism rounded-2xl p-2 flex flex-col gap-2">
              {/* Attachments Preview */}
              {(attachedImage || attachedLinks.length > 0) && (
                <div className="flex flex-wrap gap-3 p-2 border-b border-white/10">
                  {attachedImage && (
                    <div className="relative group">
                      <img src={attachedImage} alt="Preview" className="w-16 h-16 object-cover rounded-lg border border-white/20" />
                      <button 
                        onClick={() => setAttachedImage(null)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Plus className="w-3 h-3 rotate-45" />
                      </button>
                    </div>
                  )}
                  {attachedLinks.map((link, i) => (
                    <div key={i} className="flex items-center gap-2 bg-neon-blue/10 border border-neon-blue/30 text-neon-blue px-3 py-1 rounded-full text-xs">
                      <LinkIcon className="w-3 h-3" />
                      <span className="max-w-[150px] truncate">{link}</span>
                      <button onClick={() => removeLink(i)} className="hover:text-white">
                        <Plus className="w-3 h-3 rotate-45" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {showLinkInput && (
                <div className="p-2 flex gap-2 animate-in fade-in slide-in-from-bottom-2">
                  <input 
                    autoFocus
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addLink()}
                    placeholder="Paste link here..."
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1 text-sm focus:outline-hidden focus:border-neon-blue/50"
                  />
                  <button onClick={addLink} className="bg-neon-blue text-navy-950 px-3 py-1 rounded-lg text-xs font-bold">Add</button>
                  <button onClick={() => setShowLinkInput(false)} className="text-white/40 hover:text-white text-xs">Cancel</button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <div className="flex flex-col flex-1">
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                    placeholder="Paste financial text, link, or describe a situation..."
                    className="w-full bg-transparent border-none focus:ring-0 p-3 text-sm resize-none min-h-[60px] max-h-[200px]"
                  />
                  <div className="flex items-center gap-2 p-2">
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleImageUpload} 
                      accept="image/*" 
                      className="hidden" 
                    />
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 rounded-lg hover:bg-white/5 text-white/40 hover:text-neon-blue transition-colors" 
                      title="Upload Image"
                    >
                      <ImageIcon className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => setShowLinkInput(!showLinkInput)}
                      className={`p-2 rounded-lg hover:bg-white/5 transition-colors ${showLinkInput ? 'text-neon-blue bg-white/5' : 'text-white/40 hover:text-neon-blue'}`} 
                      title="Paste Link"
                    >
                      <LinkIcon className="w-5 h-5" />
                    </button>
                    <div className="flex-1" />
                    <button
                      onClick={handleSend}
                      disabled={(!input.trim() && !attachedImage && attachedLinks.length === 0) || isAnalyzing}
                      className={`p-3 rounded-xl transition-all ${
                        (!input.trim() && !attachedImage && attachedLinks.length === 0) || isAnalyzing 
                        ? 'bg-white/5 text-white/20' 
                        : 'bg-neon-blue text-navy-950 shadow-[0_0_15px_rgba(0,242,255,0.4)] hover:scale-105'
                      }`}
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <p className="text-[10px] text-center text-white/20 mt-3 uppercase tracking-widest">
              FINGUARD AI can make mistakes. Always verify critical financial decisions.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
