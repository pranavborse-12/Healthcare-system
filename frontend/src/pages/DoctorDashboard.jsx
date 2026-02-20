import { useState, useEffect, useRef } from 'react';
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import {
  Heart, Scan, Search, FileText, LogOut, Menu, X,
  AlertTriangle, Activity, Upload, CheckCircle2, ChevronRight,
  Stethoscope, MapPin, Calendar, Building2, ClipboardList, User
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { patientAPI, diagnosisAPI, hospitalAPI } from '../services/api';
import { useAuthStore } from '../contexts/AuthContext';
import { useDoctorWS } from '../hooks/useWebSocket';

/* ─────────────────────────────────────────────
   QR SCANNER
───────────────────────────────────────────── */
function QRScanner({ onScan }) {
  const scannerRef = useRef(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!scanning) return;
    const scanner = new Html5QrcodeScanner('qr-reader', { fps: 10, qrbox: 250 });
    scanner.render((result) => {
      scanner.clear();
      setScanning(false);
      onScan(result);
    }, console.warn);
    scannerRef.current = scanner;
    return () => scanner.clear().catch(() => {});
  }, [scanning]);

  return (
    <div className="space-y-4">
      {!scanning ? (
        <button
          onClick={() => setScanning(true)}
          className="group flex items-center gap-3 px-6 py-3.5 bg-[#0F3D3E] hover:bg-[#0a2e2f] text-white text-sm font-semibold rounded-xl transition-all duration-200 shadow-sm hover:shadow-md"
        >
          <Scan size={18} className="group-hover:scale-110 transition-transform" />
          Activate QR Scanner
        </button>
      ) : (
        <div className="space-y-3">
          <div id="qr-reader" className="rounded-xl overflow-hidden border border-slate-200" />
          <button
            onClick={() => { scannerRef.current?.clear(); setScanning(false); }}
            className="px-5 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Cancel Scan
          </button>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   REPORT UPLOAD
───────────────────────────────────────────── */
function ReportUpload({ patientId }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const inputRef = useRef(null);

  const handleDrop = (e) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files[0];
    if (dropped) setFile(dropped);
  };

  const handleUpload = async () => {
    if (!file) return toast.error('Please select a file first');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('patient_id', patientId);
      await patientAPI.uploadReport(formData);
      toast.success('Report uploaded successfully');
      setUploaded(true);
      setFile(null);
      setTimeout(() => setUploaded(false), 3000);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => inputRef.current?.click()}
        className="border-2 border-dashed border-slate-200 hover:border-[#0F3D3E]/40 bg-slate-50 hover:bg-[#E6F0F0]/50 rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 group"
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
          onChange={(e) => setFile(e.target.files[0])}
        />
        {uploaded ? (
          <div className="flex flex-col items-center gap-2 text-emerald-600">
            <CheckCircle2 size={36} strokeWidth={1.5} />
            <p className="font-semibold">Upload Successful</p>
          </div>
        ) : file ? (
          <div className="flex flex-col items-center gap-2 text-[#0F3D3E]">
            <FileText size={36} strokeWidth={1.5} />
            <p className="font-semibold text-sm">{file.name}</p>
            <p className="text-xs text-slate-400">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-slate-400 group-hover:text-slate-600 transition-colors">
            <Upload size={36} strokeWidth={1.5} className="group-hover:translate-y-[-3px] transition-transform" />
            <div>
              <p className="font-semibold text-sm">Drop report here or click to browse</p>
              <p className="text-xs mt-1">PDF, Images, Word Documents</p>
            </div>
          </div>
        )}
      </div>
      {file && !uploaded && (
        <button
          onClick={handleUpload}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#0F3D3E] hover:bg-[#0a2e2f] text-white text-sm font-semibold rounded-xl transition-all duration-200 disabled:opacity-60"
        >
          <Upload size={16} />
          {uploading ? 'Uploading...' : 'Upload Report'}
        </button>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   DIAGNOSIS FORM
───────────────────────────────────────────── */
function DiagnosisForm({ patient, onSuccess }) {
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('diagnosis');
  const [form, setForm] = useState({
    disease_name: '', icd_code: '', severity: 'mild', status: 'active',
    notes: '', follow_up_date: '', hospital_id: '', latitude: '', longitude: '',
  });

  useEffect(() => {
    hospitalAPI.list().then(r => setHospitals(r.data)).catch(() => {});
  }, []);

  const detectGeo = () => {
    navigator.geolocation.getCurrentPosition((pos) => {
      setForm(f => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
      toast.success('Location detected');
    }, () => toast.error('Could not get location'));
  };

  const submit = async () => {
    if (!form.disease_name) return toast.error('Enter disease name');
    setLoading(true);
    try {
      await diagnosisAPI.create({
        ...form,
        patient_id: patient.id,
        latitude: form.latitude ? parseFloat(form.latitude) : null,
        longitude: form.longitude ? parseFloat(form.longitude) : null,
      });
      toast.success('Diagnosis saved! Outbreak detection running...');
      onSuccess?.();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save diagnosis');
    } finally {
      setLoading(false);
    }
  };

  const severityColors = {
    mild: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    moderate: 'bg-amber-50 text-amber-700 border-amber-200',
    severe: 'bg-orange-50 text-orange-700 border-orange-200',
    critical: 'bg-red-50 text-red-700 border-red-200',
  };

  return (
    <div className="space-y-6">
      {/* Patient Banner */}
      <div className="bg-gradient-to-r from-[#0F3D3E] to-[#1a5557] rounded-2xl p-5 text-white">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
            <User size={22} strokeWidth={1.5} />
          </div>
          <div className="flex-1">
            <p className="font-bold text-lg leading-tight">{patient.first_name} {patient.last_name}</p>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span className="text-white/70 text-sm font-mono">{patient.patient_code}</span>
              <span className="text-white/40">·</span>
              <span className="text-white/70 text-sm">{patient.age}y</span>
              <span className="text-white/40">·</span>
              <span className="text-white/70 text-sm capitalize">{patient.gender}</span>
              {patient.blood_group && (
                <>
                  <span className="text-white/40">·</span>
                  <span className="text-white/70 text-sm">Blood: {patient.blood_group}</span>
                </>
              )}
            </div>
          </div>
          <ChevronRight size={18} className="text-white/40" />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
        {[
          { key: 'diagnosis', label: 'Diagnosis', icon: ClipboardList },
          { key: 'location', label: 'Location & Hospital', icon: MapPin },
          { key: 'reports', label: 'Upload Report', icon: Upload },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all duration-200
              ${activeTab === key ? 'bg-white text-[#0F3D3E] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Icon size={14} />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Tab: Diagnosis */}
      {activeTab === 'diagnosis' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Disease Name *</label>
              <input
                value={form.disease_name}
                onChange={e => setForm({ ...form, disease_name: e.target.value })}
                placeholder="e.g., Dengue Fever"
                className="mt-2 w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">ICD-10 Code</label>
              <input
                value={form.icd_code}
                onChange={e => setForm({ ...form, icd_code: e.target.value })}
                placeholder="e.g., A90"
                className="mt-2 w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Status *</label>
              <select
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value })}
                className="mt-2 w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all"
              >
                {['active', 'under_treatment', 'recovered', 'chronic'].map(s => (
                  <option key={s} value={s}>{s.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Severity Selector */}
          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Severity *</label>
            <div className="grid grid-cols-4 gap-2 mt-2">
              {['mild', 'moderate', 'severe', 'critical'].map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setForm({ ...form, severity: s })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all duration-150 capitalize
                    ${form.severity === s ? severityColors[s] + ' shadow-sm scale-[1.02]' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Clinical Notes</label>
            <textarea
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              rows={4}
              placeholder="Clinical observations, treatment plan, prescriptions..."
              className="mt-2 w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all resize-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Calendar size={12} /> Follow-up Date
            </label>
            <input
              type="datetime-local"
              value={form.follow_up_date}
              onChange={e => setForm({ ...form, follow_up_date: e.target.value })}
              className="mt-2 w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all"
            />
          </div>

          <button
            onClick={submit}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-4 bg-[#0F3D3E] hover:bg-[#0a2e2f] text-white font-bold rounded-xl transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-60 text-sm tracking-wide"
          >
            <Stethoscope size={18} strokeWidth={2} />
            {loading ? 'Saving & Running Outbreak Detection...' : 'Save Diagnosis'}
          </button>
        </div>
      )}

      {/* Tab: Location & Hospital */}
      {activeTab === 'location' && (
        <div className="space-y-5">
          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Building2 size={12} /> Hospital
            </label>
            <select
              value={form.hospital_id}
              onChange={e => setForm({ ...form, hospital_id: e.target.value })}
              className="mt-2 w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all"
            >
              <option value="">Select hospital</option>
              {hospitals.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <MapPin size={12} /> Location Coordinates
              </label>
              <button
                onClick={detectGeo}
                className="flex items-center gap-1.5 text-xs text-[#0F3D3E] font-semibold hover:underline"
              >
                <MapPin size={12} />
                Auto-detect
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={form.latitude}
                onChange={e => setForm({ ...form, latitude: e.target.value })}
                placeholder="Latitude"
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all"
              />
              <input
                value={form.longitude}
                onChange={e => setForm({ ...form, longitude: e.target.value })}
                placeholder="Longitude"
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all"
              />
            </div>
            <p className="text-xs text-slate-400 mt-2">Used for outbreak detection and geographic analysis</p>
          </div>

          <button
            onClick={submit}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-4 bg-[#0F3D3E] hover:bg-[#0a2e2f] text-white font-bold rounded-xl transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-60 text-sm"
          >
            <Stethoscope size={18} />
            {loading ? 'Saving...' : 'Save Diagnosis'}
          </button>
        </div>
      )}

      {/* Tab: Report Upload */}
      {activeTab === 'reports' && (
        <div>
          <p className="text-sm text-slate-500 mb-4">Attach lab reports, imaging results, or documents to this patient's record.</p>
          <ReportUpload patientId={patient.id} />
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   SCAN PAGE
───────────────────────────────────────────── */
function ScanPage() {
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(false);
  const [manualCode, setManualCode] = useState('');

  const handleQRScan = async (token) => {
    setLoading(true);
    try {
      const resp = await patientAPI.scanQR(token);
      setPatient(resp.data.patient);
      toast.success(`Patient loaded: ${resp.data.patient.first_name}`);
    } catch {
      toast.error('Invalid QR code or patient not found');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSearch = async () => {
    if (!manualCode.trim()) return;
    setLoading(true);
    try {
      const resp = await patientAPI.searchByCode(manualCode);
      setPatient(resp.data);
    } catch {
      toast.error('Patient not found');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="mb-2">
        <h2 className="text-2xl sm:text-3xl font-serif text-slate-900 mb-1">Scan & Diagnose</h2>
        <p className="text-slate-500 text-sm">Scan a patient QR code or search manually to begin a diagnosis.</p>
      </div>

      {/* QR Scan Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-900 mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-[#0F3D3E]">
          <Scan size={14} />
          QR Code Scanner
        </h3>
        <p className="text-xs text-slate-400 mb-5">Hold the patient's QR code up to your camera</p>
        <QRScanner onScan={handleQRScan} />
      </div>

      {/* Manual Search Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-900 mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-[#0F3D3E]">
          <Search size={14} />
          Manual Search
        </h3>
        <p className="text-xs text-slate-400 mb-5">Enter the 7-digit patient code directly</p>
        <div className="flex gap-3">
          <input
            value={manualCode}
            onChange={e => setManualCode(e.target.value)}
            placeholder="e.g., 1234567"
            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E] transition-all"
            onKeyDown={e => e.key === 'Enter' && handleManualSearch()}
          />
          <button
            onClick={handleManualSearch}
            disabled={loading}
            className="px-6 py-3 bg-[#0F3D3E] hover:bg-[#0a2e2f] text-white text-sm font-semibold rounded-xl transition-all duration-200 disabled:opacity-60 shadow-sm"
          >
            {loading ? '...' : 'Search'}
          </button>
        </div>
      </div>

      {/* Diagnosis Form */}
      {patient && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <h3 className="font-bold mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-[#0F3D3E]">
            <FileText size={14} />
            New Diagnosis
          </h3>
          <p className="text-xs text-slate-400 mb-6">Record diagnosis, location, and attach reports</p>
          <DiagnosisForm patient={patient} onSuccess={() => setPatient(null)} />
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   MAIN DOCTOR DASHBOARD
───────────────────────────────────────────── */
export default function DoctorDashboard() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);

  useDoctorWS({
    new_diagnosis_admin: (data) => {
      toast(`New diagnosis: ${data.disease_name}`, { icon: '🏥' });
    },
    outbreak_alert: (data) => {
      setAlerts(prev => [data, ...prev]);
      toast.error(`⚠️ Outbreak Alert: ${data.disease_name}`, { duration: 8000 });
    },
  });

  const navItems = [
    { to: '/doctor', label: 'Scan & Diagnose', icon: Scan, end: true },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans">

      {/* ── Sidebar ── */}
      <aside className={`
        ${mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}
        lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-50 w-72 bg-white border-r border-slate-200 flex flex-col transition-transform duration-300 ease-in-out
      `}>
        {/* Brand */}
        <div className="p-6 lg:p-8 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#0F3D3E] rounded-xl flex items-center justify-center shadow-sm">
              <Heart className="text-white" size={17} strokeWidth={2} />
            </div>
            <div>
              <span className="text-lg font-serif font-bold text-slate-900 tracking-tight block leading-tight">HealthTrack</span>
              <span className="text-xs text-slate-400 font-medium">Medical Staff</span>
            </div>
          </div>
          <button className="lg:hidden text-slate-500 hover:text-slate-700 p-1" onClick={() => setMobileMenuOpen(false)}>
            <X size={22} />
          </button>
        </div>

        {/* Doctor badge */}
        <div className="px-6 py-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-[#E6F0F0] rounded-full flex items-center justify-center border border-[#0F3D3E]/10">
              <Stethoscope className="text-[#0F3D3E]" size={20} strokeWidth={1.5} />
            </div>
            <div>
              <p className="font-bold text-slate-900 text-sm">Doctor Portal</p>
              <p className="text-xs text-slate-400 mt-0.5">Clinical Staff Access</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 mt-1">Navigation</p>
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to} to={to} end={end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition-all duration-200
                ${isActive
                  ? 'bg-[#E6F0F0] text-[#0F3D3E] shadow-sm border border-[#0F3D3E]/10'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`
              }
            >
              <Icon size={17} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Outbreak Alerts */}
        {alerts.length > 0 && (
          <div className="mx-4 mb-4 bg-red-50 border border-red-200 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 bg-red-100 rounded-lg">
                <AlertTriangle size={14} className="text-red-600" />
              </div>
              <span className="text-sm font-bold text-red-700">Outbreak Alerts</span>
              <span className="ml-auto text-xs bg-red-600 text-white rounded-full px-2 py-0.5 font-bold">{alerts.length}</span>
            </div>
            <div className="space-y-1.5">
              {alerts.slice(0, 3).map((a, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-red-600 bg-white/60 rounded-lg px-3 py-2">
                  <Activity size={11} className="shrink-0" />
                  {a.disease_name}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sign out */}
        <div className="p-4 border-t border-slate-100">
          <button
            onClick={() => { logout(); navigate('/login'); }}
            className="flex items-center gap-3 px-4 py-3.5 w-full text-left text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all"
          >
            <LogOut size={17} strokeWidth={2} />
            Secure Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <div className="flex-1 flex flex-col min-h-screen">

        {/* Mobile Header */}
        <header className="lg:hidden bg-white border-b border-slate-200 px-4 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:bg-slate-50 rounded-lg"
            >
              <Menu size={24} />
            </button>
            <div className="w-7 h-7 bg-[#0F3D3E] rounded-lg flex items-center justify-center">
              <Heart className="text-white" size={14} />
            </div>
            <span className="font-serif font-bold text-slate-900 text-lg">HealthTrack</span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-8 lg:p-12 max-w-6xl mx-auto w-full">
          <Routes>
            <Route index element={<ScanPage />} />
          </Routes>
        </main>
      </div>

      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </div>
  );
}