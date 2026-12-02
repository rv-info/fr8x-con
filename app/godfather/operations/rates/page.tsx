'use client';

import React, { useState } from 'react';
import {
  DollarSign,
  Search,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  Shield,
  Eye,
  Sliders,
  Ship,
} from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import { RateItem } from '@/lib/types';
import { RateImportBatch } from '@/lib/godfather/types';
import { ActionConfirmModal } from '@/components/godfather/ActionConfirmModal';
import { EnterpriseDataTable, EnterpriseColumn } from '@/components/godfather/EnterpriseDataTable';

export default function RatesManagementPage() {
  const { rates, rateImports, moderateRate, finalizeRateImport } = useGodfatherData();
  const { requestStepUpVerification } = useGodfatherAuth();

  const [activeTab, setActiveTab] = useState<'inventory' | 'imports'>('imports');
  const [rateSearch, setRateSearch] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<any>(null);

  // Synchronize selected batch with active rate imports
  const activeBatch = selectedBatch || (rateImports.length > 0 ? rateImports[0] : null);

  // Confirmation modal state
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    actionType: string;
    targetLabel: string;
    targetId: string;
    isDestructive?: boolean;
    onConfirm: (reason: string) => void;
  } | null>(null);

  const filteredRates = rates.filter(
    (r) =>
      r.id.toLowerCase().includes(rateSearch.toLowerCase()) ||
      r.carrier.toLowerCase().includes(rateSearch.toLowerCase()) ||
      r.route.toLowerCase().includes(rateSearch.toLowerCase()) ||
      r.sp.toLowerCase().includes(rateSearch.toLowerCase())
  );

  const handleFinalizeBatch = async (batch: any) => {
    const verified = await requestStepUpVerification(`Finalize Rate Import Batch ${batch.batchCode}`);
    if (!verified) return;

    setModalConfig({
      isOpen: true,
      title: 'Finalize Bulk Rate Tariff Import',
      actionType: 'RATE_IMPORT_BATCH_FINALIZED',
      targetLabel: `${batch.batchCode} (${batch.filename})`,
      targetId: batch.importId,
      onConfirm: async (reason) => {
        await finalizeRateImport(batch.importId, reason);
        setModalConfig(null);
      },
    });
  };

  const handleModerateRate = async (rate: any, action: 'hide' | 'suspend' | 'restore') => {
    setModalConfig({
      isOpen: true,
      title: `Moderate Rate ${rate.id} (${action.toUpperCase()})`,
      actionType: `RATE_${action.toUpperCase()}`,
      targetLabel: `${rate.id} · ${rate.carrier}`,
      targetId: rate.id,
      isDestructive: action !== 'restore',
      onConfirm: async (reason) => {
        await moderateRate(rate.id, action, reason);
        setModalConfig(null);
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="gf-page-header">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="gf-badge gf-badge-blue text-[11px] font-bold">OPERATIONS</span>
            <span className="gf-badge gf-badge-amber text-[11px]">
              {rateImports.filter((i) => i.status === 'Needs Review').length} Batches Flagged
            </span>
          </div>
          <h1 className="gf-page-title">Rates Inventory & Bulk Import Pipeline</h1>
          <p className="gf-page-subtitle">
            Validate high-volume carrier tariff sheets, review validation anomaly reports, and moderate published rates
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('imports')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
              activeTab === 'imports' ? 'bg-white text-sky-900 shadow-xs border border-slate-200' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bulk Import Pipeline ({rateImports.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
              activeTab === 'inventory' ? 'bg-white text-sky-900 shadow-xs border border-slate-200' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active Rate Inventory ({rates.length})
          </button>
        </div>
      </div>

      {activeTab === 'imports' ? (
        rateImports.length === 0 ? (
          <div className="gf-card p-12 text-center space-y-3 bg-slate-50 border-slate-200">
            <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center mx-auto text-sky-600">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">No Pending Tariff Batches in ETL Pipeline</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                There are currently no carrier tariff sheets awaiting ETL parsing or manual operator validation. When members or carriers upload bulk rate files, they will be cataloged here for automated schema inspection.
              </p>
            </div>
          </div>
        ) : (
        /* Bulk Imports Pipeline View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Batches List on Left (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="gf-card p-3 font-bold text-xs text-slate-800 flex items-center justify-between bg-slate-50 border-slate-200">
              <span>Tariff Upload Batches</span>
              <span className="text-[11px] font-mono text-slate-500 font-bold">ETL PIPELINE</span>
            </div>

            <div className="space-y-2">
              {rateImports.map((batch) => {
                const isSelected = activeBatch?.importId === batch.importId;
                return (
                  <div
                    key={batch.importId}
                    onClick={() => setSelectedBatch(batch)}
                    className={`gf-card p-4 cursor-pointer transition-all ${
                      isSelected ? 'border-sky-400 bg-sky-50/70 shadow-sm ring-1 ring-sky-300' : 'hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                          <FileSpreadsheet className="lucide w-3.5 h-3.5 text-sky-600" />
                          {batch.batchCode}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">{batch.filename}</div>
                      </div>
                      <span
                        className={`gf-badge gf-badge-${
                          batch.status === 'Finalized' ? 'green' : batch.status === 'Needs Review' ? 'amber' : 'blue'
                        } text-[10px] uppercase font-bold`}
                      >
                        {batch.status}
                      </span>
                    </div>

                    <div className="mt-2.5 text-[11px] flex items-center justify-between text-slate-600 border-t border-slate-100 pt-2 font-mono">
                      <span>Uploader: {batch.uploaderName}</span>
                      <span className="font-semibold text-slate-700">{batch.validRows}/{batch.totalRows} Valid Rows</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Batch Detail Inspector on Right (7 cols) */}
          <div className="lg:col-span-7">
            {activeBatch ? (
              <div className="gf-card divide-y divide-slate-100">
                {/* Header */}
                <div className="p-4 bg-slate-50 flex items-start justify-between flex-wrap gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-extrabold text-slate-900">{activeBatch.batchCode}</h2>
                      <span className="gf-badge gf-badge-blue text-[10px] uppercase font-mono font-bold">
                        {activeBatch.importId}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      File: <strong className="text-slate-900">{activeBatch.filename}</strong> · Uploader: {activeBatch.uploaderCompany}
                    </p>
                  </div>

                  {activeBatch.status !== 'Finalized' && (
                    <button
                      type="button"
                      onClick={() => handleFinalizeBatch(activeBatch)}
                      className="gf-btn gf-btn-success text-xs font-bold flex items-center gap-1"
                    >
                      <CheckCircle2 className="lucide w-3.5 h-3.5" />
                      Finalize Valid Rows ({activeBatch.validRows})
                    </button>
                  )}
                </div>

                {/* Batch Metrics */}
                <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/50 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <span className="text-slate-500 text-[10px] uppercase font-bold block">Total Rows</span>
                    <span className="font-mono text-slate-900 font-bold text-sm block mt-0.5">{activeBatch.totalRows}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <span className="text-slate-500 text-[10px] uppercase font-bold block">Valid Rows</span>
                    <span className="font-mono text-emerald-700 font-bold text-sm block mt-0.5">{activeBatch.validRows}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <span className="text-slate-500 text-[10px] uppercase font-bold block">Invalid Flags</span>
                    <span className="font-mono text-rose-700 font-bold text-sm block mt-0.5">{activeBatch.invalidRows}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <span className="text-slate-500 text-[10px] uppercase font-bold block">Duplicates</span>
                    <span className="font-mono text-amber-700 font-bold text-sm block mt-0.5">{activeBatch.duplicateRows}</span>
                  </div>
                </div>

                {/* Validation Anomaly Report */}
                <div className="p-4 space-y-2">
                  <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                    <span>Validation Anomaly & Error Report ({activeBatch.validationReport?.length || 0})</span>
                    <span className="text-[10px] font-mono text-rose-700 font-bold">AUTOMATED GATEWAY SCAN</span>
                  </div>

                  {!activeBatch.validationReport || activeBatch.validationReport.length === 0 ? (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-medium">
                      ✅ Clean batch: All rows conform to UN/LOCODE, positive pricing, and valid Gregorian date ranges.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {activeBatch.validationReport.map((err: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-start gap-2.5"
                        >
                          <span className="gf-badge gf-badge-red text-[9px] font-mono font-bold mt-0.5">
                            ROW #{err.rowNumber}
                          </span>
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-rose-800">{err.errorType}: </span>
                            <span className="text-slate-800">{err.message}</span>
                            <span className="text-slate-500 text-[10px] block font-mono mt-0.5">Field: {err.field}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="gf-card p-12 text-center text-xs text-slate-500">
                Select an import batch from the left to inspect validation reports and approve row insertion.
              </div>
            )}
          </div>
        </div>
        )
      ) : (
        /* Active Rate Inventory View — 20px Excel Grid */
        <EnterpriseDataTable
          title="Active Rate Inventory"
          subtitle="Global Rate Intelligence & i-Rate Matrix records."
          data={rates}
          getRowId={(r) => String(r.id)}
          searchPlaceholder="Search active rates by RT-ID, carrier, provider, port..."
          exportFilename="FR8X_Rates_Inventory"
          storageKey="gf_rates_inventory"
          emptyMessage="No carrier freight tariffs currently in active inventory."
          columns={[
            {
              key: 'id',
              label: 'RATE ID',
              sortable: true,
              render: (r) => <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0369A1' }}>{r.id}</span>,
            },
            {
              key: 'type',
              label: 'SOURCE',
              render: (r) => (
                <span className="gf-badge gf-badge-gray">
                  {String(r.id).startsWith('IRT') ? 'Self-Posted' : 'Market'}
                </span>
              ),
            },
            {
              key: 'carrier',
              label: 'CARRIER',
              sortable: true,
              render: (r) => <strong>{r.carrier}</strong>,
            },
            {
              key: 'sp',
              label: 'PROVIDER',
              sortable: true,
              render: (r) => r.sp || '—',
            },
            {
              key: 'route',
              label: 'ROUTE (POL → POD)',
              sortable: true,
              render: (r) => <span style={{ fontWeight: 600 }}>{r.route}</span>,
            },
            {
              key: 'd20',
              label: '20DV (USD)',
              align: 'right',
              sortable: true,
              sortValue: (r) => Number(r.d20 || 0),
              render: (r) => <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#047857' }}>${r.d20}</span>,
            },
            {
              key: 'h40',
              label: '40HC (USD)',
              align: 'right',
              sortable: true,
              sortValue: (r) => Number(r.h40 || 0),
              render: (r) => <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#047857' }}>${r.h40}</span>,
            },
            {
              key: 'ft',
              label: 'FREE TIME',
              align: 'center',
              render: (r) => r.ft || '—',
            },
            {
              key: 'valid',
              label: 'VALIDITY',
              sortable: true,
              render: (r) => <span style={{ fontFamily: 'monospace' }}>{r.valid || '—'}</span>,
            },
          ] as EnterpriseColumn<any>[]}
          renderRowActions={(r) => (
            <>
              <button
                type="button"
                onClick={() => handleModerateRate(r, 'hide')}
                className="gf-btn gf-btn-secondary"
                title="Hide / Moderate Rate"
              >
                Hide
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalConfig({
                    isOpen: true,
                    title: `Permanently Delete Rate ${r.id}`,
                    actionType: 'GODFATHER_RATE_DELETED',
                    targetLabel: `${r.id} · ${r.carrier} (${r.route})`,
                    targetId: r.id,
                    isDestructive: true,
                    onConfirm: async (reason) => {
                      await fetch('/api/godfather/records', {
                        method: 'DELETE',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ table: 'rates', id: r.id, reason }),
                      });
                      await moderateRate(r.id, 'hide', reason);
                      setModalConfig(null);
                    },
                  });
                }}
                className="gf-btn"
                style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' }}
                title="Delete Rate Record"
              >
                Delete
              </button>
            </>
          )}
        />
      )}

      {/* Confirmation Modal */}
      {modalConfig && (
        <ActionConfirmModal
          isOpen={modalConfig.isOpen}
          title={modalConfig.title}
          actionType={modalConfig.actionType}
          targetLabel={modalConfig.targetLabel}
          targetId={modalConfig.targetId}
          isDestructive={modalConfig.isDestructive}
          onConfirm={modalConfig.onConfirm}
          onCancel={() => setModalConfig(null)}
        />
      )}
    </div>
  );
}
