import { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Package, Upload, ShoppingBag, ShoppingCart } from 'lucide-react';
import type { Role } from '../App';

interface Props {
  role: Role;
  onRoleChange: (r: Role) => void;
  cartCount: number;
  children: ReactNode;
}

const adminNav = [
  { label: 'Products', href: '/admin/products', icon: Package },
  { label: 'Import CSV', href: '/admin/import', icon: Upload },
];

export default function AppShell({ role, onRoleChange, cartCount, children }: Props) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleRoleChange = (r: Role) => {
    onRoleChange(r);
    navigate(r === 'admin' ? '/admin/products' : '/shop');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{
        position: 'sticky', top: 0, zIndex: 40,
        height: 64, background: 'var(--lp-surface)',
        borderBottom: '1px solid var(--lp-border)',
        display: 'flex', alignItems: 'center',
        padding: '0 24px', gap: 24,
      }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <div style={{
            width: 28, height: 28, background: 'var(--lp-indigo)',
            borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>L</span>
          </div>
          <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--lp-navy)', letterSpacing: '-0.01em' }}>
            LoanPro <span style={{ color: 'var(--lp-gray-700)', fontWeight: 500 }}>Commerce</span>
          </span>
        </Link>

        <div style={{ flex: 1 }} />

        <div style={{
          display: 'flex', alignItems: 'center', gap: 4,
          background: 'var(--lp-gray-100)', borderRadius: 9999, padding: 4,
        }}>
          {(['admin', 'shop'] as Role[]).map((r) => (
            <button
              key={r}
              onClick={() => handleRoleChange(r)}
              style={{
                height: 32, padding: '0 16px',
                borderRadius: 9999, border: 'none', cursor: 'pointer',
                fontSize: 13, fontWeight: role === r ? 600 : 500,
                fontFamily: 'inherit',
                background: role === r ? 'var(--lp-surface)' : 'transparent',
                color: role === r ? 'var(--lp-navy)' : 'var(--lp-gray-700)',
                boxShadow: role === r ? 'var(--lp-shadow-menu)' : 'none',
                transition: 'all 150ms ease-out',
                display: 'flex', alignItems: 'center', gap: 6,
              }}
            >
              {r === 'admin' ? <LayoutDashboard size={14} /> : <ShoppingBag size={14} />}
              {r === 'admin' ? 'Admin' : 'Shop'}
            </button>
          ))}
        </div>

        {role === 'shop' && (
          <Link to="/shop/cart" style={{
            position: 'relative', display: 'flex', alignItems: 'center',
            gap: 6, color: 'var(--lp-navy)', fontWeight: 600, fontSize: 14,
            padding: '0 12px', height: 36, borderRadius: 9999,
            border: '1px solid var(--lp-border)', textDecoration: 'none',
          }}>
            <ShoppingCart size={16} />
            Cart
            {cartCount > 0 && (
              <span style={{
                position: 'absolute', top: -6, right: -6,
                background: 'var(--lp-indigo)', color: '#fff',
                borderRadius: 9999, fontSize: 11, fontWeight: 700,
                width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {cartCount}
              </span>
            )}
          </Link>
        )}
      </header>

      <div style={{ flex: 1, display: 'flex' }}>
        {role === 'admin' && (
          <aside style={{
            width: 240, background: 'var(--lp-surface)',
            borderRight: '1px solid var(--lp-border)',
            padding: '24px 12px',
            display: 'flex', flexDirection: 'column', gap: 4,
          }}>
            {adminNav.map(({ label, href, icon: Icon }) => {
              const active = location.pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  to={href}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '8px 12px', borderRadius: 10,
                    fontSize: 14, fontWeight: active ? 600 : 500,
                    color: active ? 'var(--lp-indigo)' : 'var(--lp-slate)',
                    background: active ? 'var(--lp-indigo-50)' : 'transparent',
                    textDecoration: 'none', transition: 'all 150ms ease-out',
                  }}
                >
                  <Icon size={16} />
                  {label}
                </Link>
              );
            })}
          </aside>
        )}

        <main style={{ flex: 1, background: 'var(--lp-bg)', minHeight: 0 }}>
          {children}
        </main>
      </div>
    </div>
  );
}
