import { useState, useEffect } from 'react';
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, PieChart, Pie, Legend
} from 'recharts';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import {
  Heart, BarChart2, Map, Bell, LogOut, Menu, X,
  AlertTriangle, CheckCircle2, Activity, Users, ClipboardList,
  TrendingUp, ShieldAlert, Layers, LayoutDashboard
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminAPI } from '../services/api';
import { useAuthStore } from '../contexts/AuthContext';
import { useAdminWS } from '../hooks/useWebSocket';
import 'leaflet/dist/leaflet.css';

/* ── Design tokens ────────────────────────── */
const SEVERITY_MAP = {
  critical: { color: '#dc2626', bg: '#fef2f2', border: '#fecaca', label: 'Critical', ring: '#dc2626' },
  alert:    { color: '#ea580c', bg: '#fff7ed', border: '#fed7aa', label: 'Alert',    ring: '#ea580c' },
  warning:  { color: '#d97706', bg: '#fffbeb', border: '#fde68a', label: 'Warning',  ring: '#d97706' },
};

const CHART_COLORS = ['#0F3D3E', '#0d9488', '#2563eb', '#d97706', '#dc2626', '#7c3aed'];

/* ── Severity badge ───────────────────────── */
function SeverityBadge({ severity }) {
  const s = SEVERITY_MAP[severity] || SEVERITY_MAP.warning;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold capitalize"
      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

/* ── Stat Cards ───────────────────────────── */
function StatsCards({ stats }) {
  const cards = [
    {
      label: 'Total Patients', value: stats.total_patients,
      icon: Users, color: '#0F3D3E', bg: '#E6F0F0', border: '#0F3D3E'
    },
    {
      label: 'Total Diagnoses', value: stats.total_diagnoses,
      icon: ClipboardList, color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe'
    },
    {
      label: 'Active Cases', value: stats.active_cases,
      icon: Activity, color: '#d97706', bg: '#fffbeb', border: '#fde68a'
    },
    {
      label: 'Recovered', value: stats.recovered_cases,
      icon: CheckCircle2, color: '#059669', bg: '#f0fdf4', border: '#a7f3d0'
    },
    {
      label: 'Active Outbreaks', value: stats.active_outbreaks,
      icon: ShieldAlert, color: '#dc2626', bg: '#fef2f2', border: '#fecaca'
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map(({ label, value, icon: Icon, color, bg, border }) => (
        <div key={label} className="bg-white rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow"
          style={{ border: `1px solid ${border}` }}>
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: bg }}>
              <Icon size={19} strokeWidth={1.8} style={{ color }} />
            </div>
          </div>
          <div className="text-3xl font-bold font-serif" style={{ color }}>{value ?? '—'}</div>
          <div className="text-xs font-medium text-slate-500 mt-1.5 tracking-wide">{label}</div>
        </div>
      ))}
    </div>
  );
}

/* ── Custom Tooltip ───────────────────────── */
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-lg">
      <p className="text-xs font-bold text-slate-500 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-bold" style={{ color: p.color }}>
          {p.name}: <span>{p.value}</span>
        </p>
      ))}
    </div>
  );
}

