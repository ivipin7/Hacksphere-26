import { Product } from "@/data/mockProducts";
import { ComplianceScore } from "./ComplianceScore";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";

interface ProductCardProps {
  product: Product;
  index: number;
  onClick: () => void;
}

export function ProductCard({ product, index, onClick }: ProductCardProps) {
  const statusConfig = {
    compliant: { label: "Compliant", className: "bg-success/10 text-success border-success/20", glow: "glow-green" },
    "non-compliant": { label: "Critical", className: "bg-destructive/10 text-destructive border-destructive/20", glow: "glow-red" },
    warning: { label: "Warning", className: "bg-warning/10 text-warning border-warning/20", glow: "glow-yellow" },
  };

  const status = statusConfig[product.status];

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay: index * 0.06, ease: "easeOut" }}
      whileHover={{ y: -6, transition: { duration: 0.25 } }}
      onClick={onClick}
      className="glass neon-border-hover rounded-2xl overflow-hidden cursor-pointer group"
    >
      {/* Image */}
      <div className="relative h-44 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent z-10" />
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-115"
        />
        <div className="absolute top-3 left-3 z-20">
          <Badge variant="outline" className="text-[10px] font-mono font-medium bg-background/60 backdrop-blur-sm border-border/50 text-foreground/80">
            {product.platform}
          </Badge>
        </div>
        <div className="absolute top-3 right-3 z-20">
          <div className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${status.className} ${status.glow}`}>
            {status.label}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 relative">
        <h3 className="text-sm font-semibold text-foreground truncate mb-1 group-hover:text-primary transition-colors">
          {product.name}
        </h3>
        <p className="text-lg font-display font-bold text-foreground mb-4">{product.price}</p>

        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">Score</span>
            {product.violations.length > 0 && (
              <p className="text-[10px] text-destructive mt-0.5">{product.violations.length} violations</p>
            )}
          </div>
          <ComplianceScore score={product.complianceScore} size={52} strokeWidth={3.5} />
        </div>
      </div>
    </motion.div>
  );
}
