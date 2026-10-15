import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../state/auth';
import { supabase } from '../lib/supabase';
import { money, useDemo } from '../state/demo';

type LiveOrder = { id: string; customer_id: string | null; status: string; total: number; created_at: string };
type LiveItem = { order_id: string; product_name: string; quantity: number };
type LiveStore = { id: string; name: string; location: string; currency: string; tax_rate: number; operating_hours: string };
type LiveStock = { id: string; name: string; unit: string; quantity: number; reorder_level: number };
type LiveCustomer = { id: string; name: string };
type LiveProduct = { id: string; name: string; category: string; price: number };
type LiveSnapshot = { store: LiveStore; orders: LiveOrder[]; items: LiveItem[]; stock: LiveStock[]; customers: LiveCustomer[]; products: LiveProduct[] };

function LiveDashboard() {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setError('Supabase is not configured in this build.'); setLoading(false); return; }
      const stores = await supabase.from('stores').select('id,name,location,currency,tax_rate,operating_hours').order('created_at', { ascending: true }).limit(1);
      if (stores.error) { if (active) { setError(stores.error.message); setLoading(false); } return; }
      const store = stores.data?.[0] as LiveStore | undefined;
      if (!store) { if (active) { setSnapshot(null); setLoading(false); } return; }
      const [ordersResult, stockResult, customersResult, productsResult] = await Promise.all([
        supabase.from('orders').select('id,customer_id,status,total,created_at').eq('store_id', store.id).order('created_at', { ascending: false }).limit(50),
        supabase.from('ingredients').select('id,name,unit,quantity,reorder_level').eq('store_id', store.id).order('name'),
        supabase.from('customers').select('id,name').eq('store_id', store.id).order('name'),
        supabase.from('products').select('id,name,category,price').eq('store_id', store.id).order('name'),
      ]);
      const queryError = ordersResult.error || stockResult.error || customersResult.error || productsResult.error;
      if (queryError) { if (active) { setError(queryError.message); setLoading(false); } return; }
      const orders = (ordersResult.data || []) as LiveOrder[];
      const orderIds = orders.map((order) => order.id);
      const itemResult = orderIds.length
        ? await supabase.from('order_items').select('order_id,product_name,quantity').in('order_id', orderIds)
        : { data: [], error: null };
      if (itemResult.error) { if (active) { setError(itemResult.error.message); setLoading(false); } return; }
      if (active) {
        setSnapshot({ store, orders, items: (itemResult.data || []) as LiveItem[], stock: (stockResult.data || []) as LiveStock[], customers: (customersResult.data || []) as LiveCustomer[], products: (productsResult.data || []) as LiveProduct[] });
        setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  if (loading) return <div className="notice" role="status">Loading your shop dashboard…</div>;
  if (error) return <section className="surface panel"><h1>We couldn’t load this shop</h1><p className="summary">{error}</p><p>Check that the BrewMaster database setup is complete, then refresh this page.</p></section>;
  if (!snapshot) return <section className="surface panel"><h1>No shop is linked to this account yet</h1><p className="summary">Create a shop account in BrewMaster or ask a shop owner to add this account as a member.</p><Link className="button button-light" to="/login">Back to sign in</Link></section>;

  const { store, orders, items, stock, customers, products } = snapshot;
  const completed = orders.filter((order) => order.status === 'Completed');
  const revenue = completed.reduce((sum, order) => sum + Number(order.total), 0);
  const productCounts = new Map<string, number>();
  items.forEach((item) => productCounts.set(item.product_name, (productCounts.get(item.product_name) || 0) + Number(item.quantity)));
  const bestseller = [...productCounts].sort((a, b) => b[1] - a[1])[0];
  const low = stock.filter((item) => Number(item.quantity) <= Number(item.reorder_level));
  const open = orders.filter((order) => ['New', 'Preparing', 'Ready'].includes(order.status));
  const stats = [
    ['Recent completed sales', money(revenue), `${completed.length} in the latest 50 orders`],
    ['Open tickets', String(open.length), 'Across all active stages'],
    ['Best seller', bestseller?.[0] || '—', bestseller ? `${bestseller[1]} units in recent orders` : 'No completed item sales yet'],
    ['Customers', String(customers.length), 'In this shop'],
  ];
  const customerNames = new Map(customers.map((customer) => [customer.id, customer.name]));
  const currency = store.currency === 'INR' ? 'INR' : store.currency;
  const liveMoney = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
  const recentItems = new Map<string, string[]>();
  items.forEach((item) => recentItems.set(item.order_id, [...(recentItems.get(item.order_id) || []), `${item.quantity}× ${item.product_name}`]));

  return <><div className="page-heading-row"><div><p className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · LIVE SHOP DATA</p><h1>Welcome back <span aria-hidden="true">☀</span></h1><p className="summary">Here’s what’s happening at {store.name}.</p></div><Link className="button button-primary" to="/pos">＋ New sale</Link></div><div className="stat-grid">{stats.map(([label, value, note]) => <article className="surface stat-card" key={label}><small>{label}</small><strong>{value}</strong><span>{note}</span></article>)}</div><div className="dashboard-grid"><article className="surface panel"><div className="panel-title"><div><h2>Recent orders</h2><p>Latest orders from your shop database</p></div><Link to="/orders">View all →</Link></div><div className="table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>{orders.slice(0, 6).map((order) => <tr key={order.id}><td><strong>#{order.id.slice(0, 8)}</strong></td><td>{order.customer_id ? customerNames.get(order.customer_id) || 'Customer' : 'Walk-in'}</td><td>{recentItems.get(order.id)?.join(', ') || '—'}</td><td>{liveMoney(Number(order.total))}</td><td><span className={`status-badge ${order.status.toLowerCase()}`}>{order.status}</span></td></tr>)}</tbody></table>{!orders.length && <p className="empty-state">No orders have been recorded for this shop yet.</p>}</div></article><article className="surface panel"><div className="panel-title"><div><h2>Stock to watch</h2><p>At or below the reorder point</p></div><Link to="/inventory">Inventory →</Link></div>{low.length ? low.map((item) => <div className="stock-alert" key={item.id}><span className="stock-dot"/><div><strong>{item.name}</strong><small>{item.quantity} {item.unit} · reorder at {item.reorder_level}</small></div><span className="status-badge warning">Restock</span></div>) : <p className="empty-state">No ingredients are at their reorder level.</p>}</article><article className="surface panel"><div className="panel-title"><div><h2>Service flow</h2><p>Tickets in progress</p></div><Link to="/kitchen">Open kitchen →</Link></div><div className="flow-row">{(['New', 'Preparing', 'Ready'] as const).map((status) => <div key={status}><strong>{orders.filter((order) => order.status === status).length}</strong><small>{status}</small></div>)}</div><div className="flow-callout">These figures are read from {store.name}’s shared shop records.</div></article><article className="surface panel"><div className="panel-title"><div><h2>Menu snapshot</h2><p>{products.length} products in this shop</p></div><Link to="/menu">Menu →</Link></div>{products.slice(0, 5).map((product) => <div className="stock-alert" key={product.id}><span className="stock-dot"/><div><strong>{product.name}</strong><small>{product.category}</small></div><b>{liveMoney(Number(product.price))}</b></div>)}{!products.length && <p className="empty-state">Add products to your menu to start taking orders.</p>}</article></div></>;
}

