import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useToastStore } from '../../hooks/useToastStore';

export const Toaster: React.FC = () => {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div className="fixed bottom-44 left-1/2 -translate-x-1/2 z-[130] flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-sm">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1c1c20]/95 border border-white/10 shadow-2xl backdrop-blur-md"
          >
            <Check className="w-4 h-4 text-primary flex-shrink-0" />
            <span className="text-xs font-medium text-zinc-100 whitespace-nowrap overflow-hidden text-ellipsis">
              {t.message}
            </span>
            {t.action && (
              <button
                onClick={() => { t.action!.onClick(); useToastStore.getState().dismiss(t.id); }}
                className="ml-1 text-xs font-bold text-primary hover:text-white transition-colors"
              >
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
