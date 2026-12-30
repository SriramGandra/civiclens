import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  Camera,
  Sparkles,
  MapPin,
  Loader2,
  AlertTriangle,
  ThumbsUp,
  CheckCircle2,
  ArrowRight,
  Crosshair,
  ShieldAlert,
} from 'lucide-react';
import api, { getMediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES, SEVERITIES } from '../utils/format';

export default function ReportPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, demoSwitch, showToast, updateUserState } = useAuth();

  const initialLat = Number(searchParams.get('lat'));
  const initialLng = Number(searchParams.get('lng'));
  const initialAddress = searchParams.get('address');

  const [preview, setPreview] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Pothole');
  const [severity, setSeverity] = useState('Medium');

  const [lat, setLat] = useState(Number.isFinite(initialLat) && initialLat !== 0 ? initialLat : 17.4486);
  const [lng, setLng] = useState(Number.isFinite(initialLng) && initialLng !== 0 ? initialLng : 78.3908);
  const [address, setAddress] = useState(
    initialAddress || 'Hitech City Main Rd, Cyber Towers Junction, Madhapur, Hyderabad'
  );
  const [locating, setLocating] = useState(false);

  const [nearbyDuplicates, setNearbyDuplicates] = useState([]);
  const [boostingId, setBoostingId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Reverse geocode using OpenStreetMap Nominatim
  const reverseGeocode = async (latitude, longitude) => {
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`
      );
      if (!resp.ok) return;
      const data = await resp.json();
      if (data.display_name) {
        const short = data.display_name.split(',').slice(0, 4).join(', ');
        setAddress(short);
      }
    } catch (_err) {
      // Non-fatal fallback
    }
  };

  const fetchGPS = useCallback(() => {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported. Using Madhapur, Hyderabad demo location.', 'info');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const newLat = Number(pos.coords.latitude.toFixed(6));
        const newLng = Number(pos.coords.longitude.toFixed(6));
        setLat(newLat);
        setLng(newLng);
        await reverseGeocode(newLat, newLng);
        setLocating(false);
        showToast('GPS location locked!', 'success');
      },
      () => {
        setLocating(false);
        showToast('GPS permission denied — keeping editable demo coordinates.', 'info');
      },
      { timeout: 6000 }
    );
  }, [showToast]);

  // Duplicate guard: check within 100 meters whenever lat/lng/category changes
  useEffect(() => {
    const checkDuplicates = async () => {
      if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return;
      try {
        const { data } = await api.get('/issues/nearby', {
          params: { lat, lng, category, radius: 100 },
        });
        setNearbyDuplicates(data.nearby || []);
      } catch (_err) {
        // Ignore silently
      }
    };
    const timer = setTimeout(checkDuplicates, 350);
    return () => clearTimeout(timer);
  }, [lat, lng, category]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPreview(URL.createObjectURL(file));
    setScanning(true);
    setAiResult(null);
    setError('');

    try {
      const formData = new FormData();
      formData.append('image', file);
      if (description) formData.append('description', description);

      const { data } = await api.post('/ai/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setImageUrl(data.imageUrl);
      const a = data.analysis;
      setAiResult(a);
      setCategory(a.category);
      setSeverity(a.severity);
      setTitle(a.title);
      setDescription(a.description);
      showToast(`AI Scan Complete (${a.confidence}% confidence) — fields auto-filled!`, 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'AI image scan failed. You can still enter details manually.');
    } finally {
      setScanning(false);
    }
  };

  const handleBoostDuplicate = async (issueId) => {
    try {
      setBoostingId(issueId);
      if (!user) {
        await demoSwitch('citizen');
      }
      await api.patch(`/issues/${issueId}/upvote`);
      showToast('Boosted existing report! +Impact added without duplicating.', 'success');
      navigate(`/issues/${issueId}`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not boost issue.', 'error');
    } finally {
      setBoostingId('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!imageUrl) {
      setError('Please upload a photo of the civic issue first.');
      return;
    }

    setSubmitting(true);
    try {
      // Friendly hackathon UX: prompt login or let them click demo login
      if (!user) {
        setError('Please sign in first (or click "Demo Login: Arjun" below) to submit a report.');
        setSubmitting(false);
        return;
      }

      const { data } = await api.post('/issues', {
        title,
        description,
        category,
        severity,
        lat: Number(lat),
        lng: Number(lng),
        address,
        imageUrl,
        detectedLabel: aiResult?.detectedLabel || category,
        confidence: aiResult?.confidence || 0,
      });

      if (data.user) updateUserState(data.user);
      showToast(`Submitted ${data.issue.trackingId}! +${data.pointsAwarded} pts awarded.`, 'success');
      navigate(`/issues/${data.issue._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit civic issue.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> AI-Assisted Intake
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            Report a Civic Issue
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload a photo — CivicLens AI auto-classifies severity, checks for nearby duplicates
            within 100m, and awards <strong className="text-emerald-600">+15 points</strong>.
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => demoSwitch('citizen')}
            className="self-start px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-sm"
          >
            Demo Login: Arjun
          </button>
        )}
      </div>

      {/* Prominent 100m Duplicate Guard Card */}
      {nearbyDuplicates.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 sm:p-5 shadow-soft space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-amber-950">
                Similar Issue Nearby! (Within 100 meters)
              </h3>
              <p className="text-xs text-amber-900/80 mt-0.5">
                We found {nearbyDuplicates.length} unresolved <strong>{category}</strong> report(s)
                at this location. Boosting the existing ticket raises its priority faster than
                creating a duplicate!
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {nearbyDuplicates.slice(0, 2).map((dup) => (
              <div
                key={dup._id}
                className="bg-white rounded-xl border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={getMediaUrl(dup.imageUrl)}
                    alt={dup.title}
                    className="w-14 h-14 rounded-lg object-cover shrink-0 bg-slate-100"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-900">{dup.trackingId}</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                        {dup.distanceMeters}m away
                      </span>
                      {dup.isEscalated && (
                        <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold flex items-center gap-0.5">
                          <AlertTriangle className="w-2.5 h-2.5" /> Escalated
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-800 truncate">{dup.title}</p>
                    <p className="text-[11px] text-slate-500">
                      Impact Score: ~{dup.communityImpactScore} · {dup.upvotes?.length || 0} affected
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/issues/${dup._id}`}
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    View
                  </Link>
                  <button
                    type="button"
                    disabled={boostingId === dup._id}
                    onClick={() => handleBoostDuplicate(dup._id)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    {boostingId === dup._id ? 'Boosting...' : "I'm Affected Too (+Impact)"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5 sm:p-7 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            {!user && (
              <button
                type="button"
                onClick={async () => {
                  await demoSwitch('citizen');
                  setError('');
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
              >
                Re-login as Arjun
              </button>
            )}
          </div>
        )}

        {/* Step 1: Photo Upload + AI Scanner */}
        <div className="space-y-2.5">
          <label className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center">
              1
            </span>
            Upload Issue Photo (Triggers AI Scanner)
          </label>

          <label className="relative block rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/70 hover:bg-blue-50/30 transition-all cursor-pointer overflow-hidden">
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            {preview ? (
              <div className="relative h-64 bg-slate-900 flex items-center justify-center">
                <img src={preview} alt="Preview" className="w-full h-full object-cover opacity-95" />
                {scanning && (
                  <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px] flex flex-col items-center justify-center text-white">
                    <div className="ai-scan-line" />
                    <div className="px-4 py-2 rounded-full bg-slate-900/90 border border-sky-400/50 flex items-center gap-2 text-xs font-bold shadow-lg">
                      <Sparkles className="w-4 h-4 text-sky-400 animate-spin" />
                      CivicLens AI scanning hazard & severity...
                    </div>
                  </div>
                )}
                {!scanning && aiResult && (
                  <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 backdrop-blur-md text-white px-3.5 py-2 rounded-xl border border-white/15">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      AI Detected: {aiResult.detectedLabel}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-500/80">
                      {aiResult.confidence}% confidence
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 px-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3 border border-blue-100">
                  <Camera className="w-7 h-7" />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  Click to capture or upload an issue photo
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Tip: filenames like <code className="bg-slate-200/70 px-1 rounded">pothole.jpg</code>,{' '}
                  <code className="bg-slate-200/70 px-1 rounded">garbage.png</code>, or{' '}
                  <code className="bg-slate-200/70 px-1 rounded">streetlight.jpg</code> work great in fallback mode too.
                </p>
              </div>
            )}
          </label>
        </div>

        {/* Step 2: AI Auto-Filled Classification */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center">
                2
              </span>
              Review AI Classification & Details
            </label>
            {aiResult && (
              <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                Auto-populated via {aiResult.source === 'gemini' ? 'Gemini Vision' : 'CivicLens Heuristic AI'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Severity (sets SLA deadline)
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {SEVERITIES.map((sev) => (
                  <button
                    type="button"
                    key={sev}
                    onClick={() => setSeverity(sev)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      severity === sev
                        ? sev === 'Critical'
                          ? 'bg-red-600 text-white border-red-600'
                          : sev === 'High'
                            ? 'bg-orange-500 text-white border-orange-500'
                            : sev === 'Medium'
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                SLA target: {severity === 'Critical' ? '24h' : severity === 'High' ? '48h' : '72h'} resolution
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Issue Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Deep pothole blocking left turn lane"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Description</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the hazard, size, and risk to pedestrians or commuters..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
            />
          </div>
        </div>

        {/* Step 3: GPS & Address */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center">
                3
              </span>
              Confirm GPS Location & Address
            </label>
            <button
              type="button"
              onClick={fetchGPS}
              disabled={locating}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              {locating ? 'Locating...' : 'Use My GPS'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Street Address / Landmark</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Default demo coordinates point to Madhapur, Hyderabad (right next to <strong>CL-2026-1001</strong> so
            you can immediately test the 100m Duplicate Guard!).
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting || scanning}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-slate-900 hover:bg-blue-600 text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Submitting Civic Report...
            </>
          ) : (
            <>
              Submit Issue & Generate Tracking ID <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}