function DemoDashboard() {
  const { data } = useDemo();
  const completed = data.orders.filter((order) => order.status === 'Completed');
  const sales = completed.reduce((total, order) => total + order.amount, 0);
  const counts = new Map<string, number>();
  completed.forEach((order) => {
    if (order.itemsDetail) order.itemsDetail.forEach((item) => counts.set(item.name, (counts.get(item.name) || 0) + item.qty));
    else data.menu.forEach((item) => { if (order.items.toLowerCase().includes(item.name.toLowerCase()) || item.name.split(' ').some((word) => word.length > 4 && order.items.toLowerCase().includes(word.toLowerCase()))) counts.set(item.name, (counts.get(item.name) || 0) + 1); });
  });
  const bestSeller = [...counts].sort((a, b) => b[1] - a[1])[0];
  const low = data.inventory.filter((item) => item.qty <= item.threshold);
  const stats = [['Completed sales', money(sales), `${completed.length} sample orders`], ['Open tickets', String(data.orders.filter((order) => ['New', 'Pending', 'Preparing', 'Ready'].includes(order.status)).length), 'Across all stages'], ['Best seller', bestSeller?.[0] || '—', bestSeller ? `${bestSeller[1]} matched items` : 'No matched items yet'], ['Team on shift', String(data.staff.filter((person) => person.status === 'On shift').length), `${data.staff.length} team members`]];
  return <><div className="page-heading-row"><div><p className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · DEMO DATA</p><h1>Good morning, {data.settings.manager.split(' ')[0]} <span aria-hidden="true">☀</span></h1><p className="summary">Here’s what’s happening at {data.settings.shop}.</p></div><Link className="button button-primary" to="/pos">＋ New sale</Link></div><div className="stat-grid">{stats.map(([label, value, note]) => <article className="surface stat-card" key={label}><small>{label}</small><strong>{value}</strong><span>{note}</span></article>)}</div><div className="dashboard-grid"><article className="surface panel"><div className="panel-title"><div><h2>Recent orders</h2><p>Your latest demo tickets</p></div><Link to="/orders">View all →</Link></div><div className="table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>{data.orders.slice(0, 6).map((order) => <tr key={order.id}><td><strong>{order.id}</strong></td><td>{order.customer}</td><td>{order.items}</td><td>{money(order.amount)}</td><td><span className={`status-badge ${order.status.toLowerCase()}`}>{order.status}</span></td></tr>)}</tbody></table></div></article><article className="surface panel"><div className="panel-title"><div><h2>Stock to watch</h2><p>At or below the reorder point</p></div><Link to="/inventory">Inventory →</Link></div>{low.length ? low.map((item) => <div className="stock-alert" key={item.name}><span className="stock-dot"/><div><strong>{item.name}</strong><small>{item.qty} {item.unit} · reorder at {item.threshold}</small></div><span className="status-badge warning">Restock</span></div>) : <p className="empty-state">All tracked items are above reorder level.</p>}</article><article className="surface panel"><div className="panel-title"><div><h2>Service flow</h2><p>Tickets in progress</p></div><Link to="/kitchen">Open kitchen →</Link></div><div className="flow-row">{(['New', 'Preparing', 'Ready'] as const).map((status) => <div key={status}><strong>{data.orders.filter((order) => order.status === status || (status === 'New' && order.status === 'Pending')).length}</strong><small>{status}</small></div>)}</div><div className="flow-callout">Orders, kitchen, and ingredient use share the same local demo records.</div></article><article className="surface panel"><div className="panel-title"><div><h2>Sales by category</h2><p>Completed orders · sample data</p></div><Link to="/analytics">Analytics →</Link></div><div className="category-bars">{[...new Set(data.menu.map((item) => item.category))].map((category) => { const names = data.menu.filter((item) => item.category === category).map((item) => item.name.toLowerCase()); const amount = completed.filter((order) => names.some((name) => order.items.toLowerCase().includes(name))).reduce((sum, order) => sum + order.amount, 0); const share = sales ? amount / sales * 100 : 0; return <div className="category-row" key={category}><span>{category}</span><div><i style={{ width: `${share}%` }} /></div><strong>{money(amount)}</strong></div>; })}</div></article></div></>;
}

export default function DashboardPage() {
  const { isDemo } = useAuth();
  return isDemo ? <DemoDashboard /> : <LiveDashboard />;
}
