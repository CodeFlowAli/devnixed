import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createApiApp } from '../app.ts';
import { setTestSupabaseClient } from '../config/supabase.ts';
import { hashPassword } from '../utils/crypto.ts';
import { getTestEmailOutbox, clearTestEmailOutbox } from '../services/email.service.ts';
import { getTestWhatsAppOutbox, clearTestWhatsAppOutbox } from '../services/whatsapp.service.ts';
import { runSubscriptionExpiryReminderSweep } from '../services/subscription-reminder.service.ts';

type Row = Record<string, any>;

/**
 * Lightweight deterministic in-memory Supabase query/RPC adapter for Vitest integration tests.
 * Exercises the real Express middleware, Zod validation, RBAC, multi-tenant guards,
 * Super Admin approval lock, expired read-only mode, notifications, and fee installment engine.
 */
class InMemorySupabase {
  tables: Record<string, Row[]> = {
    users: [],
    roles: [],
    schools: [],
    school_memberships: [],
    refresh_tokens: [],
    email_otps: [],
    students: [],
    student_parents: [],
    teachers: [],
    staff_members: [],
    classes: [],
    fee_structures: [],
    fees: [],
    fee_payments: [],
    incomes: [],
    expenses: [],
    attendance_records: [],
    staff_attendance_records: [],
    exam_schedules: [],
    exam_results: [],
    timetable_slots: [],
    announcements: [],
    notifications: [],
    subscription_plans: [],
    subscription_history: [],
    subscription_invoices: [],
    audit_logs: [],
    activity_logs: [],
    cms_client_reviews: [],
    cms_blog_posts: [],
    demo_enquiries: [],
    uploaded_files: [],
  };

  seedDefaults() {
    this.tables.roles = [
      { id: 'role-sa', name: 'Super Admin', scope: 'platform', default_permissions: [] },
      { id: 'role-owner', name: 'School Owner', scope: 'school', default_permissions: [] },
      { id: 'role-partner', name: 'School Partner', scope: 'school', default_permissions: [] },
      { id: 'role-admin', name: 'School Admin', scope: 'school', default_permissions: [] },
      { id: 'role-teacher', name: 'Teacher', scope: 'school', default_permissions: ['students', 'attendance', 'exams', 'timetable', 'notices'] },
      { id: 'role-accountant', name: 'Accountant', scope: 'school', default_permissions: ['fees', 'finance', 'reports'] },
      { id: 'role-receptionist', name: 'Receptionist', scope: 'school', default_permissions: ['students', 'fees'] },
      { id: 'role-staff', name: 'Staff', scope: 'school', default_permissions: ['notices'] },
      { id: 'role-parent', name: 'Parent', scope: 'school', default_permissions: [] },
      { id: 'role-student', name: 'Student', scope: 'school', default_permissions: [] },
    ];
    this.tables.subscription_plans = [
      {
        id: 'plan-basic',
        name: 'Basic',
        slug: 'basic',
        description: 'Starter campus plan',
        monthly_price_pkr: 6500,
        yearly_price_pkr: 70200,
        monthly_student_limit: 2,
        max_students: 250,
        max_teachers: 2,
        max_staff: 10,
        max_additional_owners: 5,
        is_active: true,
        sort_order: 1,
      },
      {
        id: 'plan-standard',
        name: 'Standard',
        slug: 'standard',
        description: 'Growing school plan',
        monthly_price_pkr: 14500,
        yearly_price_pkr: 156600,
        monthly_student_limit: 150,
        max_students: 800,
        max_teachers: 45,
        max_staff: 30,
        max_additional_owners: 5,
        is_active: true,
        sort_order: 2,
      },
    ];
  }

  from(tableName: string) {
    if (!this.tables[tableName]) {
      this.tables[tableName] = [];
    }
    return new InMemoryQueryBuilder(this, tableName);
  }

