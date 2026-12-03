import { Router } from 'express';
import { getSetupStatus } from '../config/env.ts';
import { attendanceRouter } from '../modules/attendance/attendance.routes.ts';
import { authRouter } from '../modules/auth/auth.routes.ts';
import { classesRouter } from '../modules/classes/classes.routes.ts';
import { examinationsRouter, resultsRouter } from '../modules/examinations/examinations.routes.ts';
import { feesRouter } from '../modules/fees/fees.routes.ts';
import { membershipsRouter } from '../modules/memberships/memberships.routes.ts';
import { notificationsRouter } from '../modules/notifications/notifications.routes.ts';
import { reportsRouter } from '../modules/reports/reports.routes.ts';
import { permissionsRouter, rolesRouter } from '../modules/roles/roles.routes.ts';
import { schoolsRouter } from '../modules/schools/schools.routes.ts';
import { publicRouter, settingsRouter } from '../modules/settings/settings.routes.ts';
import { parentsRouter, staffRouter } from '../modules/staff/staff.routes.ts';
import { studentsRouter } from '../modules/students/students.routes.ts';
import { teachersRouter } from '../modules/teachers/teachers.routes.ts';
import { timetableRouter } from '../modules/timetable/timetable.routes.ts';
import { uploadsRouter } from '../modules/uploads/uploads.routes.ts';
import { usersRouter } from '../modules/users/users.routes.ts';
import { sendSuccess } from '../utils/errors.ts';

export const v1Router = Router();

// Health & setup readiness check (never reveals any secret values)
v1Router.get('/health', (_req, res) => {
  sendSuccess(res, {
    status: 'ok',
    timestamp: new Date().toISOString(),
    setup: getSetupStatus(),
  });
});

// Public marketing CMS & demo enquiries
v1Router.use('/public', publicRouter);

// Custom Authentication & Identity
v1Router.use('/auth', authRouter);
v1Router.use('/users', usersRouter);

// Multi-Tenant Schools, Memberships & RBAC
v1Router.use('/schools', schoolsRouter);
v1Router.use('/memberships', membershipsRouter);
v1Router.use('/roles', rolesRouter);
v1Router.use('/permissions', permissionsRouter);

// School Management ERP Modules
v1Router.use('/students', studentsRouter);
v1Router.use('/teachers', teachersRouter);
v1Router.use('/staff', staffRouter);
v1Router.use('/parents', parentsRouter);
v1Router.use('/classes', classesRouter);
v1Router.use('/attendance', attendanceRouter);
v1Router.use('/fees', feesRouter);
v1Router.use('/examinations', examinationsRouter);
v1Router.use('/results', resultsRouter);
v1Router.use('/timetable', timetableRouter);
v1Router.use('/notifications', notificationsRouter);
v1Router.use('/reports', reportsRouter);
v1Router.use('/uploads', uploadsRouter);
v1Router.use('/settings', settingsRouter);
