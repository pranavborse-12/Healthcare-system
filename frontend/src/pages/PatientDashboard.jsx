import { useState, useEffect } from 'react';
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import { 
  HeartPulse, Home, CreditCard, Clock, LogOut, Menu, X, 
  Activity, FileText, AlertCircle, CheckCircle2, ShieldCheck, User
} from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAPI } from '../services/api';
import { useAuthStore } from '../contexts/AuthContext';
import { usePatientWS } from '../hooks/useWebSocket';
import HealthCard from '../components/patient/HealthCard';
import DiagnosisTimeline from '../components/patient/DiagnosisTimeline';

// --- Sub-component: Dashboard Overview ---
function PatientHome({ profile, diagnoses, liveNotif }) {
  const activeCount = diagnoses.filter(d => d.status === 'active' || d.status === 'under_treatment').length;
  const recoveredCount = diagnoses.filter(d => d.status === 'recovered').length;

  const statCards = [
    { 
      label: 'Total Records', 
      value: diagnoses.length, 
      icon: FileText, 
      color: 'text-blue-600', 
      bg: 'bg-blue-50', 
      border: 'border-blue-200' 
    },
    { 
      label: 'Active Conditions', 
      value: activeCount, 
      icon: AlertCircle, 
      color: 'text-amber-600', 
      bg: 'bg-amber-50', 
      border: 'border-amber-200' 
    },
    { 
      label: 'Recovered', 
      value: recoveredCount, 
      icon: CheckCircle2, 
      color: 'text-emerald-600', 
      bg: 'bg-emerald-50', 
      border: 'border-emerald-200' 
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* Live WebSocket Notification Banner */}
      {liveNotif && (
        <div className="bg-blue-50 border-l-4 border-blue-600 p-4 rounded-r-xl shadow-sm flex items-start gap-4 animate-in slide-in-from-top-4">
          <div className="bg-blue-100 p-2 rounded-full mt-0.5 animate-pulse">
            <Activity className="text-blue-600" size={20} strokeWidth={2.5} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-blue-900 tracking-tight uppercase">Real-Time Clinical Update</h4>
            <p className="text-sm text-blue-800 mt-1">
              New medical record added: <span className="font-semibold">{liveNotif.disease_name}</span> 
              <span className="mx-2 text-blue-300">•</span> 
              Status: <span className="capitalize">{liveNotif.status.replace('_', ' ')}</span>
            </p>
          </div>
        </div>
      )}

      {/* Patient Welcome Header */}
      {profile ? (
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif text-slate-900 mb-2">
              Hello, {profile.first_name} {profile.last_name}
            </h1>
            <p className="text-slate-500">Here is your current health overview and medical history.</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-4 min-w-[200px]">
            <div className="p-2 bg-white rounded-lg shadow-sm">
              <ShieldCheck className="text-[#0F3D3E]" size={24} strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">Patient ID</p>
              <p className="font-mono text-slate-900 font-bold tracking-widest">{profile.patient_code}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-32 bg-slate-100 rounded-2xl animate-pulse" />
      )}

      {/* Clinical Metrics Grid */}
      <div>
        <h2 className="text-lg font-bold text-slate-900 mb-4 px-1">Health Summary</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {statCards.map(({ label, value, icon: Icon, color, bg, border }) => (
            <div key={label} className={`bg-white rounded-2xl p-6 border ${border} shadow-sm hover:shadow-md transition-shadow`}>
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-xl ${bg}`}>
                  <Icon className={color} size={22} strokeWidth={2} />
                </div>
              </div>
              <div>
                <div className={`text-4xl font-bold ${color} mb-1`}>{value}</div>
                <div className="text-sm font-medium text-slate-500">{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Timeline Section */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-lg font-bold text-slate-900">Recent Clinical Encounters</h2>
        </div>
        {diagnoses.length > 0 ? (
          <DiagnosisTimeline diagnoses={diagnoses.slice(0, 5)} />
        ) : (
          <div className="text-center py-8 text-slate-400">
            <Activity className="mx-auto mb-3 opacity-20" size={48} />
            <p>No clinical records found.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Main Layout Component ---
export default function PatientDashboard() {
  const [profile, setProfile] = useState(null);
  const [diagnoses, setDiagnoses] = useState([]);
  const [healthCard, setHealthCard] = useState(null);
  const [liveNotif, setLiveNotif] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);

  const patientId = profile?.id;

  // WebSockets Setup
  usePatientWS(patientId || 'pending', {
    new_diagnosis: (data) => {
      setLiveNotif(data);
      setDiagnoses(prev => [data, ...prev]);
      toast.success(`New diagnosis recorded: ${data.disease_name}`);
      setTimeout(() => setLiveNotif(null), 8000);
    },
    diagnosis_updated: (data) => {
      setDiagnoses(prev => prev.map(d => d.id === data.id ? { ...d, ...data } : d));
      toast.success('Clinical record updated successfully');
    },
  });

  // Data Fetching
  useEffect(() => {
    const load = async () => {
      try {
        const [pResp, dResp] = await Promise.all([
          patientAPI.getProfile(),
          patientAPI.getDiagnoses(),
        ]);
        setProfile(pResp.data);
        setDiagnoses(dResp.data);
      } catch (err) {
        toast.error('Failed to securely load patient profile');
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (profile?.id) {
      patientAPI.getHealthCard().then(r => setHealthCard(r.data)).catch(() => {});
    }
  }, [profile?.id]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/patient', label: 'My Dashboard', icon: Home, end: true },
    { to: '/patient/card', label: 'Digital Health Card', icon: CreditCard },
    { to: '/patient/history', label: 'Medical History', icon: Clock },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans">
      
      {/* Sidebar Navigation */}
      <aside className={`
        ${mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'} 
        lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-50 w-72 bg-white border-r border-slate-200 flex flex-col transition-transform duration-300 ease-in-out
      `}>
        {/* Brand Header */}
        <div className="p-6 lg:p-8 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <HeartPulse className="text-[#0F3D3E]" size={28} strokeWidth={1.5} />
            <span className="text-xl font-serif font-bold text-slate-900 tracking-tight">HealthTrack</span>
          </div>
          <button className="lg:hidden text-slate-500" onClick={() => setMobileMenuOpen(false)}>
            <X size={24} />
          </button>
        </div>

        {/* User Mini-Profile */}
        {profile && (
          <div className="px-6 py-8 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center border border-slate-200">
                <User className="text-slate-500" size={24} strokeWidth={1.5} />
              </div>
              <div>
                <p className="font-bold text-slate-900 text-sm">{profile.first_name} {profile.last_name}</p>
                <p className="text-xs text-slate-500 mt-0.5">Patient Portal</p>
              </div>
            </div>
          </div>
        )}

        {/* Nav Links */}
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 mt-2">Main Menu</p>
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink 
              key={to} 
              to={to} 
              end={end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition-all duration-200
                ${isActive 
                  ? 'bg-[#E6F0F0] text-[#0F3D3E] shadow-sm border border-[#0F3D3E]/10' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`
              }
            >
              <Icon size={18} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100">
          <button 
            onClick={handleLogout} 
            className="flex items-center gap-3 px-4 py-3.5 w-full text-left text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all"
          >
            <LogOut size={18} strokeWidth={2} />
            Secure Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-screen w-full max-w-[100vw] lg:max-w-none">
        
        {/* Mobile Header Bar */}
        <header className="lg:hidden bg-white border-b border-slate-200 px-4 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:bg-slate-50 rounded-lg"
            >
              <Menu size={24} />
            </button>
            <HeartPulse className="text-[#0F3D3E]" size={24} strokeWidth={1.5} />
            <span className="font-serif font-bold text-slate-900 text-lg">HealthTrack</span>
          </div>
        </header>

        {/* Main Routing View */}
        <main className="flex-1 p-4 sm:p-8 lg:p-12 max-w-6xl mx-auto w-full">
          <Routes>
            <Route index element={<PatientHome profile={profile} diagnoses={diagnoses} liveNotif={liveNotif} />} />
            
            <Route path="card" element={
              <div className="animate-in fade-in duration-500">
                <div className="mb-8">
                  <h2 className="text-2xl sm:text-3xl font-serif text-slate-900 mb-2">Digital Health Card</h2>
                  <p className="text-slate-500">Present this card to healthcare providers for quick scanning.</p>
                </div>
                {healthCard ? (
                  <div className="max-w-md">
                    <HealthCard card={healthCard} />
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
                    <Activity className="mx-auto mb-4 text-slate-300 animate-pulse" size={32} />
                    <p className="text-slate-500 font-medium">Generating secure health card...</p>
                  </div>
                )}
              </div>
            } />
            
            <Route path="history" element={
              <div className="animate-in fade-in duration-500">
                <div className="mb-8">
                  <h2 className="text-2xl sm:text-3xl font-serif text-slate-900 mb-2">Complete Medical History</h2>
                  <p className="text-slate-500">A detailed chronological timeline of your diagnoses and treatments.</p>
                </div>
                <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm">
                  <DiagnosisTimeline diagnoses={diagnoses} expanded />
                </div>
              </div>
            } />
          </Routes>
        </main>
      </div>

      {/* Mobile Dark Overlay */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden animate-in fade-in" 
          onClick={() => setMobileMenuOpen(false)} 
        />
      )}
    </div>
  );
}