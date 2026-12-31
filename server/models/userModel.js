import { query, withTransaction } from '../config/db.js';
import { canTransitionAccountStatus } from '../utils/workflows.js';

export async function findUserByFirebaseUid(firebaseUid) {
  const { rows } = await query(
    `SELECT user_id, firebase_uid, full_name, college_id, enrollment_number,
            department, academic_year, college_email, mobile, role,
            account_status, status_reason, created_at, updated_at
     FROM users
     WHERE firebase_uid = $1`,
    [firebaseUid]
  );
  return rows[0] || null;
}

export async function findUserById(userId) {
  const { rows } = await query(
    `SELECT user_id, firebase_uid, full_name, college_id, enrollment_number,
            department, academic_year, college_email, mobile, role,
            account_status, status_reason, created_at, updated_at
     FROM users
     WHERE user_id = $1`,
    [userId]
  );
  return rows[0] || null;
}

// Note: College ID verification relies on Admin review in this campus workflow.
// An institutional student roster API or domain-verified SSO hook can plug in here later.
export async function createStudentProfile({ firebaseUid, profile }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (
         firebase_uid, full_name, college_id, enrollment_number,
         department, academic_year, college_email, mobile, role, account_status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'STUDENT', 'PENDING')
       RETURNING user_id, firebase_uid, full_name, college_id, enrollment_number,
                 department, academic_year, college_email, mobile, role,
                 account_status, status_reason, created_at, updated_at`,
      [
        firebaseUid,
        profile.full_name,
        profile.college_id,
        profile.enrollment_number,
        profile.department,
        profile.academic_year,
        profile.college_email,
        profile.mobile,
      ]
    );

    const created = rows[0];

    await client.query(
      `INSERT INTO notifications (user_id, title, message)
       VALUES ($1, 'Registration Submitted for Verification', $2)`,
      [
        created.user_id,
        'Your FindIt student registration was received and is awaiting campus administrator verification.',
      ]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message)
       SELECT user_id, 'New Student Pending Verification', $1
       FROM users
       WHERE role = 'ADMIN' AND account_status = 'ACTIVE'`,
      [`${created.full_name} (${created.college_id}) registered and is awaiting account verification.`]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, new_data)
       VALUES ($1, $1, 'REGISTER_STUDENT', 'users', $1, $2::jsonb)`,
      [
        created.user_id,
        JSON.stringify({
          college_id: created.college_id,
          enrollment_number: created.enrollment_number,
          role: created.role,
          account_status: created.account_status,
        }),
      ]
    );

    return created;
  });
}

export async function updateOwnProfile(userId, profile) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT user_id, full_name, department, academic_year, mobile
       FROM users
       WHERE user_id = $1`,
      [userId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return null;
    }

    const { rows } = await client.query(
      `UPDATE users
       SET full_name = $1, department = $2, academic_year = $3, mobile = $4
       WHERE user_id = $5
       RETURNING user_id, firebase_uid, full_name, college_id, enrollment_number,
                 department, academic_year, college_email, mobile, role,
                 account_status, status_reason, created_at, updated_at`,
      [profile.full_name, profile.department, profile.academic_year, profile.mobile, userId]
    );
    const updated = rows[0];

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $1, 'UPDATE_OWN_PROFILE', 'users', $1, $2::jsonb, $3::jsonb)`,
      [
        userId,
        JSON.stringify({
          full_name: existing.full_name,
          department: existing.department,
          academic_year: existing.academic_year,
          mobile: existing.mobile,
        }),
        JSON.stringify({
          full_name: updated.full_name,
          department: updated.department,
          academic_year: updated.academic_year,
          mobile: updated.mobile,
        }),
      ]
    );

    return updated;
  });
}

export async function listStudents({ search = '', status = '' }) {
  const conditions = [`role = 'STUDENT'`];
  const params = [];

  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(full_name ILIKE $${idx} OR college_id ILIKE $${idx} OR enrollment_number ILIKE $${idx} OR college_email ILIKE $${idx})`
    );
  }

  if (status && status !== 'ALL') {
    params.push(status);
    conditions.push(`account_status = $${params.length}`);
  }

  const { rows } = await query(
    `SELECT u.user_id, u.full_name, u.college_id, u.enrollment_number,
            u.department, u.academic_year, u.college_email, u.mobile,
            u.role, u.account_status, u.status_reason, u.created_at, u.updated_at,
            (SELECT COUNT(*) FROM items i WHERE i.user_id = u.user_id)::int AS report_count,
            (SELECT COUNT(*) FROM claims c WHERE c.claimant_id = u.user_id)::int AS claim_count
     FROM users u
     WHERE ${conditions.join(' AND ')}
     ORDER BY u.created_at DESC`,
    params
  );

  return rows;
}

