import { DemoCrudModule } from '../../components/DemoCrudModule';
import { RETAILER_DEMO } from '../../data/portalDemoData';

export function SurplusManagement() {
  return (
    <DemoCrudModule
      title="Surplus Management"
      subtitle="Clear slow-moving and near-expiry products via markdowns, flash sales, or donations."
      accentHex="#9333EA"
      columns={[
        { key: 'product', label: 'Product' },
        { key: 'qty', label: 'Surplus Qty' },
        { key: 'originalPrice', label: 'MRP (₹)' },
        { key: 'clearancePrice', label: 'Clearance (₹)' },
        { key: 'channel', label: 'Channel' },
        { key: 'status', label: 'Status', isBadge: true },
      ]}
      initialRows={RETAILER_DEMO.surplusRows.map((r) => ({ ...r, id: String(r.id) }))}
      addFields={[
        { key: 'product', label: 'Product Name' },
        { key: 'qty', label: 'Quantity', type: 'number' },
        { key: 'originalPrice', label: 'Original MRP (₹)', type: 'number' },
        { key: 'clearancePrice', label: 'Clearance Price (₹)', type: 'number' },
        { key: 'channel', label: 'Channel', placeholder: 'Flash Sale / Donation' },
        { key: 'status', label: 'Status', placeholder: 'Active' },
      ]}
    />
  );
}
