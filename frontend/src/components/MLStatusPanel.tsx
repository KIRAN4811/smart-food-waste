import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, Cpu, Database, Loader2, RefreshCw } from 'lucide-react';
import {
  datasetsApi,
  getApiErrorMessage,
  modelsApi,
  type DatasetsSummaryResponse,
  type MLModelsMetricsResponse,
} from '../services/api';
import { Badge } from './Badge';

export function MLStatusPanel({ portalType }: { portalType?: string }) {
  const [datasets, setDatasets] = useState<DatasetsSummaryResponse | null>(null);
  const [models, setModels] = useState<MLModelsMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ds, mm] = await Promise.all([datasetsApi.summary(), modelsApi.metrics()]);
      setDatasets(ds);
      setModels(mm);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load dataset & ML model status.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const activeMetric = models?.metrics.find((m) => m.sector === portalType);

  return (
    <section className="glass-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center border border-white/15"
            style={{ backgroundColor: 'var(--portal-soft)' }}
          >
            <Cpu className="w-5 h-5" style={{ color: 'var(--portal-secondary)' }} />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">
              Dataset &amp; ML Model Monitoring
            </h2>
            <p className="text-xs text-[#A5B4CC]">
              Live metrics from FastAPI dataset registry and trained Joblib Random Forest artifacts
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#F8FAFC] bg-white/8 hover:bg-white/14 border border-white/12 transition cursor-pointer disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading && !datasets && (
        <div className="py-6 text-center text-sm text-[#A5B4CC]">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
          Loading dataset &amp; model telemetry...
        </div>
      )}

      {datasets && models && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A5B4CC]">
                <Database className="w-3.5 h-3.5" /> Total Records
              </div>
              <p className="text-xl font-bold text-[#F8FAFC] tabular-nums mt-1">
                {datasets.total_records.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#A5B4CC] mt-0.5">
                {datasets.validated_datasets}/{datasets.total_datasets} CSVs validated ({datasets.total_size_mb} MB)
              </p>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A5B4CC]">
                <CheckCircle2 className="w-3.5 h-3.5" /> Unique Catalog Items
              </div>
              <p className="text-xl font-bold text-[#F8FAFC] tabular-nums mt-1">
                {datasets.total_items}
              </p>
              <p className="text-[11px] text-[#A5B4CC] mt-0.5">
                Across 4 sector datasets
              </p>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A5B4CC]">
                <Cpu className="w-3.5 h-3.5" /> Active Sector Model
              </div>
              <p className="text-base font-bold text-[#F8FAFC] mt-1 truncate">
                {activeMetric ? activeMetric.model_name : `${models.metrics.length} models active`}
              </p>
              <p className="text-[11px] text-[#A5B4CC] mt-0.5 truncate">
                {activeMetric ? `v${activeMetric.model_version} • ${activeMetric.algorithm}` : 'RandomForestRegressor'}
              </p>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A5B4CC]">
                <Activity className="w-3.5 h-3.5" /> Test Accuracy (Holdout)
              </div>
              <p className="text-xl font-bold tabular-nums mt-1" style={{ color: 'var(--portal-secondary)' }}>
                {activeMetric && activeMetric.mape !== null ? `${activeMetric.mape}% MAPE` : 'Ready'}
              </p>
              <p className="text-[11px] text-[#A5B4CC] mt-0.5 tabular-nums">
                {activeMetric
                  ? `MAE ${activeMetric.mae} (vs ${activeMetric.baseline_mae} base)`
                  : 'Chronological split >= 2026-07-01'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-black/25 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
                <tr>
                  <th className="px-3.5 py-2.5">Sector</th>
                  <th className="px-3.5 py-2.5 text-right">CSV Records</th>
                  <th className="px-3.5 py-2.5 text-right">Items</th>
                  <th className="px-3.5 py-2.5">Model / Version</th>
                  <th className="px-3.5 py-2.5 text-right">Train Rows</th>
                  <th className="px-3.5 py-2.5 text-right">MAE (vs Base)</th>
                  <th className="px-3.5 py-2.5 text-right">RMSE</th>
                  <th className="px-3.5 py-2.5 text-right">MAPE</th>
                  <th className="px-3.5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {datasets.sectors.map((sec) => {
                  const m = models.metrics.find((mm) => mm.sector === sec.business_type);
                  const isCurrent = sec.business_type === portalType;
                  return (
                    <tr
                      key={sec.business_type}
                      className={isCurrent ? 'bg-white/6' : 'hover:bg-white/4'}
                    >
                      <td className="px-3.5 py-2.5 font-semibold text-[#F8FAFC] capitalize">
                        {sec.business_type}
                        {isCurrent && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/12 text-[#F8FAFC]">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[#F8FAFC]">
                        {sec.total_records.toLocaleString()}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[#A5B4CC]">
                        {sec.total_items}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#A5B4CC]">
                        {m ? (
                          <span>
                            {m.algorithm} <span className="text-[#F8FAFC]">v{m.model_version}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[#A5B4CC]">
                        {m ? m.training_records.toLocaleString() : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[#F8FAFC]">
                        {m ? `${m.mae} (${m.baseline_mae})` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[#A5B4CC]">
                        {m ? m.rmse : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold" style={{ color: 'var(--portal-secondary)' }}>
                        {m && m.mape !== null ? `${m.mape}%` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge
                          label={m ? 'Trained' : sec.validation_status}
                          tone={m ? 'emerald' : 'amber'}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#A5B4CC]">
            Split strategy: <span className="text-[#F8FAFC]">{models.split_strategy}</span>. Zero leakage features used.
            {models.metrics[0]?.trained_at && (
              <>
                {' '}Last trained:{' '}
                <span className="text-[#F8FAFC]">
                  {new Date(models.metrics[0].trained_at).toLocaleString()}
                </span>
              </>
            )}
          </p>
        </>
      )}
    </section>
  );
}