export async function getStudentDetailForAdmin(studentId) {
  const { rows: studentRows } = await query(
    `SELECT user_id, full_name, college_id, enrollment_number,
            department, academic_year, college_email, mobile, role,
            account_status, status_reason, created_at, updated_at
     FROM users
     WHERE user_id = $1 AND role = 'STUDENT'`,
    [studentId]
  );
  const student = studentRows[0] || null;
  if (!student) return null;

  const { rows: reports } = await query(
    `SELECT i.item_id, i.item_name, i.report_type, i.location, i.item_date,
            i.moderation_status, i.item_status, i.created_at, c.category_name
     FROM items i
     INNER JOIN categories c ON c.category_id = i.category_id
     WHERE i.user_id = $1
     ORDER BY i.created_at DESC`,
    [studentId]
  );

  const { rows: claims } = await query(
    `SELECT cl.claim_id, cl.item_id, cl.claim_status, cl.admin_remark, cl.created_at,
            i.item_name, i.report_type, i.item_status
     FROM claims cl
     INNER JOIN items i ON i.item_id = cl.item_id
     WHERE cl.claimant_id = $1
     ORDER BY cl.created_at DESC`,
    [studentId]
  );

  const { rows: history } = await query(
    `SELECT a.audit_id, a.action, a.old_data, a.new_data, a.created_at,
            actor.full_name AS actor_name, actor.college_id AS actor_college_id
     FROM audit_logs a
     LEFT JOIN users actor ON actor.user_id = a.performed_by
     WHERE a.table_name = 'users' AND a.record_id = $1
     ORDER BY a.created_at DESC`,
    [studentId]
  );

  return { student, reports, claims, history };
}

export async function adminUpdateStudentStatus({ studentId, nextStatus, reason, adminUserId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT user_id, full_name, role, account_status, status_reason
       FROM users
       WHERE user_id = $1
       FOR UPDATE`,
      [studentId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Student account not found.');
      err.statusCode = 404;
      throw err;
    }
    if (existing.role !== 'STUDENT') {
      const err = new Error('Cannot modify status of an administrator account.');
      err.statusCode = 400;
      throw err;
    }
    if (!canTransitionAccountStatus(existing.account_status, nextStatus)) {
      const err = new Error(
        `Invalid status transition from ${existing.account_status} to ${nextStatus}.`
      );
      err.statusCode = 400;
      throw err;
    }

    const updatedRes = await client.query(
      `UPDATE users
       SET account_status = $1, status_reason = $2
       WHERE user_id = $3
       RETURNING user_id, full_name, college_id, enrollment_number, department,
                 academic_year, college_email, mobile, role, account_status,
                 status_reason, created_at, updated_at`,
      [nextStatus, reason || null, studentId]
    );
    const updated = updatedRes.rows[0];

    const titleMap = {
      ACTIVE: 'Account Verified and Activated',
      REJECTED: 'Account Registration Rejected',
      SUSPENDED: 'Account Suspended',
      DEACTIVATED: 'Account Deactivated',
    };
    const title = titleMap[nextStatus] || `Account ${nextStatus}`;
    const message =
      nextStatus === 'ACTIVE'
        ? 'Your FindIt student account has been verified. You can now report lost or found items and submit claims.'
        : nextStatus === 'REJECTED'
        ? `Your FindIt student registration was rejected.${reason ? ` Reason: ${reason}` : ''}`
        : `Your FindIt account status was changed to ${nextStatus}.${reason ? ` Reason: ${reason}` : ''}`;

    await client.query(
      `INSERT INTO notifications (user_id, title, message)
       VALUES ($1, $2, $3)`,
      [studentId, title, message]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $2, $3, 'users', $1, $4::jsonb, $5::jsonb)`,
      [
        studentId,
        adminUserId,
        `ACCOUNT_STATUS_${nextStatus}`,
        JSON.stringify({
          account_status: existing.account_status,
          status_reason: existing.status_reason,
        }),
        JSON.stringify({
          account_status: updated.account_status,
          status_reason: updated.status_reason,
        }),
      ]
    );

    return updated;
  });
}

export async function adminUpdateStudentProfile({ studentId, profile, adminUserId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT user_id, full_name, college_id, enrollment_number, department,
              academic_year, mobile, role
       FROM users
       WHERE user_id = $1
       FOR UPDATE`,
      [studentId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Student account not found.');
      err.statusCode = 404;
      throw err;
    }
    if (existing.role !== 'STUDENT') {
      const err = new Error('Cannot edit an administrator account through student management.');
      err.statusCode = 400;
      throw err;
    }

    const updatedRes = await client.query(
      `UPDATE users
       SET full_name = $1, department = $2, academic_year = $3, mobile = $4
       WHERE user_id = $5
       RETURNING user_id, full_name, college_id, enrollment_number, department,
                 academic_year, college_email, mobile, role, account_status,
                 status_reason, created_at, updated_at`,
      [profile.full_name, profile.department, profile.academic_year, profile.mobile, studentId]
    );
    const updated = updatedRes.rows[0];

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $2, 'ADMIN_UPDATE_STUDENT_PROFILE', 'users', $1, $3::jsonb, $4::jsonb)`,
      [
        studentId,
        adminUserId,
        JSON.stringify({
          full_name: existing.full_name,
          department: existing.department,
          academic_year: existing.academic_year,
          mobile: existing.mobile,
        }),
        JSON.stringify({
          full_name: updated.full_name,
          department: updated.department,
          academic_year: updated.academic_year,
          mobile: updated.mobile,
        }),
      ]
    );

    return updated;
  });
}