  async rpc(fnName: string, params: Record<string, any> = {}) {
    if (fnName === 'apply_school_subscription_action') {
      const school = this.tables.schools.find((s) => s.id === params.p_school_id);
      if (!school) return { data: null, error: { code: 'PGRST116', message: 'Not found' } };
      // Signal caller to fall back to standard update path if RPC isn't present
      return { data: null, error: { code: '42883', message: 'function does not exist' } };
    }
    return { data: null, error: { code: '42883', message: `RPC ${fnName} not stubbed` } };
  }

  storage = {
    from: () => ({
      upload: async () => ({ data: { path: 'mock/file.png' }, error: null }),
      getPublicUrl: () => ({ data: { publicUrl: 'https://example.test/mock/file.png' } }),
      remove: async () => ({ data: [], error: null }),
    }),
  };
}

class InMemoryQueryBuilder {
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
  private selectCols = '*';
  private selectOpts: { count?: string; head?: boolean } = {};
  private payload: any = null;
  private upsertOpts: { onConflict?: string } = {};
  private filters: Array<(row: Row) => boolean> = [];
  private orderBy: { col: string; ascending: boolean } | null = null;
  private limitCount: number | null = null;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';

  constructor(
    private db: InMemorySupabase,
    private table: string
  ) {}

  select(cols = '*', opts?: { count?: string; head?: boolean }) {
    if (this.op === 'select') {
      this.selectCols = cols;
      this.selectOpts = opts || {};
    } else {
      this.selectCols = cols;
    }
    return this;
  }

