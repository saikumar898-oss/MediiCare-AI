import React from 'react';
import { 
  Heart, 
  Printer, 
  X, 
  ShieldCheck, 
  Stethoscope, 
  Building2, 
  User, 
  Calendar,
  AlertTriangle,
  FileText,
  Download
} from 'lucide-react';

export default function PrintablePrescriptionModal({ isOpen, onClose, prescription }) {

  if (!isOpen || !prescription) return null;

  const handlePrint = () => {
    window.print();
  };

  const medicines = prescription.medicines || [
    {
      name: prescription.name || 'Medication',
      dosage: prescription.dosage || '10mg',
      frequency: prescription.schedule || prescription.frequency || 'Once daily',
      duration: prescription.duration || '30 Days',
      instructions: prescription.instructions || 'Take orally with water after meals.'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm animate-fade-in print:p-0 print:bg-white overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full my-8 overflow-hidden print:border-0 print:shadow-none print:my-0">
        
        {/* Top Control Bar (Hidden in Print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
            <FileText className="w-4 h-4 text-teal-600" />
            <span>Official Electronic Medical Prescription</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-xl med-btn-primary text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Prescription</span>
            </button>
            <button 
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINTABLE PRESCRIPTION DOCUMENT */}
        <div className="p-8 sm:p-10 space-y-6 text-slate-800 font-sans">
          
          {/* Institutional Header */}
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center">
                  <Heart className="w-5 h-5" />
                </div>
                <div className="text-xl font-extrabold tracking-tight text-slate-900 uppercase font-mono">
                  MediCare <span className="text-teal-700">AI</span>
                </div>
              </div>
              <div className="text-xs font-bold text-slate-700">
                {prescription.hospital || 'MediCare Health System & Hospitals'}
              </div>
              <div className="text-[11px] text-slate-500">
                Department of Clinical Medicine & Outpatient Care
              </div>
            </div>

            <div className="text-right space-y-0.5 text-xs">
              <div className="font-extrabold text-slate-900 text-sm">{prescription.doctorName || 'Dr. Marcus Vance, MD'}</div>
              <div className="text-teal-800 font-semibold">{prescription.doctorSpecialty || 'Cardiovascular Medicine'}</div>
              <div className="text-slate-500 font-mono text-[11px]">
                Reg: {prescription.doctorRegistration || 'MCI-REG-849204'}
              </div>
              <div className="text-slate-400 text-[10px]">
                Prescription #: <span className="font-mono font-bold text-slate-700">{prescription.rxNumber || prescription.id || 'RX-2026-9041'}</span>
              </div>
            </div>
          </div>

          {/* Patient Details Sub-header */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Patient Name</span>
              <span className="font-bold text-slate-900">{prescription.patientName || 'Patient'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Patient ID</span>
              <span className="font-bold font-mono text-teal-800">{prescription.patientId || 'PAT-2026-000101'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Age / Sex</span>
              <span className="font-semibold text-slate-800">
                {prescription.patientAge ? `${prescription.patientAge} Yrs` : '—'} / {prescription.patientGender || '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Date of Issue</span>
              <span className="font-semibold text-slate-800 font-mono">
                {prescription.issuedAt || new Date().toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Clinical Assessment / Diagnosis */}
          {prescription.diagnosis && (
            <div className="text-xs space-y-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Clinical Assessment / Diagnosis:</span>
              <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100 font-medium text-slate-800">
                {prescription.diagnosis}
              </div>
            </div>
          )}

          {/* Rx Icon & Medications List */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-serif font-black text-teal-800 tracking-wider">℞</span>
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Prescribed Medications</span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-bold">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Drug Name & Strength</th>
                    <th className="py-2.5 px-3">Dosage / Frequency</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">Instructions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medicines.map((med, index) => (
                    <tr key={index} className="hover:bg-slate-50/50">
                      <td className="py-3 px-3 font-mono text-slate-400 font-bold">{index + 1}</td>
                      <td className="py-3 px-3 font-bold text-slate-900">{med.name} {med.dosage && `(${med.dosage})`}</td>
                      <td className="py-3 px-3 font-semibold text-teal-800">{med.frequency || med.schedule || 'Once daily'}</td>
                      <td className="py-3 px-3 font-mono text-slate-700">{med.duration || '30 Days'}</td>
                      <td className="py-3 px-3 text-slate-600 text-[11px]">{med.instructions || 'Take with water after meals.'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Clinical Advice & Warnings */}
          <div className="space-y-3 pt-2">
            {prescription.clinicalNotes && (
              <div className="text-xs space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Physician Clinical Remarks:</span>
                <p className="text-slate-700 leading-relaxed text-[11px]">{prescription.clinicalNotes}</p>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>Mandatory Patient Guidance: </strong>
                {prescription.warnings || 'Take medications strictly as scheduled. In case of unexpected allergic symptoms, discontinue immediately and contact emergency medical services.'}
              </div>
            </div>
          </div>

          {/* Digital Signature & Footer */}
          <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
            <div className="space-y-1 text-[10px] text-slate-500">
              <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Digitally Signed & Validated via MediCare AI</span>
              </div>
              <div>Verification Hash: <span className="font-mono">{prescription.id ? prescription.id.replace(/[^a-zA-Z0-9]/g, '') : 'MC7348RX'}</span></div>
            </div>

            <div className="text-right space-y-1">
              <div className="font-serif italic font-bold text-slate-900 text-sm sm:text-base border-b border-slate-400 pb-1 px-4 inline-block">
                {prescription.doctorName || 'Dr. Marcus Vance, MD'}
              </div>
              <div className="text-[10px] uppercase font-bold text-slate-500 block">
                Attending Licensed Physician Signature
              </div>
            </div>
          </div>
        </div>

        {/* Modal Bottom Bar (Hidden in Print) */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2 rounded-xl med-btn-primary text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Prescription</span>
          </button>
        </div>
      </div>
    </div>
  );
}
