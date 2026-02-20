import { motion } from "framer-motion";
import { Construction, Zap } from "lucide-react";

export default function ComingSoon({ title }: { title: string }) {
  return (
    <div className="max-w-7xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="space-y-5"
      >
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="w-20 h-20 rounded-2xl glass neon-border flex items-center justify-center mx-auto glow-cyan"
        >
          <Construction className="w-9 h-9 text-primary" />
        </motion.div>
        <h1 className="text-2xl font-display font-bold text-foreground">{title}</h1>
        <p className="text-muted-foreground text-sm">This module is under development</p>
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono text-primary tracking-wider">
          <Zap className="w-3 h-3" />
          COMING SOON
        </div>
      </motion.div>
    </div>
  );
}
