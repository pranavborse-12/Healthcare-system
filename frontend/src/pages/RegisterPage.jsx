import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Heart, Phone, Shield, User, Mail, Lock, CheckCircle } from 'lucide-react';
import { authAPI } from '../services/api';
import { useAuthStore } from '../contexts/AuthContext';
import HealthCard from '../components/patient/HealthCard';

const STEPS = ['phone', 'otp', 'details', 'success'];

export default function RegisterPage() {
  const [step, setStep] = useState('phone');
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSession, setOtpSession] = useState('');
  const [healthCard, setHealthCard] = useState(null);
  const [form, setForm] = useState({
    first_name: '', last_name: '', age: '', gender: 'male',
    email: '', password: '', blood_group: '',
  });
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);

  const sendOTP = async () => {
    if (!phone) return toast.error('Enter phone number');
    setLoading(true);
    try {
      await authAPI.sendOTP(phone);
      setStep('otp');
      toast.success('OTP sent! Check your phone.');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    setLoading(true);
    try {
      const resp = await authAPI.verifyOTP(phone, otp);
      setOtpSession(resp.data.otp_session);
      setStep('details');
      toast.success('Phone verified!');
    } catch {
      toast.error('Invalid OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const register = async () => {
    if (!form.first_name || !form.last_name || !form.email || !form.password) {
      return toast.error('Fill all required fields');
    }
    setLoading(true);
    try {
      const resp = await authAPI.registerPatient({
        phone,
        otp_session: otpSession,
        ...form,
        age: parseInt(form.age),
      });
      setHealthCard(resp.data.health_card);
      login({ ...resp.data.tokens, role: 'patient', user_id: resp.data.health_card.patient_id });
      setStep('success');
      toast.success('Registration successful!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-blue-600 rounded-2xl mb-4">
            <Heart className="text-white" size={28} />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Patient Registration</h1>
          <p className="text-gray-500 mt-1">Create your secure health profile</p>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {['Phone', 'Verify', 'Details', 'Done'].map((label, i) => {
            const stepIndex = STEPS.indexOf(step);
            const isActive = i === stepIndex;
            const isDone = i < stepIndex;
            return (
              <div key={label} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all
                  ${isDone ? 'bg-green-500 text-white' : isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                  {isDone ? <CheckCircle size={16} /> : i + 1}
                </div>
                <span className={`hidden sm:block text-xs ml-1 mr-3 ${isActive ? 'text-blue-600 font-medium' : 'text-gray-400'}`}>
                  {label}
                </span>
                {i < 3 && <div className={`h-0.5 w-6 ${isDone ? 'bg-green-400' : 'bg-gray-200'}`} />}
              </div>
            );
          })}
        </div>

        <div className="card">
          {/* Step 1: Phone */}
          {step === 'phone' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <Phone className="text-blue-600" size={20} />
                <h2 className="font-semibold text-gray-900">Enter Phone Number</h2>
              </div>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 9876543210"
                className="input-field"
              />
              <p className="text-xs text-gray-400">We'll send a 6-digit OTP to verify your number.</p>
              <button onClick={sendOTP} disabled={loading} className="btn-primary w-full">
                {loading ? 'Sending...' : 'Send OTP'}
              </button>
            </div>
          )}

          {/* Step 2: OTP */}
          {step === 'otp' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <Shield className="text-blue-600" size={20} />
                <h2 className="font-semibold text-gray-900">Verify OTP</h2>
              </div>
              <p className="text-sm text-gray-500">Sent to <strong>{phone}</strong></p>
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit OTP"
                maxLength={6}
                className="input-field text-center text-2xl tracking-widest font-mono"
              />
              <button onClick={verifyOTP} disabled={loading} className="btn-primary w-full">
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
              <button onClick={() => setStep('phone')} className="btn-secondary w-full">
                Change Number
              </button>
            </div>
          )}

          {/* Step 3: Details */}
          {step === 'details' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <User className="text-blue-600" size={20} />
                <h2 className="font-semibold text-gray-900">Your Details</h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600">First Name *</label>
                  <input value={form.first_name} onChange={(e) => setForm({...form, first_name: e.target.value})}
                    placeholder="John" className="input-field mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Last Name *</label>
                  <input value={form.last_name} onChange={(e) => setForm({...form, last_name: e.target.value})}
                    placeholder="Doe" className="input-field mt-1" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600">Age *</label>
                  <input value={form.age} onChange={(e) => setForm({...form, age: e.target.value})}
                    type="number" placeholder="25" className="input-field mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Gender *</label>
                  <select value={form.gender} onChange={(e) => setForm({...form, gender: e.target.value})}
                    className="input-field mt-1">
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Blood Group</label>
                <select value={form.blood_group} onChange={(e) => setForm({...form, blood_group: e.target.value})}
                  className="input-field mt-1">
                  <option value="">Select</option>
                  {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Email *</label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input value={form.email} onChange={(e) => setForm({...form, email: e.target.value})}
                    type="email" placeholder="john@example.com" className="input-field pl-9" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Password *</label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input value={form.password} onChange={(e) => setForm({...form, password: e.target.value})}
                    type="password" placeholder="Min 8 chars, upper, digit, special" className="input-field pl-9" />
                </div>
              </div>
              <button onClick={register} disabled={loading} className="btn-primary w-full mt-2">
                {loading ? 'Creating account...' : 'Complete Registration'}
              </button>
            </div>
          )}

          {/* Step 4: Success */}
          {step === 'success' && healthCard && (
            <div className="text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="text-green-600" size={32} />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Registration Complete!</h2>
              <p className="text-gray-500 mb-6">Your digital health card has been created.</p>
              <HealthCard card={healthCard} />
              <button onClick={() => navigate('/patient')} className="btn-primary w-full mt-6">
                Go to Dashboard
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-sm text-gray-500 mt-4">
          Already registered? <Link to="/login" className="text-blue-600 font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
