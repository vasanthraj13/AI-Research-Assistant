import { useState } from 'react';

function UploadPanel({ onStatus, onUploaded }) {
  const [fileName, setFileName] = useState('');

  const handleUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    setFileName(files.map((file) => file.name).join(', '));
    onStatus(`Uploading ${files.length} paper${files.length === 1 ? '' : 's'}...`);

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        const response = await fetch('http://localhost:5000/api/upload/', {
          method: 'POST',
          body: formData
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Could not upload ${file.name}.`);
        onUploaded?.(data.document);
      }
      onStatus(`${files.length} paper${files.length === 1 ? '' : 's'} uploaded and indexed.`);
    } catch (error) {
      onStatus(error.message || 'Upload failed.');
    }
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-5 shadow-2xl shadow-black/20 backdrop-blur">
      <h2 className="text-xl font-semibold text-white">Upload Research PDF</h2>
      <p className="mt-1 text-sm text-slate-400">Drop in a document to begin analysis and collaboration.</p>
      <label className="mt-4 inline-flex cursor-pointer items-center rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/20">
        Choose file
        <input type="file" accept=".pdf,.txt" multiple onChange={handleUpload} className="hidden" />
      </label>
      {fileName && <p className="mt-3 text-sm text-slate-300">Selected: {fileName}</p>}
    </div>
  );
}

export default UploadPanel;
