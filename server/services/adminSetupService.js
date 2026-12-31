import { cleanText, validateBootstrapAdminInput } from '../utils/validation.js';

export const INITIAL_ADMIN_BOOTSTRAP_KEY = 'INITIAL_ADMIN_BOOTSTRAP';
export const BOOTSTRAP_ADVISORY_LOCK_ID = 940217;

export async function assertBootstrapAllowed(client) {
  await client.query(`SELECT pg_advisory_xact_lock($1)`, [BOOTSTRAP_ADVISORY_LOCK_ID]);

  const existingAdminRes = await client.query(
    `SELECT user_id, college_email
     FROM users
     WHERE role = 'ADMIN'
     LIMIT 1`
  );
  const existingAdmin = existingAdminRes.rows[0];
  if (existingAdmin) {
    const err = new Error(
      `Bootstrap refused: an Administrator account already exists (${existingAdmin.college_email}). Initial setup is permanently disabled; use "npm run promote-admin -- <college_email>" to appoint subsequent administrators.`
    );
    err.statusCode = 409;
    err.code = 'ADMIN_ALREADY_EXISTS';
    throw err;
  }

  const setupTableRes = await client.query(`SELECT to_regclass('public.platform_setup') AS tbl`);
  const hasPlatformSetupTable = Boolean(setupTableRes.rows[0]?.tbl);

  if (hasPlatformSetupTable) {
    const lockRes = await client.query(
      `SELECT setup_key, completed_at
       FROM platform_setup
       WHERE setup_key = $1
       LIMIT 1`,
      [INITIAL_ADMIN_BOOTSTRAP_KEY]
    );
    const lockRow = lockRes.rows[0];
    if (lockRow) {
      const err = new Error(
        `Bootstrap permanently disabled: initial administrator setup was already completed on ${new Date(
          lockRow.completed_at
        ).toISOString()}. Use "npm run promote-admin -- <college_email>" for subsequent administrator appointments.`
      );
      err.statusCode = 409;
      err.code = 'BOOTSTRAP_PERMANENTLY_DISABLED';
      throw err;
    }
  }

  const auditLockRes = await client.query(
    `SELECT audit_id, created_at
     FROM audit_logs
     WHERE action = 'BOOTSTRAP_INITIAL_ADMIN'
     LIMIT 1`
  );
  if (auditLockRes.rows[0]) {
    const err = new Error(
      'Bootstrap permanently disabled: initial administrator bootstrap has already been recorded in audit logs. Use "npm run promote-admin -- <college_email>" for subsequent administrator appointments.'
    );
    err.statusCode = 409;
    err.code = 'BOOTSTRAP_PERMANENTLY_DISABLED';
    throw err;
  }

  return { allowed: true, hasPlatformSetupTable };
}

