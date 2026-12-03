import React from 'react';
import { X, FileText, CheckCircle2, AlertTriangle, Download, Printer, Shield, User, Calendar, Building } from 'lucide-react';

export default function MedicalReportModal({ report, isOpen, onClose }) {
  if (!isOpen || !report) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden text-slate-900">
        
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-700 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">{report.title}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-cyan-100 text-cyan-800 font-semibold border border-cyan-200">
                  {report.reportId}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Laboratory Diagnostic Document • Medical Test Report</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-200/60 transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Metadata bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 font-medium block">Patient Name:</span>
              <span className="text-slate-900 font-bold text-sm">{report.patientName || 'Sarah Jenkins'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Specimen Date:</span>
              <span className="text-slate-900 font-semibold">{report.date}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Ordering Doctor:</span>
              <span className="text-slate-900 font-semibold">{report.orderingDoctor || 'Dr. Marcus Vance, MD'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Clinical Facility:</span>
              <span className="text-slate-900 font-semibold">MediCare Diagnostic Lab</span>
            </div>
          </div>

          {/* Biomarkers Table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">
              Laboratory Measurements & Reference Ranges
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 uppercase text-[11px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Analyte / Test</th>
                    <th className="py-3 px-4">Your Value</th>
                    <th className="py-3 px-4">Standard Range</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report.biomarkers || [
                    { name: 'Hemoglobin (Hgb)', value: '14.2 g/dL', normal: '12.0 - 15.5 g/dL', status: 'Normal' },
                    { name: 'White Blood Cell (WBC)', value: '6.8 x10^3/uL', normal: '4.5 - 11.0 x10^3/uL', status: 'Normal' },
                    { name: 'Platelets Count', value: '245 x10^3/uL', normal: '150 - 450 x10^3/uL', status: 'Normal' },
                    { name: 'Total Cholesterol', value: '188 mg/dL', normal: '< 200 mg/dL', status: 'Normal' },
                    { name: 'HDL (Good Cholesterol)', value: '58 mg/dL', normal: '> 50 mg/dL', status: 'Optimal' },
                    { name: 'LDL (Bad Cholesterol)', value: '106 mg/dL', normal: '< 100 mg/dL', status: 'Borderline' },
                    { name: 'Fasting Blood Glucose', value: '92 mg/dL', normal: '70 - 99 mg/dL', status: 'Normal' }
                  ]).map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900">{item.name}</td>
                      <td className="py-3 px-4 font-bold text-slate-900 font-mono text-[13px]">{item.value}</td>
                      <td className="py-3 px-4 text-slate-500">{item.normal}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          item.status === 'Normal' || item.status === 'Optimal'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : item.status === 'Borderline'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}>
                          {item.status === 'Normal' || item.status === 'Optimal' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          <span>{item.status}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Doctor / Clinical Interpretation */}
          <div className="p-4 rounded-xl bg-cyan-50/60 border border-cyan-200">
            <h4 className="text-xs font-bold text-cyan-900 mb-1 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-cyan-700" />
              <span>Doctor's Clinical Summary & Recommendation</span>
            </h4>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {report.summary || 'All primary hematological indicators and metabolic markers are within standard physiological ranges. Routine cardiovascular health looks good. Continue current nutrition and hydration.'}
            </p>
          </div>

          {/* Signature Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500 gap-2">
            <div>
              <span className="text-[11px] block font-medium">SIGNED & VERIFIED BY</span>
              <span className="font-bold text-slate-800">{report.orderingDoctor || 'Dr. Marcus Vance, MD'}</span>
              <span className="block text-[11px] text-slate-500">Department of Cardiovascular Medicine</span>
            </div>
            <div className="sm:text-right font-mono text-[11px] text-slate-400">
              <div>REPORT ID: {report.reportId}</div>
              <div>VERIFIED CLINICAL RECORD</div>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
          
          <div className="flex items-center gap-2">
            {report.fileUrl ? (
              <a
                href={report.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={report.fileName || `medical_report_${report.reportId}.pdf`}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Attached Document</span>
              </a>
            ) : (
              <button
                onClick={() => {
                  window.print();
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Summary</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
