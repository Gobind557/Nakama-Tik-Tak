import type { PropsWithChildren } from "react";
import { motion } from "framer-motion";
import { cx } from "@shared/utils/cx";

interface GlassPanelProps extends PropsWithChildren {
  className?: string;
}

export function GlassPanel({ children, className }: GlassPanelProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={cx(
        "rounded-[28px] border border-white/10 bg-white/6 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.35)] backdrop-blur-2xl",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

