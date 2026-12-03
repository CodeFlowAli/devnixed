import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  Quote,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ClientVideoReview } from '../../types';
import { usePlatformStore } from '../../context/PlatformStoreContext';
import { ResilientImage } from '../ui/BrandMark';
import { MotionButton, PREMIUM_EASE, RevealBlock } from '../ui/MotionPrimitives';

interface ClientVideoReviewsProps {
  variant?: 'dark' | 'light' | 'subtle';
  onOpenDemo?: () => void;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
}

export const ClientVideoReviews: React.FC<ClientVideoReviewsProps> = ({
  variant = 'dark',
  onOpenDemo,
  eyebrow = 'Client Video Reviews',
  heading = 'Trusted by School Principals & Education Leaders',
  subheading = 'Hear directly from schools using DevNixEdu to simplify daily admissions, attendance tracking, fee receipts, and multi-campus management.',
}) => {
  const { clientReviews } = usePlatformStore();
  const publishedReviews = useMemo(
    () => clientReviews.filter((r) => r.published !== false),
    [clientReviews]
  );

  const [isPaused, setIsPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);

  const activeReview: ClientVideoReview | null =
    activeIndex !== null ? publishedReviews[activeIndex] ?? null : null;

  // Duplicate list for seamless infinite horizontal scrolling
  const marqueeItems = useMemo(
    () => [...publishedReviews, ...publishedReviews],
    [publishedReviews]
  );

  // Playback progress loop when the video review modal is open
  useEffect(() => {
    if (activeIndex === null || !isPlaying) return;
    const durationMs = (publishedReviews[activeIndex]?.durationSeconds ?? 18) * 1000;
    const tickMs = 100;
    const step = (tickMs / durationMs) * 100;

    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return prev + step;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [activeIndex, isPlaying, publishedReviews]);

  // Close modal with Escape key and navigate with arrow keys
  useEffect(() => {
    if (activeIndex === null || publishedReviews.length === 0) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveIndex(null);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) =>
          prev === null ? 0 : (prev + 1) % publishedReviews.length
        );
        setProgress(0);
        setIsPlaying(true);
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null
            ? 0
            : (prev - 1 + publishedReviews.length) % publishedReviews.length
        );
        setProgress(0);
        setIsPlaying(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, publishedReviews.length]);

  const openVideoReview = (index: number) => {
    if (publishedReviews.length === 0) return;
    setActiveIndex(index);
    setProgress(0);
    setIsPlaying(true);
  };

  const handlePrevVideo = () => {
    if (activeIndex === null || publishedReviews.length === 0) return;
    setActiveIndex((activeIndex - 1 + publishedReviews.length) % publishedReviews.length);
    setProgress(0);
    setIsPlaying(true);
  };

  const handleNextVideo = () => {
    if (activeIndex === null || publishedReviews.length === 0) return;
    setActiveIndex((activeIndex + 1) % publishedReviews.length);
    setProgress(0);
    setIsPlaying(true);
  };

  const activeCaption = useMemo(() => {
    if (!activeReview) return '';
    let current = activeReview.videoCaptions[0]?.text || activeReview.review;
    for (const cap of activeReview.videoCaptions) {
      if (progress >= cap.startPct) {
        current = cap.text;
      }
    }
    return current;
  }, [activeReview, progress]);

  const isDark = variant === 'dark';
  const sectionBgClass =
    variant === 'dark'
      ? 'bg-navy-grid border-b border-white/10 text-white'
      : variant === 'subtle'
      ? 'border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] text-[#12151C] dark:text-white'
      : 'border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] text-[#12151C] dark:text-white';

  const edgeFadeLeft =
    variant === 'dark'
      ? 'from-[#12151C]'
      : variant === 'subtle'
      ? 'from-[#F6F8FC] dark:from-[#151923]'
      : 'from-white dark:from-[#0D1016]';

  return (
    <section className={`relative overflow-hidden py-12 lg:py-16 ${sectionBgClass}`}>
      {/* Header Row */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RevealBlock className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0077F5]">{eyebrow}</p>
            <h2
              className={`mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl ${
                isDark ? 'text-white' : 'text-[#12151C] dark:text-white'
              }`}
            >
              {heading}
            </h2>
            <p
              className={`mt-2.5 text-base leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              {subheading}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDark
                  ? 'border-white/15 bg-white/[0.05] text-slate-200 hover:border-[#0077F5] hover:bg-white/10'
                  : 'border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-[#1A1F2B] text-[#12151C] dark:text-slate-200 hover:border-[#0077F5] hover:text-[#0077F5]'
              }`}
              aria-pressed={isPaused}
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-[#0077F5] fill-current" />
                  <span>Resume Scroll</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#0077F5]" />
                  <span>Pause Scroll</span>
                </>
              )}
            </button>

            <MotionButton
              type="button"
              variant={isDark ? 'primary' : 'navy'}
              onClick={() => openVideoReview(0)}
              className="px-4 py-2.5 text-xs"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Watch Reviews ({publishedReviews.length})</span>
            </MotionButton>
          </div>
        </RevealBlock>
      </div>

      {/* Continuous Horizontal Auto-Scrolling Carousel (3–4 Video Cards Visible at Once) */}
      <div className="relative mt-9">
        {/* Soft horizontal edge masks */}
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-12 bg-gradient-to-r ${edgeFadeLeft} to-transparent md:block lg:w-20`}
          aria-hidden="true"
        />
        <div
          className={`pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-12 bg-gradient-to-l ${edgeFadeLeft} to-transparent md:block lg:w-20`}
          aria-hidden="true"
        />

        <div className="overflow-hidden py-2">
          <div
            className={`review-marquee-track gap-5 px-4 ${
              isPaused || activeIndex !== null ? 'is-paused' : ''
            }`}
          >
            {marqueeItems.map((item, idx) => {
              const realIndex = idx % Math.max(1, publishedReviews.length);
              return (
                <article
                  key={`${item.id}-${idx}`}
                  className={`group flex w-[300px] sm:w-[325px] lg:w-[340px] shrink-0 flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-1 ${
                    isDark
                      ? 'border-white/12 bg-[#1A1F2B] hover:border-[#0077F5]/60 hover:shadow-2xl hover:shadow-black/40'
                      : 'border-[#E2E8F2] dark:border-white/10 bg-white dark:bg-[#1A1F2B] shadow-sm hover:border-[#0077F5]/50 hover:shadow-xl hover:shadow-[#12151C]/10 dark:hover:shadow-black/40'
                  }`}
                >
                  {/* 16:9 Client Video Preview Area */}
                  <button
                    type="button"
                    onClick={() => openVideoReview(realIndex)}
                    className="relative aspect-video w-full overflow-hidden bg-[#12151C] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077F5]"
                    aria-label={`Play video review from ${item.clientName} at ${item.schoolName}`}
                  >
                    <ResilientImage
                      src={item.thumbnail}
                      alt={item.thumbnailAlt}
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      fallbackTitle={item.schoolName}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#12151C]/85 via-[#12151C]/20 to-transparent" />

                    {/* Centered Brand Blue Play Trigger */}
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0077F5] text-white shadow-lg shadow-[#0077F5]/45 transition-transform duration-200 group-hover:scale-110">
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </span>
                    </span>

                    {/* Clean Bottom Bar on Video Frame */}
                    <div className="absolute inset-x-3.5 bottom-2.5 flex items-center justify-between text-[11px] font-semibold text-white/95">
                      <span>Watch Client Video</span>
                      <span className="tabular-nums text-white/90">{item.duration}</span>
                    </div>
                  </button>

                  {/* Review Body: School Name, Location, Quote & Client Details */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3
                            className={`font-display text-base font-bold leading-snug ${
                              isDark ? 'text-white' : 'text-[#12151C] dark:text-white'
                            }`}
                          >
                            {item.schoolName}
                          </h3>
                          <p
                            className={`mt-0.5 flex items-center gap-1.5 text-xs ${
                              isDark ? 'text-slate-400' : 'text-[#64748B] dark:text-slate-400'
                            }`}
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0077F5]" />
                            <span>{item.location}</span>
                          </p>
                        </div>
                        <div
                          className="flex items-center gap-0.5 pt-0.5 text-[#0077F5]"
                          aria-label="5 out of 5 stars"
                        >
                          {Array.from({ length: 5 }).map((_, starIdx) => (
                            <Star key={starIdx} className="h-3 w-3 fill-current" />
                          ))}
                        </div>
                      </div>

                      <p
                        className={`mt-3 text-[13.5px] leading-relaxed ${
                          isDark ? 'text-slate-300' : 'text-[#475569] dark:text-slate-300'
                        }`}
                      >
                        &ldquo;{item.review}&rdquo;
                      </p>
                    </div>

                    <div
                      className={`mt-4 flex items-center justify-between gap-3 border-t pt-3.5 ${
                        isDark ? 'border-white/10' : 'border-slate-100 dark:border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <p
                          className={`truncate text-xs font-bold ${
                            isDark ? 'text-white' : 'text-[#12151C] dark:text-white'
                          }`}
                        >
                          {item.clientName}
                        </p>
                        <p
                          className={`truncate text-[11px] ${
                            isDark ? 'text-slate-400' : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        >
                          {item.clientRole} · {item.studentsMeta}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openVideoReview(realIndex)}
                        className="shrink-0 text-xs font-semibold text-[#0077F5] hover:underline underline-offset-4 cursor-pointer"
                      >
                        Play
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Cinema Video Review Player Modal */}
      <AnimatePresence>
        {activeReview && activeIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActiveIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#12151C]/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`Client video review from ${activeReview.schoolName}`}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: PREMIUM_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-[#12151C] text-white shadow-2xl"
            >
              {/* Modal Top Bar */}
              <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
                    <span className="font-semibold text-[#0077F5]">Verified School Review</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {activeIndex + 1} of {publishedReviews.length}
                    </span>
                  </div>
                  <h3 className="truncate font-display text-lg font-bold text-white">
                    {activeReview.schoolName} — {activeReview.location}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close client video review"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Video Stage */}
              <div className="relative aspect-video w-full overflow-hidden bg-black">
                <motion.div
                  key={activeReview.id}
                  animate={isPlaying ? { scale: [1, 1.06] } : { scale: 1.02 }}
                  transition={{ duration: 16, ease: 'linear' }}
                  className="h-full w-full"
                >
                  <ResilientImage
                    src={activeReview.thumbnail}
                    alt={activeReview.thumbnailAlt}
                    className="h-full w-full object-cover"
                    fallbackTitle={activeReview.schoolName}
                  />
                </motion.div>

                <div className="absolute inset-0 bg-gradient-to-t from-[#12151C] via-[#12151C]/20 to-transparent" />

                {/* Synchronized Spoken Captions Overlay */}
                <div className="absolute inset-x-4 bottom-16 sm:inset-x-8 sm:bottom-20">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeCaption}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                      className="mx-auto max-w-2xl rounded-2xl border border-white/15 bg-[#12151C]/85 px-5 py-3.5 text-center backdrop-blur-md"
                    >
                      <p className="text-sm leading-relaxed text-white sm:text-[15px]">
                        {activeCaption}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Playback Controls Bar */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1016] via-[#0D1016]/90 to-transparent px-5 pt-4 pb-4 sm:px-6">
                  {/* Seek Bar */}
                  <button
                    type="button"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pct = Math.max(
                        0,
                        Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
                      );
                      setProgress(pct);
                    }}
                    className="mb-3 block h-1.5 w-full overflow-hidden rounded-full bg-white/20 cursor-pointer"
                    aria-label="Seek video timeline"
                  >
                    <span
                      className="block h-full rounded-full bg-[#0077F5] transition-[width] duration-100"
                      style={{ width: `${progress}%` }}
                    />
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (progress >= 100) {
                            setProgress(0);
                            setIsPlaying(true);
                          } else {
                            setIsPlaying((prev) => !prev);
                          }
                        }}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0077F5] text-white hover:bg-[#0065D1] transition-colors cursor-pointer"
                        aria-label={isPlaying ? 'Pause video' : 'Play video'}
                      >
                        {isPlaying ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="ml-0.5 h-4 w-4 fill-current" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setProgress(0);
                          setIsPlaying(true);
                        }}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                        aria-label="Replay video"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsMuted((prev) => !prev)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                        aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                      >
                        {isMuted ? (
                          <VolumeX className="h-4 w-4 text-slate-400" />
                        ) : (
                          <Volume2 className="h-4 w-4" />
                        )}
                      </button>

                      <span className="ml-2 text-xs text-slate-300 tabular-nums">
                        {activeReview.duration}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePrevVideo}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>Previous</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleNextVideo}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <span>Next Review</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Client Summary Footer inside Modal */}
              <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 bg-[#171B26] px-6 py-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <Quote className="mt-0.5 h-5 w-5 shrink-0 text-[#0077F5]" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {activeReview.clientName} · {activeReview.clientRole}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {activeReview.schoolName} · {activeReview.location} ·{' '}
                      {activeReview.studentsMeta}
                    </p>
                  </div>
                </div>

                {onOpenDemo && (
                  <MotionButton
                    type="button"
                    variant="primary"
                    onClick={() => {
                      setActiveIndex(null);
                      onOpenDemo();
                    }}
                    className="px-5 py-2.5 text-xs shrink-0"
                  >
                    <span>Request a Free Demo</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </MotionButton>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
