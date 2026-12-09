import { useState, useEffect } from 'react';

export interface OrderCustomer {
  id: number;
  email: string;
  fullName: string;
}

export interface OrderItem {
  id: number;
  catalogItemId: number;
  itemName: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
}

export interface OperatorOrder {
  id: number;
  status: 'SUBMITTED' | 'ACCEPTED' | 'READY_FOR_PICKUP' | 'COMPLETED' | 'CANCELLED' | 'REJECTED';
  paymentStatus?: 'UNPAID' | 'PAID' | 'REFUNDED';
  paymentReference?: string | null;
  paidAt?: string | null;
  readyAt?: string | null;
  completedAt?: string | null;
  rejectionReason?: string | null;
  totalAmount: string;
  createdAt: string;
  updatedAt: string;
  customer: OrderCustomer;
  items: OrderItem[];
}

export interface AdminCatalogItem {
  id: number;
  name: string;
  description: string;
  unitPrice: string;
  stockQuantity: number;
  isActive: boolean;
}

export interface OperatorDashboardProps {
  token: string;
}

interface AnalyticsTopItem {
  catalogItemId: number;
  itemName: string;
  totalQuantity: number;
  totalRevenue: string;
}

interface AnalyticsData {
  totalRevenue: string;
  totalOrders: number;
  fulfilledOrders: number;
  averageOrderValue: string;
  topItems: AnalyticsTopItem[];
}