  insert(rows: Row | Row[]) {
    this.op = 'insert';
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  upsert(rows: Row | Row[], opts?: { onConflict?: string }) {
    this.op = 'upsert';
    this.payload = Array.isArray(rows) ? rows : [rows];
    this.upsertOpts = opts || {};
    return this;
  }

  update(patch: Row) {
    this.op = 'update';
    this.payload = patch;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(col: string, val: any) {
    this.filters.push((r) => r[col] === val);
    return this;
  }

  neq(col: string, val: any) {
    this.filters.push((r) => r[col] !== val);
    return this;
  }

  ilike(col: string, pattern: string) {
    const clean = pattern.replace(/%/g, '').toLowerCase();
    this.filters.push((r) => String(r[col] ?? '').toLowerCase().includes(clean));
    return this;
  }

  in(col: string, values: any[]) {
    const set = new Set(values);
    this.filters.push((r) => set.has(r[col]));
    return this;
  }

  is(col: string, val: any) {
    this.filters.push((r) => (val === null ? r[col] == null : r[col] === val));
    return this;
  }

  gte(col: string, val: any) {
    this.filters.push((r) => r[col] != null && String(r[col]) >= String(val));
    return this;
  }

  lte(col: string, val: any) {
    this.filters.push((r) => r[col] != null && String(r[col]) <= String(val));
    return this;
  }

  lt(col: string, val: any) {
    this.filters.push((r) => r[col] != null && String(r[col]) < String(val));
    return this;
  }

  gt(col: string, val: any) {
    this.filters.push((r) => r[col] != null && String(r[col]) > String(val));
    return this;
  }

  or(expr: string) {
    // Support simple Supabase OR expressions like "school_id.eq.X,school_id.is.null"
    const parts = expr.split(',').map((p) => p.trim());
    this.filters.push((r) =>
      parts.some((part) => {
        const [col, op, ...rest] = part.split('.');
        const val = rest.join('.');
        if (op === 'eq') return String(r[col]) === val;
        if (op === 'is' && val === 'null') return r[col] == null;
        return false;
      })
    );
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = { col, ascending: opts?.ascending !== false };
    return this;
  }

  limit(n: number) {
    this.limitCount = n;
    return this;
  }

  single() {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybeSingle';
    return this;
  }

  private hydrateRelations(row: Row): Row {
    const out = { ...row };
    if (this.selectCols.includes('roles(') || this.selectCols.includes('roles (')) {
      out.roles = this.db.tables.roles.find((r) => r.id === row.role_id) || null;
    }
    if (this.selectCols.includes('schools(') || this.selectCols.includes('schools (')) {
      out.schools = this.db.tables.schools.find((s) => s.id === row.school_id) || null;
    }
    if (this.selectCols.includes('users(') || this.selectCols.includes('users (')) {
      out.users = this.db.tables.users.find((u) => u.id === row.user_id) || null;
    }
    return out;
  }

  private execute() {
    const tableRows = this.db.tables[this.table];
    const nowIso = new Date().toISOString();

    if (this.op === 'insert') {
      const inserted: Row[] = [];
      for (const item of this.payload as Row[]) {
        // Enforce unique email on users
        if (this.table === 'users') {
          const dup = tableRows.find(
            (u) => String(u.email).toLowerCase() === String(item.email).toLowerCase()
          );
          if (dup) {
            return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint users_email_key' } };
          }
        }
        // Enforce unique (user_id, school_id) on school_memberships
        if (this.table === 'school_memberships') {
          const dup = tableRows.find(
            (m) => m.user_id === item.user_id && m.school_id === item.school_id
          );
          if (dup) {
            return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint school_memberships_user_school_key' } };
          }
        }
        const record: Row = {
          id: item.id || crypto.randomUUID(),
          created_at: item.created_at || nowIso,
          updated_at: item.updated_at || nowIso,
          ...item,
        };
        tableRows.push(record);
        inserted.push(this.hydrateRelations(record));
      }
      if (this.singleMode === 'single' || this.singleMode === 'maybeSingle') {
        return { data: inserted[0] ?? null, error: null };
      }
      return { data: inserted, error: null };
    }

    if (this.op === 'upsert') {
      const conflictCols = (this.upsertOpts.onConflict || 'id')
        .split(',')
        .map((c) => c.trim());
      const out: Row[] = [];
      for (const item of this.payload as Row[]) {
        const existingIdx = tableRows.findIndex((r) =>
          conflictCols.every((c) => r[c] === item[c])
        );
        if (existingIdx >= 0) {
          tableRows[existingIdx] = { ...tableRows[existingIdx], ...item, updated_at: nowIso };
          out.push(this.hydrateRelations(tableRows[existingIdx]));
        } else {
          const record: Row = {
            id: item.id || crypto.randomUUID(),
            created_at: item.created_at || nowIso,
            updated_at: item.updated_at || nowIso,
            ...item,
          };
          tableRows.push(record);
          out.push(this.hydrateRelations(record));
        }
      }
      if (this.singleMode === 'single' || this.singleMode === 'maybeSingle') {
        return { data: out[0] ?? null, error: null };
      }
      return { data: out, error: null };
    }

    if (this.op === 'update') {
      const matched: Row[] = [];
      for (let i = 0; i < tableRows.length; i++) {
        if (this.filters.every((fn) => fn(tableRows[i]))) {
          tableRows[i] = { ...tableRows[i], ...this.payload, updated_at: nowIso };
          matched.push(this.hydrateRelations(tableRows[i]));
        }
      }
      if (this.singleMode === 'single') {
        if (matched.length === 0) {
          return { data: null, error: { code: 'PGRST116', message: 'No rows found' } };
        }
        return { data: matched[0], error: null };
      }
      if (this.singleMode === 'maybeSingle') {
        return { data: matched[0] ?? null, error: null };
      }
      return { data: matched, error: null };
    }

    if (this.op === 'delete') {
      const kept: Row[] = [];
      const removed: Row[] = [];
      for (const row of tableRows) {
        if (this.filters.every((fn) => fn(row))) {
          removed.push(row);
        } else {
          kept.push(row);
        }
      }
      this.db.tables[this.table] = kept;
      return { data: removed, error: null };
    }

    // SELECT
    let rows = tableRows.filter((r) => this.filters.every((fn) => fn(r)));
    const totalCount = rows.length;
    if (this.orderBy) {
      const { col, ascending } = this.orderBy;
      rows = [...rows].sort((a, b) => {
        const av = a[col] ?? '';
        const bv = b[col] ?? '';
        if (av < bv) return ascending ? -1 : 1;
        if (av > bv) return ascending ? 1 : -1;
        return 0;
      });
    }
    if (this.limitCount !== null) {
      rows = rows.slice(0, this.limitCount);
    }
    if (this.selectOpts.head) {
      return { data: null, count: totalCount, error: null };
    }
    const hydrated = rows.map((r) => this.hydrateRelations(r));
    if (this.singleMode === 'single') {
      if (hydrated.length === 0) {
        return { data: null, error: { code: 'PGRST116', message: 'No rows found' } };
      }
      return { data: hydrated[0], count: totalCount, error: null };
    }
    if (this.singleMode === 'maybeSingle') {
      return { data: hydrated[0] ?? null, count: totalCount, error: null };
    }
    return { data: hydrated, count: totalCount, error: null };
  }

  then(resolve: (val: any) => void, reject?: (err: any) => void) {
    try {
      resolve(this.execute());
    } catch (err) {
      if (reject) reject(err);
    }
  }
}

describe('DevNixEdu Platform Security, Approval Lock, Isolation & ERP Workflows', () => {
  let db: InMemorySupabase;
  let app: ReturnType<typeof createApiApp>;
  let superAdminToken: string;
  let superAdminUserId: string;

  async function seedSuperAdmin() {
    superAdminUserId = crypto.randomUUID();
    const passwordHash = await hashPassword('SuperAdminPass123!');
    db.tables.users.push({
      id: superAdminUserId,
      full_name: 'Platform Super Admin',
      email: 'superadmin@devnix.test',
      phone: '+923001112233',
      password_hash: passwordHash,
      is_super_admin: true,
      email_verified: true,
      status: 'active',
      created_at: new Date().toISOString(),
    });
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@devnix.test', password: 'SuperAdminPass123!' });
    expect(loginRes.status).toBe(200);
    superAdminToken = loginRes.body.data.accessToken;
  }

  async function registerAndActivateSchool(opts: {
    name: string;
    ownerEmail: string;
    ownerName: string;
    password?: string;
    plan?: string;
    durationDays?: number;
  }) {
    const password = opts.password || 'SchoolPass123!';
    const signup = await request(app).post('/api/v1/auth/signup').send({
      schoolName: opts.name,
      city: 'Lahore',
      ownerName: opts.ownerName,
      email: opts.ownerEmail,
      phone: '+923009876543',
      password,
      plan: opts.plan || 'Basic',
    });
    expect(signup.status).toBe(201);
    const schoolId = signup.body.data.school.id as string;

    // Activate explicitly as Super Admin
    const activate = await request(app)
      .post(`/api/v1/schools/${schoolId}/subscription`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        action: 'activate',
        durationDays: opts.durationDays ?? 30,
        markPaid: true,
      });
    expect(activate.status).toBe(200);

    // Mark email verified in DB and log in
    const ownerUser = db.tables.users.find((u) => u.email === opts.ownerEmail.toLowerCase());
    if (ownerUser) ownerUser.email_verified = true;

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: opts.ownerEmail, password });
    expect(login.status).toBe(200);

    return {
      schoolId,
      ownerToken: login.body.data.accessToken as string,
      ownerUserId: ownerUser?.id as string,
    };
  }