export async function bootstrapInitialAdmin({ client, firebaseAuth, input }) {
  const { hasPlatformSetupTable } = await assertBootstrapAllowed(client);

  const { isValid, errors, data } = validateBootstrapAdminInput(input, { requirePassword: false });
  if (!isValid) {
    const firstError = Object.values(errors)[0] || 'Invalid initial administrator input.';
    const err = new Error(firstError);
    err.statusCode = 400;
    err.validationErrors = errors;
    throw err;
  }

  const conflictRes = await client.query(
    `SELECT user_id, role, college_email, college_id, enrollment_number
     FROM users
     WHERE LOWER(college_email) = $1 OR college_id = $2 OR enrollment_number = $3
     LIMIT 1`,
    [data.college_email, data.college_id, data.enrollment_number]
  );
  const conflict = conflictRes.rows[0];
  if (conflict) {
    const err = new Error(
      `Conflict: a user with this email, College ID, or Staff/Enrollment ID already exists in PostgreSQL (role: ${conflict.role}). If promoting an existing registered user, run "npm run promote-admin -- ${conflict.college_email}".`
    );
    err.statusCode = 409;
    throw err;
  }

  let firebaseUid = null;
  let firebaseCreated = false;

  try {
    const existingFbUser = await firebaseAuth.getUserByEmail(data.college_email);
    firebaseUid = existingFbUser.uid;
  } catch (fbLookupErr) {
    if (fbLookupErr?.code !== 'auth/user-not-found') {
      throw fbLookupErr;
    }
  }

  if (firebaseUid) {
    const uidConflictRes = await client.query(
      `SELECT user_id, college_email FROM users WHERE firebase_uid = $1 LIMIT 1`,
      [firebaseUid]
    );
    if (uidConflictRes.rows[0]) {
      const err = new Error(
        `This Firebase user (${data.college_email}) is already linked to PostgreSQL account "${uidConflictRes.rows[0].college_email}". Use "npm run promote-admin -- ${uidConflictRes.rows[0].college_email}" instead.`
      );
      err.statusCode = 409;
      throw err;
    }
  } else {
    if (!data.password || data.password.length < 8) {
      const err = new Error(
        'Administrator password (at least 8 characters) is required to create the Firebase Authentication account.'
      );
      err.statusCode = 400;
      throw err;
    }
    const createdFbUser = await firebaseAuth.createUser({
      email: data.college_email,
      password: data.password,
      displayName: data.full_name,
      emailVerified: true,
    });
    firebaseUid = createdFbUser.uid;
    firebaseCreated = true;
  }

  try {
    const insertRes = await client.query(
      `INSERT INTO users (
         firebase_uid, full_name, college_id, enrollment_number,
         department, academic_year, college_email, mobile, role, account_status, status_reason
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ADMIN', 'ACTIVE', 'Initial administrator created via one-time bootstrap CLI')
       RETURNING user_id, firebase_uid, full_name, college_id, enrollment_number,
                 department, academic_year, college_email, mobile, role, account_status, created_at`,
      [
        firebaseUid,
        data.full_name,
        data.college_id,
        data.enrollment_number,
        data.department,
        data.academic_year,
        data.college_email,
        data.mobile,
      ]
    );
    const createdAdmin = insertRes.rows[0];

    if (hasPlatformSetupTable) {
      await client.query(
        `INSERT INTO platform_setup (setup_key, completed_by_user_id, metadata)
         VALUES ($1, $2, $3::jsonb)`,
        [
          INITIAL_ADMIN_BOOTSTRAP_KEY,
          createdAdmin.user_id,
          JSON.stringify({
            college_email: createdAdmin.college_email,
            college_id: createdAdmin.college_id,
            firebase_created: firebaseCreated,
          }),
        ]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, new_data)
       VALUES ($1, NULL, 'BOOTSTRAP_INITIAL_ADMIN', 'users', $1, $2::jsonb)`,
      [
        createdAdmin.user_id,
        JSON.stringify({
          college_id: createdAdmin.college_id,
          college_email: createdAdmin.college_email,
          role: 'ADMIN',
          account_status: 'ACTIVE',
          bootstrap_locked: true,
        }),
      ]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message)
       VALUES ($1, 'Initial Administrator Account Created', $2)`,
      [
        createdAdmin.user_id,
        'Your FindIt initial administrator account is active. One-time bootstrap setup is now permanently disabled.',
      ]
    );

    return { admin: createdAdmin, firebaseCreated };
  } catch (dbErr) {
    if (firebaseCreated && firebaseUid) {
      await firebaseAuth.deleteUser(firebaseUid).catch(() => {});
    }
    throw dbErr;
  }
}

export async function promoteExistingAdmin({ client, collegeEmail }) {
  const email = cleanText(collegeEmail).toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const err = new Error('Please supply a valid college email address.');
    err.statusCode = 400;
    throw err;
  }

  const existingRes = await client.query(
    `SELECT user_id, full_name, college_id, college_email, role, account_status
     FROM users
     WHERE LOWER(college_email) = $1
     FOR UPDATE`,
    [email]
  );
  const existing = existingRes.rows[0];
  if (!existing) {
    const err = new Error(
      `No user found with email "${email}". If setting up the very first Admin on a fresh database, run "npm run bootstrap-admin". Otherwise, register the account via Firebase first before promoting.`
    );
    err.statusCode = 404;
    throw err;
  }

  if (existing.role === 'ADMIN' && existing.account_status === 'ACTIVE') {
    const err = new Error(`User "${existing.college_email}" is already an ACTIVE administrator.`);
    err.statusCode = 409;
    throw err;
  }

  const res = await client.query(
    `UPDATE users
     SET role = 'ADMIN', account_status = 'ACTIVE', status_reason = 'Assigned administrator role via CLI'
     WHERE user_id = $1
     RETURNING user_id, full_name, college_id, college_email, role, account_status`,
    [existing.user_id]
  );
  const updated = res.rows[0];

  await client.query(
    `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
     VALUES ($1, NULL, 'PROMOTE_ADMIN_CLI', 'users', $1, $2::jsonb, $3::jsonb)`,
    [
      existing.user_id,
      JSON.stringify({ role: existing.role, account_status: existing.account_status }),
      JSON.stringify({ role: 'ADMIN', account_status: 'ACTIVE' }),
    ]
  );

  await client.query(
    `INSERT INTO notifications (user_id, title, message)
     VALUES ($1, 'Administrator Role Assigned', $2)`,
    [
      existing.user_id,
      'Your FindIt account has been granted active Administrator access via the campus server CLI.',
    ]
  );

  const setupTableRes = await client.query(`SELECT to_regclass('public.platform_setup') AS tbl`);
  if (setupTableRes.rows[0]?.tbl) {
    await client.query(
      `INSERT INTO platform_setup (setup_key, completed_by_user_id, metadata)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (setup_key) DO NOTHING`,
      [
        INITIAL_ADMIN_BOOTSTRAP_KEY,
        existing.user_id,
        JSON.stringify({ locked_via_promote_admin: true, college_email: existing.college_email }),
      ]
    );
  }

  return updated;
}
