const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_REGEX = /^[0-9+\-\s()]{7,20}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateRegistrationInput(body) {
  const errors = {};
  const fullName = cleanText(body.full_name);
  const collegeId = cleanText(body.college_id);
  const enrollmentNumber = cleanText(body.enrollment_number);
  const department = cleanText(body.department);
  const academicYear = cleanText(body.academic_year);
  const collegeEmail = cleanText(body.college_email).toLowerCase();
  const mobile = cleanText(body.mobile);

  if (fullName.length < 2 || fullName.length > 120) {
    errors.full_name = 'Full name must be between 2 and 120 characters.';
  }
  if (collegeId.length < 2 || collegeId.length > 50) {
    errors.college_id = 'College ID is required (2–50 characters).';
  }
  if (enrollmentNumber.length < 2 || enrollmentNumber.length > 50) {
    errors.enrollment_number = 'Enrollment number is required (2–50 characters).';
  }
  if (department.length < 2 || department.length > 100) {
    errors.department = 'Department is required.';
  }
  if (academicYear.length < 1 || academicYear.length > 50) {
    errors.academic_year = 'Academic year or semester is required.';
  }
  if (!EMAIL_REGEX.test(collegeEmail)) {
    errors.college_email = 'Enter a valid college email address.';
  }
  if (!MOBILE_REGEX.test(mobile)) {
    errors.mobile = 'Enter a valid mobile number (7–20 digits).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      full_name: fullName,
      college_id: collegeId,
      enrollment_number: enrollmentNumber,
      department,
      academic_year: academicYear,
      college_email: collegeEmail,
      mobile,
    },
  };
}

export function validateBootstrapAdminInput(body, { requirePassword = false } = {}) {
  const errors = {};
  const fullName = cleanText(body.full_name);
  const collegeId = cleanText(body.college_id);
  const enrollmentNumber = cleanText(body.enrollment_number || body.staff_id);
  const department = cleanText(body.department);
  const academicYear = cleanText(body.academic_year || body.designation) || 'Administrator';
  const collegeEmail = cleanText(body.college_email || body.email).toLowerCase();
  const mobile = cleanText(body.mobile);
  const password = typeof body.password === 'string' ? body.password : '';

  if (fullName.length < 2 || fullName.length > 120) {
    errors.full_name = 'Full name must be between 2 and 120 characters.';
  }
  if (collegeId.length < 2 || collegeId.length > 50) {
    errors.college_id = 'Admin College ID is required (2–50 characters).';
  }
  if (enrollmentNumber.length < 2 || enrollmentNumber.length > 50) {
    errors.enrollment_number = 'Admin Staff / Employee ID is required (2–50 characters).';
  }
  if (department.length < 2 || department.length > 100) {
    errors.department = 'Department or office is required (2–100 characters).';
  }
  if (academicYear.length < 1 || academicYear.length > 50) {
    errors.academic_year = 'Designation must be between 1 and 50 characters.';
  }
  if (!EMAIL_REGEX.test(collegeEmail)) {
    errors.college_email = 'Enter a valid administrator email address.';
  }
  if (!MOBILE_REGEX.test(mobile)) {
    errors.mobile = 'Enter a valid mobile number (7–20 digits).';
  }
  if ((requirePassword || password.length > 0) && (password.length < 8 || password.length > 128)) {
    errors.password = 'Administrator password must be between 8 and 128 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      full_name: fullName,
      college_id: collegeId,
      enrollment_number: enrollmentNumber,
      department,
      academic_year: academicYear,
      college_email: collegeEmail,
      mobile,
      password,
    },
  };
}

export function validateProfileUpdateInput(body) {
  const errors = {};
  const fullName = cleanText(body.full_name);
  const department = cleanText(body.department);
  const academicYear = cleanText(body.academic_year);
  const mobile = cleanText(body.mobile);

  if (fullName.length < 2 || fullName.length > 120) {
    errors.full_name = 'Full name must be between 2 and 120 characters.';
  }
  if (department.length < 2 || department.length > 100) {
    errors.department = 'Department is required.';
  }
  if (academicYear.length < 1 || academicYear.length > 50) {
    errors.academic_year = 'Academic year or semester is required.';
  }
  if (!MOBILE_REGEX.test(mobile)) {
    errors.mobile = 'Enter a valid mobile number (7–20 digits).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      full_name: fullName,
      department,
      academic_year: academicYear,
      mobile,
    },
  };
}

export function validateItemInput(body) {
  const errors = {};
  const itemName = cleanText(body.item_name);
  const description = cleanText(body.description);
  const reportType = cleanText(body.report_type).toUpperCase();
  const categoryId = Number(body.category_id);
  const location = cleanText(body.location);
  const itemDate = cleanText(body.item_date);

  if (itemName.length < 2 || itemName.length > 150) {
    errors.item_name = 'Item name must be between 2 and 150 characters.';
  }
  if (description.length < 10 || description.length > 2000) {
    errors.description = 'Description must be between 10 and 2000 characters.';
  }
  if (reportType !== 'LOST' && reportType !== 'FOUND') {
    errors.report_type = 'Report type must be LOST or FOUND.';
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    errors.category_id = 'Please select a valid category.';
  }
  if (location.length < 2 || location.length > 150) {
    errors.location = 'Campus location must be between 2 and 150 characters.';
  }
  if (!isValidIsoDate(itemDate)) {
    errors.item_date = 'Please provide a valid date (YYYY-MM-DD).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      item_name: itemName,
      description,
      report_type: reportType,
      category_id: categoryId,
      location,
      item_date: itemDate,
    },
  };
}

export function validateClaimInput(body) {
  const errors = {};
  const itemId = Number(body.item_id);
  const claimDescription = cleanText(body.claim_description);
  const evidenceDescription = cleanText(body.evidence_description);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    errors.item_id = 'Valid item ID is required.';
  }
  if (claimDescription.length < 10 || claimDescription.length > 1500) {
    errors.claim_description = 'Claim details must be at least 10 characters.';
  }
  if (evidenceDescription.length < 5 || evidenceDescription.length > 1500) {
    errors.evidence_description = 'Identifying evidence must be at least 5 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      item_id: itemId,
      claim_description: claimDescription,
      evidence_description: evidenceDescription,
    },
  };
}

export function sanitizePublicItem(row) {
  if (!row) return null;
  return {
    item_id: row.item_id,
    user_id: row.user_id,
    category_id: row.category_id,
    category_name: row.category_name,
    item_name: row.item_name,
    description: row.description,
    report_type: row.report_type,
    location: row.location,
    item_date: row.item_date,
    image_path: row.image_path,
    moderation_status: row.moderation_status,
    item_status: row.item_status,
    reporter_name: row.reporter_name,
    reporter_department: row.reporter_department,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
