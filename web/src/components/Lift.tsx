import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

// Card hover lift; skipped entirely when the user prefers reduced motion.
export function Lift({ children, className }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      whileHover={reduceMotion ? undefined : { y: -2 }}
      transition={{ duration: 0.15, ease: [0.4, 0, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}
