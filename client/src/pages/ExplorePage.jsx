import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import ItemCard from '../components/ItemCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { extractApiError } from '../services/api.js';

const INITIAL_FILTERS = {
  search: '',
  report_type: '',
  category_id: '',
  location: '',
  date_from: '',
  date_to: '',
};

export default function ExplorePage() {
  const { profile } = useAuth();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCategories = useCallback(async () => {
    try {
      const res = await api.get('/categories');
      setCategories(res.data.categories || []);
    } catch {
      // Categories failure is surfaced alongside item loading if backend is unavailable
    }
  }, []);

  const loadItems = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (activeFilters.search.trim()) params.search = activeFilters.search.trim();
      if (activeFilters.report_type) params.report_type = activeFilters.report_type;
      if (activeFilters.category_id) params.category_id = activeFilters.category_id;
      if (activeFilters.location.trim()) params.location = activeFilters.location.trim();
      if (activeFilters.date_from) params.date_from = activeFilters.date_from;
      if (activeFilters.date_to) params.date_to = activeFilters.date_to;

      const res = await api.get('/items', { params });
      setItems(res.data.items || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load campus listings.'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
    loadItems(INITIAL_FILTERS);
  }, [loadCategories, loadItems]);

  const handleFilterChange = (field, value) => {
    const next = { ...filters, [field]: value };
    setFilters(next);
    if (field === 'report_type' || field === 'category_id' || field === 'date_from' || field === 'date_to') {
      loadItems(next);
    }
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    loadItems(filters);
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    loadItems(INITIAL_FILTERS);
  };

  const hasActiveFilters = Object.values(filters).some((v) => Boolean(v));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
            Lost something? Find it here.
          </h1>
          <p className="mt-2 text-base text-slate-600 max-w-2xl">
            Browse verified lost and found reports across campus, check item details, and submit ownership claims for recovery.
          </p>
        </div>
        <Link
          to={profile?.role === 'ADMIN' ? '/admin/dashboard' : '/report'}
          className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {profile?.role === 'ADMIN' ? 'Open Admin Dashboard' : 'Report an Item'}
        </Link>
      </section>

      <section aria-label="Filter lost and found items" className="py-6 border-b border-slate-200">
        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <label htmlFor="explore-search" className="sr-only">
                Search items by name, description, or location
              </label>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="explore-search"
                type="text"
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                placeholder="Search by item name, description, or campus spot..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0" role="group" aria-label="Report type filter">
              {[
                { label: 'All Items', value: '' },
                { label: 'Lost', value: 'LOST' },
                { label: 'Found', value: 'FOUND' },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => handleFilterChange('report_type', option.value)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filters.report_type === option.value
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600 mb-1">
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category_id}
                onChange={(e) => handleFilterChange('category_id', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              >
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.category_id} value={cat.category_id}>
                    {cat.category_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-location" className="block text-xs font-medium text-slate-600 mb-1">
                Location
              </label>
              <input
                id="filter-location"
                type="text"
                value={filters.location}
                onChange={(e) => handleFilterChange('location', e.target.value)}
                placeholder="e.g. Central Library"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="filter-date-from" className="block text-xs font-medium text-slate-600 mb-1">
                From date
              </label>
              <input
                id="filter-date-from"
                type="date"
                value={filters.date_from}
                onChange={(e) => handleFilterChange('date_from', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="filter-date-to" className="block text-xs font-medium text-slate-600 mb-1">
                  To date
                </label>
                <input
                  id="filter-date-to"
                  type="date"
                  value={filters.date_to}
                  onChange={(e) => handleFilterChange('date_to', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>
        </form>
      </section>

      <section className="pt-8" aria-label="Item listings">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
            {[1, 2, 3, 4, 5, 6].map((slot) => (
              <div key={slot} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-slate-200 rounded" />
                  <div className="h-5 w-3/4 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-100 rounded" />
                  <div className="h-3 w-1/3 bg-slate-100 rounded pt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            tone="error"
            title="Could not load campus listings"
            description={error}
            actionLabel="Retry"
            onAction={() => loadItems(filters)}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={hasActiveFilters ? 'No matching items found' : 'No approved listings yet'}
            description={
              hasActiveFilters
                ? 'No approved lost or found reports match your current filters. Try adjusting or clearing your filters.'
                : 'Approved lost and found reports submitted by verified students will appear here.'
            }
            actionLabel={
              hasActiveFilters
                ? 'Clear Filters'
                : profile?.role === 'ADMIN'
                ? 'Open Admin Dashboard'
                : 'Report an Item'
            }
            onAction={hasActiveFilters ? handleClearFilters : undefined}
            actionTo={
              hasActiveFilters
                ? undefined
                : profile?.role === 'ADMIN'
                ? '/admin/dashboard'
                : '/report'
            }
          />
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Showing <strong className="font-mono text-slate-900">{items.length}</strong> approved{' '}
                {items.length === 1 ? 'listing' : 'listings'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((item) => (
                <ItemCard key={item.item_id} item={item} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
