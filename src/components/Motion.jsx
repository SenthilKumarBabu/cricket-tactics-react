import { motion, AnimatePresence } from 'framer-motion';
import { useMemo } from 'react';

// ============================================================
// ANIMATION VARIANTS
// ============================================================

export const pageTransition = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
  exit: { opacity: 0, y: -20, transition: { duration: 0.2 } },
};

export const modalOverlay = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

export const modalContent = {
  initial: { opacity: 0, scale: 0.9, y: 30 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] } },
  exit: { opacity: 0, scale: 0.95, y: 20, transition: { duration: 0.2 } },
};

export const resultReveal = {
  initial: { scale: 0, opacity: 0, rotateZ: -10 },
  animate: {
    scale: 1,
    opacity: 1,
    rotateZ: 0,
    transition: { type: 'spring', stiffness: 200, damping: 12, delay: 0.1 },
  },
};

export const staggerContainer = {
  animate: { transition: { staggerChildren: 0.06 } },
};

export const staggerItem = {
  initial: { opacity: 0, scale: 0.8 },
  animate: { opacity: 1, scale: 1 },
};

export const victoryEntrance = {
  initial: { scale: 0, rotateZ: -30 },
  animate: {
    scale: 1,
    rotateZ: 0,
    transition: { type: 'spring', stiffness: 150, damping: 10, delay: 0.2 },
  },
};

// ============================================================
// WRAPPER COMPONENTS
// ============================================================

export const MotionPage = ({ children, className, ...props }) => (
  <motion.div
    variants={pageTransition}
    initial="initial"
    animate="animate"
    exit="exit"
    className={className}
    {...props}
  >
    {children}
  </motion.div>
);

export const MotionModal = ({ children, onClose, className }) => (
  <motion.div
    variants={modalOverlay}
    initial="initial"
    animate="animate"
    exit="exit"
    className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
    onClick={(e) => e.target === e.currentTarget && onClose?.()}
  >
    <motion.div
      variants={modalContent}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </motion.div>
  </motion.div>
);

// ============================================================
// CONFETTI PARTICLES (used by ConfettiEffect)
// ============================================================
const COLORS = ['bg-yellow-400', 'bg-green-400', 'bg-pink-400', 'bg-blue-400', 'bg-red-400'];

export const useConfettiParticles = (count = 15) =>
  useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        color: COLORS[i % COLORS.length],
        size: Math.random() * 8 + 4,
        delay: Math.random() * 0.5,
        dx: (Math.random() - 0.5) * 60,
        dy: -(50 + Math.random() * 100),
      })),
    [count],
  );

// Re-export for convenience
export { motion, AnimatePresence };
