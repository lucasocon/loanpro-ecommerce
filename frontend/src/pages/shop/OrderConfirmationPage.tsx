import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle } from 'lucide-react';
import { ordersApi } from '../../services/api';

export default function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const { data: order } = useQuery({
    queryKey: ['order', id],
    queryFn: () => ordersApi.get(id!),
    enabled: !!id,
  });

  const fmtPrice = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  return (
    <div style={{ padding: 32, maxWidth: 640, margin: '0 auto' }}>
      <div style={{ background: 'var(--lp-indigo-deep)', borderRadius: 'var(--lp-radius-card)', padding: 32, textAlign: 'center', marginBottom: 24, color: '#fff' }}>
        <CheckCircle size={48} color="var(--lp-sky)" style={{ display: 'block', margin: '0 auto 16px' }} />
        <h1 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 500, letterSpacing: '-0.02em' }}>Your order is confirmed!</h1>
        {order && (
          <div style={{ fontSize: 14, opacity: 0.8 }}>
            Order <strong style={{ fontFamily: 'var(--font-mono)' }}>#{order.id.slice(0, 8).toUpperCase()}</strong>
          </div>
        )}
      </div>

      {order && (
        <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: 24, boxShadow: 'var(--lp-shadow-card)', marginBottom: 20 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: 'var(--lp-navy)' }}>Order details</h2>
          {order.items.map((item) => (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--lp-gray-700)', marginBottom: 8 }}>
              <span>{item.productName} × {item.quantity}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtPrice(item.priceAtPurchase * item.quantity)}</span>
            </div>
          ))}
          <div style={{ borderTop: '1px solid var(--lp-border)', paddingTop: 12, marginTop: 12, display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 16, color: 'var(--lp-navy)', fontVariantNumeric: 'tabular-nums' }}>
            <span>Total</span>
            <span>{fmtPrice(order.total)}</span>
          </div>
          <div style={{ marginTop: 12, padding: '10px 12px', background: 'var(--lp-indigo-50)', borderRadius: 8, fontSize: 12, color: 'var(--lp-gray-700)' }}>
            Paid with simulated card · Status: <strong style={{ color: order.paymentStatus === 'paid' ? 'var(--lp-success)' : 'var(--lp-danger)' }}>{order.paymentStatus}</strong>
          </div>
        </div>
      )}

      <Link to="/shop" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 48, borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 15, textDecoration: 'none' }}>
        Continue shopping
      </Link>
    </div>
  );
}
