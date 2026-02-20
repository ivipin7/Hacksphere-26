import { Product } from "@/data/mockProducts";
import { ComplianceScore } from "./ComplianceScore";
import { motion, AnimatePresence } from "framer-motion";
import { X, AlertCircle, CheckCircle2, Package, MapPin, Factory, Calendar, Info } from "lucide-react";

interface ProductDetailDrawerProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailDrawer({ product, onClose }: ProductDetailDrawerProps) {
  const fields = product
    ? [
        { label: "MRP", value: product.mrp, icon: Package },
        { label: "Net Quantity", value: product.netQuantity, icon: Package },
        { label: "Manufacturer", value: product.manufacturer, icon: Factory },
        { label: "Country of Origin", value: product.countryOfOrigin, icon: MapPin },
        { label: "Date of Manufacture", value: product.dateOfManufacture, icon: Calendar },
      ]
    : [];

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
                  <p className="text-2xl font-display font-bold text-primary mt-2 glow-text">{product.price}</p>
                </div>
                <ComplianceScore score={product.complianceScore} size={90} strokeWidth={5} />
              </div>

              {/* Compliance Fields */}
              <div className="space-y-3">
                <h3 className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-[0.2em]">
                  Extracted Fields
                </h3>
                <div className="space-y-2">
                  {fields.map((field) => {
                    const isMissing =
                      field.value === "Missing" ||
                      field.value === "Not Declared" ||
                      field.value === "Unknown" ||
                      field.value === "Not Listed";
                    return (
                      <motion.div
                        key={field.label}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center justify-between py-3 px-4 rounded-xl glass neon-border group/field"
                      >
                        <div className="flex items-center gap-3">
                          <field.icon className="w-4 h-4 text-muted-foreground group-hover/field:text-primary transition-colors" />
                          <span className="text-sm text-muted-foreground">{field.label}</span>
                        </div>
                        <span
                          className={`text-sm font-medium font-mono ${
                            isMissing ? "text-destructive" : "text-foreground"
                          }`}
                        >
                          {field.value}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Violations */}
              {product.violations.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="text-[10px] font-mono font-semibold text-destructive uppercase tracking-[0.2em]">
                    Violations Detected ({product.violations.length})
                  </h3>
                  <div className="space-y-2">
                    {product.violations.map((v, i) => (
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
