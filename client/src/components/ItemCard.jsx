import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ImageOff, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  formatDate,
  formatStatusLabel,
  getStatusTextColor,
  resolveImageUrl,
} from '../utils/formatters.js';

export default function ItemCard({ item }) {
  const [imageError, setImageError] = useState(false);
  const imageUrl = resolveImageUrl(item.image_path);
  const hasPhoto = Boolean(imageUrl && !imageError);

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
    >
      <Link to={`/items/${item.item_id}`} className="block aspect-[4/3] bg-slate-100 overflow-hidden relative">
        {hasPhoto ? (
          <img
            src={imageUrl}
            alt={item.item_name}
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center px-4 text-center bg-slate-100 text-slate-400">
            <ImageOff className="w-7 h-7 mb-2 stroke-[1.5]" aria-hidden="true" />
            <span className="text-xs font-medium text-slate-500">No photograph uploaded</span>
          </div>
        )}
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
          <span className={`font-semibold ${getStatusTextColor(item.report_type)}`}>
            {item.report_type === 'LOST' ? 'Lost' : 'Found'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{item.category_name}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-medium ${getStatusTextColor(item.item_status)}`}>
            {formatStatusLabel(item.item_status)}
          </span>
        </div>

        <h2 className="mt-2 font-display text-lg font-semibold text-slate-900 line-clamp-1">
          <Link to={`/items/${item.item_id}`} className="hover:text-teal-700 transition-colors">
            {item.item_name}
          </Link>
        </h2>

        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 flex-1">{item.description}</p>

        <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
          <div className="flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.location}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="font-mono">{formatDate(item.item_date)}</span>
            </div>
            <Link
              to={`/items/${item.item_id}`}
              className="text-sm font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              View Details
            </Link>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
