import { motion } from "framer-motion";
import { mockProducts } from "@/data/mockProducts";
import { ComplianceScore } from "@/components/ComplianceScore";
import { useCountUp } from "@/hooks/useCountUp";
import { ShieldCheck, ShieldAlert, AlertTriangle, Search, TrendingUp, Zap, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAnalyticsSummary, useRecentViolations } from "@/hooks/useApi";

// Fallback mock data computation
const mockTotal = mockProducts.length;
const mockCompliant = mockProducts.filter((p) => p.status === "compliant").length;
const mockNonCompliant = mockProducts.filter((p) => p.status === "non-compliant").length;
const mockWarnings = mockProducts.filter((p) => p.status === "warning").length;
const mockAvgScore = Math.round(mockProducts.reduce((a, p) => a + p.complianceScore, 0) / mockTotal);

function KPICard({ label, value, icon: Icon, color, delay, isLoading }: { label: string; value: number | string; icon: any; color: string; delay: number; isLoading?: boolean }) {
  const numericVal = typeof value === "number" ? value : parseInt(value);
  const animatedVal = useCountUp(isNaN(numericVal) ? 0 : numericVal);
  const displayVal = typeof value === "string" && value.includes("%") ? `${animatedVal}%` : animatedVal;

  return (
    <motion.div
      initial={{ opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      className="glass neon-border-hover rounded-2xl p-5 float group"
      style={{ animationDelay: `${delay * 2}s` }}
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-[0.15em]">{label}</span>
        <motion.div whileHover={{ scale: 1.2, rotate: 10 }}>
          <Icon className={`w-5 h-5 ${color}`} />
        </motion.div>
      </div>
      {isLoading ? (
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      ) : (
        <p className="text-3xl font-display font-bold text-foreground">{displayVal}</p>
      )}
      <div className="mt-3 flex items-center gap-1.5">
        <TrendingUp className="w-3 h-3 text-success" />
        <span className="text-[10px] font-mono text-success">+{Math.floor(Math.random() * 12) + 1}% this week</span>
      </div>
    </motion.div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  
  // Fetch from API with fallback to mock data
  const { data: summary, isLoading: summaryLoading } = useAnalyticsSummary();
  const { data: recentViolations, isLoading: violationsLoading } = useRecentViolations(5);
  
  // Use API data if available, otherwise fallback to mock
  const total = summary?.totalProducts ?? mockTotal;
  const compliant = summary?.compliantCount ?? mockCompliant;
  const nonCompliant = summary?.nonCompliantCount ?? mockNonCompliant;
  const warnings = summary?.warningCount ?? mockWarnings;
  const avgScore = summary?.averageScore ?? mockAvgScore;
  
  // Get violations for display - use API data or fallback
  const violationProducts = recentViolations ?? mockProducts.filter((p) => p.violations.length > 0).slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <Zap className="w-4 h-4 text-primary" />
          <span className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase">Intelligence Hub</span>
        </div>
        <h1 className="text-3xl font-display font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1 text-sm">Real-time compliance monitoring overview</p>
      </motion.div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <KPICard label="Products Scanned" value={total} icon={Search} color="text-primary" delay={0.05} isLoading={summaryLoading} />
        <KPICard label="Compliant" value={compliant} icon={ShieldCheck} color="text-success" delay={0.1} isLoading={summaryLoading} />
        <KPICard label="Non-Compliant" value={nonCompliant} icon={ShieldAlert} color="text-destructive" delay={0.15} isLoading={summaryLoading} />
        <KPICard label="Warnings" value={warnings} icon={AlertTriangle} color="text-warning" delay={0.2} isLoading={summaryLoading} />
      </div>

      {/* Score + Recent */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass neon-border rounded-2xl p-6 flex flex-col items-center justify-center gap-4"
        >
          <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-[0.2em]">
            Average Compliance
          </span>
          {summaryLoading ? (
            <Loader2 className="w-12 h-12 animate-spin text-primary" />
          ) : (
            <ComplianceScore score={avgScore} size={130} strokeWidth={7} />
          )}
          <span className="text-[10px] font-mono text-muted-foreground">Across all scanned products</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass neon-border rounded-2xl p-6 lg:col-span-2"
        >
          <h3 className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-[0.2em] mb-4">
            Recent Violations
          </h3>
          <div className="space-y-1">
            {violationsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : (
              violationProducts.map((p: any) => (
                <motion.div
                  key={p._id || p.id}
                  whileHover={{ x: 4, backgroundColor: "hsl(225 40% 12% / 0.5)" }}
                  className="flex items-center justify-between py-3 px-4 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        p.status === "non-compliant" ? "bg-destructive" : "bg-warning"
                      }`}
                      style={{
                        boxShadow:
                          p.status === "non-compliant"
                            ? "0 0 6px hsl(0 72% 55% / 0.5)"
                            : "0 0 6px hsl(43 96% 56% / 0.5)",
                      }}
                    />
                    <span className="text-sm text-foreground">{p.name}</span>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {p.violations?.length || 0} issues
                  </span>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>
      </div>

      {/* CTA */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="glass neon-border rounded-2xl p-6 flex items-center justify-between"
        style={{ background: "linear-gradient(135deg, hsl(192 95% 55% / 0.05), hsl(217 100% 60% / 0.03))" }}
      >
        <div>
          <h3 className="font-display font-bold text-foreground text-lg">Start New Surveillance</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Search product keywords to run AI compliance analysis
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => navigate("/surveillance")}
          className="h-11 px-7 rounded-xl gradient-primary text-primary-foreground font-semibold text-sm btn-glow flex items-center gap-2"
        >
          <Search className="w-4 h-4" />
          Launch Scan
        </motion.button>
      </motion.div>
    </div>
  );
}
