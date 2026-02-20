import { motion } from "framer-motion";
import { mockProducts } from "@/data/mockProducts";
import { AlertCircle, ExternalLink } from "lucide-react";

const violatingProducts = mockProducts.filter((p) => p.violations.length > 0);

export default function Violations() {
  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-display font-bold text-foreground">Violations</h1>
        <p className="text-muted-foreground mt-1 text-sm">Products flagged for non-compliance</p>
      </motion.div>

      <div className="space-y-4">
        {violatingProducts.map((product, i) => (
          <motion.div
            key={product.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="glass neon-border-hover rounded-2xl p-5"
          >
            <div className="flex items-start gap-4">
              <img
                src={product.image}
                alt={product.name}
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-border/30"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-foreground truncate">{product.name}</h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-secondary border border-border/50 text-muted-foreground shrink-0">
                    {product.platform}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {product.violations.map((v, j) => (
                    <span
                      key={j}
                      className="inline-flex items-center gap-1 text-[11px] py-1 px-2.5 rounded-lg bg-destructive/8 text-destructive/90 border border-destructive/15"
                    >
                      <AlertCircle className="w-3 h-3" />
                      {v}
                    </span>
                  ))}
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-2xl font-display font-bold text-foreground">{product.complianceScore}</span>
                <p className="text-[9px] font-mono text-muted-foreground mt-1">SCORE</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
