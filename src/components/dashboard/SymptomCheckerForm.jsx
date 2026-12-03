import React, { useState } from 'react';
import { 
  Stethoscope, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  ChevronRight, 
  Calendar, 
  ShieldAlert,
  HelpCircle,
  Clock
} from 'lucide-react';

import { firestoreService } from '../../services/firestoreService';

const COMMON_SYMPTOMS = [
  'Chest Discomfort / Fluttering',
  'Shortness of Breath',
  'Tiredness / Low Energy',
  'Headache',
  'Dizziness when Standing',
  'Cough / Throat Irritation',
  'Stomach Discomfort / Acid Reflux',
  'Joint or Muscle Stiffness',
  'Mild Fever'
];

export default function SymptomCheckerForm({ onBookAppointment, patientId }) {
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState(3);
  const [duration, setDuration] = useState('2-3 days');
  const [loading, setLoading] = useState(false);
  const [triageResult, setTriageResult] = useState(null);

  const toggleSymptom = (symptom) => {
    setSelectedSymptoms(prev => 
      prev.includes(symptom) ? prev.filter(s => s !== symptom) : [...prev, symptom]
    );
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    if (selectedSymptoms.length === 0 && !description.trim()) return;

    setLoading(true);
    setTriageResult(null);

    const isUrgent = 
      selectedSymptoms.includes('Chest Discomfort / Fluttering') || 
      selectedSymptoms.includes('Shortness of Breath') || 
      severity >= 8;

    const isModerate = 
      selectedSymptoms.includes('Dizziness when Standing') || 
      severity >= 5 || 
      selectedSymptoms.length >= 3;

    let category = 'Routine Care / Self-Care';
    let urgencyColor = 'emerald';
    let advice = 'Your symptoms appear mild and manageable with rest, hydration, and monitoring. If symptoms persist or worsen over the next few days, consult your family physician.';
    let matchSpecialty = 'General Practice';

    if (isUrgent) {
      category = 'Recommended: Prompt Medical Consultation';
      urgencyColor = 'rose';
      advice = 'Symptoms involving the chest or breathing warrant evaluation by a doctor. We recommend booking an appointment with a cardiology or internal medicine specialist today, or visiting an urgent care clinic if you feel severe pain.';
      matchSpecialty = 'Cardiology';
    } else if (isModerate) {
      category = 'Moderate: Schedule a Doctor Consultation';
      urgencyColor = 'amber';
      advice = 'Your symptoms suggest you should speak with a doctor within the next 24 to 48 hours for a thorough checkup.';
      matchSpecialty = 'General Practice';
    }

    const evalRecord = {
      patientId: patientId || 'guest-patient',
      symptoms: selectedSymptoms,
      description,
      severity,
      duration,
      category,
      urgencyColor,
      advice,
      matchSpecialty,
      evaluatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    try {
      if (patientId) {
        await firestoreService.saveSymptomEvaluation(evalRecord);
      }
    } catch (e) {
      console.warn('Symptom log save notice:', e);
    }

    setTriageResult(evalRecord);
    setLoading(false);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm">
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-700">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Symptom Checker & Care Guidance</h3>
            <p className="text-xs text-slate-500">Answer a few simple questions to receive clinical care guidance</p>
          </div>
        </div>
        <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
          Guidance Assistant
        </span>
      </div>

      {/* Prominent Emergency Warning Banner */}
      <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-900 leading-relaxed">
        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-rose-950">Emergency Notice: </strong>
          If you or someone near you is experiencing severe crushing chest pain, acute shortness of breath, sudden facial drooping, or severe trauma, please dial emergency services (<strong>911 / 112</strong>) immediately. This tool is for informational guidance only and cannot replace professional medical diagnosis.
        </div>
      </div>

      <form onSubmit={handleEvaluate} className="space-y-5">
        {/* Symptom Selection */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
            1. Select any symptoms you are experiencing:
          </label>
          <div className="flex flex-wrap gap-2">
            {COMMON_SYMPTOMS.map((sym, idx) => {
              const active = selectedSymptoms.includes(sym);
              return (
                <button
                  type="button"
                  key={idx}
                  onClick={() => toggleSymptom(sym)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-cyan-700 text-white shadow-sm border border-cyan-700'
                      : 'bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {sym}
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            2. Describe how you feel in your own words (optional):
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., I noticed mild tiredness after walking upstairs, which started yesterday..."
            className="w-full med-input p-3 rounded-xl text-sm placeholder-slate-400 focus:outline-none resize-none"
          />
        </div>

        {/* Severity Slider and Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
          <div>
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="font-bold text-slate-700 uppercase tracking-wider">3. Discomfort Level:</span>
              <span className="font-bold text-cyan-800 text-sm">{severity} of 10</span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={severity}
              onChange={(e) => setSeverity(Number(e.target.value))}
              className="w-full accent-cyan-700 bg-slate-200 h-2 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1">
              <span>Mild (1)</span>
              <span>Moderate (5)</span>
              <span>Severe (10)</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              4. How long have you felt this?
            </label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full med-input px-3.5 py-2.5 rounded-xl text-sm bg-white cursor-pointer"
            >
              <option value="< 24 hours">Less than 24 hours</option>
              <option value="2-3 days">2 to 3 days</option>
              <option value="About 1 week">About 1 week</option>
              <option value="More than 2 weeks">More than 2 weeks</option>
            </select>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || (selectedSymptoms.length === 0 && !description.trim())}
          className="w-full py-3.5 px-4 rounded-xl font-semibold text-sm text-white bg-cyan-700 hover:bg-cyan-800 shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <span>Analyzing Your Symptoms...</span>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Get Care Recommendation</span>
            </>
          )}
        </button>
      </form>

      {/* Triage Output Card */}
      {triageResult && (
        <div className="mt-6 p-5 rounded-xl bg-slate-50 border border-slate-200 animate-fade-in space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
              triageResult.urgencyColor === 'rose'
                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                : triageResult.urgencyColor === 'amber'
                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}>
              {triageResult.urgencyColor === 'rose' ? (
                <ShieldAlert className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{triageResult.category}</span>
            </span>
            <span className="text-[11px] text-slate-500">
              Evaluated at {triageResult.evaluatedAt}
            </span>
          </div>

          <p className="text-sm text-slate-800 leading-relaxed font-medium">
            {triageResult.advice}
          </p>

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between border-t border-slate-200 gap-2">
            <span className="text-xs text-slate-600">
              Suggested Specialty: <strong className="text-slate-900 font-bold">{triageResult.matchSpecialty}</strong>
            </span>
            {onBookAppointment && (
              <button
                type="button"
                onClick={() => onBookAppointment(triageResult.matchSpecialty)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer self-start sm:self-auto"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Book with {triageResult.matchSpecialty}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
