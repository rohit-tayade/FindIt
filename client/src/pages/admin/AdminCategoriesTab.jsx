import { useCallback, useEffect, useState } from 'react';
import api, { extractApiError } from '../../services/api.js';

export default function AdminCategoriesTab() {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [editing, setEditing] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/categories');
      setCategories(res.data.categories || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load categories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setError('');
    setFeedback('');
    try {
      const res = await api.post('/admin/categories', {
        category_name: newName,
        description: newDesc,
      });
      setFeedback(res.data.message);
      setNewName('');
      setNewDesc('');
      await loadCategories();
    } catch (err) {
      setError(extractApiError(err, 'Failed to create category.'));
    }
  };

  const handleUpdate = async (event) => {
    event.preventDefault();
    if (!editing) return;
    setError('');
    setFeedback('');
    try {
      const res = await api.put(`/admin/categories/${editing.category_id}`, {
        category_name: editing.category_name,
        description: editing.description,
      });
      setFeedback(res.data.message);
      setEditing(null);
      await loadCategories();
    } catch (err) {
      setError(extractApiError(err, 'Failed to update category.'));
    }
  };

  const handleDelete = async (categoryId) => {
    setError('');
    setFeedback('');
    try {
      const res = await api.delete(`/admin/categories/${categoryId}`);
      setConfirmDeleteId(null);
      setFeedback(res.data.message);
      await loadCategories();
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete category.'));
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div>
          <label htmlFor="cat-name" className="block text-xs font-medium text-slate-600 mb-1">
            Category Name
          </label>
          <input
            id="cat-name"
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Lab Equipment"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            required
          />
        </div>
        <div>
          <label htmlFor="cat-desc" className="block text-xs font-medium text-slate-600 mb-1">
            Description
          </label>
          <input
            id="cat-desc"
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Short description"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
        >
          Add Category
        </button>
      </form>

      {feedback && (
        <div role="status" className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
          {feedback}
        </div>
      )}
      {error && (
        <div role="alert" className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading categories...</div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {categories.map((cat) => (
            <div key={cat.category_id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {editing?.category_id === cat.category_id ? (
                <form onSubmit={handleUpdate} className="flex-1 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    aria-label="Edit category name"
                    value={editing.category_name}
                    onChange={(e) => setEditing((p) => ({ ...p, category_name: e.target.value }))}
                    className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                  <input
                    type="text"
                    aria-label="Edit category description"
                    value={editing.description || ''}
                    onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))}
                    className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                  <button type="submit" className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg">
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <div>
                    <p className="font-medium text-slate-900">
                      {cat.category_name}{' '}
                      <span className="text-xs font-mono text-slate-500">({cat.item_count} items)</span>
                    </p>
                    <p className="text-xs text-slate-500">{cat.description || 'No description'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditing(cat)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === cat.category_id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(cat.category_id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(cat.category_id)}
                        className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
