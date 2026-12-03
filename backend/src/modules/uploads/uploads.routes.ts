import { Router } from 'express';
import multer from 'multer';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  requireActiveWriteSubscription,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { storageService } from '../../services/storage.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB hard cap
    files: 1,
  },
});

export const uploadsRouter = Router();
uploadsRouter.use(authenticate);

// List stored files for active school (or platform company assets for Super Admin)
uploadsRouter.get('/', requireTenantContext, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('stored_files')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('created_at', { ascending: false });

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      query = query.eq('category', req.query.category.trim());
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

// Upload a file into private Supabase Storage via backend
uploadsRouter.post(
  '/',
  requireActiveWriteSubscription,
  upload.single('file'),
  async (req: AuthRequest, res, next) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'FILE_REQUIRED', 'Please attach a file using multipart field "file".');
      }

      const category = String(req.body.category || 'documents').trim();
      const entityType = req.body.entityType ? String(req.body.entityType).trim() : undefined;
      const entityId = req.body.entityId ? String(req.body.entityId).trim() : undefined;

      let targetSchoolId: string | null = null;
      if (category === 'company') {
        if (!req.isSuperAdmin) {
          throw new AppError(403, 'FORBIDDEN', 'Only Super Admin can upload company assets.');
        }
        targetSchoolId = null;
      } else {
        const requestedSchoolId =
          (req.headers['x-school-id'] as string | undefined)?.trim() ||
          req.activeSchoolId ||
          null;

        if (!requestedSchoolId) {
          throw new AppError(400, 'SCHOOL_CONTEXT_REQUIRED', 'A valid school context is required.');
        }
        if (
          !req.isSuperAdmin &&
          !(req.memberships || []).some((m) => m.schoolId === requestedSchoolId)
        ) {
          throw new AppError(
            403,
            'CROSS_TENANT_ACCESS_DENIED',
            'You cannot upload files into another school.'
          );
        }
        targetSchoolId = requestedSchoolId;
      }

      const result = await storageService.uploadFile({
        schoolId: targetSchoolId,
        uploadedBy: req.user!.id,
        category,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        buffer: req.file.buffer,
        entityType,
        entityId,
      });

      await recordAuditLog({
        schoolId: targetSchoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || (req.isSuperAdmin ? 'Super Admin' : 'User'),
        module: 'Uploads',
        action: `Uploaded ${result.file.original_name} to ${category}`,
        targetEntity: 'stored_file',
        targetId: result.file.id,
        req,
      });

      sendSuccess(res, result, 'File uploaded securely.', 201);
    } catch (err) {
      next(err);
    }
  }
);

// Generate short-lived signed download URL for an authorized file
uploadsRouter.get(
  '/:fileId/signed-url',
  requireActiveWriteSubscription,
  async (req: AuthRequest, res, next) => {
    try {
      const file = await storageService.getAuthorizedFile({
        fileId: req.params.fileId,
        schoolId: req.activeSchoolId || null,
        isSuperAdmin: Boolean(req.isSuperAdmin),
      });

      const signedUrl = await storageService.createSignedUrl(
        file.bucket_name,
        file.storage_path,
        900
      );
      sendSuccess(res, { fileId: file.id, signedUrl, expiresInSeconds: 900 });
    } catch (err) {
      next(err);
    }
  }
);

// Delete an authorized file from both Supabase Storage and PostgreSQL metadata
uploadsRouter.delete(
  '/:fileId',
  requireActiveWriteSubscription,
  async (req: AuthRequest, res, next) => {
    try {
      const deleted = await storageService.deleteAuthorizedFile({
        fileId: req.params.fileId,
        schoolId: req.activeSchoolId || null,
        isSuperAdmin: Boolean(req.isSuperAdmin),
      });

      await recordAuditLog({
        schoolId: deleted.school_id,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || (req.isSuperAdmin ? 'Super Admin' : 'User'),
        module: 'Uploads',
        action: `Deleted stored file ${deleted.original_name}`,
        targetEntity: 'stored_file',
        targetId: deleted.id,
        req,
      });

      sendSuccess(res, { deleted: true, id: deleted.id }, 'File deleted.');
    } catch (err) {
      next(err);
    }
  }
);
