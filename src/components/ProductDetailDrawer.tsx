import { Product } from "@/data/mockProducts";
import { ComplianceScore } from "./ComplianceScore";
import { motion, AnimatePresence } from "framer-motion";
import { X, AlertCircle, CheckCircle2, Package, MapPin, Factory, Calendar, Info, Tag, Scale, Building2, Phone, FileText, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ProductDetailDrawerProps {
  product: Product | null;
  onClose: () => void;
}

// All compliance fields configuration
// Fields marked required: true are mandatory per Legal Metrology PC Rules 2011
// Fields marked requiredForFood: true are mandatory per FSSAI regulations
const PRODUCT_FIELDS = [
  { key: 'mrp', label: 'MRP', icon: Tag, required: true, requiredForFood: true },
  { key: 'price', label: 'Selling Price', icon: Tag, required: false, requiredForFood: false },
  { key: 'netQuantity', label: 'Net Quantity', icon: Scale, required: true, requiredForFood: true },
  { key: 'manufacturer', label: 'Manufacturer', icon: Factory, required: true, requiredForFood: true },
  { key: 'countryOfOrigin', label: 'Country of Origin', icon: MapPin, required: true, requiredForFood: true },
  { key: 'dateOfManufacture', label: 'Date of Manufacture', icon: Calendar, required: true, requiredForFood: true },
  { key: 'expiryDate', label: 'Expiry Date', icon: Calendar, required: false, requiredForFood: true }, // Required for food per FSSAI
  { key: 'fssaiLicense', label: 'FSSAI License', icon: FileText, required: false, requiredForFood: true }, // Required for food per FSSAI
  { key: 'customerCare', label: 'Customer Care', icon: Phone, required: false, requiredForFood: false },
  { key: 'packerDetails', label: 'Packer Details', icon: Building2, required: false, requiredForFood: false },
  { key: 'importerDetails', label: 'Importer Details', icon: Building2, required: false, requiredForFood: false },
] as const;

// Food product detection keywords
const FOOD_KEYWORDS = [
  'biscuit', 'cookie', 'chocolate', 'snack', 'chips', 'juice', 'milk', 'bread', 
  'butter', 'cheese', 'yogurt', 'ice cream', 'coffee', 'tea', 'sugar', 'salt',
  'oil', 'ghee', 'masala', 'spice', 'dal', 'rice', 'flour', 'atta', 'noodle',
  'pasta', 'sauce', 'ketchup', 'pickle', 'jam', 'honey', 'cereal', 'oats',
  'protein', 'drink', 'beverage', 'water', 'soda', 'cola', 'candy', 'sweet',
  'cake', 'pastry', 'fruit', 'vegetable', 'meat', 'chicken', 'fish', 'egg',
  'nestle', 'britannia', 'parle', 'amul', 'haldiram', 'maggi', 'kitkat', 'oreo'
];

function isFoodProduct(productName: string): boolean {
  const nameLower = productName?.toLowerCase() || '';
  return FOOD_KEYWORDS.some(keyword => nameLower.includes(keyword));
}

export function ProductDetailDrawer({ product, onClose }: ProductDetailDrawerProps) {
  const getFieldValue = (key: string): string => {
    if (!product) return '';
    return (product as any)[key] || '';
  };

  const isFieldMissing = (value: string): boolean => {
    const missingValues = ['', 'Missing', 'Not Declared', 'Unknown', 'Not Listed', 'N/A', '-'];
    return missingValues.includes(value?.trim() || '');
  };

  // Determine if product is food item for FSSAI requirements
  const isFood = product ? isFoodProduct(product.name) : false;

  // Check if field is required for this product
  const isFieldRequired = (field: typeof PRODUCT_FIELDS[number]): boolean => {
    if (field.required) return true;
    if (isFood && field.requiredForFood) return true;
    return false;
  };

  // Calculate actual violations based on missing required fields
  const calculateViolations = (): string[] => {
    if (!product) return [];
    const violations: string[] = [];
    
    PRODUCT_FIELDS.forEach(field => {
      const value = getFieldValue(field.key);
      const missing = isFieldMissing(value);
      const required = isFieldRequired(field);
      
      if (missing && required) {
        violations.push(`${field.label} not displayed`);
      }
    });
    
    return violations;
  };

  // Use calculated violations for accurate count
  const actualViolations = product ? calculateViolations() : [];

  return (
    <AnimatePresence>
      {product && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-background/60 backdrop-blur-md z-50"
          />

          {/* Panel */}
          <motion.div
            initial={{ x: "100%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-lg glass-strong border-l border-primary/10 z-50 overflow-y-auto"
          >
            {/* Close */}
            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="absolute top-4 right-4 p-2 rounded-xl neon-border bg-secondary/50 z-10"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </motion.button>

            {/* Image */}
            <div className="relative h-72 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent z-10" />
              <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
              {/* Scan line effect */}
              <div className="absolute inset-0 scan-line z-20 pointer-events-none" />
            </div>

            <div className="p-6 space-y-6 relative -mt-10 z-20">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-mono text-primary tracking-widest uppercase mb-1">
                    Product Analysis
                  </p>
                  <h2 className="text-xl font-display font-bold text-foreground leading-tight">{product.name}</h2>
                  <div className="flex items-center gap-2 mt-2">
                    <p className="text-2xl font-display font-bold text-primary glow-text">{product.price}</p>
                    {product.platformUrl && (
                      <a
                        href={product.platformUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View on {product.platform}
                      </a>
                    )}
                  </div>
                </div>
                <ComplianceScore score={product.complianceScore} size={90} strokeWidth={5} />
              </div>

              {/* All Compliance Fields */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-[0.2em]">
                    Extracted Fields ({PRODUCT_FIELDS.length})
                  </h3>
                  {isFood && (
                    <Badge variant="outline" className="text-[9px] px-2 py-0.5 border-orange-500/30 text-orange-400">
                      Food Product - FSSAI Rules Apply
                    </Badge>
                  )}
                </div>
                <div className="space-y-2">
                  {PRODUCT_FIELDS.map((field, index) => {
                    const value = getFieldValue(field.key);
                    const isMissing = isFieldMissing(value);
                    const fieldRequired = isFieldRequired(field);
                    const Icon = field.icon;
                    
                    return (
                      <motion.div
                        key={field.key}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03 }}
                        className={`flex items-center justify-between py-3 px-4 rounded-xl glass neon-border group/field ${
                          isMissing && fieldRequired ? 'border-destructive/30 bg-destructive/5' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={`w-4 h-4 ${
                            isMissing 
                              ? (fieldRequired ? 'text-destructive' : 'text-muted-foreground/50') 
                              : 'text-success'
                          } group-hover/field:scale-110 transition-transform`} />
                          <span className="text-sm text-muted-foreground">{field.label}</span>
                          {fieldRequired && (
                            <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-primary/30 text-primary/70">
                              REQUIRED
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {!isMissing ? (
                            <>
                              <span className="text-sm font-medium font-mono text-foreground max-w-[180px] truncate" title={value}>
                                {value}
                              </span>
                              <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
                            </>
                          ) : (
                            <>
                              <span className={`text-sm font-medium font-mono ${
                                fieldRequired ? 'text-destructive' : 'text-muted-foreground/50'
                              }`}>
                                {fieldRequired ? 'Missing' : 'Not Provided'}
                              </span>
                              {fieldRequired && <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0" />}
                            </>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Violations - Use calculated violations for accurate count */}
              {actualViolations.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="text-[10px] font-mono font-semibold text-destructive uppercase tracking-[0.2em]">
                    Violations Detected ({actualViolations.length})
                  </h3>
                  <div className="space-y-2">
                    {actualViolations.map((v, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.08 * i }}
                        className="flex items-start gap-3 py-3 px-4 rounded-xl bg-destructive/5 border border-destructive/15 group/viol"
                      >
                        <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                        <span className="text-sm text-foreground/90">{v}</span>
                        <div className="ml-auto shrink-0">
                          <Info className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover/viol:opacity-100 transition-opacity cursor-help" />
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-3 py-4 px-5 rounded-xl bg-success/5 border border-success/15 glow-green"
                >
                  <CheckCircle2 className="w-5 h-5 text-success" />
                  <span className="text-sm font-medium text-success">All compliance checks passed</span>
                </motion.div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
