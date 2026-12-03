import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { ThemeMode } from '../../hooks/useTheme';
import { NavigateOptions, PageId } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { BrandMark } from '../ui/BrandMark';
import { MotionButton, PREMIUM_EASE } from '../ui/MotionPrimitives';

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenDemo: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  onOpenDemo,
  theme,
  onToggleTheme,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  const navLinks: { label: string; page: PageId; options?: NavigateOptions }[] = [
    { label: 'Home', page: 'home' },
    { label: 'About Us', page: 'about' },
    { label: 'Features', page: 'features' },
    { label: 'Pricing', page: 'pricing' },
    { label: 'Blog', page: 'blog' },
    { label: 'Contact Us', page: 'contact' },
  ];

  const handleLinkClick = (page: PageId, options?: NavigateOptions) => {
    setMobileOpen(false);
    onNavigate(page, options);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E5EAF2] bg-white/95 text-[#12151C] backdrop-blur-md transition-colors duration-200 dark:border-white/10 dark:bg-[#12151C]/95 dark:text-white">
      <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleLinkClick('home')}
          className="flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077F5] rounded-lg cursor-pointer"
          aria-label="DevNixEdu Home"
        >
          <BrandMark variant="dark" />
        </motion.button>

        {/* Zone 2: Primary Navigation Links with Gliding Active Indicator */}
        <nav className="hidden lg:flex items-center gap-8" aria-label="Main navigation">
          {navLinks.map((item) => {
            const isActive = activePage === item.page;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLinkClick(item.page, item.options)}
                className={`relative py-2 text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#12151C] dark:text-white'
                    : 'text-[#475569] hover:text-[#12151C] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-x-0 -bottom-[18px] h-[2.5px] rounded-full bg-[#0077F5]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Header Actions */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            onClick={onToggleTheme}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8E0EC] bg-[#F6F8FC] text-[#12151C] hover:border-[#0077F5] hover:bg-[#0077F5]/10 hover:text-[#0077F5] dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:border-[#0077F5] dark:hover:bg-white/10 dark:hover:text-white transition-colors cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            <AnimatePresence mode="wait" initial={false}>
              {theme === 'dark' ? (
                <motion.span
                  key="sun"
                  initial={{ rotate: -90, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 90, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18 }}
                  className="inline-flex"
                >
                  <Sun className="h-4.5 w-4.5 text-amber-300" />
                </motion.span>
              ) : (
                <motion.span
                  key="moon"
                  initial={{ rotate: 90, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: -90, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18 }}
                  className="inline-flex"
                >
                  <Moon className="h-4.5 w-4.5 text-[#12151C]" />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
          <MotionButton
            type="button"
            variant="outline"
            onClick={() => handleLinkClick(isAuthenticated ? 'dashboard' : 'login')}
            className="px-4.5 py-2.5 text-sm"
          >
            {isAuthenticated ? 'Dashboard' : 'Login'}
          </MotionButton>
          <MotionButton
            type="button"
            variant="primary"
            onClick={onOpenDemo}
            className="group px-5 py-2.5 text-sm"
          >
            <span>Request a Demo</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </MotionButton>
        </div>

        {/* Mobile Actions: Theme Toggle + Menu Trigger */}
        <div className="flex items-center gap-2 lg:hidden">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onToggleTheme}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8E0EC] bg-[#F6F8FC] text-[#12151C] hover:border-[#0077F5] dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <Sun className="h-4.5 w-4.5 text-amber-300" />
            ) : (
              <Moon className="h-4.5 w-4.5 text-[#12151C]" />
            )}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8E0EC] text-[#12151C] hover:bg-[#F6F8FC] dark:border-white/15 dark:text-white dark:hover:bg-white/10 cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </motion.button>
        </div>
      </div>

      {/* Animated Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: PREMIUM_EASE }}
            className="overflow-hidden border-t border-[#E5EAF2] bg-white dark:border-white/10 dark:bg-[#12151C] lg:hidden"
          >
            <div className="mx-auto max-w-7xl space-y-1.5 px-4 py-5 sm:px-6">
              {navLinks.map((item) => {
                const isActive = activePage === item.page;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleLinkClick(item.page, item.options)}
                    className={`block w-full rounded-xl px-4 py-3 text-left text-[15px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0077F5] text-white'
                        : 'text-[#334155] hover:bg-[#F6F8FC] hover:text-[#12151C] dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <div className="mt-4 flex flex-col gap-3 border-t border-[#E5EAF2] dark:border-white/10 pt-5">
                <button
                  type="button"
                  onClick={() => handleLinkClick(isAuthenticated ? 'dashboard' : 'login')}
                  className="w-full rounded-xl border border-[#D8E0EC] px-4 py-3 text-center text-sm font-semibold text-[#12151C] hover:bg-[#F6F8FC] dark:border-white/20 dark:text-white dark:hover:bg-white/5 cursor-pointer"
                >
                  {isAuthenticated ? 'Dashboard' : 'Login'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenDemo();
                  }}
                  className="w-full rounded-xl bg-[#0077F5] px-4 py-3 text-center text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                >
                  Request a Demo
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
