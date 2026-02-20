import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  AlertCircle, 
  ExternalLink, 
  Loader2, 
  Download, 
  Filter, 
  Info, 
  Shield, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileText,
  Package,
  MapPin,
  Calendar,
  Phone,
  Building2,
  BadgeCheck,
  DollarSign
} from "lucide-react";
import { useViolations } from "@/hooks/useApi";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Compliance rules as per Legal Metrology (Packaged Commodities) Rules, 2011
const COMPLIANCE_RULES = [
  {
    field: 'MRP (Maximum Retail Price)',
    icon: DollarSign,
    weight: 25,
    severity: 'critical',
    description: 'Must display MRP inclusive of all taxes in Indian Rupees',
    regulation: 'Rule 6(1)(a) - PC Rules 2011'
  },
  {
    field: 'Net Quantity',
    icon: Package,
    weight: 20,
    severity: 'critical',
    description: 'Must declare net quantity in standard units (g, kg, ml, L)',
    regulation: 'Rule 6(1)(b) - PC Rules 2011'
  },
  {
    field: 'Manufacturer Details',
    icon: Building2,
    weight: 15,
    severity: 'critical',
    description: 'Name and complete address of manufacturer/packer',
    regulation: 'Rule 6(1)(c) - PC Rules 2011'
  },
  {
    field: 'Country of Origin',
    icon: MapPin,
    weight: 15,
    severity: 'critical',
    description: 'Country where product is manufactured',
    regulation: 'Rule 6(1)(h) - PC Rules 2011'
  },
  {
    field: 'Date of Manufacture',
    icon: Calendar,
    weight: 10,
    severity: 'warning',
    description: 'Month and year of manufacture or packing',
    regulation: 'Rule 6(1)(f) - PC Rules 2011'
  },
  {
    field: 'Customer Care',
    icon: Phone,
    weight: 5,
    severity: 'info',
    description: 'Consumer care contact details (recommended)',
    regulation: 'Rule 6(1)(g) - PC Rules 2011'
  },
  {
    field: 'FSSAI License',
    icon: BadgeCheck,
    weight: 5,
    severity: 'critical',
    description: 'Required for all food products (13-14 digit number)',
    regulation: 'FSS Act 2006, Section 31'
  },
];

function ComplianceRulesInfo() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="glass neon-border rounded-2xl overflow-hidden">
      <CollapsibleTrigger asChild>
        <button className="w-full p-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <div className="text-left">
              <h3 className="font-medium text-foreground">Legal Metrology Compliance Rules</h3>
              <p className="text-xs text-muted-foreground">PC Rules 2011 - What we check</p>
            </div>
          </div>
          {isOpen ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 space-y-3 border-t border-border/30 pt-4">
          <p className="text-sm text-muted-foreground mb-4">
            Products are scored based on compliance with mandatory declarations under the 
            <span className="text-primary"> Legal Metrology (Packaged Commodities) Rules, 2011</span>
          </p>
          <div className="grid gap-3">
            {COMPLIANCE_RULES.map((rule, i) => (
              <motion.div
                key={rule.field}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-start gap-3 p-3 rounded-lg bg-muted/20"
              >
                <div className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                  rule.severity === 'critical' ? 'bg-destructive/10 text-destructive' :
                  rule.severity === 'warning' ? 'bg-warning/10 text-warning' :
                  'bg-primary/10 text-primary'
                }`}>
                  <rule.icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm text-foreground">{rule.field}</span>
                    <Badge variant="outline" className="text-[9px] font-mono">
                      {rule.weight}% weight
                    </Badge>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                      rule.severity === 'critical' ? 'bg-destructive/20 text-destructive' :
                      rule.severity === 'warning' ? 'bg-warning/20 text-warning' :
                      'bg-muted text-muted-foreground'
                    }`}>
                      {rule.severity}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{rule.description}</p>
                  <p className="text-[10px] font-mono text-primary/70 mt-1">{rule.regulation}</p>
                </div>
              </motion.div>
            ))}
          </div>
          <div className="mt-4 p-3 rounded-lg bg-primary/5 border border-primary/20">
            <h4 className="text-sm font-medium text-foreground flex items-center gap-2 mb-2">
              <Info className="w-4 h-4 text-primary" />
              Score Calculation
            </h4>
            <div className="text-xs text-muted-foreground space-y-1">
              <p><span className="text-success font-mono">80-100%:</span> Compliant - All mandatory fields present</p>
              <p><span className="text-warning font-mono">60-79%:</span> Warning - Some optional/minor fields missing</p>
              <p><span className="text-destructive font-mono">0-59%:</span> Non-Compliant - Critical fields missing</p>
            </div>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// Product field configuration for detailed view