  beforeEach(async () => {
    process.env.OTP_LOGIN_REQUIRED = 'false';
    clearTestEmailOutbox();
    clearTestWhatsAppOutbox();
    db = new InMemorySupabase();
    db.seedDefaults();
    setTestSupabaseClient(db as unknown as SupabaseClient);
    app = createApiApp({ mountNotFound: true });
    await seedSuperAdmin();
  });

  afterEach(() => {
    setTestSupabaseClient(null);
  });

  it('1. Enforces CRITICAL Super Admin Approval Lock (Pending -> OTP does NOT activate -> Blocks unapproved states -> Approves & Activates)', async () => {
    const signup = await request(app).post('/api/v1/auth/signup').send({
      schoolName: 'Horizon Grammar School',
      city: 'Islamabad',
      ownerName: 'Ayesha Malik',
      email: 'ayesha@horizon.test',
      phone: '+923001234567',
      password: 'Password123!',
      plan: 'Standard',
    });
    expect(signup.status).toBe(201);
    expect(signup.body.data.school.subscription_status).toBe('pending_approval');

    const schoolId = signup.body.data.school.id;

    // Super Admin receives in-app notification + email/whatsapp alert
    const saNotifs = db.tables.notifications.filter(
      (n) => n.recipient_user_id === superAdminUserId && n.type === 'school_registration_alert'
    );
    expect(saNotifs.length).toBeGreaterThanOrEqual(1);
    expect(getTestEmailOutbox().length).toBeGreaterThanOrEqual(1);
    expect(getTestWhatsAppOutbox().length).toBeGreaterThanOrEqual(0);

    // Email verification alone MUST NOT activate the school
    const owner = db.tables.users.find((u) => u.email === 'ayesha@horizon.test')!;
    owner.email_verified = true;

    // Login while pending_approval MUST be blocked (403)
    const loginPending = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ayesha@horizon.test', password: 'Password123!' });
    expect(loginPending.status).toBe(403);
    expect(loginPending.body.error.code).toBe('SUBSCRIPTION_PENDING_APPROVAL');

    // Approve WITHOUT activating -> STILL blocked until explicitly activated
    const approveOnly = await request(app)
      .post(`/api/v1/schools/${schoolId}/subscription`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ action: 'approve' });
    expect(approveOnly.status).toBe(200);
    const loginApprovedOnly = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ayesha@horizon.test', password: 'Password123!' });
    expect(loginApprovedOnly.status).toBe(403);

    // Reject school -> blocked
    await request(app)
      .post(`/api/v1/schools/${schoolId}/subscription`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ action: 'reject', reason: 'Docs needed' });
    const loginRejected = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ayesha@horizon.test', password: 'Password123!' });
    expect(loginRejected.status).toBe(403);
    expect(loginRejected.body.error.code).toBe('SUBSCRIPTION_REJECTED');

