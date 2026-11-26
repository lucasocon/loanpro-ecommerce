import { useState, useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { productsApi, ImportJob } from '../services/api';

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportJob | null>(null);
  const [polling, setPolling] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const mutation = useMutation({
    mutationFn: (f: File) => productsApi.import(f),
    onSuccess: ({ jobId }) => {
      setPolling(true);
      pollRef.current = setInterval(async () => {
        const job = await productsApi.getImportJob(jobId);
        if (job.status === 'completed' || job.status === 'failed') {
          clearInterval(pollRef.current!);
          setPolling(false);
          setResult(job);
        }
      }, 1000);
    },
  });

  return (
    <div style={{ maxWidth: 700 }}>
      <h1>Import Products from CSV</h1>
      <p style={{ color: '#6b7280' }}>
        Expected columns: name, sku, description, category, price, stock, weight_kg
      </p>

      <div style={{ marginBottom: '1rem' }}>
        <input
          type="file"
          accept=".csv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          style={{ display: 'block', marginBottom: '0.75rem' }}
        />
        <button
          onClick={() => file && mutation.mutate(file)}
          disabled={!file || mutation.isPending || polling}
          style={{ padding: '0.5rem 1.5rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, cursor: file ? 'pointer' : 'not-allowed', fontWeight: 600 }}
        >
          {polling ? 'Processing...' : mutation.isPending ? 'Uploading...' : 'Import'}
        </button>
      </div>

      {result && (
        <div style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: '1.5rem' }}>
          <h2 style={{ marginTop: 0 }}>Import Result</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ background: '#f3f4f6', borderRadius: 6, padding: '0.75rem', textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{result.totalRows}</div>
              <div style={{ color: '#6b7280', fontSize: '0.875rem' }}>Total rows</div>
            </div>
            <div style={{ background: '#d1fae5', borderRadius: 6, padding: '0.75rem', textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{result.importedRows}</div>
              <div style={{ color: '#6b7280', fontSize: '0.875rem' }}>Imported</div>
            </div>
            <div style={{ background: result.failedRows > 0 ? '#fee2e2' : '#f3f4f6', borderRadius: 6, padding: '0.75rem', textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: result.failedRows > 0 ? '#dc2626' : '#374151' }}>{result.failedRows}</div>
              <div style={{ color: '#6b7280', fontSize: '0.875rem' }}>Failed</div>
            </div>
          </div>

          {result.errors.length > 0 && (
            <>
              <h3>Validation Errors</h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ background: '#f9fafb' }}>
                    <th style={{ padding: '0.5rem', textAlign: 'left', border: '1px solid #e5e7eb' }}>Row</th>
                    <th style={{ padding: '0.5rem', textAlign: 'left', border: '1px solid #e5e7eb' }}>Field</th>
                    <th style={{ padding: '0.5rem', textAlign: 'left', border: '1px solid #e5e7eb' }}>Value</th>
                    <th style={{ padding: '0.5rem', textAlign: 'left', border: '1px solid #e5e7eb' }}>Error</th>
                  </tr>
                </thead>
                <tbody>
                  {result.errors.map((err, i) => (
                    <tr key={i}>
                      <td style={{ padding: '0.5rem', border: '1px solid #e5e7eb' }}>{err.rowNumber}</td>
                      <td style={{ padding: '0.5rem', border: '1px solid #e5e7eb' }}>{err.field ?? '-'}</td>
                      <td style={{ padding: '0.5rem', border: '1px solid #e5e7eb', fontFamily: 'monospace' }}>{err.rawValue ?? '-'}</td>
                      <td style={{ padding: '0.5rem', border: '1px solid #e5e7eb', color: '#dc2626' }}>{err.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}
    </div>
  );
}
