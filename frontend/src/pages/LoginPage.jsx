import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { HeartPulse, ArrowLeft, ArrowRight, User, Stethoscope, Building } from 'lucide-react';
import { authAPI } from '../services/api';
import { useAuthStore } from '../contexts/AuthContext';

export default function LoginPage() {
  const [activeRole, setActiveRole] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);

  const { register, handleSubmit, formState: { errors }, reset } = useForm();

  // Backend integration remains exactly as requested
  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const resp = await authAPI.login(data.phone, data.password);
      login(resp.data);
      toast.success('Welcome back!');
      const roleRoutes = { patient: '/patient', doctor: '/doctor', nurse: '/doctor', admin: '/admin' };
      navigate(roleRoutes[resp.data.role] || '/');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRoleSelect = (role) => {
    setActiveRole(role);
    reset(); // Clear form errors when switching views
  };

  const roles = [
    {
      id: 'patient',
      title: 'I am a Patient',
      description: 'Access your charts, test results, and appointments.',
      icon: User,
      demo: '+911234567890 / Demo@1234!'
    },
    {
      id: 'doctor',
      title: 'I am a Provider',
      description: 'View patient records and manage your schedule.',
      icon: Stethoscope,
      demo: '+919876543210 / Doctor@1234!'
    },
    {
      id: 'admin',
      title: 'I am an Administrator',
      description: 'Manage facility operations and staff access.',
      icon: Building,
      demo: '+911111111111 / Admin@1234!'
    }
  ];

  return (
    <div className="min-h-screen flex bg-[#F9FAFB] font-sans text-stone-900">
      
      {/* Left Side: Natural, Editorial Medical Image */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-stone-200">
        <img 
          src="https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=2053&auto=format&fit=crop" 
          alt="Modern clinic hallway" 
          className="absolute inset-0 w-full h-full object-cover grayscale-[20%] opacity-90"
        />
        <div className="absolute inset-0 bg-[#0F3D3E]/40 mix-blend-multiply" /> {/* Soft Teal overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F3D3E] via-transparent to-transparent opacity-80" />
        
        <div className="relative z-10 flex flex-col justify-between p-14 w-full h-full">
          <div className="flex items-center gap-2">
            <HeartPulse className="text-white" size={28} strokeWidth={1.5} />
            <span className="text-white text-2xl tracking-tight font-medium">HealthTrack</span>
          </div>

          <div className="mb-12">
            <h1 className="text-4xl md:text-5xl text-white font-serif leading-tight mb-6">
              Empowering care, <br />simplifying health.
            </h1>
            <p className="text-stone-200 text-lg max-w-md leading-relaxed font-light">
              A secure, unified platform designed to connect patients with their care teams seamlessly and securely.
            </p>
          </div>
        </div>
      </div>

      {/* Right Side: Clean, Conversational UI */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20 xl:px-32 relative">
        
        {/* Mobile Logo */}
        <div className="lg:hidden flex items-center gap-2 mb-12">
          <HeartPulse className="text-[#0F3D3E]" size={28} strokeWidth={1.5} />
          <span className="text-2xl tracking-tight font-medium text-[#0F3D3E]">HealthTrack</span>
        </div>

        <div className="max-w-md w-full mx-auto">
          
          {/* STEP 1: Ask the User Who They Are */}
          {!activeRole ? (
            <div className="animate-in fade-in duration-500">
              <h2 className="text-3xl font-serif text-stone-900 mb-2">Welcome</h2>
              <p className="text-stone-500 mb-8 text-lg">Please select how you use our platform.</p>

              <div className="space-y-4">
                {roles.map((role) => {
                  const Icon = role.icon;
                  return (
                    <button
                      key={role.id}
                      onClick={() => handleRoleSelect(role)}
                      className="w-full text-left group flex items-start p-6 bg-white border border-stone-200 rounded-xl hover:border-[#0F3D3E] hover:shadow-sm transition-all duration-200"
                    >
                      <div className="p-3 bg-stone-50 rounded-lg group-hover:bg-[#E6F0F0] transition-colors mr-4">
                        <Icon className="text-stone-600 group-hover:text-[#0F3D3E]" size={24} strokeWidth={1.5} />
                      </div>
                      <div>
                        <h3 className="text-lg font-medium text-stone-900 mb-1">{role.title}</h3>
                        <p className="text-stone-500 text-sm leading-relaxed">{role.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
              
              <p className="text-center text-stone-500 mt-8 text-sm">
                Don't have an account?{' '}
                <Link to="/register" className="text-[#0F3D3E] font-medium hover:underline">
                  Register here
                </Link>
              </p>
            </div>

          ) : (
            
            /* STEP 2: The Login Form */
            <div className="animate-in slide-in-from-right-4 fade-in duration-300">
              <button 
                onClick={() => setActiveRole(null)}
                className="flex items-center text-sm text-stone-500 hover:text-stone-800 mb-8 group transition-colors"
              >
                <ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" /> 
                Back to roles
              </button>

              <h2 className="text-3xl font-serif text-stone-900 mb-2">
                {activeRole.title}
              </h2>
              <p className="text-stone-500 mb-8">Sign in to securely access your portal.</p>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-stone-900 mb-2">
                    {activeRole.id === 'patient' ? 'Mobile Number' : 'Provider/Staff Phone'}
                  </label>
                  <input
                    {...register('phone', { required: 'Phone number is required' })}
                    placeholder="+91 9876543210"
                    className="w-full bg-white border border-stone-200 rounded-lg px-4 py-3.5 focus:outline-none focus:ring-1 focus:ring-[#0F3D3E] focus:border-[#0F3D3E] transition-shadow placeholder:text-stone-400 text-stone-900"
                  />
                  {errors.phone && <p className="text-red-600 text-sm mt-2">{errors.phone.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-stone-900 mb-2">Password</label>
                  <input
                    {...register('password', { required: 'Password is required' })}
                    type="password"
                    placeholder="Enter your password"
                    className="w-full bg-white border border-stone-200 rounded-lg px-4 py-3.5 focus:outline-none focus:ring-1 focus:ring-[#0F3D3E] focus:border-[#0F3D3E] transition-shadow placeholder:text-stone-400 text-stone-900"
                  />
                  {errors.password && <p className="text-red-600 text-sm mt-2">{errors.password.message}</p>}
                </div>

                <button 
                  type="submit" 
                  disabled={loading} 
                  className="w-full bg-[#0F3D3E] hover:bg-[#0A2A2B] text-white font-medium rounded-lg px-4 py-3.5 flex items-center justify-center gap-2 transition-colors disabled:opacity-70"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>Sign In <ArrowRight size={18} strokeWidth={1.5} /></>
                  )}
                </button>
              </form>

              {/* Natural-looking demo credential helper */}
              <div className="mt-10 pt-8 border-t border-stone-100">
                <p className="text-xs text-stone-400 mb-2 uppercase tracking-wider font-semibold">For testing purposes</p>
                <div className="bg-stone-50 rounded-lg p-3 border border-stone-200">
                  <p className="text-sm font-mono text-stone-600">
                    {activeRole.demo}
                  </p>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}