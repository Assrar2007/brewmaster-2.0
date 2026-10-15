import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type OrderStatus = 'New' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled';
export type IngredientRecipe = { ingredient: string; qty: number };
export type MenuItem = { name: string; category: string; price: number; description: string; available: boolean; icon: string; recipe: IngredientRecipe[] };
export type Order = { id: string; customer: string; items: string; itemsDetail?: { name: string; qty: number }[]; amount: number; subtotal?: number; tax?: number; time: string; status: OrderStatus | 'Pending'; completedAt?: string; source?: string };
export type StockItem = { name: string; category: string; qty: number; unit: string; threshold: number; cost: number };
export type StockMovement = { id: string; ingredient: string; delta: number; type: string; reference: string; note: string; at: string };
export type DemoData = {
  orders: Order[]; menu: MenuItem[]; customers: { name: string; email: string; phone: string; visits: number; spend: number; points: number }[];
  inventory: StockItem[]; inventoryMovements: StockMovement[]; suppliers: { name: string; contact: string; leadDays: number }[];
  purchaseOrders: { id: string; item: string; unit: string; supplier: string; qty: number; status: string }[];
  customerOrderRefs: string[]; staff: { name: string; role: string; shift: string; status: string }[];
  settings: { shop: string; location: string; manager: string; currency: string; taxRate: number; hours: string };
};

const seed: DemoData = {
  orders: [
    { id: 'BM-2481', customer: 'Aarav Mehta', items: '2× Flat White', time: '10:42 AM', amount: 480, status: 'Preparing' },
    { id: 'BM-2480', customer: 'Diya Sharma', items: 'Iced Latte, Croissant', time: '10:36 AM', amount: 390, status: 'Completed' },
    { id: 'BM-2479', customer: 'Rohan Kapoor', items: '3× Cappuccino', time: '10:28 AM', amount: 720, status: 'Completed' },
    { id: 'BM-2478', customer: 'Ananya Iyer', items: 'Matcha Latte', time: '10:15 AM', amount: 310, status: 'New' },
    { id: 'BM-2477', customer: 'Kabir Nair', items: 'Cold Brew, Brownie', time: '09:58 AM', amount: 420, status: 'Completed' },
    { id: 'BM-2476', customer: 'Meera Reddy', items: '2× Masala Chai', time: '09:44 AM', amount: 260, status: 'Cancelled' },
  ],
  menu: [
    { name: 'Classic Cappuccino', category: 'Hot Coffee', price: 240, description: 'Double espresso, silky steamed milk, cocoa dusting.', available: true, icon: '☕', recipe: [{ ingredient: 'Colombian Coffee Beans', qty: .018 }, { ingredient: 'Whole Milk', qty: .12 }] },
    { name: 'Iced Vanilla Latte', category: 'Cold Coffee', price: 320, description: 'House espresso over ice with a touch of vanilla.', available: true, icon: '🧋', recipe: [{ ingredient: 'Colombian Coffee Beans', qty: .018 }, { ingredient: 'Whole Milk', qty: .12 }, { ingredient: 'Vanilla Syrup', qty: .02 }] },
    { name: 'Honey Oat Flat White', category: 'Hot Coffee', price: 290, description: 'Velvety oat milk and a little local wildflower honey.', available: true, icon: '☕', recipe: [{ ingredient: 'Colombian Coffee Beans', qty: .018 }, { ingredient: 'Oat Milk', qty: .14 }] },
    { name: 'Slow Bar Cold Brew', category: 'Cold Coffee', price: 280, description: '18-hour steep, smooth chocolate finish, served chilled.', available: true, icon: '🧊', recipe: [{ ingredient: 'Colombian Coffee Beans', qty: .025 }] },
    { name: 'Almond Croissant', category: 'Bakery', price: 210, description: 'Flaky, golden pastry filled with house almond cream.', available: true, icon: '🥐', recipe: [] },
    { name: 'Dark Chocolate Brownie', category: 'Desserts', price: 180, description: 'Fudgy cacao brownie, baked fresh each morning.', available: true, icon: '🍫', recipe: [{ ingredient: 'Cocoa Powder', qty: .03 }] },
  ],
  customers: [
    { name: 'Aarav Mehta', email: 'aarav.mehta@email.com', phone: '+91 98765 43210', visits: 24, spend: 8640, points: 420 },
    { name: 'Diya Sharma', email: 'diya.sharma@email.com', phone: '+91 98765 12345', visits: 18, spend: 6320, points: 310 },
    { name: 'Rohan Kapoor', email: 'rohan.k@email.com', phone: '+91 98123 45670', visits: 12, spend: 4190, points: 205 },
    { name: 'Ananya Iyer', email: 'ananya.iyer@email.com', phone: '+91 99887 76655', visits: 9, spend: 2870, points: 140 },
    { name: 'Kabir Nair', email: 'kabir.nair@email.com', phone: '+91 99001 23456', visits: 7, spend: 2260, points: 110 },
  ],
  inventory: [
    { name: 'Oat Milk', category: 'Dairy & Alternatives', qty: 12, unit: 'L', threshold: 10, cost: 110 },
    { name: 'Colombian Coffee Beans', category: 'Coffee & Tea', qty: 8, unit: 'kg', threshold: 8, cost: 780 },
    { name: 'Vanilla Syrup', category: 'Syrups', qty: 6, unit: 'bottles', threshold: 6, cost: 240 },
    { name: 'Large Paper Cups', category: 'Packaging', qty: 18, unit: 'packs', threshold: 12, cost: 190 },
    { name: 'Whole Milk', category: 'Dairy & Alternatives', qty: 18, unit: 'L', threshold: 10, cost: 72 },
    { name: 'Cocoa Powder', category: 'Baking', qty: 12, unit: 'kg', threshold: 5, cost: 390 },
  ],
  inventoryMovements: [], suppliers: [{ name: 'Bean & Co. Roasters', contact: 'orders@beanandco.demo', leadDays: 2 }, { name: 'Fresh Fields Dairy', contact: 'hello@freshfields.demo', leadDays: 1 }],
  purchaseOrders: [], customerOrderRefs: [],
  staff: [{ name: 'Priya Menon', role: 'Head Barista', shift: '7:00 AM – 3:00 PM', status: 'On shift' }, { name: 'Arjun Das', role: 'Barista', shift: '8:00 AM – 4:00 PM', status: 'On shift' }, { name: 'Neha Kulkarni', role: 'Shift Lead', shift: '9:00 AM – 5:00 PM', status: 'On break' }, { name: 'Vikram Singh', role: 'Barista', shift: '12:00 PM – 8:00 PM', status: 'Upcoming' }],
  settings: { shop: 'Bean & Bloom', location: 'Indiranagar, Bengaluru', manager: 'John Doe', currency: 'INR (₹)', taxRate: 5, hours: '7:00 AM – 9:00 PM' },
};

