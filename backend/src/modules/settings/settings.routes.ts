import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  requireActiveWriteSubscription,
  requirePermission,
  requirePlatformAdmin,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { authRateLimiter, validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { notifySuperAdmins } from '../../services/notification.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const breakEntrySchema = z.object({
  label: z.string().min(1).max(80),
  startTime: z.string().min(1).max(30),
  endTime: z.string().min(1).max(30),
});

const brandingSchema = z.object({
  schoolName: z.string().min(2).max(160).optional(),
  tagline: z.string().max(180).optional(),
  logoText: z.string().max(16).optional(),
  logoPath: z.string().optional(),
  logoUrl: z.string().optional(),
  stampUrl: z.string().optional(),
  address: z.string().max(300).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional().or(z.literal('')),
  website: z.string().max(160).optional(),
  principalName: z.string().max(120).optional(),
  principalSignature: z.string().max(120).optional(),
  stampLabel: z.string().max(120).optional(),
  registrationNo: z.string().max(80).optional(),
  academicSession: z.string().max(40).optional(),
  schoolTimings: z.string().max(80).optional(),
  dismissalTime: z.string().max(40).optional(),
  breakSchedule: z.array(breakEntrySchema).max(10).optional(),
  workingDays: z.string().max(80).optional(),
  passingPercentage: z.number().int().min(1).max(100).optional(),
  footerNote: z.string().max(300).optional(),
});

const publicEnquirySchema = z.object({
  fullName: z.string().min(2).max(120),
  schoolName: z.string().min(2).max(160),
  email: z.string().email().max(180),
  phone: z.string().min(5).max(40),
  city: z.string().max(80).optional().default(''),
  studentsRange: z.string().max(60).optional().default('250–500'),
  preferredDate: z.string().optional(),
  features: z.array(z.string()).optional().default([]),
  notes: z.string().max(1500).optional().default(''),
});

export const settingsRouter = Router();
settingsRouter.use(authenticate);

// School Branding & Settings
settingsRouter.get('/school', requireTenantContext, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('school_brandings')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || null);
  } catch (err) {
    next(err);
  }
});

settingsRouter.put(
  '/school',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePermission('branding'),
  validateBody(brandingSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const payload: Record<string, unknown> = { school_id: req.activeSchoolId! };
      if (b.schoolName !== undefined) payload.school_name = b.schoolName;
      if (b.tagline !== undefined) payload.tagline = b.tagline;
      if (b.logoText !== undefined) payload.logo_text = b.logoText;
      if (b.logoPath !== undefined) payload.logo_path = b.logoPath;
      if (b.logoUrl !== undefined) payload.logo_url = b.logoUrl;
      if (b.stampUrl !== undefined) payload.stamp_url = b.stampUrl;
      if (b.address !== undefined) payload.address = b.address;
      if (b.phone !== undefined) payload.phone = b.phone;
      if (b.email !== undefined) payload.email = b.email;
      if (b.website !== undefined) payload.website = b.website;
      if (b.principalName !== undefined) payload.principal_name = b.principalName;
      if (b.principalSignature !== undefined) payload.principal_signature = b.principalSignature;
      if (b.stampLabel !== undefined) payload.stamp_label = b.stampLabel;
      if (b.registrationNo !== undefined) payload.registration_no = b.registrationNo;
      if (b.academicSession !== undefined) payload.academic_session = b.academicSession;
      if (b.schoolTimings !== undefined) payload.school_timings = b.schoolTimings;
      if (b.dismissalTime !== undefined) payload.dismissal_time = b.dismissalTime;
      if (b.breakSchedule !== undefined) payload.break_schedule = b.breakSchedule;
      if (b.workingDays !== undefined) payload.working_days = b.workingDays;
      if (b.passingPercentage !== undefined) payload.passing_percentage = b.passingPercentage;
      if (b.footerNote !== undefined) payload.footer_note = b.footerNote;

      const supabase = getSupabaseClient();
      let { data, error } = await supabase
        .from('school_brandings')
        .upsert(payload, { onConflict: 'school_id' })
        .select('*')
        .single();

      // Defensive fallback if migration 007 columns are not yet in DB schema cache
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const legacyPayload = { ...payload };
        delete legacyPayload.stamp_url;
        delete legacyPayload.dismissal_time;
        delete legacyPayload.break_schedule;
        const retry = await supabase
          .from('school_brandings')
          .upsert(legacyPayload, { onConflict: 'school_id' })
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) throw sanitizePostgrestError(error);

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Settings',
        action: 'Updated school branding & official header/footer settings',
        targetEntity: 'school_branding',
        targetId: req.activeSchoolId!,
        req,
      });

      sendSuccess(res, data, 'School settings saved.');
    } catch (err) {
      next(err);
    }
  }
);