/* ── Disease Trend Chart ──────────────────── */
function DiseaseTrendsChart() {
  const [data, setData] = useState([]);
  const [disease, setDisease] = useState('');
  const [diseases, setDiseases] = useState([]);
  const [days, setDays] = useState(30);

  useEffect(() => {
    adminAPI.getStats().then(r => {
      const topDiseases = r.data.top_diseases.map(d => d.name);
      setDiseases(topDiseases);
      if (topDiseases[0]) setDisease(topDiseases[0]);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!disease) return;
    adminAPI.getDiseaseTrends(disease, days).then(r => setData(r.data)).catch(() => {});
  }, [disease, days]);

  const max = data.length ? Math.max(...data.map(d => d.count)) : 0;
  const trend = data.length > 1
    ? data[data.length - 1].count - data[data.length - 2].count
    : 0;

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest flex items-center gap-2">
            <TrendingUp size={15} className="text-[#0F3D3E]" />
            Disease Trend
          </h3>
          {max > 0 && (
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl font-serif font-bold text-slate-800">{max}</span>
              <span className="text-xs text-slate-400">peak cases</span>
              <span className={`text-xs font-bold ml-1 ${trend > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                {trend > 0 ? `↑ +${trend}` : trend < 0 ? `↓ ${trend}` : '→ stable'}
              </span>
            </div>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          <select value={disease} onChange={e => setDisease(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E]">
            {diseases.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={days} onChange={e => setDays(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E]">
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
          </select>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0F3D3E" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#0F3D3E" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={d => d.slice(5)} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Line type="monotone" dataKey="count" name="Cases" stroke="#0F3D3E" strokeWidth={2.5}
            dot={false} activeDot={{ r: 5, fill: '#0F3D3E', strokeWidth: 0 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Top Diseases Chart ───────────────────── */
function TopDiseasesChart({ diseases }) {
  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
      <div className="mb-6">
        <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest flex items-center gap-2">
          <BarChart2 size={15} className="text-[#0F3D3E]" />
          Top Diseases
        </h3>
        <p className="text-xs text-slate-400 mt-1">Last 30 days · sorted by case count</p>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={diseases} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} width={90} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="count" name="Cases" radius={[0, 6, 6, 0]} maxBarSize={22}>
            {diseases.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Alerts List ──────────────────────────── */
function AlertsList({ alerts, onResolve }) {
  const activeAlerts = alerts.filter(a => a.is_active);

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm h-full flex flex-col">
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest flex items-center gap-2">
          <Bell size={15} className="text-[#0F3D3E]" />
          Outbreak Alerts
        </h3>
        {activeAlerts.length > 0 && (
          <span className="bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full animate-pulse">
            {activeAlerts.length} Active
          </span>
        )}
      </div>

      {alerts.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-slate-400">
          <div className="w-14 h-14 bg-emerald-50 rounded-full flex items-center justify-center mb-3">
            <CheckCircle2 size={26} className="text-emerald-400" strokeWidth={1.5} />
          </div>
          <p className="font-medium text-sm">All Clear</p>
          <p className="text-xs mt-1">No active outbreak alerts</p>
        </div>
      ) : (
        <div className="space-y-3 flex-1 overflow-y-auto pr-1 max-h-[420px]">
          {alerts.map((alert) => {
            const s = SEVERITY_MAP[alert.severity] || SEVERITY_MAP.warning;
            return (
              <div key={alert.id} className="rounded-xl p-4 transition-all"
                style={{ background: s.bg, border: `1px solid ${s.border}` }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-bold text-slate-900 text-sm truncate">{alert.disease_name}</p>
                      <SeverityBadge severity={alert.severity} />
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 mb-2">{alert.description}</p>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-xs font-bold" style={{ color: s.color }}>
                        {alert.case_count} cases
                      </span>
                      <span className="text-slate-300 text-xs">·</span>
                      <span className="text-xs text-slate-500 capitalize">
                        {alert.alert_type.replace('_', ' ')}
                      </span>
                      {alert.region && (
                        <>
                          <span className="text-slate-300 text-xs">·</span>
                          <span className="text-xs text-slate-400">📍 {alert.region}</span>
                        </>
                      )}
                    </div>
                  </div>
                  {alert.is_active && (
                    <button onClick={() => onResolve(alert.id)}
                      className="flex-shrink-0 text-xs font-semibold text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 px-3 py-1.5 rounded-lg transition-colors">
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Map severity helpers ─────────────────── */
function getMapSeverity(count) {
  if (count >= 20) return { color: '#dc2626', label: 'Critical', radius: Math.min(18 + count, 40), opacity: 0.82 };
  if (count >= 10) return { color: '#ea580c', label: 'High',     radius: Math.min(12 + count * 0.8, 32), opacity: 0.75 };
  if (count >= 5)  return { color: '#d97706', label: 'Moderate', radius: Math.min(9 + count * 0.6, 24),  opacity: 0.70 };
  return              { color: '#16a34a', label: 'Low',      radius: Math.min(6 + count * 0.4, 16),  opacity: 0.65 };
}

/* ── Heatmap / Map View ───────────────────── */
function HeatmapView() {
  const [points, setPoints] = useState([]);
  const [days, setDays] = useState(30);
  const [filterSeverity, setFilterSeverity] = useState('all');

  useEffect(() => {
    adminAPI.getGeoHeatmap(days).then(r => setPoints(r.data)).catch(() => {});
  }, [days]);

  const center = points.length > 0 ? [points[0].lat, points[0].lng] : [20.5937, 78.9629];

  const filteredPoints = filterSeverity === 'all'
    ? points
    : points.filter(p => getMapSeverity(p.count).label.toLowerCase() === filterSeverity);

  const severityCounts = {
    critical: points.filter(p => p.count >= 20).length,
    high:     points.filter(p => p.count >= 10 && p.count < 20).length,
    moderate: points.filter(p => p.count >= 5 && p.count < 10).length,
    low:      points.filter(p => p.count < 5).length,
  };

  const legendItems = [
    { label: 'Critical', sublabel: '20+ cases', color: '#dc2626', count: severityCounts.critical },
    { label: 'High',     sublabel: '10–19 cases', color: '#ea580c', count: severityCounts.high },
    { label: 'Moderate', sublabel: '5–9 cases', color: '#d97706', count: severityCounts.moderate },
    { label: 'Low',      sublabel: '1–4 cases', color: '#16a34a', count: severityCounts.low },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Map Header */}
      <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest flex items-center gap-2">
            <Map size={15} className="text-[#0F3D3E]" />
            Disease Geo-Surveillance
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {filteredPoints.length} cluster{filteredPoints.length !== 1 ? 's' : ''} · radius = case count intensity
          </p>
        </div>
        <div className="flex gap-2">
          <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E]">
            <option value="all">All Severities</option>
            <option value="critical">Critical Only</option>
            <option value="high">High Only</option>
            <option value="moderate">Moderate Only</option>
            <option value="low">Low Only</option>
          </select>
          <select value={days} onChange={e => setDays(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20 focus:border-[#0F3D3E]">
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
          </select>
        </div>
      </div>

      {/* Severity Legend Strip */}
      <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-3">
        {legendItems.map(({ label, sublabel, color, count }) => (
          <div key={label} className="flex items-center gap-2">
            <div className="w-3.5 h-3.5 rounded-full shadow-sm" style={{ background: color, opacity: 0.85 }} />
            <div>
              <span className="text-xs font-bold text-slate-700">{label}</span>
              <span className="text-xs text-slate-400 ml-1.5">{sublabel}</span>
              <span className="text-xs font-bold ml-1.5" style={{ color }}>({count})</span>
            </div>
          </div>
        ))}
      </div>

      {/* Map */}
      <div style={{ height: '400px' }}>
        <MapContainer center={center} zoom={5} style={{ height: '100%', width: '100%' }}
          zoomControl={true}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; OpenStreetMap contributors'
          />
          {filteredPoints.map((p, i) => {
            const sv = getMapSeverity(p.count);
            return (
              <CircleMarker key={i}
                center={[p.lat, p.lng]}
                radius={sv.radius}
                fillColor={sv.color}
                color={sv.color}
                fillOpacity={sv.opacity}
                weight={1.5}
              >
                <Popup>
                  <div style={{ fontFamily: 'system-ui', minWidth: '160px' }}>
                    <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px', color: '#0f172a' }}>
                      {p.disease}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '3px' }}>
                      <span style={{ color: '#64748b' }}>Cases</span>
                      <span style={{ fontWeight: 700, color: sv.color }}>{p.count}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '3px' }}>
                      <span style={{ color: '#64748b' }}>Severity</span>
                      <span style={{ fontWeight: 700, color: sv.color }}>{sv.label}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px', borderTop: '1px solid #f1f5f9', paddingTop: '6px' }}>
                      📍 {p.lat?.toFixed(4)}, {p.lng?.toFixed(4)}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      {points.length === 0 && (
        <div className="py-6 text-center text-slate-400 text-sm border-t border-slate-100">
          No geo-tagged diagnoses found for this period.
        </div>
      )}
    </div>
  );
}

/* ── Admin Home ───────────────────────────── */
function AdminHome() {
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);

  useAdminWS({
    new_diagnosis_admin: (data) => {
      toast(`New diagnosis: ${data.disease_name}`, { icon: '🏥' });
      setStats(s => s ? { ...s, total_diagnoses: s.total_diagnoses + 1 } : s);
    },
    outbreak_alert: (data) => {
      setAlerts(prev => [data, ...prev]);
      toast.error(`🚨 Outbreak: ${data.disease_name} — ${data.severity.toUpperCase()}`, { duration: 10000 });
    },
  });

  const loadData = async () => {
    try {
      const [statsResp, alertsResp] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getOutbreaks(),
      ]);
      setStats(statsResp.data);
      setAlerts(alertsResp.data);
    } catch {
      toast.error('Failed to load admin data');
    }
  };

  useEffect(() => { loadData(); }, []);

  const resolveAlert = async (id) => {
    try {
      await adminAPI.resolveOutbreak(id);
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_active: false } : a));
      toast.success('Alert resolved');
    } catch {
      toast.error('Failed to resolve alert');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Page Header */}
      <div className="mb-2">
        <h2 className="text-2xl sm:text-3xl font-serif text-slate-900 mb-1">Surveillance Dashboard</h2>
        <p className="text-slate-500 text-sm">Real-time disease monitoring and outbreak intelligence.</p>
      </div>

      {/* Stats */}
      {stats && <StatsCards stats={stats} />}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DiseaseTrendsChart />
        {stats?.top_diseases?.length > 0 && <TopDiseasesChart diseases={stats.top_diseases} />}
      </div>

      {/* Map + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <HeatmapView />
        </div>
        <div>
          <AlertsList alerts={alerts} onResolve={resolveAlert} />
        </div>
      </div>
    </div>
  );
}

/* ── Main Layout ──────────────────────────── */
export default function AdminDashboard() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);

  const navItems = [
    { to: '/admin', label: 'Surveillance Dashboard', icon: LayoutDashboard, end: true },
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
              <span className="text-xs text-slate-400 font-medium">Admin Panel</span>
            </div>
          </div>
          <button className="lg:hidden text-slate-500 hover:text-slate-700 p-1" onClick={() => setMobileMenuOpen(false)}>
            <X size={22} />
          </button>
        </div>

        {/* Admin badge */}
        <div className="px-6 py-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-[#E6F0F0] rounded-full flex items-center justify-center border border-[#0F3D3E]/10">
              <ShieldAlert className="text-[#0F3D3E]" size={20} strokeWidth={1.5} />
            </div>
            <div>
              <p className="font-bold text-slate-900 text-sm">Admin Portal</p>
              <p className="text-xs text-slate-400 mt-0.5">Disease Surveillance</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 mt-1">Navigation</p>
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition-all duration-200
                ${isActive
                  ? 'bg-[#E6F0F0] text-[#0F3D3E] shadow-sm border border-[#0F3D3E]/10'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`
              }>
              <Icon size={17} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Sign out */}
        <div className="p-4 border-t border-slate-100">
          <button onClick={() => { logout(); navigate('/login'); }}
            className="flex items-center gap-3 px-4 py-3.5 w-full text-left text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all">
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
            <button onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:bg-slate-50 rounded-lg">
              <Menu size={24} />
            </button>
            <div className="w-7 h-7 bg-[#0F3D3E] rounded-lg flex items-center justify-center">
              <Heart className="text-white" size={14} />
            </div>
            <span className="font-serif font-bold text-slate-900 text-lg">HealthTrack</span>
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 p-4 sm:p-8 lg:p-10 max-w-screen-xl mx-auto w-full">
          <Routes>
            <Route index element={<AdminHome />} />
          </Routes>
        </main>
      </div>

      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)} />
      )}
    </div>
  );
}