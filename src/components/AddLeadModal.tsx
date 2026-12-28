import { useMemo, useState } from 'react';
import { X, Plus, ListChecks, Check, AlertTriangle } from 'lucide-react';
import {
  BUSINESS_TYPE_PRESETS,
  LEAD_SOURCES,
  normalizeIndianPhone,
} from '../shared/schema';
import type { CreateLeadInput } from '../lib/firebase';

interface AddLeadModalProps {
  open: boolean;
  onClose: () => void;
  onSaveLeads: (leads: CreateLeadInput[]) => Promise<void>;
}

interface ParsedBulkRow {
  lineNumber: number;
  raw: string;
  name: string;
  business_type: string;
  city: string;
  phone_raw: string;
  phone_e164: string | null;
  error: string | null;
}

export function AddLeadModal({ open, onClose, onSaveLeads }: AddLeadModalProps) {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [name, setName] = useState('');
  const [presetType, setPresetType] = useState<string>('Gym');
  const [customType, setCustomType] = useState('');
  const [city, setCity] = useState('Varanasi');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState<string>('Instagram DM');
  const [notes, setNotes] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);

  const [bulkText, setBulkText] = useState('');
  const [bulkSource, setBulkSource] = useState<string>('Walk-in');
  const [bulkConsent, setBulkConsent] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const bulkRows = useMemo<ParsedBulkRow[]>(() => {
    if (!bulkText.trim()) return [];
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 15);

    return lines.map((raw, idx) => {
      const parts = raw.split(',').map((p) => p.trim());
      if (parts.length < 4) {
        return {
          lineNumber: idx + 1,
          raw,
          name: parts[0] || '',
          business_type: parts[1] || '',
          city: parts[2] || '',
          phone_raw: parts[3] || '',
          phone_e164: null,
          error: 'Use format: Name, Business Type, City, Phone',
        };
      }
      const [rowName, rowType, rowCity, rowPhone] = parts;
      const normalized = normalizeIndianPhone(rowPhone);
      if (!rowName || !rowType || !rowCity) {
        return {
          lineNumber: idx + 1,
          raw,
          name: rowName,
          business_type: rowType,
          city: rowCity,
          phone_raw: rowPhone,
          phone_e164: normalized,
          error: 'Name, business type, and city are required',
        };
      }
      if (!normalized) {
        return {
          lineNumber: idx + 1,
          raw,
          name: rowName,
          business_type: rowType,
          city: rowCity,
          phone_raw: rowPhone,
          phone_e164: null,
          error: 'Enter valid 10-digit Indian mobile number',
        };
      }
      return {
        lineNumber: idx + 1,
        raw,
        name: rowName,
        business_type: rowType,
        city: rowCity,
        phone_raw: rowPhone,
        phone_e164: normalized,
        error: null,
      };
    });
  }, [bulkText]);

  const validBulkRows = bulkRows.filter((r) => !r.error && r.phone_e164);

  if (!open) return null;

  const normalizedPreview = normalizeIndianPhone(phone);

  const resetAndClose = () => {
    setFormError(null);
    onClose();
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const finalType = presetType === '__custom__' ? customType.trim() : presetType;
    if (!name.trim()) {
      setFormError('Please enter the business or contact name.');
      return;
    }
    if (!finalType) {
      setFormError('Please choose or enter a business type.');
      return;
    }
    if (!city.trim()) {
      setFormError('Please enter the city.');
      return;
    }
    if (!normalizedPreview) {
      setFormError('Enter a valid 10-digit Indian mobile number (normalized automatically to +91).');
      return;
    }

    setSaving(true);
    try {
      await onSaveLeads([
        {
          name: name.trim(),
          business_type: finalType,
          city: city.trim(),
          phone_e164: normalizedPreview,
          source,
          consent_checked: consentChecked,
          notes: notes.trim(),
          status: 'New',
          is_demo: false,
        },
      ]);
      setName('');
      setCustomType('');
      setPhone('');
      setNotes('');
      setConsentChecked(false);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleBulkSubmit = async () => {
    setFormError(null);
    if (validBulkRows.length === 0) {
      setFormError('No valid rows found to save. Check the format preview below.');
      return;
    }

    setSaving(true);
    try {
      await onSaveLeads(
        validBulkRows.map((row) => ({
          name: row.name,
          business_type: row.business_type,
          city: row.city,
          phone_e164: row.phone_e164!,
          source: bulkSource,
          consent_checked: bulkConsent,
          status: 'New',
          notes: '',
          is_demo: false,
        })),
      );
      setBulkText('');
      setBulkConsent(false);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save leads.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lead-title"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#111B21] border border-[#222E35] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#222E35]">
          <h2 id="add-lead-title" className="text-base font-semibold text-[#E9EDEF]">
            Add Business Leads
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8696A0] hover:text-[#E9EDEF] hover:bg-[#182229] -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B141A] border border-[#222E35]">
            <button
              type="button"
              onClick={() => {
                setMode('single');
                setFormError(null);
              }}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'single'
                  ? 'bg-[#182229] text-[#E9EDEF]'
                  : 'text-[#8696A0] hover:text-[#E9EDEF]'
              }`}
            >
              <Plus className="w-4 h-4" />
              Single Lead
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('bulk');
                setFormError(null);
              }}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'bulk'
                  ? 'bg-[#182229] text-[#E9EDEF]'
                  : 'text-[#8696A0] hover:text-[#E9EDEF]'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              Bulk Add (up to 15)
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {formError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#F25C54]/40 bg-[#F25C54]/10 px-3.5 py-2.5 text-sm text-[#F25C54]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {mode === 'single' ? (
            <form id="single-lead-form" onSubmit={handleSingleSubmit} className="space-y-4">
              <div>
                <label htmlFor="lead-name" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                  Business / Contact Name
                </label>
                <input
                  id="lead-name"
                  type="text"
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Iron Fitness Gym"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF] placeholder:text-[#8696A0]/60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="lead-type" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                    Business Type
                  </label>
                  <select
                    id="lead-type"
                    value={presetType}
                    onChange={(e) => setPresetType(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF]"
                  >
                    {BUSINESS_TYPE_PRESETS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                    <option value="__custom__">Other (Custom)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="lead-city" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                    City
                  </label>
                  <input
                    id="lead-city"
                    type="text"
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Varanasi"
                    className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF] placeholder:text-[#8696A0]/60"
                  />
                </div>
              </div>

              {presetType === '__custom__' && (
                <div>
                  <label htmlFor="lead-custom-type" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                    Custom Business Type
                  </label>
                  <input
                    id="lead-custom-type"
                    type="text"
                    maxLength={80}
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    placeholder="e.g., Photography Studio"
                    className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF] placeholder:text-[#8696A0]/60"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="lead-phone" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                    WhatsApp Phone Number
                  </label>
                  <input
                    id="lead-phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210 or +91..."
                    className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm font-mono tabular-nums text-[#E9EDEF] placeholder:text-[#8696A0]/60"
                  />
                  {phone.trim() && (
                    <p className={`text-xs mt-1 font-mono tabular-nums ${normalizedPreview ? 'text-[#00A884]' : 'text-[#F59E0B]'}`}>
                      {normalizedPreview ? `Normalized: ${normalizedPreview}` : 'Enter 10-digit Indian mobile number'}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="lead-source" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                    Source
                  </label>
                  <select
                    id="lead-source"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF]"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="lead-notes" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                  Notes (optional)
                </label>
                <textarea
                  id="lead-notes"
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Context from Instagram, walk-in, or referral..."
                  className="w-full rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 py-2.5 text-sm text-[#E9EDEF] placeholder:text-[#8696A0]/60 resize-none"
                />
              </div>

              <label className="flex items-start gap-3 rounded-xl bg-[#0B141A] border border-[#222E35] p-3.5 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#00A884] shrink-0"
                />
                <span className="text-xs text-[#E9EDEF] leading-relaxed">
                  Client agreed to be contacted / Opt-in consent confirmed
                </span>
              </label>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="bulk-lines" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                  Paste up to 15 lines (`Name, Business Type, City, Phone`)
                </label>
                <textarea
                  id="bulk-lines"
                  rows={5}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={
                    'Sunrise Cafe, Cafe, Varanasi, 9876543210\nGlow Studio, Salon, Varanasi, 9812345678'
                  }
                  className="w-full rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 py-2.5 text-sm font-mono text-[#E9EDEF] placeholder:text-[#8696A0]/50 resize-y"
                />
                <p className="text-xs text-[#8696A0] mt-1">
                  Auto-normalizes 10-digit Indian numbers to +91 format. Max 15 rows per batch.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bulk-source" className="block text-xs font-medium text-[#8696A0] mb-1.5">
                    Default Source
                  </label>
                  <select
                    id="bulk-source"
                    value={bulkSource}
                    onChange={(e) => setBulkSource(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF]"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2.5 rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 min-h-[44px] cursor-pointer sm:mt-5">
                  <input
                    type="checkbox"
                    checked={bulkConsent}
                    onChange={(e) => setBulkConsent(e.target.checked)}
                    className="w-4 h-4 accent-[#00A884] shrink-0"
                  />
                  <span className="text-xs text-[#E9EDEF]">Opt-in consent confirmed</span>
                </label>
              </div>

              {bulkRows.length > 0 && (
                <div className="rounded-xl border border-[#222E35] overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#182229] flex items-center justify-between text-xs text-[#8696A0]">
                    <span>Validation Preview</span>
                    <span className="font-mono tabular-nums text-[#E9EDEF]">
                      {validBulkRows.length} / {bulkRows.length} valid
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-48 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#0B141A] text-[#8696A0]">
                        <tr>
                          <th className="px-3 py-2 font-medium">Name</th>
                          <th className="px-3 py-2 font-medium">Type</th>
                          <th className="px-3 py-2 font-medium">Phone</th>
                          <th className="px-3 py-2 font-medium">Check</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#222E35]">
                        {bulkRows.map((row) => (
                          <tr key={row.lineNumber} className="bg-[#111B21]">
                            <td className="px-3 py-2 text-[#E9EDEF] truncate max-w-[120px]">{row.name || '—'}</td>
                            <td className="px-3 py-2 text-[#8696A0]">{row.business_type || '—'}</td>
                            <td className="px-3 py-2 font-mono tabular-nums text-[#E9EDEF]">
                              {row.phone_e164 || row.phone_raw || '—'}
                            </td>
                            <td className="px-3 py-2">
                              {row.error ? (
                                <span className="text-[#F25C54]" title={row.error}>
                                  Invalid
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#00A884]">
                                  <Check className="w-3.5 h-3.5" /> Ready
                                </span>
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
          )}
        </div>

        <div className="px-5 py-4 border-t border-[#222E35] bg-[#111B21] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={resetAndClose}
            className="min-h-[44px] px-4 rounded-xl border border-[#222E35] text-sm font-medium text-[#E9EDEF] hover:bg-[#182229] transition-colors"
          >
            Cancel
          </button>
          {mode === 'single' ? (
            <button
              type="submit"
              form="single-lead-form"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Lead'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleBulkSubmit}
              disabled={saving || validBulkRows.length === 0}
              className="min-h-[44px] px-5 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {saving ? 'Saving...' : `Save ${validBulkRows.length} Valid Lead${validBulkRows.length === 1 ? '' : 's'}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
