import React, { useState } from 'react';
import { Ruler, CheckCircle2 } from 'lucide-react';
import { CustomMeasurementInput, SizeChartAudience } from '../types/marketplace';
import {
  formatCustomMeasurements,
  INTERNATIONAL_SIZE_CHARTS,
  SIZE_CHART_AUDIENCES,
} from '../data/sizeCharts';

interface SizeMeasurementSystemProps {
  customValue?: CustomMeasurementInput;
  onCustomChange?: (val: CustomMeasurementInput) => void;
  showCustomInputs?: boolean;
  compact?: boolean;
}

export const SizeMeasurementSystem: React.FC<SizeMeasurementSystemProps> = ({
  customValue,
  onCustomChange,
  showCustomInputs = false,
  compact = false,
}) => {
  const [audience, setAudience] = useState<SizeChartAudience>('men');
  const [unit, setUnit] = useState<'in' | 'cm'>(customValue?.unit || 'in');
  const [localCustom, setLocalCustom] = useState<CustomMeasurementInput>(
    customValue || {
      chest: '',
      waist: '',
      hip: '',
      shoulder: '',
      sleeve: '',
      length: '',
      unit: 'in',
      notes: '',
    }
  );

  const rows = INTERNATIONAL_SIZE_CHARTS[audience];
  const activeAudience = SIZE_CHART_AUDIENCES.find((a) => a.id === audience) || SIZE_CHART_AUDIENCES[0];

  const handleFieldChange = (field: keyof CustomMeasurementInput, val: string) => {
    const next: CustomMeasurementInput = {
      ...localCustom,
      [field]: val,
      unit,
    };
    setLocalCustom(next);
    onCustomChange?.(next);
  };

  const handleUnitToggle = (nextUnit: 'in' | 'cm') => {
    setUnit(nextUnit);
    const next: CustomMeasurementInput = { ...localCustom, unit: nextUnit };
    setLocalCustom(next);
    onCustomChange?.(next);
  };

  const summary = formatCustomMeasurements(localCustom);

  return (
    <div className={`bg-white border border-slate-200 rounded-xl ${compact ? 'p-4' : 'p-6'} space-y-5`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
            <Ruler className="w-4 h-4" />
            International Apparel Size & Measurement System
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
            US / UK / EU Grading & Custom Measurements
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{activeAudience.subtitle}</p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-slate-300 p-1 bg-slate-50 self-start">
          <button
            type="button"
            onClick={() => handleUnitToggle('in')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              unit === 'in'
                ? 'bg-[#0D0F12] text-white'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            Inches (in)
          </button>
          <button
            type="button"
            onClick={() => handleUnitToggle('cm')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              unit === 'cm'
                ? 'bg-[#0D0F12] text-white'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            Centimeters (cm)
          </button>
        </div>
      </div>

      {/* Audience tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {SIZE_CHART_AUDIENCES.map((aud) => (
          <button
            key={aud.id}
            type="button"
            onClick={() => setAudience(aud.id)}
            className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border text-left transition-colors ${
              audience === aud.id
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {aud.label}
          </button>
        ))}
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead className="bg-[#0D0F12] text-white text-xs uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-3">Size</th>
              <th className="py-2.5 px-3">US</th>
              <th className="py-2.5 px-3">UK</th>
              <th className="py-2.5 px-3">EU</th>
              <th className="py-2.5 px-3">Chest ({unit})</th>
              <th className="py-2.5 px-3">Waist ({unit})</th>
              <th className="py-2.5 px-3">Shoulder ({unit})</th>
              <th className="py-2.5 px-3">Sleeve ({unit})</th>
              <th className="py-2.5 px-3">Length ({unit})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs sm:text-sm text-slate-800">
            {rows.map((row) => (
              <tr key={row.size} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-bold text-slate-900">{row.size}</td>
                <td className="py-2.5 px-3">{row.us}</td>
                <td className="py-2.5 px-3">{row.uk}</td>
                <td className="py-2.5 px-3">{row.eu}</td>
                <td className="py-2.5 px-3 font-medium">
                  {unit === 'in' ? row.chestIn : row.chestCm}
                </td>
                <td className="py-2.5 px-3">
                  {unit === 'in' ? row.waistIn : row.waistCm}
                </td>
                <td className="py-2.5 px-3">
                  {unit === 'in' ? row.shoulderIn : row.shoulderCm}
                </td>
                <td className="py-2.5 px-3">
                  {unit === 'in' ? row.sleeveIn : row.sleeveCm}
                </td>
                <td className="py-2.5 px-3">
                  {unit === 'in' ? row.lengthIn : row.lengthCm}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCustomInputs && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900">
              Custom Tech-Pack Measurements ({unit === 'in' ? 'Inches' : 'Centimeters'})
            </h4>
            {summary && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> Spec Attached
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {(
              [
                ['chest', 'Chest'],
                ['waist', 'Waist'],
                ['hip', 'Hip'],
                ['shoulder', 'Shoulder'],
                ['sleeve', 'Sleeve'],
                ['length', 'Garment Length'],
              ] as Array<[keyof CustomMeasurementInput, string]>
            ).map(([field, label]) => (
              <label key={field} className="block">
                <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {label} ({unit})
                </span>
                <input
                  type="text"
                  value={String(localCustom[field] || '')}
                  onChange={(e) => handleFieldChange(field, e.target.value)}
                  placeholder={`e.g. ${unit === 'in' ? '42' : '107'}`}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>
            ))}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Grading Tolerances / Custom Fit Notes
            </label>
            <input
              type="text"
              value={localCustom.notes || ''}
              onChange={(e) => handleFieldChange('notes', e.target.value)}
              placeholder="e.g., Boxy drop-shoulder fit, +/- 0.5 in tolerance"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      )}
    </div>
  );
};
