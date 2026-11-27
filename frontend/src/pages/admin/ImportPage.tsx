import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Upload, FileText, CheckCircle, AlertCircle, Package, ChevronRight } from 'lucide-react';
import { productsApi, type ImportJob } from '../../services/api';

type Step = 'upload' | 'processing' | 'result';

export default function AdminImportPage() {
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  const handleFile = (f: File) => {
    if (!f.name.endsWith('.csv')) return;
    setFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const { jobId } = await productsApi.import(file);
      setStep('processing');
      pollRef.current = setInterval(async () => {
        const j = await productsApi.getImportJob(jobId);
        if (j.status === 'completed' || j.status === 'failed') {
          clearInterval(pollRef.current!);
          setJob(j);
          setStep('result');
        }
      }, 1000);
    } finally {
      setUploading(false);
    }
  };

  const stepDots = [
    { label: 'Upload', key: 'upload' },
    { label: 'Processing', key: 'processing' },
    { label: 'Result', key: 'result' },
  ];
  const stepIdx = stepDots.findIndex((s) => s.key === step);

  return (
    <div style={{ padding: 32, maxWidth: 800, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--lp-gray-700)', marginBottom: 20 }}>
        <Link to="/admin/products" style={{ color: 'var(--lp-gray-700)', textDecoration: 'none' }}>Products</Link>
        <ChevronRight size={14} />
        <span style={{ color: 'var(--lp-navy)', fontWeight: 500 }}>Import CSV</span>
      </div>

      <h1 style={{ margin: '0 0 28px', fontSize: 28, fontWeight: 500, letterSpacing: '-0.02em', color: 'var(--lp-navy)' }}>Import products</h1>

      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 32 }}>
        {stepDots.map((s, i) => (
          <div key={s.key} style={{ display: 'flex', alignItems: 'center', flex: i < stepDots.length - 1 ? 1 : 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, fontWeight: 600,
                background: i < stepIdx ? 'var(--lp-indigo)' : 'transparent',
                border: `2px solid ${i === stepIdx ? 'var(--lp-violet)' : i < stepIdx ? 'var(--lp-indigo)' : 'var(--lp-gray-300)'}`,
                color: i < stepIdx ? '#fff' : i === stepIdx ? 'var(--lp-violet)' : 'var(--lp-gray-500)',
              }}>
                {i < stepIdx ? <CheckCircle size={14} color="#fff" /> : i + 1}
              </div>
              <span style={{ fontSize: 11, fontWeight: i === stepIdx ? 600 : 400, color: i === stepIdx ? 'var(--lp-navy)' : 'var(--lp-gray-500)', whiteSpace: 'nowrap' }}>{s.label}</span>
            </div>
            {i < stepDots.length - 1 && (
              <div style={{ flex: 1, height: 2, background: i < stepIdx ? 'var(--lp-indigo)' : 'var(--lp-gray-200)', margin: '0 8px', marginBottom: 20 }} />
            )}
          </div>
        ))}
      </div>

      {step === 'upload' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
            onClick={() => fileRef.current?.click()}
            style={{
              border: `2px dashed ${dragOver ? 'var(--lp-violet)' : file ? 'var(--lp-indigo)' : 'var(--lp-border-input)'}`,
              borderRadius: 'var(--lp-radius-card)', padding: '48px 24px',
              textAlign: 'center', cursor: 'pointer',
              background: dragOver || file ? 'var(--lp-indigo-50)' : 'var(--lp-surface)',
              transition: 'all 150ms',
            }}
          >
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--lp-indigo-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              {file ? <FileText size={28} color="var(--lp-indigo)" /> : <Upload size={28} color="var(--lp-violet)" />}
            </div>
            {file ? (
              <>
                <div style={{ fontWeight: 600, fontSize: 16, color: 'var(--lp-navy)', marginBottom: 4 }}>{file.name}</div>
                <div style={{ fontSize: 13, color: 'var(--lp-gray-700)' }}>{(file.size / 1024).toFixed(1)} KB · Click to change</div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 600, fontSize: 16, color: 'var(--lp-navy)', marginBottom: 8 }}>Drag and drop your CSV here</div>
                <div style={{ fontSize: 13, color: 'var(--lp-gray-700)', marginBottom: 16 }}>or</div>
                <span style={{ display: 'inline-flex', height: 36, padding: '0 16px', borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-surface)', border: '1px solid var(--lp-border)', color: 'var(--lp-navy)', fontWeight: 500, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', alignItems: 'center' }}>
                  Browse files
                </span>
                <div style={{ fontSize: 12, color: 'var(--lp-gray-500)', marginTop: 12 }}>CSV up to 10 MB · UTF-8 · comma-separated</div>
              </>
            )}
          </div>
          <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />

          <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: 24, boxShadow: 'var(--lp-shadow-card)' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600, color: 'var(--lp-navy)' }}>Expected columns</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--lp-gray-100)' }}>
                  {['Column', 'Type', 'Required', 'Example'].map((h) => (
                    <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--lp-gray-700)', borderBottom: '1px solid var(--lp-border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['name', 'string', '✓', 'Ergonomic Chair'],
                  ['sku', 'string', '✓', 'CH-ERG-001'],
                  ['description', 'string', '', 'Adjustable lumbar support'],
                  ['category', 'string', '✓', 'Electronics'],
                  ['price', 'decimal', '✓', '299.99'],
                  ['stock', 'integer', '✓', '50'],
                  ['weight_kg', 'decimal', '✓', '12.5'],
                ].map(([col, type, req, ex]) => (
                  <tr key={col} style={{ borderBottom: '1px solid var(--lp-border)' }}>
                    <td style={{ padding: '8px 12px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--lp-indigo)' }}>{col}</td>
                    <td style={{ padding: '8px 12px', color: 'var(--lp-gray-700)' }}>{type}</td>
                    <td style={{ padding: '8px 12px', color: req ? 'var(--lp-success)' : 'var(--lp-gray-500)' }}>{req || 'optional'}</td>
                    <td style={{ padding: '8px 12px', color: 'var(--lp-gray-500)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{ex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button onClick={handleUpload} disabled={!file || uploading} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 44, padding: '0 28px', borderRadius: 'var(--lp-radius-pill)', background: file ? 'var(--lp-indigo)' : 'var(--lp-gray-300)', color: '#fff', fontWeight: 600, fontSize: 14, border: 'none', cursor: file ? 'pointer' : 'not-allowed', fontFamily: 'inherit' }}>
              <Upload size={16} /> {uploading ? 'Uploading…' : 'Upload and import'}
            </button>
          </div>
        </div>
      )}

      {step === 'processing' && (
        <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: '64px 24px', textAlign: 'center', boxShadow: 'var(--lp-shadow-card)' }}>
          <style>{`@keyframes lp-spin { to { transform: rotate(360deg); } }`}</style>
          <div style={{ width: 64, height: 64, border: '4px solid var(--lp-indigo-100)', borderTopColor: 'var(--lp-indigo)', borderRadius: '50%', margin: '0 auto 24px', animation: 'lp-spin 1s linear infinite' }} />
          <div style={{ fontWeight: 600, fontSize: 18, color: 'var(--lp-navy)', marginBottom: 8 }}>Processing your file…</div>
          <div style={{ color: 'var(--lp-gray-700)', fontSize: 14 }}>This may take a few seconds. You can close this page — the result will be saved.</div>
        </div>
      )}

      {step === 'result' && job && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            {[
              { label: 'Total rows', value: job.totalRows, color: 'var(--lp-navy)' },
              { label: 'Imported', value: job.importedRows, color: 'var(--lp-success)' },
              { label: 'Failed', value: job.failedRows, color: job.failedRows > 0 ? 'var(--lp-danger)' : 'var(--lp-gray-500)' },
              { label: 'Status', value: job.status === 'completed' ? '✓ Done' : '⚠ Failed', color: job.status === 'completed' ? 'var(--lp-success)' : 'var(--lp-danger)' },
            ].map(({ label, value, color }) => (
              <div key={label} style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: '20px 24px', boxShadow: 'var(--lp-shadow-card)' }}>
                <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--lp-violet-bright)', marginBottom: 8 }}>{label}</div>
                <div style={{ fontSize: 28, fontWeight: 600, color, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
              </div>
            ))}
          </div>

          {job.errors.length > 0 && (
            <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', boxShadow: 'var(--lp-shadow-card)', overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--lp-border)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={16} color="var(--lp-danger)" />
                <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--lp-navy)' }}>Validation errors ({job.errors.length})</span>
              </div>
              <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'var(--lp-gray-100)' }}>
                      {['Row', 'Field', 'Value', 'Error'].map((h) => (
                        <th key={h} style={{ padding: '8px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--lp-gray-700)', borderBottom: '1px solid var(--lp-border)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {job.errors.map((err, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--lp-border)' }}>
                        <td style={{ padding: '10px 16px', fontWeight: 600, color: 'var(--lp-navy)', fontSize: 13 }}>{err.rowNumber}</td>
                        <td style={{ padding: '10px 16px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--lp-indigo)' }}>{err.field ?? '—'}</td>
                        <td style={{ padding: '10px 16px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--lp-gray-700)', maxWidth: 200 }}>{err.rawValue ?? '—'}</td>
                        <td style={{ padding: '10px 16px', color: 'var(--lp-danger)', fontSize: 13 }}>{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/admin/products" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 44, padding: '0 24px', borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 14, textDecoration: 'none' }}>
              <Package size={16} /> View products
            </Link>
            <button onClick={() => { setStep('upload'); setFile(null); setJob(null); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 44, padding: '0 20px', borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-surface)', border: '1px solid var(--lp-border)', color: 'var(--lp-navy)', fontWeight: 500, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>
              <Upload size={16} /> Import another file
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