// DevNix Pro Company Hub Profile (readable by all authenticated roles, editable by Super Admin)
settingsRouter.get('/company-profile', async (_req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('company_profile')
      .select('profile_data, updated_at')
      .eq('id', 'devnix-pro')
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data?.profile_data || null);
  } catch (err) {
    next(err);
  }
});

settingsRouter.put('/company-profile', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('company_profile')
      .upsert(
        {
          id: 'devnix-pro',
          profile_data: req.body,
          updated_by: req.user!.id,
        },
        { onConflict: 'id' }
      )
      .select('profile_data')
      .single();

    if (error || !data) throw sanitizePostgrestError(error);

    await recordAuditLog({
      schoolId: null,
      actorUserId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'Super Admin',
      module: 'Company Hub',
      action: 'Updated DevNix Pro company profile, services & backlinks',
      req,
    });

    sendSuccess(res, data.profile_data, 'DevNix Pro company profile updated.');
  } catch (err) {
    next(err);
  }
});

// Super Admin CMS management for Client Video Reviews & Blog Posts
settingsRouter.get('/cms-admin', requirePlatformAdmin, async (_req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const [reviewsRes, blogsRes] = await Promise.all([
      supabase.from('client_video_reviews').select('*').order('sort_order', { ascending: true }),
      supabase.from('blog_posts').select('*').order('iso_date', { ascending: false }),
    ]);
    sendSuccess(res, {
      clientReviews: reviewsRes.data || [],
      blogPosts: blogsRes.data || [],
    });
  } catch (err) {
    next(err);
  }
});

settingsRouter.post('/reviews', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const b = req.body;
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('client_video_reviews')
      .insert({
        client_name: b.clientName,
        designation: b.designation || 'Principal',
        school_name: b.schoolName,
        city: b.city || '',
        rating: Number(b.rating || 5),
        quote: b.quote,
        thumbnail_url: b.thumbnailUrl || '',
        video_url: b.videoUrl || '',
        video_source_type: b.videoSourceType || 'youtube',
        duration: b.duration || '2:30',
        featured: Boolean(b.featured),
        published: b.published !== false,
        sort_order: Number(b.order || 0),
        highlight_metric: b.highlightMetric || '',
      })
      .select('*')
      .single();
    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, data, 'Client review added.', 201);
  } catch (err) {
    next(err);
  }
});

settingsRouter.patch('/reviews/:id', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const b = req.body;
    const updates: Record<string, unknown> = {};
    if (b.clientName !== undefined) updates.client_name = b.clientName;
    if (b.designation !== undefined) updates.designation = b.designation;
    if (b.schoolName !== undefined) updates.school_name = b.schoolName;
    if (b.city !== undefined) updates.city = b.city;
    if (b.rating !== undefined) updates.rating = Number(b.rating);
    if (b.quote !== undefined) updates.quote = b.quote;
    if (b.thumbnailUrl !== undefined) updates.thumbnail_url = b.thumbnailUrl;
    if (b.videoUrl !== undefined) updates.video_url = b.videoUrl;
    if (b.videoSourceType !== undefined) updates.video_source_type = b.videoSourceType;
    if (b.duration !== undefined) updates.duration = b.duration;
    if (b.featured !== undefined) updates.featured = Boolean(b.featured);
    if (b.published !== undefined) updates.published = Boolean(b.published);
    if (b.order !== undefined) updates.sort_order = Number(b.order);
    if (b.highlightMetric !== undefined) updates.highlight_metric = b.highlightMetric;

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('client_video_reviews')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, data, 'Client review updated.');
  } catch (err) {
    next(err);
  }
});

settingsRouter.delete('/reviews/:id', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('client_video_reviews')
      .delete()
      .eq('id', req.params.id);
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, { deleted: true }, 'Client review deleted.');
  } catch (err) {
    next(err);
  }
});

