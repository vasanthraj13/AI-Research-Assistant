import { useState, useRef } from 'react';
import { IconUploadCloud, IconFileText, IconCheck, IconX, IconRefreshCw } from './Icons';
import { API_URL } from '../src/config';

function UploadPanel({ onStatus, onUploaded }) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [recentFiles, setRecentFiles] = useState([]);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleFiles = async (files) => {
    if (!files || !files.length) return;
    const fileList = Array.from(files).filter(
      (file) => file.name.toLowerCase().endsWith('.pdf') || file.name.toLowerCase().endsWith('.txt')
    );

    if (fileList.length === 0) {
      setError('Only PDF (.pdf) and Plain Text (.txt) files are supported.');
      return;
    }

    setError('');
    setUploading(true);
    onStatus(`Uploading ${fileList.length} document${fileList.length === 1 ? '' : 's'}...`);

    const uploads = [];
    for (const file of fileList) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        const response = await fetch(`${API_URL}/upload/`, {
          method: 'POST',
          body: formData,
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || `Failed to parse ${file.name}`);
        }

        uploads.push({
          name: file.name,
          size: (file.size / 1024).toFixed(1) + ' KB',
          status: 'success',
        });
        onUploaded?.(data.document);
      } catch (err) {
        uploads.push({ name: file.name, status: 'error', error: err.message });
      }
    }

    setRecentFiles(uploads);
    setUploading(false);
    const successCount = uploads.filter((u) => u.status === 'success').length;
    onStatus(
      successCount > 0
        ? `Added ${successCount} paper${successCount === 1 ? '' : 's'} to library.`
        : 'Upload completed with issues.'
    );
  };

  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => setIsDragging(false);

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 transition-all">
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-5 text-center transition-all ${
          isDragging
            ? 'border-blue-500 bg-blue-50 scale-[0.99]'
            : 'border-slate-300/90 bg-white hover:border-blue-400 hover:bg-blue-50/30'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />

        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 text-blue-600 group-hover:scale-105 transition-all">
          {uploading ? (
            <IconRefreshCw className="h-5 w-5 animate-spin text-blue-600" />
          ) : (
            <IconUploadCloud className="h-5 w-5" />
          )}
        </div>

        <div className="mt-2.5">
          <p className="text-xs font-medium text-slate-700">
            <span className="text-blue-600 font-semibold">Click to browse</span> or drop files
          </p>
          <p className="mt-1 text-[11px] text-slate-400">PDF or TXT up to 16 MB</p>
        </div>
      </div>

      {error && (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <IconX className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {recentFiles.length > 0 && (
        <div className="mt-2.5 space-y-1.5 border-t border-slate-200/80 pt-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 px-0.5">
            <span>Uploaded</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setRecentFiles([]);
              }}
              className="hover:text-slate-800"
            >
              Clear
            </button>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1">
            {recentFiles.map((f, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs border border-slate-200"
              >
                <div className="flex items-center gap-2 truncate">
                  <IconFileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate text-slate-700 font-medium">{f.name}</span>
                </div>
                {f.status === 'success' ? (
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full shrink-0">
                    <IconCheck className="h-2.5 w-2.5" /> Ready
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-rose-600 shrink-0" title={f.error}>
                    Failed
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default UploadPanel;
