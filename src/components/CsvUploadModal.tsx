import React, { useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  parseAndValidateLeadsCsv,
  SAMPLE_CSV_CONTENT,
  type ParsedCsvLeadRow,
} from '../lib/csv.ts';
import type { LeadFormInput } from '../lib/leadsService.ts';

interface CsvUploadModalProps {
  onClose: () => void;
  onImport: (rows: LeadFormInput[]) => Promise<number>;
}

export function CsvUploadModal({ onClose, onImport }: CsvUploadModalProps) {
  const [rows, setRows] = useState<ParsedCsvLeadRow[]>([]);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImportError(null);
    const text = await file.text();
    const parsed = parseAndValidateLeadsCsv(text);
    setHeaderError(parsed.headerError ?? null);
    setRows(parsed.rows);
  };

  const handleLoadSampleIntoPreview = () => {
    setFileName('sample_leads.csv');
    setImportError(null);
    const parsed = parseAndValidateLeadsCsv(SAMPLE_CSV_CONTENT);
    setHeaderError(parsed.headerError ?? null);
    setRows(parsed.rows);
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leadsense_sample_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const validRows = rows.filter((r) => r.valid);
  const invalidRows = rows.filter((r) => !r.valid);

  const handleConfirmImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setImportError(null);
    try {
      await onImport(validRows.map((r) => r.data));
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import leads.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Import Leads from CSV</h2>
            <p className="text-xs text-slate-500">
              Required columns: name, phone, courseInterest. Up to 200 rows per upload.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-blue-800 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {fileName || 'Choose a .csv file to validate and score'}
                </p>
                <p className="text-xs text-slate-500">
                  Optional: email, source, stage, budgetFit, urgency, demoAttended, lastContactDate, notes
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSample}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                Download Template
              </button>
              <button
                type="button"
                onClick={handleLoadSampleIntoPreview}
                className="px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg"
              >
                Preview Sample CSV
              </button>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Select CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {headerError && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg p-3">
              {headerError}
            </div>
          )}

          {importError && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg p-3">
              {importError}
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  Parsed <strong className="tabular-nums text-slate-900">{rows.length}</strong> rows ·{' '}
                  <strong className="tabular-nums text-emerald-700">{validRows.length} valid</strong> ·{' '}
                  <strong className="tabular-nums text-red-700">{invalidRows.length} invalid</strong>
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-72">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Row</th>
                      <th className="py-2.5 px-3 font-medium">Name</th>
                      <th className="py-2.5 px-3 font-medium">Phone</th>
                      <th className="py-2.5 px-3 font-medium">Course</th>
                      <th className="py-2.5 px-3 font-medium">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r.rowNumber} className={r.valid ? 'bg-white' : 'bg-red-50/40'}>
                        <td className="py-2 px-3 tabular-nums text-slate-500">{r.rowNumber}</td>
                        <td className="py-2 px-3 font-medium text-slate-900">{r.data.name || '—'}</td>
                        <td className="py-2 px-3 tabular-nums text-slate-600">{r.data.phone || '—'}</td>
                        <td className="py-2 px-3 text-slate-700">{r.data.courseInterest || '—'}</td>
                        <td className="py-2 px-3">
                          {r.valid ? (
                            <span className="text-emerald-700 font-medium">Ready to import</span>
                          ) : (
                            <span className="text-red-700">{r.errors.join('; ')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={validRows.length === 0 || importing}
            onClick={handleConfirmImport}
            className="px-5 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg"
          >
            {importing ? 'Scoring & Importing...' : `Import ${validRows.length} Valid Leads`}
          </button>
        </div>
      </div>
    </div>
  );
}
