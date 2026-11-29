"use client";

import { useEffect, useState } from "react";
import { motion, animate } from "framer-motion";
import { formatBounty } from "@/lib/ranking";

interface AnimatedCounterProps {
  cents: number;
  className?: string;
}

export function AnimatedCounter({ cents, className }: AnimatedCounterProps) {
  const [displayCents, setDisplayCents] = useState(cents);

  useEffect(() => {
    const controls = animate(displayCents, cents, {
      duration: 0.6,
      ease: "easeOut",
      onUpdate: (latest) => setDisplayCents(Math.round(latest)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cents]);

  return (
    <motion.span
      key={cents}
      initial={{ scale: 0.96, opacity: 0.85 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.25 }}
      className={className}
    >
      {formatBounty(displayCents)}
    </motion.span>
  );
}
