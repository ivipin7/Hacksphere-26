import { NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Search,
  History,
  AlertTriangle,
  BarChart3,
  FileText,
  Settings,
  Shield,
  Zap,
} from "lucide-react";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, to: "/" },
  { label: "Keyword Surveillance", icon: Search, to: "/surveillance" },
  { label: "Change History", icon: History, to: "/history" },
  { label: "Violations", icon: AlertTriangle, to: "/violations" },
  { label: "Analytics", icon: BarChart3, to: "/analytics" },
  { label: "Reports", icon: FileText, to: "/reports" },
  { label: "Settings", icon: Settings, to: "/settings" },
];

export function AppSidebar() {
  const location = useLocation();

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-[260px] z-40 gradient-sidebar border-r border-border/30 flex flex-col">
      {/* Logo */}
      <div className="px-5 py-6 border-b border-border/30">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ boxShadow: ["0 0 10px hsl(192 95% 55% / 0.3)", "0 0 25px hsl(192 95% 55% / 0.5)", "0 0 10px hsl(192 95% 55% / 0.3)"] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center"
          >
            <Shield className="w-5 h-5 text-primary-foreground" />
          </motion.div>
          <div>
            <h1 className="text-[13px] font-display font-bold text-foreground tracking-wider">AI COMPLIANCE</h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Zap className="w-2.5 h-2.5 text-primary" />
              <p className="text-[9px] text-primary font-mono tracking-[0.2em] uppercase">Monitor v2.0</p>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.to;
          return (
            <NavLink key={item.to} to={item.to} className="block">
              <motion.div
                whileHover={{ x: 3 }}
                transition={{ duration: 0.2 }}
                className={`nav-item ${isActive ? "nav-item-active" : ""}`}
              >
                <motion.div
                  whileHover={{ scale: 1.15, rotate: 5 }}
                  transition={{ duration: 0.2 }}
                >
                  <item.icon className="w-[18px] h-[18px] shrink-0" />
                </motion.div>
                <span className="text-[13px] font-medium">{item.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute right-3 w-1.5 h-1.5 rounded-full bg-primary"
                    style={{ boxShadow: "0 0 8px hsl(192 95% 55% / 0.8)" }}
                  />
                )}
              </motion.div>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-border/30">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-success pulse-dot" />
          <span className="text-[10px] font-mono text-muted-foreground tracking-wider">SYSTEM ONLINE</span>
        </div>
      </div>
    </aside>
  );
}
