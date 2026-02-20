import { useState } from 'react';
import { Download, Heart, Shield } from 'lucide-react';

export default function HealthCard({ card }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="relative cursor-pointer" onClick={() => setFlipped(!flipped)}>
      {/* Front */}
      {!flipped ? (
        <div className="health-card rounded-2xl p-6 text-white shadow-2xl select-none">
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-2">
              <Heart size={20} className="text-white/80" />
              <span className="text-sm font-semibold text-white/90">HealthTrack</span>
            </div>
            <div className="text-right">
              <span className="text-xs text-white/60">PATIENT ID</span>
              <div className="font-mono text-lg font-bold tracking-widest">{card.patient_code}</div>
            </div>
          </div>

          <div className="mb-4">
            <div className="text-xs text-white/60 mb-1">FULL NAME</div>
            <div className="text-xl font-bold">{card.full_name}</div>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div>
              <div className="text-xs text-white/60">AGE</div>
              <div className="font-semibold">{card.age} yrs</div>
            </div>
            <div>
              <div className="text-xs text-white/60">GENDER</div>
              <div className="font-semibold">{card.gender}</div>
            </div>
            <div>
              <div className="text-xs text-white/60">BLOOD</div>
              <div className="font-semibold">{card.blood_group}</div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-white/60 text-xs">
              <Shield size={12} />
              <span>AES-256 Secured</span>
            </div>
            <span className="text-xs text-white/50">Tap to see QR →</span>
          </div>
        </div>
      ) : (
        <div className="health-card rounded-2xl p-6 text-white shadow-2xl select-none flex flex-col items-center">
          <div className="text-sm text-white/70 mb-3">Scan to access records</div>
          <div className="bg-white p-3 rounded-xl">
            <img
              src={`data:image/png;base64,${card.qr_image_base64}`}
              alt="Health QR"
              className="w-40 h-40"
            />
          </div>
          <div className="mt-3 text-center">
            <div className="font-mono text-lg font-bold tracking-widest">{card.patient_code}</div>
            <div className="text-xs text-white/50 mt-1">QR contains signed token — no personal data exposed</div>
          </div>
          <span className="text-xs text-white/50 mt-4">← Tap to flip back</span>
        </div>
      )}
    </div>
  );
}
