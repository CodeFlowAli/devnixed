/**
 * Isolated Demo School seed script (with optional --reset flag).
 * Completely separate from production Super Admin credentials and real customer schools.
 *
 * Usage:
 *   SEED_DEMO_PASSWORD="YourStrongPassword123!" npm run seed
 *   SEED_DEMO_PASSWORD="YourStrongPassword123!" npx tsx backend/src/scripts/seed.ts --reset
 */
import dotenv from 'dotenv';
import { getSupabaseClient } from '../config/supabase.ts';
import { upsertSchoolMembershipSafe } from '../services/membership-helper.ts';
import { hashPassword } from '../utils/crypto.ts';

dotenv.config();

const DEMO_SCHOOL_CODE = 'DEMO-ACADEMY';

async function resetDemoSchool(supabase: ReturnType<typeof getSupabaseClient>) {
  const { data: existing } = await supabase
    .from('schools')
    .select('id, name')
    .eq('code', DEMO_SCHOOL_CODE)
    .maybeSingle();

  if (!existing) {
    console.log('No existing demo school found to reset.');
    return;
  }

  console.log(`Resetting isolated demo school "${existing.name}" (${existing.id})...`);
  await supabase.from('schools').delete().eq('id', existing.id);
}

async function runSeed() {
  const seedPassword = process.env.SEED_DEMO_PASSWORD;
  if (!seedPassword || seedPassword.length < 8) {
    console.error(
      'Please supply SEED_DEMO_PASSWORD (min 8 chars) in your environment when running the seed script.'
    );
    process.exit(1);
  }

  const shouldReset = process.argv.includes('--reset');
  const supabase = getSupabaseClient();

  if (shouldReset) {
    await resetDemoSchool(supabase);
  }

  const passwordHash = await hashPassword(seedPassword);
  const today = new Date().toISOString().slice(0, 10);
  const endIso = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

  console.log('Seeding isolated DevNixEdu Demo School with multi-role portal accounts...');

  const { data: school, error: schErr } = await supabase
    .from('schools')
    .upsert(
      {
        name: 'DevNixEdu Model Demo Academy',
        code: DEMO_SCHOOL_CODE,
        city: 'Lahore',
        address: '42-B Model Town Link Road, Lahore',
        plan: 'Standard',
        billing_cycle: 'Monthly',
        max_students: 600,
        monthly_student_limit: 200,
        max_teachers: 30,
        max_additional_owners: 5,
        monthly_fee_pkr: 3499,
        status: 'Active',
        subscription_status: 'active',
        subscription_start: today,
        subscription_end: endIso,
        admin_name: 'Hina Siddiqui (Demo Owner)',
        owner_email: 'demo.owner@devnixedu.demo',
        owner_phone: '+92-300-4411220',
        payment_status: 'Paid',
      },
      { onConflict: 'code' }
    )
    .select('*')
    .single();

  if (schErr || !school) {
    throw new Error(`Failed to seed demo school: ${schErr?.message}`);
  }

  await supabase.from('school_brandings').upsert(
    {
      school_id: school.id,
      school_name: school.name,
      logo_text: 'DMA',
      address: school.address,
      phone: school.owner_phone,
      email: school.owner_email,
      principal_name: school.admin_name,
      principal_signature: 'Hina Siddiqui',
      stamp_label: `${school.name.toUpperCase()} DEMO STAMP`,
    },
    { onConflict: 'school_id' }
  );

  // 1. Primary School Owner
  const demoUsers = [
    {
      full_name: 'Hina Siddiqui (Demo Owner)',
      email: 'demo.owner@devnixedu.demo',
      phone: '+92-300-4411220',
      designation: 'Primary School Owner',
    },
    {
      full_name: 'Salman Qureshi (Demo Partner)',
      email: 'demo.partner@devnixedu.demo',
      phone: '+92-300-4411221',
      designation: 'School Partner',
    },
    {
      full_name: 'Usman Tariq (Demo Teacher)',
      email: 'demo.teacher@devnixedu.demo',
      phone: '+92-300-4411222',
      designation: 'Mathematics Teacher',
    },
    {
      full_name: 'Tariq Raza (Demo Parent)',
      email: 'demo.parent@devnixedu.demo',
      phone: '+92-300-4411223',
      designation: 'Parent / Guardian',
    },
    {
      full_name: 'Hamza Raza (Demo Student)',
      email: 'demo.student@devnixedu.demo',
      phone: '+92-300-4411224',
      designation: 'Student',
    },
  ];

  const userIdsByEmail = new Map<string, string>();
  for (const u of demoUsers) {
    const { data: userRow, error: uErr } = await supabase
      .from('users')
      .upsert(
        {
          ...u,
          password_hash: passwordHash,
          is_email_verified: true,
          is_active: true,
          status: 'Active',
        },
        { onConflict: 'email' }
      )
      .select('id, email')
      .single();
    if (uErr || !userRow) throw new Error(`Failed to seed user ${u.email}: ${uErr?.message}`);
    userIdsByEmail.set(userRow.email, userRow.id);
  }

  // Primary Owner & Partner memberships
  await upsertSchoolMembershipSafe(supabase, {
    user_id: userIdsByEmail.get('demo.owner@devnixedu.demo')!,
    school_id: school.id,
    role_name: 'School Admin',
    designation: 'Primary School Owner',
    permissions: [
      'branding',
      'academics',
      'students',
      'teachers',
      'attendance',
      'exams',
      'timetable',
      'fees',
      'expenses',
      'documents',
      'announcements',
      'reports',
      'staff-access',
      'security',
    ],
    status: 'Active',
    is_default: true,
    is_primary_owner: true,
    owner_access_level: 'Primary Owner',
  });

  await upsertSchoolMembershipSafe(supabase, {
    user_id: userIdsByEmail.get('demo.partner@devnixedu.demo')!,
    school_id: school.id,
    role_name: 'School Partner',
    designation: 'Managing Partner',
    permissions: ['dashboard', 'students', 'teachers', 'attendance', 'exams', 'fees', 'reports'],
    status: 'Active',
    is_default: true,
    is_primary_owner: false,
    owner_access_level: 'Partner',
  });

  // Classes & Fee Structures
  await supabase.from('classes').upsert(
    [
      {
        school_id: school.id,
        class_name: 'Grade 9',
        section: 'A',
        class_teacher: 'Usman Tariq (Demo Teacher)',
        subjects: ['Mathematics', 'English', 'Science', 'Computer', 'Urdu'],
        room: 'Room 101',
      },
      {
        school_id: school.id,
        class_name: 'Grade 10',
        section: 'A',
        class_teacher: 'Usman Tariq (Demo Teacher)',
        subjects: ['Mathematics', 'English', 'Science', 'Computer', 'Urdu'],
        room: 'Room 102',
      },
    ],
    { onConflict: 'school_id,class_name,section' }
  );

  // Teacher record + Teacher membership
  const teacherUserId = userIdsByEmail.get('demo.teacher@devnixedu.demo')!;
  await supabase.from('teachers').upsert(
    {
      school_id: school.id,
      user_id: teacherUserId,
      employee_id: 'DEMO-TCH-001',
      name: 'Usman Tariq (Demo Teacher)',
      subject: 'Mathematics',
      assigned_classes: 'Grade 9, Grade 10',
      qualification: 'M.Sc Mathematics',
      phone: '+92-300-4411222',
      email: 'demo.teacher@devnixedu.demo',
      salary_pkr: 65000,
      status: 'Active',
    },
    { onConflict: 'school_id,employee_id' }
  );

  await upsertSchoolMembershipSafe(supabase, {
    user_id: teacherUserId,
    school_id: school.id,
    role_name: 'Teacher',
    designation: 'Mathematics Teacher',
    permissions: ['students', 'attendance', 'exams', 'timetable', 'announcements', 'reports'],
    assigned_classes: ['Grade 9', 'Grade 10'],
    status: 'Active',
  });

  // Student record + Student & Parent memberships
  const studentUserId = userIdsByEmail.get('demo.student@devnixedu.demo')!;
  const parentUserId = userIdsByEmail.get('demo.parent@devnixedu.demo')!;

  const { data: studentRow } = await supabase
    .from('students')
    .upsert(
      {
        school_id: school.id,
        user_id: studentUserId,
        admission_no: 'DEMO-2026-001',
        name: 'Hamza Raza (Demo Student)',
        gender: 'Male',
        dob: '2011-04-12',
        class_name: 'Grade 9',
        section: 'A',
        guardian_name: 'Tariq Raza (Demo Parent)',
        guardian_relation: 'Father',
        guardian_email: 'demo.parent@devnixedu.demo',
        student_email: 'demo.student@devnixedu.demo',
        phone: '+92-300-4411223',
        fee_status: 'Partial',
        status: 'Active',
      },
      { onConflict: 'school_id,admission_no' }
    )
    .select('id')
    .single();

  if (studentRow) {
    await upsertSchoolMembershipSafe(supabase, {
      user_id: studentUserId,
      school_id: school.id,
      role_name: 'Student',
      designation: 'Student',
      permissions: ['students', 'attendance', 'exams', 'timetable', 'fees', 'announcements', 'reports'],
      linked_student_ids: [studentRow.id],
      status: 'Active',
    });

    await upsertSchoolMembershipSafe(supabase, {
      user_id: parentUserId,
      school_id: school.id,
      role_name: 'Parent',
      designation: 'Parent / Guardian',
      permissions: ['students', 'attendance', 'exams', 'timetable', 'fees', 'announcements', 'reports'],
      linked_student_ids: [studentRow.id],
      status: 'Active',
    });
  }

  console.log('Isolated Demo School seeded successfully:');
  console.log(`  School:  ${school.name} (${school.id})`);
  console.log('  Owner:   demo.owner@devnixedu.demo');
  console.log('  Partner: demo.partner@devnixedu.demo');
  console.log('  Teacher: demo.teacher@devnixedu.demo');
  console.log('  Parent:  demo.parent@devnixedu.demo');
  console.log('  Student: demo.student@devnixedu.demo');
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
