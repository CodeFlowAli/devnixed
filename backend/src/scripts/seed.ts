/**
 * Optional CLI seed script to populate sample multi-school data (School A & School B)
 * into your configured Supabase PostgreSQL database after running SQL migrations.
 *
 * Usage:
 *   SEED_DEMO_PASSWORD="YourStrongPassword123!" npm run seed
 */
import dotenv from 'dotenv';
import { getSupabaseClient } from '../config/supabase.ts';
import { hashPassword } from '../utils/crypto.ts';

dotenv.config();

async function runSeed() {
  const seedPassword = process.env.SEED_DEMO_PASSWORD;
  if (!seedPassword || seedPassword.length < 8) {
    console.error(
      'Please supply SEED_DEMO_PASSWORD (min 8 chars) in your environment when running the seed script.'
    );
    process.exit(1);
  }

  const supabase = getSupabaseClient();
  const passwordHash = await hashPassword(seedPassword);

  console.log('Seeding multi-school SaaS sample tenants into Supabase PostgreSQL...');

  const schoolsToSeed = [
    {
      name: 'Al-Noor Grammar School',
      code: 'ALNOOR',
      city: 'Lahore',
      address: '42-B Model Town Link Road, Lahore',
      plan: 'Standard',
      billing_cycle: 'Monthly',
      max_students: 600,
      monthly_fee_pkr: 3499,
      status: 'Active',
      admin_name: 'Hina Siddiqui',
      owner_email: 'admin@alnoor.edu.pk',
      owner_phone: '+92-300-4411220',
      payment_status: 'Paid',
    },
    {
      name: 'Crescent Science Academy',
      code: 'CRESCENT',
      city: 'Islamabad',
      address: 'Street 14, Sector F-8/3, Islamabad',
      plan: 'Premium',
      billing_cycle: 'Yearly',
      max_students: 1500,
      monthly_fee_pkr: 4999,
      status: 'Active',
      admin_name: 'Kamran Tariq',
      owner_email: 'owner@crescent.edu.pk',
      owner_phone: '+92-321-8899001',
      payment_status: 'Paid',
    },
  ];

  for (const sch of schoolsToSeed) {
    const { data: school, error: schErr } = await supabase
      .from('schools')
      .upsert(sch, { onConflict: 'code' })
      .select('*')
      .single();

    if (schErr || !school) {
      throw new Error(`Failed to seed school ${sch.name}: ${schErr?.message}`);
    }

    await supabase.from('school_brandings').upsert(
      {
        school_id: school.id,
        school_name: school.name,
        logo_text: sch.code.slice(0, 3),
        address: sch.address,
        phone: sch.owner_phone,
        email: sch.owner_email,
        principal_name: sch.admin_name,
        principal_signature: sch.admin_name,
        stamp_label: `${school.name.toUpperCase()} OFFICIAL STAMP`,
      },
      { onConflict: 'school_id' }
    );

    const { data: ownerUser, error: uErr } = await supabase
      .from('users')
      .upsert(
        {
          full_name: sch.admin_name,
          email: sch.owner_email,
          password_hash: passwordHash,
          phone: sch.owner_phone,
          designation: 'School Administrator',
          is_email_verified: true,
          is_active: true,
          status: 'Active',
        },
        { onConflict: 'email' }
      )
      .select('*')
      .single();

    if (uErr || !ownerUser) {
      throw new Error(`Failed to seed school admin ${sch.owner_email}: ${uErr?.message}`);
    }

    await supabase.from('school_memberships').upsert(
      {
        user_id: ownerUser.id,
        school_id: school.id,
        role_name: 'School Admin',
        designation: 'School Administrator',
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
      },
      { onConflict: 'user_id,school_id' }
    );

    await supabase.from('classes').upsert(
      [
        {
          school_id: school.id,
          class_name: 'Grade 9',
          section: 'A',
          class_teacher: 'Senior Faculty',
          subjects: ['Mathematics', 'English', 'Science', 'Computer', 'Urdu'],
          room: 'Room 101',
        },
        {
          school_id: school.id,
          class_name: 'Grade 10',
          section: 'A',
          class_teacher: 'Senior Faculty',
          subjects: ['Mathematics', 'English', 'Science', 'Computer', 'Urdu'],
          room: 'Room 102',
        },
      ],
      { onConflict: 'school_id,class_name,section' }
    );

    await supabase.from('students').upsert(
      {
        school_id: school.id,
        admission_no: `${sch.code}-2026-001`,
        name: sch.code === 'ALNOOR' ? 'Hamza Raza' : 'Ayesha Salman',
        gender: sch.code === 'ALNOOR' ? 'Male' : 'Female',
        class_name: 'Grade 9',
        section: 'A',
        guardian_name: sch.code === 'ALNOOR' ? 'Tariq Raza' : 'Salman Malik',
        phone: sch.owner_phone,
        fee_status: 'Paid',
        status: 'Active',
      },
      { onConflict: 'school_id,admission_no' }
    );

    console.log(`Seeded school "${school.name}" (${school.id}) & admin "${sch.owner_email}".`);
  }

  console.log('Multi-school seed completed successfully.');
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
