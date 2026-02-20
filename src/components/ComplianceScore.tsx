import { motion } from "framer-motion";

interface ComplianceScoreProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  animated?: boolean;
}

export function ComplianceScore({ score, size = 64, strokeWidth = 4, animated = true }: ComplianceScoreProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const getColor = () => {
    if (score >= 80) return "hsl(155, 75%, 50%)";
    if (score >= 60) return "hsl(43, 96%, 56%)";
    return "hsl(0, 72%, 55%)";
  };

  const getGlow = () => {
    if (score >= 80) return "drop-shadow(0 0 6px hsl(155 75% 50% / 0.5))";
    if (score >= 60) return "drop-shadow(0 0 6px hsl(43 96% 56% / 0.5))";
    return "drop-shadow(0 0 6px hsl(0 72% 55% / 0.5))";
  };

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" style={{ filter: getGlow() }}>
        {/* Background ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(225, 30%, 15%)"
          strokeWidth={strokeWidth}
        />
        {/* Score ring */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={getColor()}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={animated ? { strokeDashoffset: circumference } : { strokeDashoffset: offset }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: "easeOut", delay: 0.3 }}
        />
      </svg>
      <span className="absolute font-display text-foreground font-bold" style={{ fontSize: size * 0.2 }}>
        {score}
      </span>
    </div>
  );
}
