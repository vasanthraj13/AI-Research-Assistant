import React, { useState } from 'react';
import {
  IconSearch,
  IconFileText,
  IconCheckSquare,
  IconSquare,
  IconUploadCloud,
  IconX,
  IconLayers,
} from './Icons';
import UploadPanel from './UploadPanel';

export function DocumentSidebar({
  documents = [],
  selected = [],
  onToggleDocument,
  onSelectAll,
  onClearSelection,
  search,
  onSearchChange,
  onStatus,
  onUploaded,
}) {
  const [showUpload, setShowUpload] = useState(false);

  const formatWordCount = (count) => {
    if (!count) return '0 words';
    if (count > 1000) return `${(count / 1000).toFixed(1)}k words`;
    return `${count} words`;
  };

  const formatDate = (isoString) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const getFileExt = (filename = '') => {
    const ext = filename.split('.').pop()?.toUpperCase();
    return ext === 'TXT' ? 'TXT' : 'PDF';
  };

  return (
    <aside className="flex flex-col h-full dev-card overflow-hidden">
      {/* Sidebar Header */}
      <div className="p-4 border-b border-slate-100 bg-white">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
              <IconLayers className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-slate-900 leading-none">
                Research Library
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {documents.length} {documents.length === 1 ? 'paper' : 'papers'} stored
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowUpload(!showUpload)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all ${
              showUpload
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-900 text-white border-slate-900 hover:bg-blue-600 hover:border-blue-600 shadow-sm'
            }`}
          >
            <IconUploadCloud className="w-3.5 h-3.5" />
            {showUpload ? 'Close' : 'Upload'}
          </button>
        </div>

        {/* Upload Drawer */}
        {showUpload && (
          <div className="mb-3">
            <UploadPanel
              onStatus={onStatus}
              onUploaded={(doc) => onUploaded?.(doc)}
            />
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search library..."
            className="w-full pl-9 pr-8 py-2 dev-input text-xs bg-slate-50/70 focus:bg-white"
          />
          {search && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <IconX className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Selection bar */}
        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500">
          <span>
            <strong className="text-slate-900 font-semibold">{selected.length}</strong> selected
          </span>
          <div className="flex items-center gap-2.5">
            {documents.length > 0 && selected.length < documents.length && (
              <button
                onClick={onSelectAll}
                className="text-blue-600 hover:text-blue-800 font-medium transition"
              >
                Select all
              </button>
            )}
            {selected.length > 0 && (
              <button
                onClick={onClearSelection}
                className="text-slate-500 hover:text-rose-600 font-medium transition"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Document Items List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50/50">
        {documents.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <div className="w-11 h-11 mx-auto rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-400 mb-3">
              <IconFileText className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-slate-800">No papers yet</p>
            <p className="text-[11px] text-slate-500 mt-1 max-w-[190px] mx-auto">
              {search
                ? 'Try a different keyword.'
                : 'Upload PDF or text papers to start asking questions.'}
            </p>
            {!search && (
              <button
                onClick={() => setShowUpload(true)}
                className="mt-3.5 dev-btn-secondary text-xs py-1.5 px-3"
              >
                Upload first paper
              </button>
            )}
          </div>
        ) : (
          documents.map((doc) => {
            const isSelected = selected.includes(doc.id);
            const ext = getFileExt(doc.filename);
            return (
              <div
                key={doc.id}
                onClick={() => onToggleDocument(doc.id)}
                className={`group relative flex items-start gap-2.5 p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-white border-blue-300 shadow-sm ring-1 ring-blue-100'
                    : 'bg-white border-slate-200/80 hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                {/* Active left accent bar */}
                {isSelected && (
                  <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-blue-600" />
                )}

                <div className="pt-0.5 pl-0.5">
                  {isSelected ? (
                    <IconCheckSquare className="w-4 h-4 text-blue-600 shrink-0" />
                  ) : (
                    <IconSquare className="w-4 h-4 text-slate-300 group-hover:text-slate-400 shrink-0" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`text-xs font-medium line-clamp-2 leading-snug transition ${
                        isSelected ? 'text-slate-900' : 'text-slate-700 group-hover:text-slate-900'
                      }`}
                      title={doc.title}
                    >
                      {doc.title}
                    </h3>
                    <span
                      className={`shrink-0 font-mono text-[9px] font-semibold px-1.5 py-0.5 rounded-md border ${
                        ext === 'TXT'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {ext}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-500">
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded-md font-medium text-slate-600">
                      {doc.page_count} {doc.page_count === 1 ? 'pg' : 'pgs'}
                    </span>
                    <span>{formatWordCount(doc.word_count)}</span>
                    {doc.uploaded_at && (
                      <span className="text-slate-400 ml-auto">
                        {formatDate(doc.uploaded_at)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-slate-100 bg-white flex items-center justify-between text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Library synced
        </span>
        <span className="font-mono text-[10px] text-slate-400">PDF · TXT</span>
      </div>
    </aside>
  );
}

export default DocumentSidebar;
