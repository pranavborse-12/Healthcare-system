import { format } from 'date-fns';
import { Activity, Calendar, ChevronRight } from 'lucide-react';

const STATUS_COLORS = {
  active: 'bg-red-500',
  recovered: 'bg-green-500',
  under_treatment: 'bg-blue-500',
  chronic: 'bg-amber-500',
};

const SEVERITY_LABELS = {
  mild: { label: 'Mild', className: 'severity-mild' },
  moderate: { label: 'Moderate', className: 'severity-moderate' },
  severe: { label: 'Severe', className: 'severity-severe' },
  critical: { label: 'Critical', className: 'severity-critical' },
};

export default function DiagnosisTimeline({ diagnoses, expanded = false }) {
  if (diagnoses.length === 0) {
    return (
      <div className="card text-center py-10">
        <Activity className="text-gray-300 mx-auto mb-3" size={40} />
        <p className="text-gray-400 font-medium">No medical records yet</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h3 className="font-semibold text-gray-900 mb-4">
        {expanded ? 'Complete Medical History' : 'Recent Records'}
      </h3>
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-3.5 top-2 bottom-2 w-0.5 bg-gray-100" />

        <div className="space-y-4">
          {diagnoses.map((d, i) => {
            const severity = SEVERITY_LABELS[d.severity] || { label: d.severity, className: '' };
            return (
              <div key={d.id || i} className="relative flex gap-4">
                {/* Dot */}
                <div className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center z-10 ${STATUS_COLORS[d.status] || 'bg-gray-400'}`}>
                  <div className="w-2.5 h-2.5 bg-white rounded-full" />
                </div>

                <div className="flex-1 pb-4">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 hover:border-gray-200 transition-all">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <h4 className="font-semibold text-gray-900">{d.disease_name}</h4>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className={`badge-${d.status} capitalize`}>{d.status?.replace('_', ' ')}</span>
                          <span className={`text-xs px-2 py-0.5 rounded border font-medium ${severity.className}`}>
                            {severity.label}
                          </span>
                          {d.icd_code && (
                            <span className="text-xs text-gray-400 font-mono">{d.icd_code}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-xs text-gray-400 flex items-center gap-1">
                          <Calendar size={12} />
                          {d.diagnosed_at ? format(new Date(d.diagnosed_at), 'MMM d, yyyy') : ''}
                        </div>
                      </div>
                    </div>

                    {expanded && d.notes && (
                      <p className="text-sm text-gray-600 mt-2 border-t border-gray-100 pt-2">{d.notes}</p>
                    )}

                    {d.follow_up_date && (
                      <div className="mt-2 text-xs text-blue-600 flex items-center gap-1">
                        <Calendar size={11} />
                        Follow-up: {format(new Date(d.follow_up_date), 'MMM d, yyyy')}
                      </div>
                    )}

                    {d.hospital_name && (
                      <div className="mt-1 text-xs text-gray-400">📍 {d.hospital_name}</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
