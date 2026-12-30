import React, { useState } from 'react';
import { X, Upload, Sparkles, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import api, { getMediaUrl } from '../api';

export default function StatusModal({ issue, onClose, onUpdated }) {
  const [status, setStatus] = useState(issue.status === 'Open' ? 'In Progress' : 'Resolved');
  const [note, setNote] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(getMediaUrl(issue.resolvedImageUrl) || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [aiResult, setAiResult] = useState(null);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setAiResult(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('status', status);
      formData.append('note', note);
      if (file) {
        formData.append('resolvedImage', file);
      }

      const { data } = await api.patch(`/issues/${issue._id}/status`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (data.resolutionVerification) {
        setAiResult(data.resolutionVerification);
      }
      onUpdated?.(data);
      if (!data.resolutionVerification) {
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-elevated max-w-lg w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              {issue.trackingId} · Municipal Action
            </p>
            <h3 className="text-base font-bold text-slate-900 line-clamp-1">{issue.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">New Status</label>
            <div className="grid grid-cols-3 gap-2">
              {['Open', 'In Progress', 'Resolved'].map((opt) => (
                <button
                  type="button"
                  key={opt}
                  onClick={() => setStatus(opt)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    status === opt
                      ? opt === 'Resolved'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : opt === 'In Progress'
                          ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                          : 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Proof-of-Fix Photo {status === 'Resolved' && <span className="text-indigo-600">(Triggers AI Verification)</span>}
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-4 cursor-pointer hover:border-blue-500 hover:bg-blue-50/30 transition-all">
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              {preview ? (
                <div className="grid grid-cols-2 gap-2 w-full">
                  <div className="relative rounded-lg overflow-hidden h-28 bg-slate-100">
                    <img src={getMediaUrl(issue.imageUrl)} alt="Before" className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                      BEFORE
                    </span>
                  </div>
                  <div className="relative rounded-lg overflow-hidden h-28 bg-slate-100">
                    <img src={preview} alt="After" className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                      AFTER
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-center py-3">
                  <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">
                    Upload resolved photo for Before/After AI audit
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">JPG, PNG, WebP up to 8MB</p>
                </div>
              )}
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Officer Resolution Note
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Hot-mix asphalt patch completed and compacted by GHMC Circle 20 Madhapur team."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
            />
          </div>

          {aiResult && (
            <div
              className={`p-3.5 rounded-xl border ${
                aiResult.isFixed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-xs mb-1">
                <Sparkles className="w-4 h-4" />
                {aiResult.isFixed
                  ? `AI Verified Fix: ${aiResult.confidence}% Confidence`
                  : `AI Flagged Needs Review (${aiResult.confidence}% Confidence)`}
              </div>
              <p className="text-xs opacity-90">{aiResult.summary}</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          )}

          {!aiResult && (
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-blue-600 transition-colors disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {file ? 'Running AI Audit...' : 'Updating...'}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Save Update
                  </>
                )}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