settingsRouter.post('/blogs', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const b = req.body;
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('blog_posts')
      .insert({
        slug: b.slug,
        title: b.title,
        excerpt: b.excerpt || '',
        category: b.category || 'School Management',
        author: b.author || req.user!.fullName,
        author_role: b.authorRole || 'Editorial Team',
        published_date: b.publishedDate || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        iso_date: b.isoDate || new Date().toISOString().slice(0, 10),
        read_time: b.readTime || '5 min read',
        cover_image: b.coverImage || '',
        cover_alt: b.coverAlt || b.title,
        tags: Array.isArray(b.tags) ? b.tags : [],
        featured: Boolean(b.featured),
        status: b.status || 'Published',
        meta_title: b.metaTitle || b.title,
        meta_description: b.metaDescription || b.excerpt || '',
        content: Array.isArray(b.content) ? b.content : [],
      })
      .select('*')
      .single();
    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, data, 'Blog post created.', 201);
  } catch (err) {
    next(err);
  }
});

settingsRouter.patch('/blogs/:id', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const b = req.body;
    const updates: Record<string, unknown> = {};
    if (b.slug !== undefined) updates.slug = b.slug;
    if (b.title !== undefined) updates.title = b.title;
    if (b.excerpt !== undefined) updates.excerpt = b.excerpt;
    if (b.category !== undefined) updates.category = b.category;
    if (b.author !== undefined) updates.author = b.author;
    if (b.authorRole !== undefined) updates.author_role = b.authorRole;
    if (b.publishedDate !== undefined) updates.published_date = b.publishedDate;
    if (b.isoDate !== undefined) updates.iso_date = b.isoDate;
    if (b.readTime !== undefined) updates.read_time = b.readTime;
    if (b.coverImage !== undefined) updates.cover_image = b.coverImage;
    if (b.coverAlt !== undefined) updates.cover_alt = b.coverAlt;
    if (b.tags !== undefined) updates.tags = b.tags;
    if (b.featured !== undefined) updates.featured = Boolean(b.featured);
    if (b.status !== undefined) updates.status = b.status;
    if (b.metaTitle !== undefined) updates.meta_title = b.metaTitle;
    if (b.metaDescription !== undefined) updates.meta_description = b.metaDescription;
    if (b.content !== undefined) updates.content = b.content;

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('blog_posts')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, data, 'Blog post updated.');
  } catch (err) {
    next(err);
  }
});

settingsRouter.delete('/blogs/:id', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('blog_posts').delete().eq('id', req.params.id);
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, { deleted: true }, 'Blog post deleted.');
  } catch (err) {
    next(err);
  }
});

// Public Router (/api/v1/public) — Marketing Site CMS & Demo Request Submissions
export const publicRouter = Router();

publicRouter.get('/cms', async (_req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const [reviewsRes, blogsRes, companyRes] = await Promise.all([
      supabase
        .from('client_video_reviews')
        .select('*')
        .eq('published', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('blog_posts')
        .select('*')
        .eq('status', 'Published')
        .order('iso_date', { ascending: false }),
      supabase.from('company_profile').select('profile_data').eq('id', 'devnix-pro').maybeSingle(),
    ]);

    sendSuccess(res, {
      clientReviews: reviewsRes.data || [],
      blogPosts: blogsRes.data || [],
      companyProfile: companyRes.data?.profile_data || null,
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.post(
  '/enquiries',
  authRateLimiter,
  validateBody(publicEnquirySchema),
  async (req, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('demo_enquiries')
        .insert({
          full_name: b.fullName,
          school_name: b.schoolName,
          email: b.email.toLowerCase(),
          phone: b.phone,
          city: b.city,
          students_range: b.studentsRange,
          preferred_date: b.preferredDate || null,
          features: b.features,
          notes: b.notes,
          status: 'New',
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      void notifySuperAdmins({
        category: 'demo_enquiry',
        title: `New Demo Enquiry: ${b.schoolName}`,
        message: `${b.fullName} (${b.email}, ${b.phone}) requested a demo for ${b.schoolName} (${b.city || 'Pakistan'}).`,
        metadata: { enquiryId: data.id, schoolName: b.schoolName, email: b.email },
      });

      sendSuccess(res, data, 'Demo enquiry submitted successfully.', 201);
    } catch (err) {
      next(err);
    }
  }
);
