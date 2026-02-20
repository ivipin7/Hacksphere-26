import { Bell, User, Activity } from "lucide-react";
import { motion } from "framer-motion";

export function TopNavbar() {
  return (
    <header className="sticky top-0 z-30 h-16 glass-strong flex items-center justify-between px-6">
      {/* Left - AI Status */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full neon-border bg-success/5">
          <motion.div
            animate={{ scale: [1, 1.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-2 h-2 rounded-full bg-success"
            style={{ boxShadow: "0 0 8px hsl(155 75% 50% / 0.6)" }}
          />
          <span className="text-[11px] font-mono font-medium text-success tracking-wider">SYSTEM ACTIVE</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full neon-border">
          <Activity className="w-3 h-3 text-primary" />
          <span className="text-[11px] font-mono text-muted-foreground tracking-wider">AI ENGINE v4.2</span>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-3">
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className="relative p-2.5 rounded-xl neon-border-hover bg-secondary/30"
        >
          <Bell className="w-4 h-4 text-muted-foreground" />
          <motion.span
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-destructive"
            style={{ boxShadow: "0 0 6px hsl(0 72% 55% / 0.6)" }}
          />
        </motion.button>

        <motion.div
          whileHover={{ scale: 1.05 }}
          className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center cursor-pointer glow-cyan"
        >
          <User className="w-4 h-4 text-primary-foreground" />
        </motion.div>
      </div>
    </header>
  );
}
