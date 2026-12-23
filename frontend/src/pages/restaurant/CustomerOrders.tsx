import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Plus, ReceiptText, Trash2 } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { DemoCrudModule } from '../../components/DemoCrudModule';
import { PageHeader } from '../../components/PageHeader';
import { RESTAURANT_DEMO } from '../../data/portalDemoData';
import { useAppData } from '../../hooks/useAppData';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, restaurantApi, type RestaurantOrder } from '../../services/api';
import { formatCurrency } from '../../utils/format';

const ORDER_STATUSES: RestaurantOrder['order_status'][] = [
  'Pending',
  'Preparing',
  'Ready',
  'Served',
  'Completed',
  'Cancelled',
];

function statusTone(s: string): 'emerald' | 'amber' | 'rose' | 'sky' | 'slate' {
  if (s === 'Completed' || s === 'Served') return 'emerald';
  if (s === 'Ready') return 'sky';
  if (s === 'Preparing' || s === 'Pending') return 'amber';
  if (s === 'Cancelled') return 'rose';
  return 'slate';
}

export function CustomerOrders({ isLiveWorkspace }: { isLiveWorkspace: boolean }) {
  const { foods, refreshAll } = useAppData();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');

  const [customerName, setCustomerName] = useState('Walk-in Guest');
  const [customerPhone, setCustomerPhone] = useState('');
  const [channel, setChannel] = useState<'Dine-In' | 'Takeaway' | 'Delivery'>('Dine-In');
  const [orderDate, setOrderDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<Array<{ food_id: string; quantity: string }>>([
    { food_id: '', quantity: '1' },
  ]);

  const loadOrders = useCallback(async () => {
    if (!isLiveWorkspace) return;
    setLoading(true);
    try {
      const rows = await restaurantApi.listOrders(statusFilter || undefined);
      setOrders(rows);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isLiveWorkspace, statusFilter, showToast]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  if (!isLiveWorkspace) {
    return (
      <DemoCrudModule
        title="Customer Orders"
        subtitle="Track dine-in, takeaway, and delivery customer orders feeding kitchen prep demand."
        accentHex="#EA580C"
        columns={[
          { key: 'id', label: 'Order ID' },
          { key: 'customer', label: 'Customer' },
          { key: 'dish', label: 'Dish' },
          { key: 'qty', label: 'Qty' },
          { key: 'amount', label: 'Amount (₹)' },
          { key: 'channel', label: 'Channel' },
          { key: 'status', label: 'Status', isBadge: true },
        ]}
        initialRows={RESTAURANT_DEMO.orders.map((o) => ({ ...o }))}
        addFields={[
          { key: 'customer', label: 'Customer Name' },
          { key: 'dish', label: 'Dish Ordered' },
          { key: 'qty', label: 'Quantity', type: 'number' },
          { key: 'amount', label: 'Amount (₹)', type: 'number' },
          { key: 'channel', label: 'Channel', placeholder: 'Dine-In / Takeaway' },
          { key: 'status', label: 'Status', placeholder: 'Preparing' },
        ]}
      />
    );
  }

  const availableFoods = foods.filter((f) => f.status !== 'Unavailable');

  const estimatedTotal = lines.reduce((sum, line) => {
    const food = foods.find((f) => f.id === Number(line.food_id));
    const qty = Number(line.quantity) || 0;
    return sum + (food ? food.price * qty : 0);
  }, 0);

  const handleAddLine = () => {
    setLines((prev) => [...prev, { food_id: '', quantity: '1' }]);
  };

  const handleRemoveLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    const validItems = lines
      .filter((l) => Number(l.food_id) > 0 && Number(l.quantity) > 0)
      .map((l) => ({ food_id: Number(l.food_id), quantity: Math.round(Number(l.quantity)) }));

    if (validItems.length === 0) {
      showToast('error', 'Select at least one menu item with quantity > 0.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await restaurantApi.createOrder({
        customer_name: customerName.trim() || 'Walk-in Guest',
        customer_phone: customerPhone.trim() || undefined,
        channel,
        order_date: orderDate,
        order_status: 'Pending',
        items: validItems,
      });
      showToast('success', `Order #${created.id} created (${formatCurrency(created.total_amount)}).`);
      setCustomerName('Walk-in Guest');
      setCustomerPhone('');
      setLines([{ food_id: '', quantity: '1' }]);
      await loadOrders();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (orderId: number, status: RestaurantOrder['order_status']) => {
    try {
      const updated = await restaurantApi.updateOrderStatus(orderId, status);
      showToast(
        'success',
        status === 'Served' || status === 'Completed'
          ? `Order #${orderId} marked ${status} & synced to Sales (once).`
          : `Order #${orderId} updated to ${status}.`
      );
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (status === 'Served' || status === 'Completed') {
        await refreshAll();
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  const handleDeleteOrder = async (orderId: number) => {
    try {
      await restaurantApi.deleteOrder(orderId);
      showToast('success', `Order #${orderId} deleted.`);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Orders"
        subtitle="Create multi-item customer orders with automatic server-side totals. Marking an order Served or Completed syncs it to Sales exactly once."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Multi-Item Order Builder */}
        <section className="xl:col-span-5 glass-card p-6 h-fit">
          <div className="flex items-center gap-2.5 mb-5">
            <ReceiptText className="w-5 h-5 text-[#FB923C]" />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">New Multi-Item Order</h2>
              <p className="text-xs text-[#A5B4CC]">Menu items loaded live from your restaurant DB</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleCreateOrder(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Customer Name</label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                  placeholder="Walk-in Guest"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Phone (optional)</label>
                <input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                  placeholder="e.g., 9876543210"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as 'Dine-In' | 'Takeaway' | 'Delivery')}
                  className="glass-input w-full px-3 py-2 text-sm bg-slate-900"
                >
                  <option value="Dine-In">Dine-In</option>
                  <option value="Takeaway">Takeaway</option>
                  <option value="Delivery">Delivery</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Order Date</label>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#A5B4CC]">Order Items</label>
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FB923C] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add item
                </button>
              </div>

              {lines.map((line, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={line.food_id}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, food_id: e.target.value } : p))
                      )
                    }
                    className="glass-input flex-1 px-3 py-2 text-sm bg-slate-900"
                  >
                    <option value="">Select dish...</option>
                    {availableFoods.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} — ₹{f.price}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={line.quantity}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, quantity: e.target.value } : p))
                      )
                    }
                    className="glass-input w-20 px-2.5 py-2 text-sm text-center tabular-nums"
                  />
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(idx)}
                      className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      aria-label="Remove item row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex items-center justify-between">
              <span className="text-xs text-[#A5B4CC]">Estimated Order Total</span>
              <span className="text-lg font-bold text-[#FB923C] tabular-nums">
                {formatCurrency(estimatedTotal)}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Create Customer Order
            </button>
          </form>
        </section>

        {/* Order History Table */}
        <section className="xl:col-span-7 glass-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">Order History ({orders.length})</h2>
              <p className="text-xs text-[#A5B4CC]">Update status to track kitchen progress &amp; auto-sync sales</p>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="glass-input px-3 py-1.5 text-xs bg-slate-900"
            >
              <option value="">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-sm min-w-[680px]">
              <thead className="bg-black/25 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
                <tr>
                  <th className="px-3.5 py-3">Order</th>
                  <th className="px-3.5 py-3">Customer</th>
                  <th className="px-3.5 py-3">Items</th>
                  <th className="px-3.5 py-3 text-right">Total</th>
                  <th className="px-3.5 py-3">Status</th>
                  <th className="px-3.5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#A5B4CC]">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Loading orders...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#A5B4CC]">
                      No orders yet. Add your first multi-item customer order on the left.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.id} className="hover:bg-white/5">
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="font-semibold text-[#F8FAFC]">#{order.id}</div>
                        <div className="text-[11px] text-[#A5B4CC]">{order.order_date}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="text-[#F8FAFC] font-medium">{order.customer_name}</div>
                        <div className="text-[11px] text-[#A5B4CC]">{order.channel}</div>
                      </td>
                      <td className="px-3.5 py-3 text-xs text-[#A5B4CC]">
                        {order.items.map((it) => `${it.quantity}× ${it.item_name}`).join(', ')}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums font-semibold text-[#FB923C]">
                        {formatCurrency(order.total_amount)}
                        {order.synced_to_sales && (
                          <div className="text-[10px] text-emerald-400 font-normal">Synced to Sales</div>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-col gap-1">
                          <Badge label={order.order_status} tone={statusTone(order.order_status)} />
                          <select
                            value={order.order_status}
                            onChange={(e) =>
                              void handleStatusChange(
                                order.id,
                                e.target.value as RestaurantOrder['order_status']
                              )
                            }
                            className="glass-input px-2 py-1 text-[11px] bg-slate-900"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteOrder(order.id)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          aria-label={`Delete order ${order.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