const STORAGE_KEY = 'brewmaster-demo-v1';
function loadData(): DemoData {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Partial<DemoData>;
    return { ...seed, ...saved, settings: { ...seed.settings, ...saved.settings }, menu: saved.menu?.map((item) => ({ ...seed.menu.find((base) => base.name === item.name), ...item, recipe: item.recipe || seed.menu.find((base) => base.name === item.name)?.recipe || [] })) || seed.menu };
  } catch { return seed; }
}

type DemoContextValue = { data: DemoData; setData: React.Dispatch<React.SetStateAction<DemoData>>; transitionOrder: (id: string, status: OrderStatus) => string | null; addOrder: (order: Order) => void; nextOrderId: () => string };
const DemoContext = createContext<DemoContextValue | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DemoData>(loadData);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data]);
  const nextOrderId = () => `BM-${Math.max(2480, ...data.orders.map((o) => Number(o.id.replace(/\D/g, '')) || 0)) + 1}`;
  const addOrder = (order: Order) => setData((current) => ({ ...current, orders: [order, ...current.orders] }));
  const transitionOrder = (id: string, status: OrderStatus): string | null => {
    const order = data.orders.find((o) => o.id === id);
    if (!order) return 'Order not found.';
    if (status === 'Completed' && order.status !== 'Completed') {
      if (data.inventoryMovements.some((m) => m.reference === id && m.type === 'sale')) {
        setData((current) => ({ ...current, orders: current.orders.map((o) => o.id === id ? { ...o, status, completedAt: new Date().toISOString() } : o) }));
        return null;
      }
      const detail = order.itemsDetail || (() => {
        const source = order.items.toLowerCase();
        const product = data.menu.find((m) => source.includes(m.name.toLowerCase()) || m.name.split(' ').some((part) => part.length > 4 && source.includes(part.toLowerCase())));
        return product ? [{ name: product.name, qty: Number(source.match(/^\s*(\d+)/)?.[1] || 1) }] : [];
      })();
      const required = new Map<string, number>();
      detail.forEach((line) => data.menu.find((m) => m.name === line.name)?.recipe.forEach((r) => required.set(r.ingredient, (required.get(r.ingredient) || 0) + r.qty * line.qty)));
      for (const [name, qty] of required) { const stock = data.inventory.find((i) => i.name === name); if (!stock || stock.qty < qty) return `Not enough ${name} to complete this ticket.`; }
      const movements: StockMovement[] = [...required].map(([ingredient, qty]) => ({ id: crypto.randomUUID(), ingredient, delta: -qty, type: 'sale', reference: id, note: `Recipe use for ${id}`, at: new Date().toISOString() }));
      if (!movements.length) movements.push({ id: crypto.randomUUID(), ingredient: 'No recipe tracked', delta: 0, type: 'sale', reference: id, note: 'Completed demo order', at: new Date().toISOString() });
      const customer = data.customers.find((c) => c.name.toLowerCase() === order.customer.toLowerCase());
      setData((current) => ({ ...current,
        inventory: current.inventory.map((i) => ({ ...i, qty: Number((i.qty + (required.has(i.name) ? -required.get(i.name)! : 0)).toFixed(3)) })),
        inventoryMovements: [...movements, ...current.inventoryMovements],
        orders: current.orders.map((o) => o.id === id ? { ...o, status, completedAt: new Date().toISOString() } : o),
        customers: customer && !current.customerOrderRefs.includes(id) ? current.customers.map((c) => c.name === customer.name ? { ...c, visits: c.visits + 1, spend: c.spend + order.amount, points: c.points + Math.floor(order.amount / 10) } : c) : current.customers,
        customerOrderRefs: customer ? [...current.customerOrderRefs, id] : current.customerOrderRefs,
      }));
      return null;
    }
    setData((current) => ({ ...current, orders: current.orders.map((o) => o.id === id ? { ...o, status } : o) }));
    return null;
  };
  const value = useMemo(() => ({ data, setData, transitionOrder, addOrder, nextOrderId }), [data]);
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}
export function useDemo() { const value = useContext(DemoContext); if (!value) throw new Error('useDemo must be used inside DemoProvider'); return value; }
export const money = (value: number) => `₹${Math.round(value || 0).toLocaleString('en-IN')}`;
