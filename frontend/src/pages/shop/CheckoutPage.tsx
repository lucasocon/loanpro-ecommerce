import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import { ordersApi } from '../../services/api';
import type { CartItem } from '../../App';

interface Props { cart: CartItem[]; onOrderPlaced: () => void; }

const TEST_CARDS = [
  { label: 'Success', number: '4242 4242 4242 4242', color: 'var(--lp-success)' },
  { label: 'Declined', number: '4000 0000 0000 0002', color: 'var(--lp-danger)' },
];

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

type FormKey = 'email' | 'name' | 'address' | 'city' | 'state' | 'zip' | 'cardNumber' | 'expiry' | 'cvc';
type FormState = Record<FormKey, string>;

export default function CheckoutPage({ cart, onOrderPlaced }: Props) {
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>({ email: '', name: '', address: '', city: '', state: '', zip: '', cardNumber: '', expiry: '', cvc: '' });
  const [errors, setErrors] = useState<Partial<FormState>>({});
  const [placing, setPlacing] = useState(false);
  const [payError, setPayError] = useState('');

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const fmtPrice = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  const setField = (k: FormKey, v: string) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const validate = (): boolean => {
    const e: Partial<FormState> = {};
    if (!form.email.includes('@')) e.email = 'Enter a valid email.';
    if (!form.name.trim()) e.name = 'Enter your full name.';
    if (!form.address.trim()) e.address = 'Enter your address.';
    if (!form.city.trim()) e.city = 'Enter your city.';
    if (!form.state) e.state = 'Select a state.';
    if (!/^\d{5}$/.test(form.zip)) e.zip = 'Enter a 5-digit ZIP code.';
    if (form.cardNumber.replace(/\s/g, '').length < 16) e.cardNumber = 'Check the card number.';
    if (!/^\d{2}\/\d{2}$/.test(form.expiry)) e.expiry = 'Use MM/YY format.';
    if (form.cvc.length < 3) e.cvc = 'Enter the 3-digit code.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setPlacing(true);
    setPayError('');

    if (form.cardNumber.replace(/\s/g, '') === '4000000000000002') {
      await new Promise((r) => setTimeout(r, 1500));
      setPayError('Your card was declined. Try another card.');
      setPlacing(false);
      return;
    }

    try {
      const order = await ordersApi.create(cart.map((i) => ({ productId: i.productId, quantity: i.quantity })));
      onOrderPlaced();
      navigate(`/shop/orders/${order.id}`);
    } catch {
      setPayError('Something went wrong. Please try again.');
    } finally {
      setPlacing(false);
    }
  };

  const inpStyle = (k: FormKey): React.CSSProperties => ({
    width: '100%', height: 44, border: `1px solid ${errors[k] ? 'var(--lp-danger)' : 'var(--lp-border-input)'}`,
    borderRadius: 'var(--lp-radius-input)', padding: '0 14px', fontSize: 15,
    color: 'var(--lp-text)', background: errors[k] ? 'var(--lp-danger-bg)' : 'var(--lp-surface)',
    outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
  });
  const lbl = (text: string) => <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--lp-navy)', marginBottom: 6 }}>{text}</label>;
  const inp = (k: FormKey, placeholder = '') => (
    <div>
      <input value={form[k]} onChange={(e) => setField(k, e.target.value)} placeholder={placeholder} style={inpStyle(k)} />
      {errors[k] && <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--lp-danger)' }}>{errors[k]}</p>}
    </div>
  );
  const sectionNum = (n: string, label: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--lp-violet)' }}>{n}</span>
      <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--lp-navy)' }}>{label}</span>
    </div>
  );
  const cardSt: React.CSSProperties = { background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: 24, boxShadow: 'var(--lp-shadow-card)' };

  return (
    <div style={{ padding: 32, maxWidth: 1100, margin: '0 auto' }}>
      <h1 style={{ margin: '0 0 28px', fontSize: 28, fontWeight: 500, letterSpacing: '-0.02em', color: 'var(--lp-navy)' }}>Checkout</h1>
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '7fr 5fr', gap: 24, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={cardSt}>
              {sectionNum('01 —', 'Contact')}
              {lbl('Email')}{inp('email', 'name@example.com')}
            </div>

            <div style={cardSt}>
              {sectionNum('02 —', 'Shipping')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {lbl('Full name')}{inp('name', 'Jane Smith')}
                {lbl('Address')}{inp('address', '123 Main St')}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <div>{lbl('City')}{inp('city', 'New York')}</div>
                  <div>
                    {lbl('State')}
                    <select value={form.state} onChange={(e) => setField('state', e.target.value)} style={{ ...inpStyle('state'), color: form.state ? 'var(--lp-text)' : 'var(--lp-gray-500)' }}>
                      <option value="">State</option>
                      {US_STATES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    {errors.state && <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--lp-danger)' }}>{errors.state}</p>}
                  </div>
                  <div>{lbl('ZIP')}{inp('zip', '10001')}</div>
                </div>
              </div>
            </div>

            <div style={cardSt}>
              {sectionNum('03 —', 'Payment')}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, background: 'var(--lp-indigo-50)', borderRadius: 10, padding: '12px 14px', marginBottom: 20, borderLeft: '4px solid var(--lp-indigo)' }}>
                <Info size={16} color="var(--lp-indigo)" style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <span style={{ fontWeight: 600, color: 'var(--lp-navy)', fontSize: 13 }}>This is a simulated payment.</span>
                  <span style={{ color: 'var(--lp-gray-700)', fontSize: 13 }}> No real charge will be made.</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                {TEST_CARDS.map((c) => (
                  <button key={c.label} type="button"
                    onClick={() => { setField('cardNumber', c.number); setField('expiry', '12/28'); setField('cvc', '123'); }}
                    style={{ height: 30, padding: '0 12px', borderRadius: 'var(--lp-radius-pill)', border: '1px solid var(--lp-border)', background: 'var(--lp-surface)', color: 'var(--lp-gray-700)', fontSize: 12, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.color, flexShrink: 0 }} />
                    {c.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {lbl('Card number')}{inp('cardNumber', '4242 4242 4242 4242')}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>{lbl('Expiry')}{inp('expiry', 'MM/YY')}</div>
                  <div>{lbl('CVC')}{inp('cvc', '123')}</div>
                </div>
              </div>
              {payError && (
                <div style={{ marginTop: 16, padding: '12px 14px', background: 'var(--lp-danger-bg)', borderRadius: 10, borderLeft: '4px solid var(--lp-danger)', color: 'var(--lp-danger)', fontSize: 13, fontWeight: 500 }}>
                  {payError}
                </div>
              )}
            </div>
          </div>

          <div style={{ ...cardSt, position: 'sticky', top: 88 }}>
            <h2 style={{ margin: '0 0 16px', fontSize: 15, fontWeight: 600, color: 'var(--lp-navy)' }}>Order summary</h2>
            <div style={{ marginBottom: 16 }}>
              {cart.map((i) => (
                <div key={i.productId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--lp-gray-700)', marginBottom: 6 }}>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 8 }}>{i.name} × {i.quantity}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{fmtPrice(i.price * i.quantity)}</span>
                </div>
              ))}
            </div>
            <div style={{ borderTop: '1px solid var(--lp-border)', paddingTop: 16, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 18, color: 'var(--lp-navy)', fontVariantNumeric: 'tabular-nums' }}>
                <span>Total</span>
                <span>{fmtPrice(subtotal)}</span>
              </div>
            </div>
            <button type="submit" disabled={placing || cart.length === 0} style={{ width: '100%', height: 48, borderRadius: 'var(--lp-radius-pill)', background: placing ? 'var(--lp-indigo-hover)' : 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 15, border: 'none', cursor: cart.length > 0 ? 'pointer' : 'not-allowed', fontFamily: 'inherit' }}>
              {placing ? 'Processing payment…' : `Place order · ${fmtPrice(subtotal)}`}
            </button>
            <p style={{ margin: '10px 0 0', textAlign: 'center', fontSize: 11, color: 'var(--lp-gray-500)' }}>By placing this order you agree to the Terms.</p>
          </div>
        </div>
      </form>
    </div>
  );
}
