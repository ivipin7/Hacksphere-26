import { motion } from "framer-motion";
import { mockProducts } from "@/data/mockProducts";
import { useCountUp } from "@/hooks/useCountUp";
import {
  Package,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const total = mockProducts.length;
const compliant = mockProducts.filter((p) => p.status === "compliant").length;
const nonCompliant = mockProducts.filter((p) => p.status === "non-compliant").length;
const warnings = mockProducts.filter((p) => p.status === "warning").length;

const pieData = [
  { name: "Compliant", value: compliant, color: "hsl(155, 75%, 50%)" },
  { name: "Non-Compliant", value: nonCompliant, color: "hsl(0, 72%, 55%)" },
  { name: "Warning", value: warnings, color: "hsl(43, 96%, 56%)" },
];

const violationFields = [
  { field: "Date of Manufacture", count: 6 },
  { field: "Net Quantity", count: 4 },
  { field: "Manufacturer", count: 4 },
  { field: "Country of Origin", count: 4 },
  { field: "MRP", count: 2 },
  { field: "FSSAI License", count: 1 },
];

function StatCard({ label, value, suffix, icon: Icon, color, delay }: any) {
  const animated = useCountUp(typeof value === "number" ? value : parseInt(value), 1500);
  return (
    <motion.div
      initial={{ opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="glass neon-border-hover rounded-2xl p-5 float"
      style={{ animationDelay: `${delay * 3}s` }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-[0.15em]">{label}</span>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <p className="text-3xl font-display font-bold text-foreground">
        {animated}{suffix || ""}
      </p>
    </motion.div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-strong neon-border rounded-xl px-4 py-3">
      <p className="text-xs font-mono text-foreground">{label || payload[0]?.name}</p>
      <p className="text-sm font-display font-bold text-primary">{payload[0]?.value}</p>
    </div>
  );
};

export default function Analytics() {
  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <Zap className="w-4 h-4 text-primary" />
          <span className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase">Deep Analytics</span>
        </div>
        <h1 className="text-3xl font-display font-bold text-foreground">Analytics Dashboard</h1>
        <p className="text-muted-foreground mt-1 text-sm">Compliance performance intelligence</p>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard label="Total Scanned" value={total} icon={Package} color="text-primary" delay={0.05} />
        <StatCard label="Compliance Rate" value={Math.round((compliant / total) * 100)} suffix="%" icon={ShieldCheck} color="text-success" delay={0.1} />
        <StatCard label="Non-Compliant" value={Math.round((nonCompliant / total) * 100)} suffix="%" icon={ShieldAlert} color="text-destructive" delay={0.15} />
        <StatCard label="Critical Alerts" value={21} icon={AlertTriangle} color="text-warning" delay={0.2} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Donut */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass neon-border rounded-2xl p-6"
        >
          <h3 className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-[0.2em] mb-6">
            Compliance Distribution
          </h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={75}
                outerRadius={115}
                paddingAngle={3}
                dataKey="value"
                stroke="none"
              >
                {pieData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-6 mt-4">
            {pieData.map((d) => (
              <div key={d.name} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ background: d.color, boxShadow: `0 0 6px ${d.color}40` }}
                />
                <span className="font-mono text-[11px]">{d.name}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass neon-border rounded-2xl p-6"
        >
          <h3 className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-[0.2em] mb-6">
            Top Violated Fields
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={violationFields} layout="vertical">
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(225, 30%, 16%)"
                horizontal={false}
              />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "hsl(215, 20%, 55%)", fontFamily: "JetBrains Mono" }}
                axisLine={{ stroke: "hsl(225, 30%, 16%)" }}
                tickLine={false}
              />
              <YAxis
                dataKey="field"
                type="category"
                width={130}
                tick={{ fontSize: 10, fill: "hsl(215, 20%, 55%)", fontFamily: "JetBrains Mono" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" radius={[0, 8, 8, 0]}>
                {violationFields.map((_, i) => (
                  <Cell
                    key={i}
                    fill={`hsl(192, 95%, ${55 - i * 5}%)`}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </div>
  );
}
