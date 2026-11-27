import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Minus, Plus, ShoppingBag } from 'lucide-react';
import type { CartItem } from '../../App';

interface Props { cart: CartItem[]; onUpdate: (productId: string, qty: number) => void; }

export default function CartPage({ cart, onUpdate }: Props) {
  const navigate = useNavigate();
  const fmtPrice = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  if (cart.length === 0) return (
    <div style={{ padding: 64, textAlign: 'center' }}>
      <ShoppingBag size={56} color="var(--lp-gray-300)" style={{ display: 'block', margin: '0 auto 16px' }} />
      <div style={{ fontWeight: 600, fontSize: 20, color: 'var(--lp-navy)', marginBottom: 8 }}>Your cart is empty</div>
      <div style={{ color: 'var(--lp-gray-700)', marginBottom: 24 }}>Find something you like and it'll show up here.</div>
      <Link to="/shop" style={{ display: 'inline-flex', height: 44, padding: '0 24px', borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 14, textDecoration: 'none', alignItems: 'center' }}>Browse products</Link>
    </div>
  );

  return (
    <div style={{ padding: 32, maxWidth: 1100, margin: '0 auto' }}>
      <h1 style={{ margin: '0 0 28px', fontSize: 28, fontWeight: 500, letterSpacing: '-0.02em', color: 'var(--lp-navy)' }}>Your cart</h1>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24, alignItems: 'start' }}>
        <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', boxShadow: 'var(--lp-shadow-card)', overflow: 'hidden' }}>
          {cart.map((item, i) => (
            <div key={item.productId} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', borderBottom: i < cart.length - 1 ? '1px solid var(--lp-border)' : 'none' }}>
              <div style={{ width: 72, height: 72, borderRadius: 12, background: 'var(--lp-indigo-50)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--lp-indigo)' }}>{item.name[0]}</span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--lp-navy)', marginBottom: 2 }}>{item.name}</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--lp-gray-500)' }}>{item.sku}</div>
                <div style={{ fontSize: 13, color: 'var(--lp-gray-700)', marginTop: 2 }}>{fmtPrice(item.price)} each</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--lp-border)', borderRadius: 9999, height: 36, overflow: 'hidden' }}>
                <button onClick={() => onUpdate(item.productId, item.quantity - 1)} style={{ width: 36, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--lp-gray-700)', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 36 }}>
                  {item.quantity === 1 ? <Trash2 size={14} color="var(--lp-danger)" /> : <Minus size={14} />}
                </button>
                <span style={{ width: 32, textAlign: 'center', fontWeight: 600, fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>{item.quantity}</span>
                <button onClick={() => onUpdate(item.productId, item.quantity + 1)} disabled={item.quantity >= item.stock} style={{ width: 36, border: 'none', background: 'transparent', cursor: item.quantity < item.stock ? 'pointer' : 'not-allowed', color: item.quantity < item.stock ? 'var(--lp-gray-700)' : 'var(--lp-gray-300)', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 36 }}><Plus size={14} /></button>
              </div>
              <div style={{ width: 80, textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--lp-navy)' }}>
                {fmtPrice(item.price * item.quantity)}
              </div>
            </div>
          ))}
        </div>

        <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: 24, boxShadow: 'var(--lp-shadow-card)', position: 'sticky', top: 88 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: 'var(--lp-navy)' }}>Order summary</h2>
          <div style={{ borderBottom: '1px solid var(--lp-border)', paddingBottom: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--lp-gray-700)', marginBottom: 8 }}>
              <span>Subtotal ({cart.reduce((s, i) => s + i.quantity, 0)} items)</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtPrice(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--lp-gray-700)' }}>
              <span>Shipping</span>
              <span style={{ color: 'var(--lp-success)', fontWeight: 600 }}>Free</span>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 18, color: 'var(--lp-navy)', marginBottom: 20, fontVariantNumeric: 'tabular-nums' }}>
            <span>Total</span>
            <span>{fmtPrice(subtotal)}</span>
          </div>
          <button onClick={() => navigate('/shop/checkout')} style={{ width: '100%', height: 48, borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 15, border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
            Checkout →
          </button>
          <Link to="/shop" style={{ display: 'block', textAlign: 'center', marginTop: 12, fontSize: 13, color: 'var(--lp-violet)', fontWeight: 600 }}>Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}
