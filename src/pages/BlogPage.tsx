import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  Layers,
  LayoutDashboard,
  LucideIcon,
  Receipt,
  SlidersHorizontal,
} from 'lucide-react';
import { BLOG_CATEGORIES, BlogCategoryFilter } from '../data/blogPosts';
import { usePlatformStore } from '../context/PlatformStoreContext';
import { BlogPost, NavigateOptions, PageId } from '../types';
import { DevNixProLink, ResilientImage } from '../components/ui/BrandMark';
import {
  InteractiveIconBadge,
  MotionButton,
  PREMIUM_EASE,
  PremiumCard,
  RevealBlock,
} from '../components/ui/MotionPrimitives';

interface BlogPageProps {
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenDemo: () => void;
  initialSlug?: string | null;
  resetTick?: number;
  onClearInitialSlug?: () => void;
}

const CATEGORY_ICON_MAP: Record<BlogPost['category'], { primary: LucideIcon; alt: LucideIcon }> = {
  'School Administration': { primary: LayoutDashboard, alt: SlidersHorizontal },
  'Fee Management': { primary: CreditCard, alt: Receipt },
  'Attendance & Academics': { primary: CalendarCheck, alt: Clock },
  'Multi-School SaaS': { primary: Building2, alt: Globe },
};

export const BlogPage: React.FC<BlogPageProps> = ({
  onNavigate,
  onOpenDemo,
  initialSlug,
  resetTick = 0,
  onClearInitialSlug,
}) => {
  const { blogPosts } = usePlatformStore();
  const publishedPosts = blogPosts.filter((p) => (p.status ?? 'Published') === 'Published');

  const [selectedCategory, setSelectedCategory] = useState<BlogCategoryFilter>('All Articles');
  const [activePost, setActivePost] = useState<BlogPost | null>(() =>
    initialSlug ? publishedPosts.find((p) => p.slug === initialSlug) || null : null
  );

  useEffect(() => {
    if (initialSlug) {
      const matched = publishedPosts.find((p) => p.slug === initialSlug) || null;
      setActivePost(matched);
    } else {
      setActivePost(null);
    }
  }, [initialSlug, resetTick]);

  const filteredPosts =
    selectedCategory === 'All Articles'
      ? publishedPosts
      : publishedPosts.filter((post) => post.category === selectedCategory);

  const handleOpenPost = (post: BlogPost) => {
    setActivePost(post);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToIndex = () => {
    setActivePost(null);
    onClearInitialSlug?.();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const relatedPosts = activePost
    ? publishedPosts.filter((p) => p.id !== activePost.id).slice(0, 3)
    : [];

  return (
    <div className="bg-white text-[#12151C] dark:bg-[#0D1016] dark:text-white transition-colors duration-200">
      <AnimatePresence mode="wait">
        {activePost ? (
          <motion.article
            key={activePost.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: PREMIUM_EASE }}
          >
            {/* Adaptive Architectural Article Header */}
            <header className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 pt-6 pb-8 text-[#12151C] dark:text-white lg:pt-8 lg:pb-10">
              <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
                <button
                  type="button"
                  onClick={handleBackToIndex}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#475569] dark:text-slate-300 hover:text-[#12151C] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 text-[#0077F5]" />
                  <span>Back to All Articles</span>
                </button>

                <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#64748B] dark:text-slate-300">
                  <span className="font-semibold text-[#0077F5]">{activePost.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePost.publishedDate}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePost.readTime}</span>
                </div>

                <h1 className="mt-3 max-w-4xl font-display text-3xl font-bold leading-[1.12] tracking-tight text-[#12151C] dark:text-white sm:text-4xl lg:text-[44px] text-balance">
                  {activePost.title}
                </h1>

                <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#475569] dark:text-slate-300 sm:text-lg">
                  {activePost.subtitle}
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5EAF2] dark:border-white/10 pt-5 text-sm">
                  <div>
                    <p className="font-semibold text-[#12151C] dark:text-white">
                      <DevNixProLink className="font-semibold text-[#12151C] dark:text-white hover:text-[#0077F5] underline-offset-4 hover:underline transition-colors">
                        {activePost.author}
                      </DevNixProLink>
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">{activePost.authorRole}</p>
                  </div>
                  <span className="font-display text-xs font-bold tracking-wider text-[#64748B] dark:text-slate-400 tabular-nums">
                    ARTICLE {activePost.number} / {String(publishedPosts.length).padStart(2, '0')}
                  </span>
                </div>
              </div>
            </header>

            {/* Article Cover & Two-Column Editorial Reading Layout */}
            <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-10 lg:py-14">
              <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
                <div className="overflow-hidden rounded-3xl border border-[#E2E8F2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#1A1F2B] shadow-lg shadow-[#12151C]/5 dark:shadow-black/30">
                  <ResilientImage
                    src={activePost.coverImage}
                    alt={activePost.coverAlt}
                    className="h-[260px] sm:h-[380px] lg:h-[430px] w-full object-cover"
                    fallbackTitle={activePost.title}
                  />
                </div>

                <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
                  {/* Primary Article Body */}
                  <div className="space-y-9 lg:col-span-8">
                    {activePost.sections.map((section) => (
                      <div key={section.heading} className="space-y-4">
                        <h2 className="font-display text-2xl font-bold tracking-tight text-[#12151C] dark:text-white">
                          {section.heading}
                        </h2>
                        {section.paragraphs.map((para) => (
                          <p
                            key={para}
                            className="text-[16px] leading-[1.75] text-[#334155] dark:text-slate-300"
                          >
                            {para}
                          </p>
                        ))}
                        {section.bullets && (
                          <ul className="mt-4 space-y-2.5 rounded-2xl border border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] p-6">
                            {section.bullets.map((bullet) => (
                              <li
                                key={bullet}
                                className="flex items-start gap-3 text-[15px] leading-relaxed text-[#12151C] dark:text-slate-200"
                              >
                                <Check className="mt-1 h-4 w-4 shrink-0 text-[#0077F5]" />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Sticky Key Takeaways & Product Action Rail */}
                  <aside className="space-y-6 lg:col-span-4">
                    <div className="lg:sticky lg:top-24 space-y-6">
                      <PremiumCard variant="subtle" className="p-6">
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="font-display text-base font-bold text-[#12151C] dark:text-white">
                            Key Takeaways
                          </h3>
                          <InteractiveIconBadge
                            icon={BookOpen}
                            alternateIcon={CheckCircle2}
                            variant="light"
                            size="sm"
                            label="Flip icon for Key Takeaways"
                          />
                        </div>
                        <ul className="mt-4 space-y-3 border-t border-[#E5EAF2] dark:border-white/10 pt-4">
                          {activePost.keyTakeaways.map((point) => (
                            <li
                              key={point}
                              className="flex items-start gap-2.5 text-sm leading-relaxed text-[#475569] dark:text-slate-300"
                            >
                              <Check className="mt-1 h-4 w-4 shrink-0 text-[#0077F5]" />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </PremiumCard>

                      <PremiumCard variant="dark" className="!bg-[#12151C] p-6 text-white">
                        <p className="text-xs font-semibold text-[#0077F5]">DevNixEdu Platform</p>
                        <h3 className="mt-2 font-display text-lg font-bold text-white">
                          See These Workflows Live
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-300">
                          Explore how DevNixEdu brings students, teachers, attendance, fees, and
                          examinations into one centralized school platform.
                        </p>
                        <div className="mt-5 flex flex-col gap-2.5">
                          <MotionButton
                            type="button"
                            variant="primary"
                            onClick={onOpenDemo}
                            className="w-full px-4 py-2.5 text-sm"
                          >
                            Request a Free Demo
                            <ArrowRight className="h-4 w-4" />
                          </MotionButton>
                          <MotionButton
                            type="button"
                            variant="outline-dark"
                            onClick={() => onNavigate('features')}
                            className="w-full px-4 py-2.5 text-sm"
                          >
                            Explore Core Features
                          </MotionButton>
                        </div>
                      </PremiumCard>
                    </div>
                  </aside>
                </div>
              </div>
            </section>

            {/* Continue Reading — Other 3 Articles */}
            <section className="bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#0077F5]">More from DevNixEdu</p>
                    <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-3xl">
                      Continue Reading
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleBackToIndex}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    <span>View All {publishedPosts.length} Articles</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                  {relatedPosts.map((post, idx) => (
                    <PremiumCard
                      key={post.id}
                      variant="light"
                      delay={idx * 0.06}
                      className="flex flex-col overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenPost(post)}
                        className="group relative h-44 w-full overflow-hidden text-left cursor-pointer focus:outline-none"
                      >
                        <ResilientImage
                          src={post.coverImage}
                          alt={post.coverAlt}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                          fallbackTitle={post.title}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#12151C]/50 via-transparent to-transparent" />
                      </button>
                      <div className="flex flex-1 flex-col justify-between p-6">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                            <span className="font-semibold text-[#0077F5]">{post.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{post.readTime}</span>
                          </div>
                          <h3 className="mt-2.5 font-display text-lg font-bold leading-snug text-[#12151C] dark:text-white">
                            <button
                              type="button"
                              onClick={() => handleOpenPost(post)}
                              className="text-left hover:text-[#0077F5] transition-colors cursor-pointer"
                            >
                              {post.title}
                            </button>
                          </h3>
                        </div>
                        <div className="mt-5 border-t border-slate-100 dark:border-white/10 pt-4">
                          <button
                            type="button"
                            onClick={() => handleOpenPost(post)}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 transition-colors cursor-pointer"
                          >
                            <span>Read Article</span>
                            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                          </button>
                        </div>
                      </div>
                    </PremiumCard>
                  ))}
                </div>
              </div>
            </section>
          </motion.article>
        ) : (
          <motion.div
            key="blog-index"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: PREMIUM_EASE }}
          >
            {/* 1. ADAPTIVE ARCHITECTURAL BLOG HERO */}
            <section className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 pt-6 pb-8 text-[#12151C] dark:text-white lg:pt-8 lg:pb-10">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
                  <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: PREMIUM_EASE }}
                    className="lg:col-span-8"
                  >
                    <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-[#12151C] dark:text-white sm:text-5xl text-balance">
                      Practical Guides for Smarter School Management
                    </h1>
                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#475569] dark:text-slate-300">
                      Explore expert articles from the{' '}
                      <DevNixProLink className="font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors" />{' '}
                      team covering digital school administration, fee collection clarity, classroom
                      attendance workflows, and multi-school SaaS architecture.
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.08, ease: PREMIUM_EASE }}
                    className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end"
                  >
                    <MotionButton
                      type="button"
                      variant="primary"
                      onClick={onOpenDemo}
                      className="px-6 py-3.5 text-sm"
                    >
                      Request a Free Demo
                      <ArrowRight className="h-4 w-4" />
                    </MotionButton>
                    <MotionButton
                      type="button"
                      variant="outline"
                      onClick={() => onNavigate('features')}
                      className="px-5 py-3.5 text-sm"
                    >
                      Explore Features
                    </MotionButton>
                  </motion.div>
                </div>

                {/* Interactive Category Filter Tabs */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5EAF2] dark:border-white/10 pt-5">
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="tablist"
                    aria-label="Filter blog articles by topic"
                  >
                    {BLOG_CATEGORIES.map((category) => {
                      const active = selectedCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedCategory(category)}
                          className={`relative rounded-xl px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'text-white'
                              : 'text-[#475569] dark:text-slate-300 hover:bg-[#12151C]/[0.05] dark:hover:bg-white/[0.06] hover:text-[#12151C] dark:hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="blog-category-active"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-xl bg-[#0077F5]"
                            />
                          )}
                          <span className="relative z-10">{category}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs font-medium text-[#64748B] dark:text-slate-400 tabular-nums">
                    Showing {filteredPosts.length} of {publishedPosts.length} articles
                  </p>
                </div>
              </div>
            </section>

            {/* 2. EDITORIAL 4-ARTICLE GRID */}
            <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
                  {filteredPosts.map((post, idx) => {
                    const iconPair = CATEGORY_ICON_MAP[post.category];
                    return (
                      <PremiumCard
                        key={post.id}
                        variant="light"
                        delay={(idx % 2) * 0.08}
                        className="flex flex-col overflow-hidden rounded-3xl"
                      >
                        {/* Cover Image Container */}
                        <div className="relative h-56 sm:h-64 w-full overflow-hidden bg-[#12151C]">
                          <button
                            type="button"
                            onClick={() => handleOpenPost(post)}
                            className="block h-full w-full text-left cursor-pointer focus:outline-none"
                            aria-label={`Read article: ${post.title}`}
                          >
                            <ResilientImage
                              src={post.coverImage}
                              alt={post.coverAlt}
                              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                              fallbackTitle={post.title}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#12151C]/75 via-[#12151C]/15 to-transparent" />
                          </button>

                          {/* Subtle Editorial Number & Clickable Flip Icon Overlay */}
                          <div className="pointer-events-none absolute inset-x-6 bottom-5 flex items-end justify-between gap-4">
                            <span className="font-display text-xs font-bold tracking-widest text-white/90 tabular-nums">
                              ARTICLE {post.number}
                            </span>
                            <div className="pointer-events-auto">
                              <InteractiveIconBadge
                                icon={iconPair.primary}
                                alternateIcon={iconPair.alt}
                                variant="solid"
                                size="sm"
                                label={`Flip icon for ${post.category}`}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Card Editorial Content */}
                        <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                          <div>
                            {/* Zero-Pill Clean Unboxed Metadata */}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
                              <span className="font-semibold text-[#0077F5]">{post.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{post.publishedDate}</span>
                              <span aria-hidden="true">·</span>
                              <span>{post.readTime}</span>
                            </div>

                            <h2 className="mt-3 font-display text-xl font-bold leading-snug tracking-tight text-[#12151C] dark:text-white sm:text-2xl">
                              <button
                                type="button"
                                onClick={() => handleOpenPost(post)}
                                className="text-left hover:text-[#0077F5] transition-colors cursor-pointer"
                              >
                                {post.title}
                              </button>
                            </h2>

                            <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                              {post.excerpt}
                            </p>
                          </div>

                          <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-100 dark:border-white/10 pt-5">
                            <div>
                              <p className="text-sm font-semibold text-[#12151C] dark:text-white">
                                <DevNixProLink className="font-semibold text-[#12151C] dark:text-white hover:text-[#0077F5] underline-offset-4 hover:underline transition-colors">
                                  {post.author}
                                </DevNixProLink>
                              </p>
                              <p className="text-xs text-[#64748B] dark:text-slate-400">{post.authorRole}</p>
                            </div>
                            <MotionButton
                              type="button"
                              variant="navy"
                              onClick={() => handleOpenPost(post)}
                              className="px-4 py-2.5 text-sm shrink-0"
                            >
                              <span>Read Article</span>
                              <ArrowRight className="h-4 w-4" />
                            </MotionButton>
                          </div>
                        </div>
                      </PremiumCard>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 3. BOTTOM EDITORIAL CTA */}
            <section className="bg-white dark:bg-[#0D1016] py-12 lg:py-16">
              <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
                <RevealBlock>
                  <PremiumCard
                    variant="light"
                    className="rounded-3xl p-8 text-center sm:p-11"
                  >
                    <div className="mx-auto flex justify-center">
                      <InteractiveIconBadge
                        icon={Layers}
                        alternateIcon={BookOpen}
                        variant="solid"
                        size="md"
                        label="Flip DevNixEdu platform icon"
                      />
                    </div>
                    <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-3xl">
                      Ready to Put These School Management Practices Into Action?
                    </h2>
                    <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                      See how DevNixEdu helps schools organize student profiles, teacher records,
                      daily attendance, fee receipts, and examination results in one unified
                      platform.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
                      <MotionButton
                        type="button"
                        variant="primary"
                        onClick={onOpenDemo}
                        className="px-7 py-3.5 text-[15px]"
                      >
                        Request a Free Demo
                        <ArrowRight className="h-4.5 w-4.5" />
                      </MotionButton>
                      <MotionButton
                        type="button"
                        variant="outline"
                        onClick={() => onNavigate('pricing')}
                        className="px-7 py-3.5 text-[15px]"
                      >
                        View Pricing Plans
                      </MotionButton>
                    </div>
                  </PremiumCard>
                </RevealBlock>
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
