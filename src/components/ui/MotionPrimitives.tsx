import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, LucideIcon } from 'lucide-react';

export const PREMIUM_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface InteractiveIconBadgeProps {
  icon: LucideIcon;
  alternateIcon?: LucideIcon;
  variant?: 'light' | 'dark' | 'navy' | 'solid';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

/**
 * Executive icon container that smoothly flips in 3D on click and swaps
 * between its primary icon and a complementary secondary icon.
 */
export const InteractiveIconBadge: React.FC<InteractiveIconBadgeProps> = ({
  icon: PrimaryIcon,
  alternateIcon: AltIcon = CheckCircle2,
  variant = 'light',
  size = 'md',
  className = '',
  label = 'Toggle icon preview',
}) => {
  const [flipped, setFlipped] = useState(false);

  const sizeClasses = {
    sm: 'h-10 w-10 rounded-xl',
    md: 'h-12 w-12 rounded-xl',
    lg: 'h-14 w-14 rounded-2xl',
  }[size];

  const iconSizeClasses = {
    sm: 'h-4.5 w-4.5',
    md: 'h-5.5 w-5.5',
    lg: 'h-6 w-6',
  }[size];

  const baseStyles = {
    light: flipped
      ? 'bg-[#0077F5] text-white shadow-md shadow-[#0077F5]/30'
      : 'bg-[#0077F5]/10 text-[#0077F5] dark:bg-[#0077F5]/18 dark:text-[#60A5FA] dark:border dark:border-[#0077F5]/25 group-hover:bg-[#0077F5] group-hover:text-white group-hover:border-[#0077F5] group-hover:shadow-md group-hover:shadow-[#0077F5]/25',
    dark: flipped
      ? 'bg-[#0077F5] text-white shadow-md shadow-[#0077F5]/35'
      : 'bg-[#0077F5]/15 text-[#0077F5] border border-[#0077F5]/25 group-hover:bg-[#0077F5] group-hover:text-white group-hover:border-[#0077F5]',
    navy: flipped
      ? 'bg-[#0077F5] text-white shadow-md shadow-[#0077F5]/30'
      : 'bg-[#12151C] text-white dark:bg-[#0077F5]/20 dark:text-[#60A5FA] dark:border dark:border-[#0077F5]/30 group-hover:bg-[#0077F5] group-hover:text-white',
    solid: flipped
      ? 'bg-[#12151C] text-white dark:bg-white dark:text-[#12151C] shadow-md'
      : 'bg-[#0077F5] text-white shadow-lg shadow-[#0077F5]/25',
  }[variant];

  const ActiveIcon = flipped ? AltIcon : PrimaryIcon;

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setFlipped((prev) => !prev);
      }}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      animate={{ rotateY: flipped ? 180 : 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      style={{ transformStyle: 'preserve-3d' }}
      title="Click to flip icon"
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077F5] ${sizeClasses} ${baseStyles} ${className}`}
    >
      <motion.span
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.25 }}
        className="inline-flex items-center justify-center"
      >
        <ActiveIcon className={iconSizeClasses} strokeWidth={2.1} />
      </motion.span>
    </motion.button>
  );
};

interface PremiumCardProps {
  children: React.ReactNode;
  variant?: 'light' | 'dark' | 'subtle';
  delay?: number;
  className?: string;
  id?: string;
}

/**
 * Refined commercial SaaS card with smooth viewport reveal, subtle top accent beam on hover,
 * and crisp single-elevation lift.
 */
export const PremiumCard: React.FC<PremiumCardProps> = ({
  children,
  variant = 'light',
  delay = 0,
  className = '',
  id,
}) => {
  const surfaceClass = {
    light:
      'bg-white border border-[#E2E8F2] shadow-[0_2px_10px_-3px_rgba(18,21,28,0.05)] hover:border-[#0077F5]/40 hover:shadow-[0_20px_44px_-16px_rgba(18,21,28,0.12)] dark:bg-[#1A1F2B] dark:border-white/10 dark:shadow-[0_8px_24px_-10px_rgba(0,0,0,0.4)] dark:hover:border-[#0077F5]/55 dark:hover:bg-[#1E2433]',
    subtle:
      'bg-[#F7F9FD] border border-[#E2E8F2] hover:bg-white hover:border-[#0077F5]/40 hover:shadow-[0_18px_38px_-16px_rgba(18,21,28,0.10)] dark:bg-[#161B26] dark:border-white/10 dark:hover:bg-[#1A1F2B] dark:hover:border-[#0077F5]/55',
    dark:
      'bg-[#191E2A] border border-white/10 shadow-[0_8px_24px_-10px_rgba(0,0,0,0.35)] hover:border-[#0077F5]/50 hover:bg-[#1E2433]',
  }[variant];

  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: PREMIUM_EASE }}
      whileHover={{ y: -4, transition: { duration: 0.22, ease: PREMIUM_EASE } }}
      className={`group relative overflow-hidden rounded-2xl transition-colors duration-200 ${surfaceClass} ${className}`}
    >
      {/* Crisp animated top accent bar on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] origin-left scale-x-0 bg-[#0077F5] transition-transform duration-300 ease-out group-hover:scale-x-100"
      />
      {children}
    </motion.div>
  );
};

interface RevealBlockProps {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export const RevealBlock: React.FC<RevealBlockProps> = ({
  children,
  delay = 0,
  y = 18,
  className = '',
}) => (
  <motion.div
    initial={{ opacity: 0, y }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.48, delay, ease: PREMIUM_EASE }}
    className={className}
  >
    {children}
  </motion.div>
);

interface MotionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'navy' | 'outline' | 'outline-dark';
  children: React.ReactNode;
}

export const MotionButton: React.FC<MotionButtonProps> = ({
  variant = 'primary',
  className = '',
  children,
  ...rest
}) => {
  const styles = {
    primary:
      'bg-[#0077F5] text-white shadow-lg shadow-[#0077F5]/25 hover:bg-[#0065D1] hover:shadow-xl hover:shadow-[#0077F5]/30',
    navy:
      'bg-[#12151C] text-white shadow-md shadow-[#12151C]/15 hover:bg-[#1E2433] dark:bg-white dark:text-[#12151C] dark:hover:bg-slate-200',
    outline:
      'border border-[#D5DFEC] bg-white text-[#12151C] hover:border-[#12151C] hover:bg-[#F7F9FD] dark:border-white/20 dark:bg-white/5 dark:text-white dark:hover:border-white/40 dark:hover:bg-white/10',
    'outline-dark':
      'border border-white/20 bg-white/5 text-white hover:border-white/40 hover:bg-white/10',
  }[variant];

  return (
    <motion.button
      whileHover={{ y: -1.5 }}
      whileTap={{ scale: 0.975 }}
      transition={{ duration: 0.16, ease: PREMIUM_EASE }}
      className={`btn-sheen relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${styles} ${className}`}
      {...(rest as any)}
    >
      {children}
    </motion.button>
  );
};
