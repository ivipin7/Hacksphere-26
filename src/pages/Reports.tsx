import { useState } from "react";
import { motion } from "framer-motion";
import {
  FileText,
  Download,
  Calendar,
  Filter,
  Loader2,
  FileSpreadsheet,
  BarChart3,
  PieChart,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
} from "lucide-react";
import { useAnalyticsSummary, usePlatformStats, useTopViolations } from "@/hooks/useApi";
import { historyApi, productsApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function Reports() {
  const [exportDays, setExportDays] = useState(30);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingProducts, setIsExportingProducts] = useState(false);
  const [isExportingViolations, setIsExportingViolations] = useState(false);

  const { data: summary, isLoading: summaryLoading } = useAnalyticsSummary();
  const { data: platformStats, isLoading: platformLoading } = usePlatformStats();
  const { data: topViolations, isLoading: violationsLoading } = useTopViolations(5);

  const handleExportHistory = async () => {
    setIsExporting(true);
    try {
      historyApi.exportCsv(exportDays);
    } finally {
      setTimeout(() => setIsExporting(false), 1000);
    }
  };

  const handleExportProducts = async () => {
    setIsExportingProducts(true);
    try {
      // Fetch all products
      const result = await productsApi.getAll({ limit: 10000, page: 1 });
      const products = result.data || [];
      
      // Create JSON blob and download
      const blob = new Blob([JSON.stringify(products, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `products_export_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export products error:', error);
    } finally {
      setIsExportingProducts(false);
    }
  };

  const handleExportViolations = async () => {
    setIsExportingViolations(true);
    try {
      // Fetch non-compliant products
      const result = await productsApi.getAll({ status: 'non-compliant', limit: 10000, page: 1 });
      const violations = result.data || [];
      
      // Create JSON blob and download
      const blob = new Blob([JSON.stringify(violations, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `violations_export_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export violations error:', error);
    } finally {
      setIsExportingViolations(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <FileText className="w-4 h-4 text-primary" />
          <span className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase">Export Center</span>
        </div>
        <h1 className="text-3xl font-display font-bold text-foreground">Reports</h1>
        <p className="text-muted-foreground mt-1 text-sm">Generate and export compliance reports</p>
      </motion.div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass neon-border-hover rounded-xl p-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-foreground">
                {summaryLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : summary?.totalProducts || 0}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground uppercase">Total Products</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="glass neon-border-hover rounded-xl p-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-success" />
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-foreground">
                {summaryLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : `${summary?.complianceRate || 0}%`}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground uppercase">Compliance Rate</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass neon-border-hover rounded-xl p-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-destructive" />
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-foreground">
                {summaryLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : summary?.nonCompliantCount || 0}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground uppercase">Violations</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass neon-border-hover rounded-xl p-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-400/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-foreground">
                {summaryLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : summary?.averageScore || 0}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground uppercase">Avg Score</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Export Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* History Export */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="glass neon-border h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileSpreadsheet className="w-5 h-5 text-primary" />
                Change History
              </CardTitle>
              <CardDescription>
                Export product change history as CSV
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Select value={String(exportDays)} onValueChange={(v) => setExportDays(Number(v))}>
                  <SelectTrigger className="flex-1">
                    <Calendar className="w-4 h-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">Last 7 days</SelectItem>
                    <SelectItem value="14">Last 14 days</SelectItem>
                    <SelectItem value="30">Last 30 days</SelectItem>
                    <SelectItem value="90">Last 90 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button 
                onClick={handleExportHistory} 
                disabled={isExporting}
                className="w-full"
              >
                {isExporting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Export History CSV
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        {/* Products Export */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Card className="glass neon-border h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <PieChart className="w-5 h-5 text-success" />
                All Products
              </CardTitle>
              <CardDescription>
                Export complete product database
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Download all {summary?.totalProducts || 0} products with compliance details, 
                violations, and extracted metadata.
              </p>
              <Button 
                onClick={handleExportProducts}
                disabled={isExportingProducts}
                variant="outline"
                className="w-full"
              >
                {isExportingProducts ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Export Products JSON
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        {/* Violations Export */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="glass neon-border h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Violations Report
              </CardTitle>
              <CardDescription>
                Export non-compliant products only
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Download {summary?.nonCompliantCount || 0} products flagged for 
                non-compliance with detailed violation breakdown.
              </p>
              <Button 
                onClick={handleExportViolations}
                disabled={isExportingViolations}
                variant="outline"
                className="w-full border-destructive/50 text-destructive hover:bg-destructive/10"
              >
                {isExportingViolations ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Export Violations
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Platform breakdown */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        className="glass neon-border rounded-2xl p-6"
      >
        <h3 className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-[0.2em] mb-4">
          Platform Breakdown
        </h3>
        {platformLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2">Platform</th>
                  <th className="text-center py-2">Products</th>
                  <th className="text-center py-2">Compliant</th>
                  <th className="text-center py-2">Non-Compliant</th>
                  <th className="text-center py-2">Warnings</th>
                  <th className="text-center py-2">Avg Score</th>
                  <th className="text-center py-2">Rate</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {(platformStats || []).map((stat: any, i: number) => (
                  <tr key={stat.platform} className="border-t border-border/20">
                    <td className="py-3 font-medium">{stat.platform}</td>
                    <td className="py-3 text-center text-muted-foreground">{stat.total}</td>
                    <td className="py-3 text-center text-success">{stat.compliant}</td>
                    <td className="py-3 text-center text-destructive">{stat.nonCompliant}</td>
                    <td className="py-3 text-center text-warning">{stat.warnings}</td>
                    <td className="py-3 text-center font-mono">{stat.avgScore}%</td>
                    <td className="py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-mono ${
                        stat.complianceRate >= 70 ? 'bg-success/20 text-success' :
                        stat.complianceRate >= 40 ? 'bg-warning/20 text-warning' :
                        'bg-destructive/20 text-destructive'
                      }`}>
                        {stat.complianceRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Top Violations */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="glass neon-border rounded-2xl p-6"
      >
        <h3 className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-[0.2em] mb-4">
          Most Common Violations
        </h3>
        {violationsLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-3">
            {(topViolations || []).map((v: any, i: number) => (
              <div key={v.field} className="flex items-center gap-4">
                <div className="w-8 text-center text-muted-foreground font-mono text-sm">#{i + 1}</div>
                <div className="flex-1 h-8 bg-muted/20 rounded-lg overflow-hidden">
                  <div 
                    className="h-full bg-primary/30 flex items-center px-3"
                    style={{ width: `${Math.min(100, (v.count / (topViolations[0]?.count || 1)) * 100)}%` }}
                  >
                    <span className="text-sm text-foreground truncate">{v.field}</span>
                  </div>
                </div>
                <div className="w-16 text-right font-mono text-sm text-muted-foreground">{v.count}</div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