export default function OperatorDashboard({ token }: OperatorDashboardProps) {
  const [activeSection, setActiveSection] = useState<'orders' | 'catalog' | 'analytics'>('orders');
  const [orders, setOrders] = useState<OperatorOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ orderId: number; type: 'success' | 'danger'; message: string } | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'SUBMITTED' | 'ACCEPTED' | 'READY_FOR_PICKUP' | 'COMPLETED' | 'REJECTED'>('ALL');
  const [rejectingOrderId, setRejectingOrderId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // F-06 Catalog Administration state
  const [catalogItems, setCatalogItems] = useState<AdminCatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogFeedback, setCatalogFeedback] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('');
  const [submittingCatalog, setSubmittingCatalog] = useState(false);
  const [editDrafts, setEditDrafts] = useState<Record<number, { unitPrice: string; stockQuantity: string }>>({});

  // F-10 Sales Analytics state
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/operator/orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to retrieve operator orders');
      }
      setOrders(json.data || []);
    } catch (err: any) {
      setError(err.message || 'Unable to connect to operator orders API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [token]);

  const fetchCatalog = async () => {
    setCatalogLoading(true);
    setCatalogFeedback(null);
    try {
      const res = await fetch('/api/operator/catalog', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to load catalog items');
      }
      const list: AdminCatalogItem[] = json.data || [];
      setCatalogItems(list);
      const drafts: Record<number, { unitPrice: string; stockQuantity: string }> = {};
      list.forEach((item) => {
        drafts[item.id] = { unitPrice: item.unitPrice, stockQuantity: String(item.stockQuantity) };
      });
      setEditDrafts(drafts);
    } catch (err: any) {
      setCatalogFeedback({ type: 'danger', message: err.message || 'Failed to load catalog items' });
    } finally {
      setCatalogLoading(false);
    }
  };

  const fetchAnalytics = async (from = dateFrom, to = dateTo) => {
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const qs = params.toString();
      const res = await fetch(`/api/operator/analytics${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to load sales analytics');
      }
      setAnalytics(json.data);
    } catch (err: any) {
      setAnalyticsError(err.message || 'Failed to load sales analytics');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const handleSwitchSection = (section: 'orders' | 'catalog' | 'analytics') => {
    setActiveSection(section);
    if (section === 'catalog') {
      fetchCatalog();
    } else if (section === 'analytics') {
      fetchAnalytics();
    }
  };

  const handleCreateCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatalogFeedback(null);
    const parsedPrice = parseFloat(newPrice);
    const parsedStock = parseInt(newStock, 10);

    if (!newName.trim() || !newDesc.trim() || isNaN(parsedPrice) || parsedPrice <= 0 || isNaN(parsedStock) || parsedStock < 0) {
      setCatalogFeedback({ type: 'danger', message: 'Please provide valid name, description, unit price > 0, and stock >= 0.' });
      return;
    }

    setSubmittingCatalog(true);
    try {
      const res = await fetch('/api/operator/catalog', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          unitPrice: parsedPrice,
          stockQuantity: parsedStock,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to create catalog item');
      }
      const created: AdminCatalogItem = json.data;
      setCatalogItems((prev) => [...prev, created]);
      setEditDrafts((prev) => ({
        ...prev,
        [created.id]: { unitPrice: created.unitPrice, stockQuantity: String(created.stockQuantity) },
      }));
      setNewName('');
      setNewDesc('');
      setNewPrice('');
      setNewStock('');
      setCatalogFeedback({ type: 'success', message: `Added "${created.name}" to catalog.` });
    } catch (err: any) {
      setCatalogFeedback({ type: 'danger', message: err.message || 'Error creating catalog item' });
    } finally {
      setSubmittingCatalog(false);
    }
  };

  const handleUpdateCatalogItem = async (itemId: number, updates: { unitPrice?: number; stockQuantity?: number; isActive?: boolean }) => {
    setCatalogFeedback(null);
    try {
      const res = await fetch(`/api/operator/catalog/${itemId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to update catalog item');
      }
      const updated: AdminCatalogItem = json.data;
      setCatalogItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
      setEditDrafts((prev) => ({
        ...prev,
        [itemId]: { unitPrice: updated.unitPrice, stockQuantity: String(updated.stockQuantity) },
      }));
      setCatalogFeedback({ type: 'success', message: `Updated "${updated.name}".` });
    } catch (err: any) {
      setCatalogFeedback({ type: 'danger', message: err.message || 'Error updating catalog item' });
    }
  };

  const handleAcceptOrder = async (orderId: number) => {
    setActionLoadingId(orderId);
    setFeedback(null);

    try {
      const res = await fetch(`/api/operator/orders/${orderId}/accept`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const json = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          throw new Error(json.error?.message || `Order #${orderId} has already been accepted or modified.`);
        }
        throw new Error(json.error?.message || `Failed to accept order #${orderId}`);
      }

      // Update state locally with the updated order
      const updatedOrder: OperatorOrder = json.data;
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: updatedOrder.status, updatedAt: updatedOrder.updatedAt } : o))
      );

      setFeedback({
        orderId,
        type: 'success',
        message: `Order #${orderId} was successfully accepted!`,
      });
    } catch (err: any) {
      setFeedback({
        orderId,
        type: 'danger',
        message: err.message || `An error occurred while accepting Order #${orderId}`,
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRejectOrder = async (orderId: number) => {
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setFeedback({
        orderId,
        type: 'danger',
        message: 'Please provide a rejection reason before confirming.',
      });
      return;
    }

    setActionLoadingId(orderId);
    setFeedback(null);

    try {
      const res = await fetch(`/api/operator/orders/${orderId}/reject`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reason: trimmed }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || `Failed to reject Order #${orderId}`);
      }

      const updatedOrder: OperatorOrder = json.data;
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, status: updatedOrder.status, rejectionReason: updatedOrder.rejectionReason, updatedAt: updatedOrder.updatedAt }
            : o
        )
      );
      setRejectingOrderId(null);
      setRejectReason('');
      setFeedback({
        orderId,
        type: 'success',
        message: `Order #${orderId} rejected and item stock restored.`,
      });
    } catch (err: any) {
      setFeedback({
        orderId,
        type: 'danger',
        message: err.message || `An error occurred while rejecting Order #${orderId}`,
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleFulfillmentTransition = async (orderId: number, action: 'ready' | 'complete') => {
    setActionLoadingId(orderId);
    setFeedback(null);

    try {
      const res = await fetch(`/api/operator/orders/${orderId}/${action}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error?.message || `Failed to update fulfillment status for Order #${orderId}`);
      }

      const updatedOrder: OperatorOrder = json.data;
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: updatedOrder.status,
                readyAt: updatedOrder.readyAt,
                completedAt: updatedOrder.completedAt,
                updatedAt: updatedOrder.updatedAt,
              }
            : o
        )
      );

      setFeedback({
        orderId,
        type: 'success',
        message:
          action === 'ready'
            ? `Order #${orderId} marked ready for pickup.`
            : `Order #${orderId} has been marked completed.`,
      });
    } catch (err: any) {
      setFeedback({
        orderId,
        type: 'danger',
        message: err.message || `An error occurred while updating Order #${orderId}`,
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedOrderId(expandedOrderId === id ? null : id);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'SUBMITTED':
        return (
          <span className="badge bg-warning text-dark">
            <i className="bi bi-hourglass-split me-1"></i>SUBMITTED
          </span>
        );
      case 'ACCEPTED':
        return (
          <span className="badge bg-success">
            <i className="bi bi-check2-circle me-1"></i>ACCEPTED
          </span>
        );
      case 'READY_FOR_PICKUP':
        return (
          <span className="badge bg-primary">
            <i className="bi bi-bag-check me-1"></i>READY_FOR_PICKUP
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="badge bg-dark">
            <i className="bi bi-patch-check-fill me-1"></i>COMPLETED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="badge bg-secondary">
            <i className="bi bi-x-circle me-1"></i>CANCELLED
          </span>
        );
      case 'REJECTED':
        return (
          <span className="badge bg-danger">
            <i className="bi bi-x-octagon me-1"></i>REJECTED
          </span>
        );
      default:
        return <span className="badge bg-info">{status}</span>;
    }
  };

  // Filter orders based on status
  const filteredOrders = orders.filter((order) => {
    if (filterStatus === 'ALL') return true;
    return order.status === filterStatus;
  });

  const totalSubmitted = orders.filter((o) => o.status === 'SUBMITTED').length;
  const totalAccepted = orders.filter((o) => o.status === 'ACCEPTED').length;
  const totalReady = orders.filter((o) => o.status === 'READY_FOR_PICKUP').length;
  const totalCompleted = orders.filter((o) => o.status === 'COMPLETED').length;
  const totalRejected = orders.filter((o) => o.status === 'REJECTED').length;

  if (loading) {
    return (
      <div className="card shadow-sm border-0 p-5 text-center my-4">
        <div className="spinner-border text-primary mx-auto mb-3" role="status"></div>
        <p className="text-muted mb-0">Loading operator order queue...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger d-flex justify-content-between align-items-center my-4" role="alert">
        <div>
          <i className="bi bi-shield-x me-2 fs-5"></i>
          <strong>Operator Queue Error:</strong> {error}
        </div>
        <button className="btn btn-outline-danger btn-sm" onClick={fetchOrders}>
          <i className="bi bi-arrow-repeat me-1"></i> Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="my-4">
      {/* Top Operator Navigation Tabs */}
      <div className="d-flex gap-2 mb-3 border-bottom pb-2">
        <button
          type="button"
          className={`btn btn-sm fw-semibold ${activeSection === 'orders' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => handleSwitchSection('orders')}
        >
          <i className="bi bi-inbox-fill me-1"></i> Order Queue
        </button>
        <button
          type="button"
          className={`btn btn-sm fw-semibold ${activeSection === 'catalog' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => handleSwitchSection('catalog')}
        >
          <i className="bi bi-box-seam me-1"></i> Manage Catalog
        </button>
        <button
          type="button"
          className={`btn btn-sm fw-semibold ${activeSection === 'analytics' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => handleSwitchSection('analytics')}
        >
          <i className="bi bi-bar-chart-line me-1"></i> Analytics
        </button>
      </div>

      {activeSection === 'analytics' ? (
        <div>
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
            <div>
              <h3 className="h4 fw-bold mb-1">
                <i className="bi bi-bar-chart-line me-2 text-primary"></i>Sales Analytics &amp; Reporting
              </h3>
              <p className="text-muted small mb-0">
                Realized revenue and top-selling items (excluding cancelled, rejected, and refunded orders).
              </p>
            </div>
            <div className="d-flex align-items-center gap-2">
              <input
                type="date"
                className="form-control form-control-sm"
                aria-label="From date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
              <input
                type="date"
                className="form-control form-control-sm"
                aria-label="To date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline-primary btn-sm text-nowrap"
                onClick={() => fetchAnalytics(dateFrom, dateTo)}
              >
                Apply Filter
              </button>
            </div>
          </div>

          {analyticsError && (
            <div className="alert alert-danger py-2 small" role="alert">
              {analyticsError}
            </div>
          )}

          {analyticsLoading ? (
            <div className="card shadow-sm border-0 p-4 text-center">
              <div className="spinner-border text-primary mx-auto mb-2" role="status"></div>
              <p className="text-muted small mb-0">Computing realized revenue...</p>
            </div>
          ) : analytics ? (
            <>
              <div className="row g-3 mb-4">
                <div className="col-6 col-md-3">
                  <div className="card border-0 shadow-sm p-3 bg-white">
                    <span className="text-muted small fw-semibold">Total Revenue</span>
                    <h4 className="fw-bold text-primary mb-0 mt-1">${analytics.totalRevenue}</h4>
                  </div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="card border-0 shadow-sm p-3 bg-white">
                    <span className="text-muted small fw-semibold">Realized Orders</span>
                    <h4 className="fw-bold text-dark mb-0 mt-1">{analytics.totalOrders}</h4>
                  </div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="card border-0 shadow-sm p-3 bg-white">
                    <span className="text-muted small fw-semibold">Fulfilled Orders</span>
                    <h4 className="fw-bold text-success mb-0 mt-1">{analytics.fulfilledOrders}</h4>
                  </div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="card border-0 shadow-sm p-3 bg-white">
                    <span className="text-muted small fw-semibold">Average Order Value</span>
                    <h4 className="fw-bold text-info-emphasis mb-0 mt-1">${analytics.averageOrderValue}</h4>
                  </div>
                </div>
              </div>

              <div className="card border-0 shadow-sm overflow-hidden">
                <div className="card-header bg-white fw-semibold py-2">Top Selling Items</div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Item Name</th>
                        <th className="text-center">Total Quantity</th>
                        <th className="text-end">Total Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.topItems.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-center py-4 text-muted">
                            No realized sales in the selected window.
                          </td>
                        </tr>
                      ) : (
                        analytics.topItems.map((item) => (
                          <tr key={item.catalogItemId}>
                            <td className="fw-semibold">{item.itemName}</td>
                            <td className="text-center">{item.totalQuantity}</td>
                            <td className="text-end fw-bold text-primary">${item.totalRevenue}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      ) : activeSection === 'catalog' ? (
        <div>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h3 className="h4 fw-bold mb-1">
                <i className="bi bi-box-seam me-2 text-primary"></i>Catalog &amp; Inventory Administration
              </h3>
              <p className="text-muted small mb-0">
                Create catalog items, adjust pricing, and restock inventory without modifying historical order snapshots.
              </p>
            </div>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={fetchCatalog}>
              <i className="bi bi-arrow-clockwise me-1"></i> Refresh Catalog
            </button>
          </div>

          {catalogFeedback && (
            <div className={`alert alert-${catalogFeedback.type} py-2 small`} role="alert">
              {catalogFeedback.message}
            </div>
          )}

          {/* Create New Item Form */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white fw-semibold py-2">Add New Catalog Item</div>
            <div className="card-body">
              <form onSubmit={handleCreateCatalogItem} className="row g-2 align-items-end">
                <div className="col-12 col-md-3">
                  <label htmlFor="cat-item-name" className="form-label small fw-semibold mb-1">Item Name</label>
                  <input
                    id="cat-item-name"
                    type="text"
                    className="form-control form-control-sm"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Thai Iced Tea"
                    required
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label htmlFor="cat-item-desc" className="form-label small fw-semibold mb-1">Description</label>
                  <input
                    id="cat-item-desc"
                    type="text"
                    className="form-control form-control-sm"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Freshly brewed tea"
                    required
                  />
                </div>
                <div className="col-6 col-md-2">
                  <label htmlFor="cat-item-price" className="form-label small fw-semibold mb-1">Unit Price ($)</label>
                  <input
                    id="cat-item-price"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="form-control form-control-sm"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="4.50"
                    required
                  />
                </div>
                <div className="col-6 col-md-1">
                  <label htmlFor="cat-item-stock" className="form-label small fw-semibold mb-1">Stock Quantity</label>
                  <input
                    id="cat-item-stock"
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    placeholder="20"
                    required
                  />
                </div>
                <div className="col-12 col-md-2">
                  <button type="submit" className="btn btn-primary btn-sm w-100 fw-semibold" disabled={submittingCatalog}>
                    {submittingCatalog ? 'Adding...' : 'Add Catalog Item'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Inventory List */}
          <div className="card border-0 shadow-sm overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ID</th>
                    <th>Item</th>
                    <th style={{ width: '130px' }}>Price ($)</th>
                    <th style={{ width: '120px' }}>Stock</th>
                    <th className="text-center">Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {catalogLoading ? (
                    <tr><td colSpan={6} className="text-center py-4 text-muted">Loading catalog...</td></tr>
                  ) : catalogItems.map((item) => {
                    const draft = editDrafts[item.id] || { unitPrice: item.unitPrice, stockQuantity: String(item.stockQuantity) };
                    return (
                      <tr key={item.id}>
                        <td className="fw-bold">#{item.id}</td>
                        <td>
                          <div className="fw-semibold">{item.name}</div>
                          <div className="text-muted small">{item.description}</div>
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            className="form-control form-control-sm"
                            aria-label={`Price for ${item.name}`}
                            value={draft.unitPrice}
                            onChange={(e) => setEditDrafts((prev) => ({
                              ...prev,
                              [item.id]: { ...draft, unitPrice: e.target.value },
                            }))}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            className="form-control form-control-sm"
                            aria-label={`Stock for ${item.name}`}
                            value={draft.stockQuantity}
                            onChange={(e) => setEditDrafts((prev) => ({
                              ...prev,
                              [item.id]: { ...draft, stockQuantity: e.target.value },
                            }))}
                          />
                        </td>
                        <td className="text-center">
                          <span className={`badge ${item.isActive ? 'bg-success' : 'bg-secondary'}`}>
                            {item.isActive ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </td>
                        <td className="text-end">
                          <div className="d-flex justify-content-end gap-2">
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => handleUpdateCatalogItem(item.id, {
                                unitPrice: parseFloat(draft.unitPrice),
                                stockQuantity: parseInt(draft.stockQuantity, 10),
                              })}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${item.isActive ? 'btn-outline-warning' : 'btn-outline-success'}`}
                              onClick={() => handleUpdateCatalogItem(item.id, { isActive: !item.isActive })}
                            >
                              {item.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* Header and Controls */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h3 className="h4 fw-bold mb-1">
            <i className="bi bi-inbox-fill me-2 text-primary"></i>Operator Order Queue
          </h3>
          <p className="text-muted small mb-0">
            Authoritative order queue management and atomic status transitions (SUBMITTED &rarr; ACCEPTED &rarr; READY_FOR_PICKUP &rarr; COMPLETED)
          </p>
        </div>
        <button className="btn btn-outline-secondary btn-sm align-self-start align-self-md-auto" onClick={fetchOrders}>
          <i className="bi bi-arrow-clockwise me-1"></i> Refresh Queue
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-4">
          <div className="card border-0 shadow-sm bg-white p-3">
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <span className="text-muted small fw-semibold">Total Orders</span>
                <h4 className="fw-bold mb-0 mt-1">{orders.length}</h4>
              </div>
              <div className="bg-primary bg-opacity-10 text-primary rounded-circle p-3">
                <i className="bi bi-cart-check fs-4"></i>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-4">
          <div className="card border-0 shadow-sm bg-white p-3">
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <span className="text-warning-emphasis small fw-semibold">Pending Action</span>
                <h4 className="fw-bold mb-0 mt-1 text-warning-emphasis">{totalSubmitted}</h4>
              </div>
              <div className="bg-warning bg-opacity-10 text-warning rounded-circle p-3">
                <i className="bi bi-hourglass-bottom fs-4"></i>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-4">
          <div className="card border-0 shadow-sm bg-white p-3">
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <span className="text-success small fw-semibold">Accepted Orders</span>
                <h4 className="fw-bold mb-0 mt-1 text-success">{totalAccepted}</h4>
              </div>
              <div className="bg-success bg-opacity-10 text-success rounded-circle p-3">
                <i className="bi bi-check-circle fs-4"></i>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Feedback Alert */}
      {feedback && (
        <div
          className={`alert alert-${feedback.type} alert-dismissible fade show d-flex align-items-center mb-4`}
          role="alert"
        >
          <i className={`bi ${feedback.type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'} me-2 fs-5`}></i>
          <div>{feedback.message}</div>
          <button type="button" className="btn-close" aria-label="Close" onClick={() => setFeedback(null)}></button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        <button
          className={`btn btn-sm ${filterStatus === 'ALL' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setFilterStatus('ALL')}
        >
          All Orders ({orders.length})
        </button>
        <button
          className={`btn btn-sm ${filterStatus === 'SUBMITTED' ? 'btn-warning' : 'btn-outline-secondary'}`}
          onClick={() => setFilterStatus('SUBMITTED')}
        >
          Pending / Submitted ({totalSubmitted})
        </button>
        <button
          className={`btn btn-sm ${filterStatus === 'ACCEPTED' ? 'btn-success' : 'btn-outline-secondary'}`}
          onClick={() => setFilterStatus('ACCEPTED')}
        >
          Accepted ({totalAccepted})
        </button>
        <button
          className={`btn btn-sm ${filterStatus === 'READY_FOR_PICKUP' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setFilterStatus('READY_FOR_PICKUP')}
        >
          Ready for Pickup ({totalReady})
        </button>
        <button
          className={`btn btn-sm ${filterStatus === 'COMPLETED' ? 'btn-dark' : 'btn-outline-secondary'}`}
          onClick={() => setFilterStatus('COMPLETED')}
        >
          Completed ({totalCompleted})
        </button>
        <button
          className={`btn btn-sm ${filterStatus === 'REJECTED' ? 'btn-danger' : 'btn-outline-secondary'}`}
          onClick={() => setFilterStatus('REJECTED')}
        >
          Rejected ({totalRejected})
        </button>
      </div>

      {/* Orders Table */}
      {filteredOrders.length === 0 ? (
        <div className="card shadow-sm border-0 p-5 text-center bg-white">
          <div className="bg-light rounded-circle d-inline-flex p-3 mx-auto mb-3 text-muted">
            <i className="bi bi-inbox fs-1"></i>
          </div>
          <h5 className="fw-bold mb-1">No Orders in this View</h5>
          <p className="text-muted small mb-0">
            {filterStatus === 'ALL'
              ? 'There are currently no customer orders placed in the system.'
              : `No orders found with status '${filterStatus}'.`}
          </p>
        </div>
      ) : (
        <div className="card shadow-sm border-0 bg-white overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th scope="col" style={{ width: '80px' }}>ID</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Date / Time</th>
                  <th scope="col" className="text-end">Total Amount</th>
                  <th scope="col" className="text-center" style={{ width: '130px' }}>Status</th>
                  <th scope="col" className="text-end" style={{ width: '220px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const isExpanded = expandedOrderId === order.id;
                  const formattedDate = new Date(order.createdAt).toLocaleString();
                  const isActionLoading = actionLoadingId === order.id;

                  return (
                    <tr key={order.id} className={order.status === 'SUBMITTED' ? 'table-warning bg-opacity-10' : ''}>
                      <td className="fw-bold text-dark">#{order.id}</td>
                      <td>
                        <div className="fw-semibold text-dark">{order.customer.fullName}</div>
                        <div className="text-muted small">{order.customer.email}</div>
                      </td>
                      <td className="small text-muted">{formattedDate}</td>
                      <td className="text-end fw-bold text-primary">${order.totalAmount}</td>
                      <td className="text-center">
                        {getStatusBadge(order.status)}
                        {order.paymentStatus && (
                          <div className="mt-1">
                            <span
                              className={`badge ${
                                order.paymentStatus === 'PAID'
                                  ? 'bg-info text-dark'
                                  : order.paymentStatus === 'REFUNDED'
                                    ? 'bg-warning text-dark'
                                    : 'bg-light text-dark border'
                              }`}
                            >
                              {order.paymentStatus}
                            </span>
                          </div>
                        )}
                        {order.status === 'REJECTED' && order.rejectionReason && (
                          <div className="small text-danger mt-1">{order.rejectionReason}</div>
                        )}
                      </td>
                      <td className="text-end">
                        <div className="d-flex justify-content-end align-items-center gap-2">
                          <button
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => toggleExpand(order.id)}
                            title="Toggle Line Items"
                          >
                            <i className={`bi bi-chevron-${isExpanded ? 'up' : 'down'} me-1`}></i>
                            {isExpanded ? 'Hide' : 'Items'} ({order.items.length})
                          </button>

                          {order.status === 'SUBMITTED' ? (
                            <>
                              <button
                                className="btn btn-success btn-sm fw-semibold"
                                onClick={() => handleAcceptOrder(order.id)}
                                disabled={isActionLoading}
                              >
                                {isActionLoading ? (
                                  <>
                                    <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                                    Accepting...
                                  </>
                                ) : (
                                  <>
                                    <i className="bi bi-check-lg me-1"></i> Accept Order
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm fw-semibold"
                                onClick={() => {
                                  setRejectingOrderId(rejectingOrderId === order.id ? null : order.id);
                                  setRejectReason('');
                                }}
                                disabled={isActionLoading}
                              >
                                <i className="bi bi-x-octagon me-1"></i> Reject Order
                              </button>
                            </>
                          ) : order.status === 'ACCEPTED' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm fw-semibold"
                              onClick={() => handleFulfillmentTransition(order.id, 'ready')}
                              disabled={isActionLoading}
                            >
                              {isActionLoading ? (
                                <>
                                  <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                                  Updating...
                                </>
                              ) : (
                                <>
                                  <i className="bi bi-bag-check me-1"></i> Mark Ready
                                </>
                              )}
                            </button>
                          ) : order.status === 'READY_FOR_PICKUP' ? (
                            <button
                              type="button"
                              className="btn btn-dark btn-sm fw-semibold"
                              onClick={() => handleFulfillmentTransition(order.id, 'complete')}
                              disabled={isActionLoading}
                            >
                              {isActionLoading ? (
                                <>
                                  <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                                  Completing...
                                </>
                              ) : (
                                <>
                                  <i className="bi bi-patch-check-fill me-1"></i> Complete Order
                                </>
                              )}
                            </button>
                          ) : order.status === 'COMPLETED' ? (
                            <button className="btn btn-light btn-sm text-dark border disabled" disabled>
                              <i className="bi bi-patch-check-fill me-1"></i> Completed
                            </button>
                          ) : order.status === 'CANCELLED' ? (
                            <button className="btn btn-light btn-sm text-secondary border disabled" disabled>
                              <i className="bi bi-x-circle me-1"></i> Cancelled
                            </button>
                          ) : (
                            <button className="btn btn-light btn-sm text-danger border disabled" disabled>
                              <i className="bi bi-x-octagon me-1"></i> Rejected
                            </button>
                          )}
                        </div>
                        {rejectingOrderId === order.id && order.status === 'SUBMITTED' && (
                          <div className="mt-2 p-2 bg-light border rounded text-start">
                            <label htmlFor={`reject-reason-${order.id}`} className="form-label small fw-semibold mb-1">
                              Rejection Reason
                            </label>
                            <div className="d-flex gap-2">
                              <input
                                id={`reject-reason-${order.id}`}
                                type="text"
                                className="form-control form-control-sm"
                                placeholder="Reason for rejecting order..."
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                              />
                              <button
                                type="button"
                                className="btn btn-danger btn-sm text-nowrap"
                                onClick={() => handleRejectOrder(order.id)}
                                disabled={isActionLoading}
                              >
                                Confirm Reject
                              </button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Render expanded line items for selected order */}
          {expandedOrderId && (() => {
            const expOrder = orders.find((o) => o.id === expandedOrderId);
            if (!expOrder) return null;

            return (
              <div className="p-4 bg-light border-top">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="fw-bold text-uppercase small text-muted mb-0">
                    <i className="bi bi-receipt me-1"></i> Line Items Breakdown for Order #{expOrder.id}
                  </h6>
                  <button className="btn btn-sm btn-link text-muted p-0" onClick={() => setExpandedOrderId(null)}>
                    Close Details
                  </button>
                </div>
                <div className="table-responsive">
                  <table className="table table-sm table-bordered bg-white mb-0 align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Item Name</th>
                        <th className="text-center" style={{ width: '100px' }}>Quantity</th>
                        <th className="text-end" style={{ width: '140px' }}>Snapshot Price</th>
                        <th className="text-end" style={{ width: '140px' }}>Line Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expOrder.items.map((item) => (
                        <tr key={item.id}>
                          <td className="fw-semibold text-dark">{item.itemName}</td>
                          <td className="text-center">{item.quantity}</td>
                          <td className="text-end text-muted">${item.unitPrice}</td>
                          <td className="text-end fw-bold text-dark">${item.lineTotal}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="table-light">
                        <td colSpan={3} className="text-end fw-bold">Authoritative Order Total:</td>
                        <td className="text-end fw-bold text-primary">${expOrder.totalAmount}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })()}
        </div>
      )}
        </>
      )}
    </div>
  );
}
