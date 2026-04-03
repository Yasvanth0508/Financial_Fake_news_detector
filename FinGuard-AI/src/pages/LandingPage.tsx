import { motion } from 'motion/react';
import { Shield, AlertTriangle, CheckCircle, ArrowRight, Lock, Zap, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function LandingPage() {
  const stats = [
    { label: "Financial Scams/Year", value: "$8.8B+", color: "text-red-400" },
    { label: "Identity Theft Cases", value: "1.4M+", color: "text-orange-400" },
    { label: "Misinformation Impact", value: "78%", color: "text-blue-400" },
  ];

  const features = [
    {
      icon: <Search className="w-8 h-8 text-neon-blue" />,
      title: "Deep Scan Analysis",
      description: "Analyze text, images, and links using state-of-the-art AI to detect hidden fraud patterns."
    },
    {
      icon: <Zap className="w-8 h-8 text-neon-purple" />,
      title: "Real-Time Verification",
      description: "Instant cross-referencing with global financial threat databases and misinformation logs."
    },
    {
      icon: <Shield className="w-8 h-8 text-emerald-400" />,
      title: "AI Explanation Engine",
      description: "Don't just get a result; understand why something is flagged with detailed AI reasoning."
    }
  ];

  return (
    <div className="relative min-h-screen">
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 overflow-hidden">
        <div className="max-w-7xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight">
              Detect Financial Scams <br />
              <span className="text-gradient">Before They Destroy You</span>
            </h1>
            <p className="text-xl text-white/60 max-w-2xl mx-auto mb-10">
              AI-powered real-time fraud and misinformation defense. Protect your assets with the next generation of financial cybersecurity.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/analyzer" className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2">
                Get Started <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/analyzer" className="btn-secondary w-full sm:w-auto">
                Analyze Now
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="py-20 px-4 bg-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {stats.map((stat, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                className="glass-morphism p-8 rounded-2xl text-center"
              >
                <h3 className={`text-4xl font-bold mb-2 ${stat.color}`}>{stat.value}</h3>
                <p className="text-white/60 uppercase tracking-widest text-xs font-semibold">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-4">Advanced Defense Suite</h2>
            <p className="text-white/60">Comprehensive tools to keep your finances secure.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="glass p-8 rounded-2xl hover:border-neon-blue/50 transition-colors group"
              >
                <div className="mb-6 p-3 bg-white/5 rounded-lg w-fit group-hover:scale-110 transition-transform">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                <p className="text-white/60 leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4 bg-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-4">How It Works</h2>
          </div>
          <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative">
            <div className="hidden md:block absolute top-1/2 left-0 w-full h-0.5 bg-linear-to-r from-neon-blue/20 via-neon-purple/20 to-neon-blue/20 -z-10" />
            
            {[
              { icon: <Search />, label: "Input", desc: "Paste text, link or upload image" },
              { icon: <Zap />, label: "AI Processing", desc: "Neural networks analyze patterns" },
              { icon: <CheckCircle />, label: "Result", desc: "Get verified safety score" }
            ].map((step, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="flex flex-col items-center text-center max-w-xs"
              >
                <div className="w-16 h-16 rounded-full bg-navy-900 border-2 border-neon-blue flex items-center justify-center mb-4 shadow-[0_0_15px_rgba(0,242,255,0.4)]">
                  {step.icon}
                </div>
                <h4 className="text-xl font-bold mb-2">{step.label}</h4>
                <p className="text-white/60 text-sm">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-4 border-t border-white/10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <Shield className="text-neon-blue" />
            <span className="font-bold text-xl tracking-tighter">FINGUARD AI</span>
          </div>
          <p className="text-white/40 text-sm">© 2026 FINGUARD AI Defense. Hackathon Edition.</p>
          <div className="flex gap-6 text-white/60 text-sm">
            <a href="#" className="hover:text-neon-blue transition-colors">Privacy</a>
            <a href="#" className="hover:text-neon-blue transition-colors">Terms</a>
            <a href="#" className="hover:text-neon-blue transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
