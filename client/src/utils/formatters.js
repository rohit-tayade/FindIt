const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_REGEX = /^[0-9+\-\s()]{7,20}$/;

export function formatDate(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatStatusLabel(status) {
  if (!status) return '';
  return String(status)
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getStatusTextColor(status) {
  switch (status) {
    case 'FOUND':
    case 'APPROVED':
    case 'ACTIVE':
    case 'RECOVERED':
      return 'text-emerald-700';
    case 'LOST':
    case 'PENDING':
    case 'CLAIM_PENDING':
      return 'text-amber-700';
    case 'REJECTED':
    case 'SUSPENDED':
    case 'DEACTIVATED':
    case 'CANCELLED':
      return 'text-red-700';
    default:
      return 'text-slate-600';
  }
}

export function resolveImageUrl(imagePath) {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const apiBase = import.meta.env?.VITE_API_BASE_URL || '';
  if (apiBase.startsWith('http')) {
    const origin = apiBase.replace(/\/api\/?$/, '');
    return `${origin}${imagePath}`;
  }
  return imagePath;
}

export function validateRegisterForm(values, { requirePassword = true } = {}) {
  const errors = {};
  if (!values.full_name?.trim() || values.full_name.trim().length < 2) {
    errors.full_name = 'Enter your full name.';
  }
  if (!values.college_id?.trim() || values.college_id.trim().length < 2) {
    errors.college_id = 'Enter your College ID.';
  }
  if (!values.enrollment_number?.trim() || values.enrollment_number.trim().length < 2) {
    errors.enrollment_number = 'Enter your Enrollment Number.';
  }
  if (!values.department?.trim()) {
    errors.department = 'Enter your department.';
  }
  if (!values.academic_year?.trim()) {
    errors.academic_year = 'Enter your academic year or semester.';
  }
  if (!EMAIL_REGEX.test(values.college_email?.trim() || '')) {
    errors.college_email = 'Enter a valid college email address.';
  }
  if (!MOBILE_REGEX.test(values.mobile?.trim() || '')) {
    errors.mobile = 'Enter a valid mobile number (7–20 digits).';
  }
  if (requirePassword && (!values.password || values.password.length < 6)) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}

export function validateReportForm(values) {
  const errors = {};
  if (!values.item_name?.trim() || values.item_name.trim().length < 2) {
    errors.item_name = 'Enter the item name (at least 2 characters).';
  }
  if (!values.category_id) {
    errors.category_id = 'Select a category.';
  }
  if (!values.location?.trim() || values.location.trim().length < 2) {
    errors.location = 'Enter the campus location.';
  }
  if (!values.item_date) {
    errors.item_date = 'Select the date.';
  }
  if (!values.description?.trim() || values.description.trim().length < 10) {
    errors.description = 'Provide at least 10 characters describing the item.';
  }
  return errors;
}
