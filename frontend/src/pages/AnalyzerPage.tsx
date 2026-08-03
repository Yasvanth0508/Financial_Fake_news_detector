import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Shield, Cpu, Loader2 } from 'lucide-react';

export default function AnalyzerPage() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => navigate('/auth'), 1000);
          return 100;
        }
        return prev + 1;
      });
    }, 30);

    return () => clearInterval(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="relative">
        {/* Holographic Scanner Effect */}
        <motion.div
          animate={{
            scale: [1, 1.1, 1],
            rotate: [0, 90, 180, 270, 360],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
          className="w-64 h-64 rounded-full border-2 border-neon-blue/30 flex items-center justify-center relative"
        >
          <div className="absolute inset-0 rounded-full border-t-2 border-neon-blue animate-spin" />
          <div className="absolute inset-4 rounded-full border-b-2 border-neon-purple animate-spin-slow" />
          
          <motion.div
            animate={{
              opacity: [0.5, 1, 0.5],
            }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Cpu className="w-24 h-24 text-neon-blue" />
          </motion.div>
        </motion.div>

        {/* Scanning Line */}
        <motion.div
          animate={{
            top: ["0%", "100%", "0%"],
          }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-0 right-0 h-1 bg-neon-blue shadow-[0_0_15px_rgba(0,242,255,0.8)] z-10"
        />
      </div>

      <div className="mt-12 text-center max-w-md w-full">
        <motion.h2
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-2xl font-bold mb-6 tracking-widest text-gradient"
        >
          LOADING...
        </motion.h2>

        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-4">
          <motion.div
            className="h-full bg-linear-to-r from-neon-blue to-neon-purple"
            initial={{ width: "0%" }}
            animate={{ width: `${progress}%` }}
          />
        </div>
        
        <div className="flex justify-between text-xs font-mono text-white/40">
          <span>SECURE_LINK_ESTABLISHED</span>
          <span>{progress}%</span>
        </div>
      </div>

      <div className="absolute bottom-10 flex items-center gap-2 text-white/20 font-mono text-xs">
        <Loader2 className="w-3 h-3 animate-spin" />
        INITIALIZING NEURAL DEFENSE PROTOCOLS...
      </div>
    </div>
  );
}
