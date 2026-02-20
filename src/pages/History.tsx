import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  History as HistoryIcon, 
  TrendingUp, 
  TrendingDown, 
  ArrowRight,
  RefreshCw,
  Download,
  Calendar,
  Filter,
  Loader2,
  Clock,
  Package,
  DollarSign,
  ShieldCheck,
  Edit3,
  Plus
} from "lucide-react";
import { useRecentHistory, useHistoryStats, useHistoryTimeline } from "@/hooks/useApi";
import { historyApi, ProductHistoryEntry } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

const changeTypeConfig: Record<string, { icon: any; color: string; label: string; bgColor: string }> = {
  created: { icon: Plus, color: "text-success", label: "New Product", bgColor: "bg-success/10" },
  updated: { icon: RefreshCw, color: "text-primary", label: "Updated", bgColor: "bg-primary/10" },
  price_change: { icon: DollarSign, color: "text-warning", label: "Price Change", bgColor: "bg-warning/10" },
  compliance_change: { icon: ShieldCheck, color: "text-cyan-400", label: "Compliance Change", bgColor: "bg-cyan-400/10" },
  field_update: { icon: Edit3, color: "text-purple-400", label: "Field Update", bgColor: "bg-purple-400/10" },
};

function HistoryCard({ entry }: { entry: ProductHistoryEntry }) {
  const config = changeTypeConfig[entry.changeType] || changeTypeConfig.updated;
  const Icon = config.icon;

  const scoreChange = entry.newComplianceScore !== null && entry.oldComplianceScore !== null
    ? entry.newComplianceScore - entry.oldComplianceScore
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="glass neon-border-hover rounded-xl p-4 hover:bg-white/[0.02] transition-colors"
    >
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className={`w-10 h-10 rounded-lg ${config.bgColor} flex items-center justify-center shrink-0`}>
          <Icon className={`w-5 h-5 ${config.color}`} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-foreground truncate">{entry.productName}</span>
            <Badge variant="outline" className="text-[10px] font-mono shrink-0">
              {entry.platform}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{entry.summary}</p>
          
          {/* Changed fields */}
          {entry.changedFields && entry.changedFields.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {entry.changedFields.slice(0, 3).map((field, i) => (
                <span 
                  key={i}
                  className="text-[10px] px-2 py-0.5 rounded-md bg-muted/50 text-muted-foreground font-mono"
                >
                  {field.field}
                </span>
              ))}
              {entry.changedFields.length > 3 && (
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-muted/50 text-muted-foreground font-mono">
                  +{entry.changedFields.length - 3} more
                </span>
              )}
            </div>
          )}

          {/* Price change */}
          {entry.changeType === 'price_change' && entry.oldPrice && entry.newPrice && (
            <div className="flex items-center gap-2 mt-2 text-xs">
              <span className="text-muted-foreground">{entry.oldPrice}</span>
              <ArrowRight className="w-3 h-3 text-muted-foreground" />
              <span className="text-foreground font-medium">{entry.newPrice}</span>
            </div>
          )}
        </div>

        {/* Score change indicator */}
        <div className="text-right shrink-0">
          {scoreChange !== null && scoreChange !== 0 && (
            <div className={`flex items-center gap-1 ${scoreChange > 0 ? 'text-success' : 'text-destructive'}`}>
              {scoreChange > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              <span className="text-sm font-bold">{scoreChange > 0 ? '+' : ''}{scoreChange}%</span>
            </div>
          )}
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            {new Date(entry.detectedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function StatBox({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <div className="glass rounded-xl p-4 text-center">
      <Icon className={`w-6 h-6 ${color} mx-auto mb-2`} />
      <p className="text-2xl font-display font-bold text-foreground">{value}</p>
      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">{label}</p>
    </div>
  );
}

export default function History() {
  const [days, setDays] = useState(7);
  const [changeTypeFilter, setChangeTypeFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");

  const { data: history, isLoading: historyLoading, refetch } = useRecentHistory({ 
    limit: 100, 
    days,
    changeType: changeTypeFilter !== 'all' ? changeTypeFilter : undefined,
    platform: platformFilter !== 'all' ? platformFilter : undefined,
  });
  const { data: stats, isLoading: statsLoading } = useHistoryStats(days);

  const PLATFORMS = ['Amazon', 'Flipkart', 'Zepto', 'BigBasket', 'Blinkit', 'Swiggy', 'Nykaa'];

  // Group history by date
  const groupedHistory: Record<string, ProductHistoryEntry[]> = {};
  (history || []).forEach(entry => {
    const date = new Date(entry.detectedAt).toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    });
    if (!groupedHistory[date]) groupedHistory[date] = [];
    groupedHistory[date].push(entry);
  });

  const handleExport = async () => {
    await historyApi.exportCsv(days);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <HistoryIcon className="w-4 h-4 text-primary" />
              <span className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase">Change Tracking</span>
            </div>
            <h1 className="text-3xl font-display font-bold text-foreground">Product History</h1>
            <p className="text-muted-foreground mt-1 text-sm">Track all product changes and updates over time</p>
          </div>
          <div className="flex items-center gap-3">
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger className="w-[130px] glass border-border/50">
                <Calendar className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Last 24h</SelectItem>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="14">Last 14 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
              </SelectContent>
            </Select>
            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => refetch()} 
              className="glass border-border/50"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} className="glass border-border/50">
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Stats */}
      {statsLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : stats && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4"
        >
          <StatBox label="Total Changes" value={stats.total} icon={RefreshCw} color="text-primary" />
          <StatBox label="New Products" value={stats.byType?.created || 0} icon={Plus} color="text-success" />
          <StatBox label="Price Changes" value={stats.byType?.price_change || 0} icon={DollarSign} color="text-warning" />
          <StatBox label="Compliance" value={stats.byType?.compliance_change || 0} icon={ShieldCheck} color="text-cyan-400" />
          <StatBox label="Updates" value={stats.byType?.updated || 0} icon={Edit3} color="text-purple-400" />
          <StatBox label="Field Updates" value={stats.byType?.field_update || 0} icon={Package} color="text-muted-foreground" />
        </motion.div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select value={changeTypeFilter} onValueChange={setChangeTypeFilter}>
          <SelectTrigger className="w-[180px] glass border-border/50">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Change Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Changes</SelectItem>
            <SelectItem value="created">New Products</SelectItem>
            <SelectItem value="price_change">Price Changes</SelectItem>
            <SelectItem value="compliance_change">Compliance Changes</SelectItem>
            <SelectItem value="updated">Updates</SelectItem>
            <SelectItem value="field_update">Field Updates</SelectItem>
          </SelectContent>
        </Select>
        <Select value={platformFilter} onValueChange={setPlatformFilter}>
          <SelectTrigger className="w-[150px] glass border-border/50">
            <Package className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Platform" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Platforms</SelectItem>
            {PLATFORMS.map(p => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* History timeline */}
      {historyLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : !history || history.length === 0 ? (
        <div className="glass neon-border rounded-2xl p-12 text-center">
          <HistoryIcon className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-display font-semibold text-foreground mb-2">No History Yet</h3>
          <p className="text-muted-foreground text-sm">
            Product changes will appear here when you scrape or update products.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <AnimatePresence>
            {Object.entries(groupedHistory).map(([date, entries]) => (
              <motion.div
                key={date}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="flex items-center gap-3 mb-3">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-mono text-muted-foreground">{date}</span>
                  <div className="flex-1 h-px bg-border/30" />
                  <span className="text-[10px] font-mono text-muted-foreground">{entries.length} changes</span>
                </div>
                <div className="space-y-3 pl-7 border-l border-border/20">
                  {entries.map((entry) => (
                    <HistoryCard key={entry._id} entry={entry} />
                  ))}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
