import path from 'path';
import { env } from '../config/env.ts';
import { getSupabaseClient } from '../config/supabase.ts';
import { sanitizeStorageFilename } from '../utils/crypto.ts';
import { AppError, sanitizePostgrestError } from '../utils/errors.ts';

export type StorageCategory =
  | 'students'
  | 'teachers'
  | 'staff'
  | 'parents'
  | 'logos'
  | 'documents'
  | 'certificates'
  | 'reports'
  | 'company';

const ALLOWED_CATEGORIES = new Set<StorageCategory>([
  'students',
  'teachers',
  'staff',
  'parents',
  'logos',
  'documents',
  'certificates',
  'reports',
  'company',
]);

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCUMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/csv',
]);

const ALLOWED_EXTENSIONS_BY_MIME: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/csv': ['.csv'],
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOC_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateUploadFile(params: {
  category: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}): StorageCategory {
  const category = params.category as StorageCategory;
  if (!ALLOWED_CATEGORIES.has(category)) {
    throw new AppError(400, 'INVALID_UPLOAD_CATEGORY', 'Unsupported upload category.');
  }

  const isPhotoCategory =
    category === 'students' ||
    category === 'teachers' ||
    category === 'staff' ||
    category === 'parents' ||
    category === 'logos' ||
    category === 'company';

  const allowedMimes = isPhotoCategory ? IMAGE_MIME_TYPES : DOCUMENT_MIME_TYPES;
  if (!allowedMimes.has(params.mimeType)) {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      isPhotoCategory
        ? 'Only JPG, PNG, and WEBP image files are permitted for photos and logos.'
        : 'Only PDF, DOC, DOCX, CSV, JPG, PNG, and WEBP files are permitted.'
    );
  }

  const ext = path.extname(params.originalName || '').toLowerCase();
  const validExts = ALLOWED_EXTENSIONS_BY_MIME[params.mimeType] || [];
  if (!validExts.includes(ext)) {
    throw new AppError(
      400,
      'INVALID_FILE_EXTENSION',
      'File extension does not match the declared file MIME type.'
    );
  }

  const maxSize = isPhotoCategory ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
  if (params.sizeBytes <= 0 || params.sizeBytes > maxSize) {
    throw new AppError(
      400,
      'FILE_TOO_LARGE',
      `File size exceeds limit (${Math.round(maxSize / (1024 * 1024))} MB max).`
    );
  }

  return category;
}

export const storageService = {
  async uploadFile(params: {
    schoolId: string | null;
    uploadedBy: string;
    category: string;
    originalName: string;
    mimeType: string;
    buffer: Buffer;
    entityType?: string;
    entityId?: string;
  }) {
    const category = validateUploadFile({
      category: params.category,
      originalName: params.originalName,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
    });

    if (category !== 'company' && !params.schoolId) {
      throw new AppError(400, 'SCHOOL_REQUIRED', 'A valid school context is required for school uploads.');
    }

    const safeFileName = sanitizeStorageFilename(params.originalName);
    const storagePath =
      category === 'company'
        ? `platform/company/${safeFileName}`
        : `school/${params.schoolId}/${category}/${safeFileName}`;

    const supabase = getSupabaseClient();
    const bucket = env.SUPABASE_STORAGE_BUCKET;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new AppError(
        502,
        'STORAGE_UPLOAD_FAILED',
        `Failed to upload file to Supabase Storage bucket "${bucket}". Ensure the bucket exists and service role key is valid.`
      );
    }

    const { data: metaRow, error: metaError } = await supabase
      .from('stored_files')
      .insert({
        school_id: params.schoolId,
        uploaded_by: params.uploadedBy,
        category,
        bucket_name: bucket,
        storage_path: storagePath,
        original_name: params.originalName.slice(0, 180),
        mime_type: params.mimeType,
        size_bytes: params.buffer.length,
        entity_type: params.entityType || null,
        entity_id: params.entityId || null,
      })
      .select('*')
      .single();

    if (metaError || !metaRow) {
      // Roll back uploaded blob on metadata DB insert failure
      await supabase.storage.from(bucket).remove([storagePath]);
      throw sanitizePostgrestError(metaError);
    }

    const signed = await this.createSignedUrl(bucket, storagePath, 900);
    return {
      file: metaRow,
      signedUrl: signed,
    };
  },

  async createSignedUrl(bucket: string, storagePath: string, expiresInSeconds = 900): Promise<string> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(storagePath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new AppError(502, 'SIGNED_URL_FAILED', 'Unable to generate secure file download URL.');
    }
    return data.signedUrl;
  },

  async getAuthorizedFile(params: {
    fileId: string;
    schoolId: string | null;
    isSuperAdmin: boolean;
  }) {
    const supabase = getSupabaseClient();
    let query = supabase.from('stored_files').select('*').eq('id', params.fileId);
    if (!params.isSuperAdmin) {
      if (!params.schoolId) {
        throw new AppError(403, 'FORBIDDEN', 'No active school access for requested file.');
      }
      query = query.eq('school_id', params.schoolId);
    }
    const { data, error } = await query.maybeSingle();
    if (error) throw sanitizePostgrestError(error);
    if (!data) throw new AppError(404, 'FILE_NOT_FOUND', 'File not found in your school workspace.');
    return data;
  },

  async deleteAuthorizedFile(params: {
    fileId: string;
    schoolId: string | null;
    isSuperAdmin: boolean;
  }) {
    const file = await this.getAuthorizedFile(params);
    const supabase = getSupabaseClient();

    await supabase.storage.from(file.bucket_name).remove([file.storage_path]);
    const { error } = await supabase.from('stored_files').delete().eq('id', file.id);
    if (error) throw sanitizePostgrestError(error);
    return file;
  },
};
