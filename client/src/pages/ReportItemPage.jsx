import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Upload, X } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { extractApiError } from '../services/api.js';
import { resolveImageUrl, validateReportForm } from '../utils/formatters.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

export default function ReportItemPage() {
  const [searchParams] = useSearchParams();
  const editItemId = searchParams.get('edit');
  const initialTypeParam = searchParams.get('type')?.toUpperCase();
  const defaultReportType = initialTypeParam === 'FOUND' ? 'FOUND' : 'LOST';
  const navigate = useNavigate();
  const { profile, fetchNotifications } = useAuth();

  const [categories, setCategories] = useState([]);
  const [values, setValues] = useState({
    report_type: defaultReportType,
    item_name: '',
    category_id: '',
    location: '',
    item_date: new Date().toISOString().slice(0, 10),
    description: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [editLockedReason, setEditLockedReason] = useState('');
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editItemId));
  const [submitting, setSubmitting] = useState(false);

  const objectUrlRef = useRef('');
  const redirectTimerRef = useRef(null);

  const revokeObjectPreview = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
  };

  useEffect(() => {
    return () => {
      revokeObjectPreview();
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!editItemId && (initialTypeParam === 'LOST' || initialTypeParam === 'FOUND')) {
      setValues((prev) => ({ ...prev, report_type: initialTypeParam }));
    }
  }, [editItemId, initialTypeParam]);

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!editItemId) {
      setEditLockedReason('');
      setLoadingEdit(false);
      return;
    }
    setLoadingEdit(true);
    setEditLockedReason('');
    setRemoveExistingImage(false);
    api
      .get(`/items/${editItemId}`)
      .then((res) => {
        const item = res.data.item;
        if (profile && Number(item.user_id) !== Number(profile.user_id)) {
          setEditLockedReason('You can only edit item reports that you submitted.');
          return;
        }
        if (item.item_status === 'RECOVERED' || item.item_status === 'CLOSED') {
          setEditLockedReason('Recovered or closed item reports can no longer be edited.');
          return;
        }
        if (Number(item.active_claim_count) > 0) {
          setEditLockedReason('Reports with pending or approved ownership claims cannot be edited.');
          return;
        }
        setValues({
          report_type: item.report_type,
          item_name: item.item_name,
          category_id: String(item.category_id),
          location: item.location,
          item_date: String(item.item_date).slice(0, 10),
          description: item.description,
        });
        revokeObjectPreview();
        if (item.image_path) {
          setPreviewUrl(resolveImageUrl(item.image_path));
        } else {
          setPreviewUrl('');
        }
      })
      .catch((err) => {
        setSubmitError(extractApiError(err, 'Unable to load report for editing.'));
      })
      .finally(() => setLoadingEdit(false));
  }, [editItemId, profile]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Only JPG, PNG, or WebP images are permitted.',
      }));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Image size must be 5 MB or less.',
      }));
      return;
    }

    setFieldErrors((prev) => ({ ...prev, image: undefined }));
    revokeObjectPreview();
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setImageFile(file);
    setRemoveExistingImage(false);
    setPreviewUrl(nextUrl);
  };

  const handleClearImage = () => {
    revokeObjectPreview();
    setImageFile(null);
    setPreviewUrl('');
    if (editItemId) {
      setRemoveExistingImage(true);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const errors = validateReportForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('report_type', values.report_type);
      formData.append('item_name', values.item_name.trim());
      formData.append('category_id', values.category_id);
      formData.append('location', values.location.trim());
      formData.append('item_date', values.item_date);
      formData.append('description', values.description.trim());
      if (imageFile) {
        formData.append('image', imageFile);
      } else if (editItemId && removeExistingImage) {
        formData.append('remove_image', 'true');
      }

      if (editItemId) {
        const res = await api.put(`/items/${editItemId}`, formData);
        setSubmitSuccess(res.data.message || 'Report updated and queued for moderation review.');
        await fetchNotifications();
        redirectTimerRef.current = setTimeout(() => navigate('/activity'), 1100);
      } else {
        const res = await api.post('/items', formData);
        setSubmitSuccess(res.data.message || 'Report submitted for administrator review.');
        await fetchNotifications();
        revokeObjectPreview();
        setValues({
          report_type: defaultReportType,
          item_name: '',
          category_id: '',
          location: '',
          item_date: new Date().toISOString().slice(0, 10),
          description: '',
        });
        setImageFile(null);
        setPreviewUrl('');
        setRemoveExistingImage(false);
      }
    } catch (err) {
      setSubmitError(extractApiError(err, 'Failed to save item report.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingEdit) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-sm text-slate-500">
        Loading report details...
      </div>
    );
  }

  if (editLockedReason) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          tone="error"
          title="Report cannot be edited"
          description={editLockedReason}
          actionLabel="Back to My Activity"
          actionTo="/activity"
        />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          {editItemId ? 'Edit Item Report' : 'Report a Lost or Found Item'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {editItemId
            ? 'Updating a report returns it to administrator moderation review before appearing publicly.'
            : 'Submitted reports enter administrator review before appearing on the campus Explore feed.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
      >
        {submitError && (
          <div role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {submitError}
          </div>
        )}
        {submitSuccess && (
          <div role="status" className="p-3.5 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
            {submitSuccess}{' '}
            <Link to="/activity" className="font-medium underline ml-1">
              View in My Activity
            </Link>
          </div>
        )}

        <div>
          <span className="block text-sm font-medium text-slate-800 mb-2">Report Type</span>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            {['LOST', 'FOUND'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setValues((prev) => ({ ...prev, report_type: type }))}
                className={`px-5 py-2 text-sm font-medium rounded-md transition-colors ${
                  values.report_type === type
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {type === 'LOST' ? 'I Lost This Item' : 'I Found This Item'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="report-item-name" className="block text-sm font-medium text-slate-800 mb-1">
            Item Name
          </label>
          <input
            id="report-item-name"
            type="text"
            value={values.item_name}
            onChange={(e) => setValues((prev) => ({ ...prev, item_name: e.target.value }))}
            placeholder="e.g. Casio fx-991EX Scientific Calculator"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
          {fieldErrors.item_name && <p className="mt-1 text-xs text-red-700">{fieldErrors.item_name}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="report-category" className="block text-sm font-medium text-slate-800 mb-1">
              Category
            </label>
            <select
              id="report-category"
              value={values.category_id}
              onChange={(e) => setValues((prev) => ({ ...prev, category_id: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">Select category</option>
              {categories.map((cat) => (
                <option key={cat.category_id} value={cat.category_id}>
                  {cat.category_name}
                </option>
              ))}
            </select>
            {fieldErrors.category_id && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.category_id}</p>
            )}
          </div>

          <div>
            <label htmlFor="report-date" className="block text-sm font-medium text-slate-800 mb-1">
              Date {values.report_type === 'LOST' ? 'Lost' : 'Found'}
            </label>
            <input
              id="report-date"
              type="date"
              value={values.item_date}
              onChange={(e) => setValues((prev) => ({ ...prev, item_date: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
            {fieldErrors.item_date && <p className="mt-1 text-xs text-red-700">{fieldErrors.item_date}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="report-location" className="block text-sm font-medium text-slate-800 mb-1">
            Campus Location
          </label>
          <input
            id="report-location"
            type="text"
            value={values.location}
            onChange={(e) => setValues((prev) => ({ ...prev, location: e.target.value }))}
            placeholder="e.g. Academic Block B, Lecture Hall 204"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
          {fieldErrors.location && <p className="mt-1 text-xs text-red-700">{fieldErrors.location}</p>}
        </div>

        <div>
          <label htmlFor="report-description" className="block text-sm font-medium text-slate-800 mb-1">
            Description
          </label>
          <textarea
            id="report-description"
            rows={4}
            value={values.description}
            onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Describe distinguishing features, color, brand, or where it was seen..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
          {fieldErrors.description && (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.description}</p>
          )}
        </div>

        <div>
          <label htmlFor="report-image" className="block text-sm font-medium text-slate-800 mb-1">
            Item Photograph (Optional, JPG/PNG/WebP up to 5 MB)
          </label>
          <label
            htmlFor="report-image"
            className="mt-1 flex items-center justify-center gap-2 px-4 py-6 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-teal-700 hover:bg-slate-50 transition-colors"
          >
            <Upload className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span className="text-sm text-slate-600">
              {imageFile ? imageFile.name : 'Choose an image file to upload'}
            </span>
          </label>
          <input
            id="report-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
          {fieldErrors.image && <p className="mt-1 text-xs text-red-700">{fieldErrors.image}</p>}

          {previewUrl && (
            <div className="mt-3 inline-flex flex-col items-start gap-2">
              <img
                src={previewUrl}
                alt="Selected item preview"
                className="h-40 w-auto rounded-lg border border-slate-200 object-cover"
              />
              <button
                type="button"
                onClick={handleClearImage}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-md"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Remove photograph
              </button>
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            {submitting
              ? 'Saving...'
              : editItemId
              ? 'Save Changes'
              : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
