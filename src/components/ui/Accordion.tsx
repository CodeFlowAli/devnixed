import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { FAQItem } from '../../types';
import { PREMIUM_EASE } from './MotionPrimitives';

interface AccordionProps {
  items: FAQItem[];
  defaultOpenIndex?: number | null;
}

export const Accordion: React.FC<AccordionProps> = ({ items, defaultOpenIndex = 0 }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);

  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <motion.div
            key={item.question}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.35, delay: Math.min(idx * 0.03, 0.25), ease: PREMIUM_EASE }}
            className={`overflow-hidden rounded-2xl border transition-all duration-200 ${
              isOpen
                ? 'border-[#0077F5]/45 bg-white shadow-[0_14px_34px_-14px_rgba(0,119,245,0.2)] dark:border-[#0077F5]/60 dark:bg-[#1A1F2B] dark:shadow-[0_14px_34px_-14px_rgba(0,119,245,0.3)]'
                : 'border-[#E2E8F2] bg-white hover:border-[#0077F5]/30 dark:border-white/10 dark:bg-[#161B26] dark:hover:border-[#0077F5]/45'
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077F5] rounded-2xl cursor-pointer"
            >
              <span className="font-display text-[17px] font-semibold text-[#12151C] dark:text-white leading-snug">
                {item.question}
              </span>
              <motion.span
                animate={{
                  rotate: isOpen ? 180 : 0,
                }}
                transition={{ duration: 0.22, ease: PREMIUM_EASE }}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                  isOpen
                    ? 'bg-[#0077F5] text-white'
                    : 'bg-[#F6F8FC] text-[#12151C] dark:bg-white/10 dark:text-slate-200'
                }`}
              >
                <ChevronDown className="h-4 w-4" />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.26, ease: PREMIUM_EASE }}
                  className="overflow-hidden"
                >
                  <div className="px-6 pb-6 pt-0 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                    <div className="border-t border-slate-100 dark:border-white/10 pt-4">{item.answer}</div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
};