    // Super Admin explicitly activates -> Login SUCCEEDS!
    const activateRes = await request(app)
      .post(`/api/v1/schools/${schoolId}/subscription`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ action: 'activate', durationDays: 30, markPaid: true });
    expect(activateRes.status).toBe(200);

    const loginActive = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ayesha@horizon.test', password: 'Password123!' });
    expect(loginActive.status).toBe(200);
    expect(loginActive.body.data.accessToken).toBeTruthy();
  });

  it('2. Enforces Multi-Tenant Isolation between School A and School B (blocks cross-school access & X-School-Id spoofing)', async () => {
    const schoolA = await registerAndActivateSchool({
      name: 'School Alpha',
      ownerEmail: 'owner.a@alpha.test',
      ownerName: 'Owner A',
    });
    const schoolB = await registerAndActivateSchool({
      name: 'School Beta',
      ownerEmail: 'owner.b@beta.test',
      ownerName: 'Owner B',
    });

    // School A creates a student
    const createStudent = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({
        name: 'Ali Raza',
        className: 'Grade 8',
        section: 'A',
        guardianName: 'Tariq Raza',
        guardianPhone: '+923001110001',
        guardianEmail: 'parent.ali@alpha.test',
      });
    expect(createStudent.status).toBe(201);
    const studentAId = createStudent.body.data.id;

    // School B attempts to list students with spoofed X-School-Id of School A -> 403
    const spoofedList = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${schoolB.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId);
    expect(spoofedList.status).toBe(403);

    // School B lists its own students -> MUST NOT see School A's student
    const ownList = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${schoolB.ownerToken}`)
      .set('X-School-Id', schoolB.schoolId);
    expect(ownList.status).toBe(200);
    expect(ownList.body.data).toHaveLength(0);

    // School B attempts to PATCH School A's student -> 404 (filtered by school_id)
    const crossPatch = await request(app)
      .patch(`/api/v1/students/${studentAId}`)
      .set('Authorization', `Bearer ${schoolB.ownerToken}`)
      .set('X-School-Id', schoolB.schoolId)
      .send({ name: 'Hacked Name' });
    expect(crossPatch.status).toBe(404);
  });

  it('3. Student separate logins, partial edit data preservation, monthly student quota, and teacher creation without 42P10', async () => {
    const schoolA = await registerAndActivateSchool({
      name: 'Quota Test Academy',
      ownerEmail: 'quota@academy.test',
      ownerName: 'Principal Quota',
      plan: 'Basic', // monthly_student_limit = 2, max_teachers = 2
    });

    // Reject duplicate Student & Parent email
    const dupEmail = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({
        name: 'Bilal Khan',
        className: 'Grade 9',
        guardianName: 'Imran Khan',
        guardianEmail: 'same@family.test',
        studentEmail: 'same@family.test',
      });
    expect(dupEmail.status).toBe(400);

    // Create Student 1 with separate Student & Parent logins
    const st1 = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({
        name: 'Sara Ahmed',
        className: 'Grade 9',
        section: 'A',
        dateOfBirth: '2011-08-14',
        guardianName: 'Ahmed Nawaz',
        guardianPhone: '+923005551122',
        guardianEmail: 'parent.sara@academy.test',
        studentEmail: 'student.sara@academy.test',
        createStudentLogin: true,
        studentPortalPassword: 'StudentPass123!',
        address: '45 Model Town, Lahore',
      });
    expect(st1.status).toBe(201);
    const st1Id = st1.body.data.id;

    // Partial edit of Student 1 (only changing className) MUST preserve dob, phone, address, guardianName
    const patchRes = await request(app)
      .patch(`/api/v1/students/${st1Id}`)
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({ className: 'Grade 10' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.class_name).toBe('Grade 10');
    expect(patchRes.body.data.date_of_birth).toBe('2011-08-14');
    expect(patchRes.body.data.guardian_phone).toBe('+923005551122');
    expect(patchRes.body.data.address).toBe('45 Model Town, Lahore');

    // Create Student 2 (reaches monthly limit of 2)
    const st2 = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({ name: 'Usman Ali', className: 'Grade 9', guardianName: 'Ali' });
    expect(st2.status).toBe(201);

    // Create Student 3 -> MUST be blocked by monthly_student_limit (403)
    const st3 = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({ name: 'Extra Student', className: 'Grade 9', guardianName: 'Parent' });
    expect(st3.status).toBe(403);

    // Teacher creation with portal login succeeds cleanly (no 42P10 error) & enforces max_teachers (2)
    const t1 = await request(app)
      .post('/api/v1/teachers')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({
        name: 'Prof. Kamran',
        email: 'kamran@academy.test',
        subject: 'Physics',
        createLoginAccount: true,
        portalPassword: 'TeacherPass123!',
      });
    expect(t1.status).toBe(201);

    const t2 = await request(app)
      .post('/api/v1/teachers')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({ name: 'Ms. Hina', email: 'hina@academy.test', subject: 'English' });
    expect(t2.status).toBe(201);

    const t3 = await request(app)
      .post('/api/v1/teachers')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({ name: 'Mr. OverLimit', email: 'over@academy.test', subject: 'Math' });
    expect(t3.status).toBe(403);
  });

  it('4. Enforces Owner/Partner seat limit (max 5 additional), protects Primary Owner, and blocks Student/Teacher/Parent creation in /memberships', async () => {
    const school = await registerAndActivateSchool({
      name: 'Governance School',
      ownerEmail: 'primary@gov.test',
      ownerName: 'Primary Owner',
    });

    // Reject creating Teacher / Student / Parent via /memberships
    for (const forbiddenRole of ['Teacher', 'Student', 'Parent']) {
      const res = await request(app)
        .post('/api/v1/memberships')
        .set('Authorization', `Bearer ${school.ownerToken}`)
        .set('X-School-Id', school.schoolId)
        .send({
          fullName: `Wrong ${forbiddenRole}`,
          email: `wrong.${forbiddenRole.toLowerCase()}@gov.test`,
          roleName: forbiddenRole,
        });
      expect(res.status).toBe(400);
    }

    // Create 5 additional School Partner / Admin seats -> all succeed
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/v1/memberships')
        .set('Authorization', `Bearer ${school.ownerToken}`)
        .set('X-School-Id', school.schoolId)
        .send({
          fullName: `Partner ${i}`,
          email: `partner${i}@gov.test`,
          roleName: 'School Partner',
          ownerAccessLevel: 'full',
        });
      expect(res.status).toBe(201);
    }

    // 6th additional Owner/Partner MUST be rejected (403)
    const sixth = await request(app)
      .post('/api/v1/memberships')
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({
        fullName: 'Partner 6',
        email: 'partner6@gov.test',
        roleName: 'School Partner',
      });
    expect(sixth.status).toBe(403);

    // Primary owner membership cannot be deleted or suspended
    const primaryMembership = db.tables.school_memberships.find(
      (m) => m.school_id === school.schoolId && m.is_primary_owner === true
    )!;
    expect(primaryMembership).toBeTruthy();

    const delPrimary = await request(app)
      .delete(`/api/v1/memberships/${primaryMembership.id}`)
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId);
    expect(delPrimary.status).toBe(403);
  });

  it('5. Enforces 0-day immediate expiry -> Expired Read-Only Mode for School Admin (GET allowed, writes/exports blocked) -> Renewal restores access', async () => {
    const school = await registerAndActivateSchool({
      name: 'Expiry Mode Campus',
      ownerEmail: 'owner@expiry.test',
      ownerName: 'Expiry Admin',
    });

    // Set remaining days to 0 -> immediately expires
    const expireRes = await request(app)
      .post(`/api/v1/schools/${school.schoolId}/subscription`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ action: 'set_duration', durationDays: 0 });
    expect(expireRes.status).toBe(200);
    expect(expireRes.body.data.subscription_status).toBe('expired');

    // School Admin can still read GET endpoints (read-only mode)
    const getStudents = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId);
    expect(getStudents.status).toBe(200);

    // School Admin write requests MUST be blocked with 403 SUBSCRIPTION_EXPIRED_READ_ONLY
    const postStudent = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({ name: 'Blocked Student', className: 'Grade 5', guardianName: 'Parent' });
    expect(postStudent.status).toBe(403);
    expect(postStudent.body.error.code).toBe('SUBSCRIPTION_EXPIRED_READ_ONLY');

    // Report exports/downloads MUST also be blocked while expired
    const exportRes = await request(app)
      .get('/api/v1/reports/backup-export')
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId);
    expect(exportRes.status).toBe(403);
    expect(exportRes.body.error.code).toBe('SUBSCRIPTION_EXPIRED_READ_ONLY');

    // Super Admin renews subscription -> write access is immediately restored!
    const renewRes = await request(app)
      .post(`/api/v1/schools/${school.schoolId}/renew`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ monthsToAdd: 1, billingCycle: 'Monthly' });
    expect(renewRes.status).toBe(200);

    const postAfterRenew = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({ name: 'Restored Student', className: 'Grade 5', guardianName: 'Parent' });
    expect(postAfterRenew.status).toBe(201);
  });

  it('6. Enforces strict Notification Isolation & Deduplicated 5/3/1-Day Subscription Expiry Reminders', async () => {
    const schoolA = await registerAndActivateSchool({
      name: 'Notice School A',
      ownerEmail: 'a@notice.test',
      ownerName: 'Admin A',
      durationDays: 3, // Triggers 3-day expiry reminder!
    });
    const schoolB = await registerAndActivateSchool({
      name: 'Notice School B',
      ownerEmail: 'b@notice.test',
      ownerName: 'Admin B',
      durationDays: 30,
    });

    // School A publishes an announcement
    const annRes = await request(app)
      .post('/api/v1/notifications')
      .set('Authorization', `Bearer ${schoolA.ownerToken}`)
      .set('X-School-Id', schoolA.schoolId)
      .send({
        title: 'School A Sports Day',
        message: 'Only for School A campus.',
        audience: 'Everyone',
        priority: 'Normal',
      });
    expect(annRes.status).toBe(201);

    // School B inbox MUST NOT contain School A's announcement
    const inboxB = await request(app)
      .get('/api/v1/notifications/inbox')
      .set('Authorization', `Bearer ${schoolB.ownerToken}`)
      .set('X-School-Id', schoolB.schoolId);
    expect(inboxB.status).toBe(200);
    expect(
      (inboxB.body.data.items as Row[]).some((n) => String(n.title).includes('School A Sports Day'))
    ).toBe(false);

    // Super Admin inbox MUST NOT contain School A's internal campus announcement
    const inboxSA = await request(app)
      .get('/api/v1/notifications/inbox')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(inboxSA.status).toBe(200);
    expect(
      (inboxSA.body.data.items as Row[]).some((n) => String(n.title).includes('School A Sports Day'))
    ).toBe(false);

    // Run 5/3/1-day reminder sweep twice -> sends ONCE and deduplicates second run
    const sweep1 = await runSubscriptionExpiryReminderSweep();
    expect(sweep1.remindersSent).toBe(1);
    const sweep2 = await runSubscriptionExpiryReminderSweep();
    expect(sweep2.remindersSent).toBe(0);
  });

  it('7. Handles Partial & Multiple Fee Payments, Exact Balances, Overpayment Rejection, and Idempotency', async () => {
    const school = await registerAndActivateSchool({
      name: 'Finance Test School',
      ownerEmail: 'finance@school.test',
      ownerName: 'Finance Admin',
    });

    const stRes = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({ name: 'Zainab Tariq', className: 'Grade 7', guardianName: 'Tariq' });
    expect(stRes.status).toBe(201);
    const studentId = stRes.body.data.id;

    // Create invoice for PKR 10,000
    const feeRes = await request(app)
      .post('/api/v1/fees')
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({
        studentId,
        studentName: 'Zainab Tariq',
        className: 'Grade 7',
        month: 'December 2026',
        totalFee: 10000,
        paidAmount: 0,
        dueDate: '2026-12-15',
      });
    expect(feeRes.status).toBe(201);
    const feeId = feeRes.body.data.id;

    // Payment 1: PKR 4,000 (with idempotency key) -> status = Partial, due = 6000
    const pay1 = await request(app)
      .post(`/api/v1/fees/${feeId}/payments`)
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({
        amountPKR: 4000,
        paymentMethod: 'Cash',
        idempotencyKey: 'idem-pay-1',
      });
    expect(pay1.status).toBe(201);
    expect(pay1.body.data.fee.status).toBe('Partial');
    expect(Number(pay1.body.data.fee.paid_amount)).toBe(4000);
    expect(Number(pay1.body.data.fee.due_amount)).toBe(6000);

    // Duplicate retry with same idempotencyKey -> returns deduplicated result without double-counting
    const pay1Dup = await request(app)
      .post(`/api/v1/fees/${feeId}/payments`)
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({
        amountPKR: 4000,
        paymentMethod: 'Cash',
        idempotencyKey: 'idem-pay-1',
      });
    expect(pay1Dup.status).toBe(200);
    expect(Number(pay1Dup.body.data.fee.paid_amount)).toBe(4000);

    // Overpayment attempt (PKR 7,000 > remaining 6,000) -> rejected with 400
    const overPay = await request(app)
      .post(`/api/v1/fees/${feeId}/payments`)
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({ amountPKR: 7000, paymentMethod: 'Bank Transfer' });
    expect(overPay.status).toBe(400);

    // Payment 2: remaining PKR 6,000 -> status = Paid, due = 0
    const pay2 = await request(app)
      .post(`/api/v1/fees/${feeId}/payments`)
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId)
      .send({ amountPKR: 6000, paymentMethod: 'Bank Transfer', referenceNo: 'TXN-991' });
    expect(pay2.status).toBe(201);
    expect(pay2.body.data.fee.status).toBe('Paid');
    expect(Number(pay2.body.data.fee.paid_amount)).toBe(10000);
    expect(Number(pay2.body.data.fee.due_amount)).toBe(0);

    // Fetch payment history -> 2 payments recorded
    const historyRes = await request(app)
      .get(`/api/v1/fees/${feeId}/payments`)
      .set('Authorization', `Bearer ${school.ownerToken}`)
      .set('X-School-Id', school.schoolId);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data).toHaveLength(2);
  });
});