const PRODUCT_FIELDS = [
  { key: 'mrp', label: 'MRP (Maximum Retail Price)', icon: DollarSign, required: true },
  { key: 'price', label: 'Selling Price', icon: DollarSign, required: false },
  { key: 'netQuantity', label: 'Net Quantity/Weight', icon: Package, required: true },
  { key: 'manufacturer', label: 'Manufacturer', icon: Building2, required: true },
  { key: 'countryOfOrigin', label: 'Country of Origin', icon: MapPin, required: true },
  { key: 'dateOfManufacture', label: 'Date of Manufacture', icon: Calendar, required: true },
  { key: 'expiryDate', label: 'Expiry Date', icon: Calendar, required: false },
  { key: 'fssaiLicense', label: 'FSSAI License', icon: BadgeCheck, required: false },
  { key: 'customerCare', label: 'Customer Care', icon: Phone, required: false },
  { key: 'packerDetails', label: 'Packer Details', icon: Building2, required: false },
  { key: 'importerDetails', label: 'Importer Details', icon: Building2, required: false },
];

function ProductDetailCard({ product, index }: { product: any; index: number }) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Check which fields are present
  const presentFields = PRODUCT_FIELDS.filter(f => product[f.key] && product[f.key].trim() !== '');
  const missingRequiredFields = PRODUCT_FIELDS.filter(f => f.required && (!product[f.key] || product[f.key].trim() === ''));

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="glass neon-border-hover rounded-2xl overflow-hidden"
    >
      {/* Header - Always visible */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          <img
            src={product.image || '/placeholder.png'}
            alt={product.name}
            className="w-20 h-20 rounded-xl object-cover shrink-0 border border-border/30"
            onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.png'; }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-sm font-semibold text-foreground truncate">{product.name}</h3>
              <Badge variant="outline" className="text-[10px] font-mono shrink-0">
                {product.platform}
              </Badge>
            </div>
            
            {/* Quick stats */}
            <div className="flex items-center gap-4 text-[11px]">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                <span className="text-muted-foreground">{presentFields.length} fields detected</span>
              </span>
              <span className="flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5 text-destructive" />
                <span className="text-muted-foreground">{missingRequiredFields.length} required missing</span>
              </span>
            </div>

            {/* Violations badges */}
            {(product.violations || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {(product.violations || []).slice(0, 3).map((v: any, j: number) => (
                  <span
                    key={j}
                    className={`inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-md border ${
                      v.severity === 'critical' 
                        ? 'bg-destructive/10 text-destructive border-destructive/20' 
                        : v.severity === 'warning'
                        ? 'bg-warning/10 text-warning border-warning/20'
                        : 'bg-muted/50 text-muted-foreground border-muted'
                    }`}
                  >
                    {v.field || v.description || v}
                  </span>
                ))}
                {(product.violations || []).length > 3 && (
                  <span className="text-[10px] text-muted-foreground">+{(product.violations || []).length - 3} more</span>
                )}
              </div>
            )}
          </div>

          {/* Score and expand */}
          <div className="text-right shrink-0 flex flex-col items-end gap-2">
            <div>
              <div className={`text-3xl font-display font-bold ${
                product.complianceScore >= 80 ? 'text-success' :
                product.complianceScore >= 60 ? 'text-warning' :
                'text-destructive'
              }`}>
                {product.complianceScore}%
              </div>
              <p className="text-[9px] font-mono text-muted-foreground">COMPLIANCE</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-xs h-7"
            >
              {isExpanded ? <ChevronUp className="w-4 h-4 mr-1" /> : <ChevronDown className="w-4 h-4 mr-1" />}
              {isExpanded ? 'Less' : 'Details'}
            </Button>
          </div>
        </div>
      </div>

      {/* Expanded details */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-border/30"
          >
            <div className="p-5 pt-4 space-y-4">
              {/* All extracted fields */}
              <div>
                <h4 className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-3">
                  Extracted Product Details
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {PRODUCT_FIELDS.map((field) => {
                    const value = product[field.key];
                    const hasValue = value && value.trim() !== '';
                    const Icon = field.icon;

                    return (
                      <div
                        key={field.key}
                        className={`flex items-start gap-3 p-3 rounded-lg ${
                          hasValue 
                            ? 'bg-success/5 border border-success/20' 
                            : field.required 
                              ? 'bg-destructive/5 border border-destructive/20'
                              : 'bg-muted/30 border border-border/30'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                          hasValue 
                            ? 'bg-success/10 text-success' 
                            : field.required 
                              ? 'bg-destructive/10 text-destructive'
                              : 'bg-muted text-muted-foreground'
                        }`}>
                          {hasValue ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-foreground">{field.label}</span>
                            {field.required && (
                              <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-primary/20 text-primary">
                                REQUIRED
                              </span>
                            )}
                          </div>
                          {hasValue ? (
                            <p className="text-sm text-foreground mt-1 break-words">{value}</p>
                          ) : (
                            <p className="text-xs text-muted-foreground mt-1 italic">Not detected</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-border/30">
                <div className="text-[10px] text-muted-foreground">
                  Last scanned: {product.scannedAt ? new Date(product.scannedAt).toLocaleString() : 'Unknown'}
                </div>
                {product.platformUrl && product.platformUrl.startsWith('http') && (
                  <a 
                    href={product.platformUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    View on {product.platform}
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function Violations() {
  const [page, setPage] = useState(1);
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const { data: violationsData, isLoading, error } = useViolations(page, 20);

  const violatingProducts = violationsData?.data || [];
  const pagination = violationsData?.pagination;
  
  // Filter by platform
  const filteredProducts = platformFilter === "all" 
    ? violatingProducts 
    : violatingProducts.filter(p => p.platform === platformFilter);

  // Get unique platforms for filter
  const platforms = [...new Set(violatingProducts.map(p => p.platform))];

  const handleExportCsv = async () => {
    try {
      const response = await fetch(`${API_BASE}/products/violations/list?limit=1000`);
      const data = await response.json();
      
      if (data.success && data.data) {
        // Generate CSV
        const headers = ['Name', 'Platform', 'Score', 'Status', 'Violations', 'MRP', 'Net Quantity', 'Manufacturer', 'Country'];
        const rows = data.data.map((p: any) => [
          `"${(p.name || '').replace(/"/g, '""')}"`,
          p.platform,
          p.complianceScore,
          p.status,
          `"${(p.violations || []).map((v: any) => v.field || v).join('; ').replace(/"/g, '""')}"`,
          `"${(p.mrp || '').replace(/"/g, '""')}"`,
          `"${(p.netQuantity || '').replace(/"/g, '""')}"`,
          `"${(p.manufacturer || '').replace(/"/g, '""')}"`,
          `"${(p.countryOfOrigin || '').replace(/"/g, '""')}"`
        ]);
        
        const csv = [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
        
        // Download
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `violations-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <span className="text-[10px] font-mono text-destructive tracking-[0.3em] uppercase">Compliance Issues</span>
            </div>
            <h1 className="text-3xl font-display font-bold text-foreground">Violations</h1>
            <p className="text-muted-foreground mt-1 text-sm">Products flagged for non-compliance with Legal Metrology Rules</p>
          </div>
          <div className="flex items-center gap-3">
            <Select value={platformFilter} onValueChange={setPlatformFilter}>
              <SelectTrigger className="w-[150px] glass border-border/50">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Platform" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Platforms</SelectItem>
                {platforms.map(p => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={handleExportCsv} className="glass border-border/50">
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Compliance Rules Info - Collapsible */}
      <ComplianceRulesInfo />

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : error ? (
        <div className="glass neon-border rounded-2xl p-8 text-center">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
          <p className="text-muted-foreground">Failed to load violations</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="glass neon-border rounded-2xl p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-4" />
          <h3 className="text-lg font-display font-semibold text-foreground mb-2">No Violations Found</h3>
          <p className="text-muted-foreground text-sm">All products are compliant with Legal Metrology Rules!</p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {filteredProducts.map((product: any, i: number) => (
              <ProductDetailCard key={product._id} product={product} index={i} />
            ))}
          </div>

          {/* Pagination */}
          {pagination && pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="glass border-border/50"
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground font-mono">
                Page {page} of {pagination.pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.pages}
                onClick={() => setPage(p => p + 1)}
                className="glass border-border/50"
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
