import { useState, useEffect } from 'react';

interface OrderItem {
  id: number;
  catalogItemId: number;
  itemName: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
}

interface OrderRecord {
  id: number;
  status: 'SUBMITTED' | 'ACCEPTED' | 'READY_FOR_PICKUP' | 'COMPLETED' | 'CANCELLED' | 'REJECTED';
  paymentStatus?: 'UNPAID' | 'PAID' | 'REFUNDED';
  paymentReference?: string | null;
  paidAt?: string | null;
  readyAt?: string | null;
  completedAt?: string | null;
  rejectionReason?: string | null;
  isFavorite?: boolean;
  totalAmount: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

interface OrderHistoryProps {
  token: string;
  onBrowseCatalog: () => void;
}

export default function OrderHistory({ token, onBrowseCatalog }: OrderHistoryProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [payingId, setPayingId] = useState<number | null>(null);
  const [favoritingId, setFavoritingId] = useState<number | null>(null);
  const [reorderingId, setReorderingId] = useState<number | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  const fetchOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/orders/my-orders', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to fetch order history');
      }
      setOrders(json.data || []);
      // Auto-expand the first order if available
      if (json.data && json.data.length > 0) {
        setExpandedOrderId(json.data[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to connect to orders API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [token]);

  const toggleExpand = (id: number) => {
    setExpandedOrderId(expandedOrderId === id ? null : id);
  };

  const handleCancelOrder = async (orderId: number) => {
    setCancellingId(orderId);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || `Failed to cancel Order #${orderId}`);
      }
      const updatedOrder: OrderRecord = json.data;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      setActionFeedback({
        type: 'success',
        message: `Order #${orderId} has been cancelled and item stock restored.`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'danger',
        message: err.message || `Unable to cancel Order #${orderId}`
      });
    } finally {
      setCancellingId(null);
    }
  };

  const handlePayOrder = async (orderId: number) => {
    setPayingId(orderId);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/pay`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || `Failed to pay Order #${orderId}`);
      }
      const updatedOrder: OrderRecord = json.data;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      setActionFeedback({
        type: 'success',
        message: `Payment confirmed for Order #${orderId} (${updatedOrder.paymentReference}).`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'danger',
        message: err.message || `Unable to pay Order #${orderId}`
      });
    } finally {
      setPayingId(null);
    }
  };

  const handleToggleFavorite = async (order: OrderRecord) => {
    setFavoritingId(order.id);
    setActionFeedback(null);
    try {
      const nextFavorite = !Boolean(order.isFavorite);
      const res = await fetch(`/api/orders/${order.id}/favorite`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ isFavorite: nextFavorite })
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || `Failed to update favorite on Order #${order.id}`);
      }
      const updatedOrder: OrderRecord = json.data;
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updatedOrder : o)));
    } catch (err: any) {
      setActionFeedback({
        type: 'danger',
        message: err.message || `Unable to update favorite on Order #${order.id}`
      });
    } finally {
      setFavoritingId(null);
    }
  };

  const handleReorder = async (orderId: number) => {
    setReorderingId(orderId);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/reorder`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || `Failed to re-order Order #${orderId}`);
      }
      const newOrder: OrderRecord = json.data;
      setOrders((prev) => [newOrder, ...prev]);
      setExpandedOrderId(newOrder.id);
      setActionFeedback({
        type: 'success',
        message: `Re-order placed as Order #${newOrder.id} ($${newOrder.totalAmount}) created at current catalog prices.`
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'danger',
        message: err.message || `Unable to re-order Order #${orderId}`
      });
    } finally {
      setReorderingId(null);
    }
  };

  const getPaymentBadge = (paymentStatus?: string) => {
    switch (paymentStatus) {
      case 'PAID':
        return <span className="badge bg-info text-dark"><i className="bi bi-credit-card-2-front me-1"></i>PAID</span>;
      case 'REFUNDED':
        return <span className="badge bg-warning text-dark"><i className="bi bi-arrow-counterclockwise me-1"></i>REFUNDED</span>;
      case 'UNPAID':
        return <span className="badge bg-light text-dark border">UNPAID</span>;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'SUBMITTED':
        return <span className="badge bg-warning text-dark"><i className="bi bi-clock me-1"></i>SUBMITTED</span>;
      case 'ACCEPTED':
        return <span className="badge bg-success"><i className="bi bi-check-circle me-1"></i>ACCEPTED</span>;
      case 'READY_FOR_PICKUP':
        return <span className="badge bg-primary"><i className="bi bi-bag-check me-1"></i>READY_FOR_PICKUP</span>;
      case 'COMPLETED':
        return <span className="badge bg-dark"><i className="bi bi-patch-check-fill me-1"></i>COMPLETED</span>;
      case 'CANCELLED':
        return <span className="badge bg-secondary"><i className="bi bi-x-circle me-1"></i>CANCELLED</span>;
      case 'REJECTED':
        return <span className="badge bg-danger"><i className="bi bi-x-octagon me-1"></i>REJECTED</span>;
      default:
        return <span className="badge bg-info">{status}</span>;
    }
  };

  if (loading) {
    return (
      <div className="card shadow-sm border-0 p-5 text-center my-4">
        <div className="spinner-border text-primary mx-auto mb-3" role="status"></div>
        <p className="text-muted mb-0">Loading your order history...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger d-flex justify-content-between align-items-center my-4" role="alert">
        <div>
          <i className="bi bi-exclamation-triangle-fill me-2 fs-5"></i>
          <strong>Error loading orders:</strong> {error}
        </div>
        <button className="btn btn-outline-danger btn-sm" onClick={fetchOrders}>
          <i className="bi bi-arrow-repeat me-1"></i> Try Again
        </button>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="card shadow-sm border-0 p-5 text-center my-4">
        <div className="bg-light rounded-circle d-inline-flex p-4 mx-auto mb-3 text-muted">
          <i className="bi bi-receipt-cutoff fs-1"></i>
        </div>
        <h4 className="fw-bold mb-2">No Orders Placed Yet</h4>
        <p className="text-muted small mb-4">
          You haven't placed any orders in this session. Visit our catalog to add items and place your first order!
        </p>
        <div>
          <button className="btn btn-primary" onClick={onBrowseCatalog}>
            <i className="bi bi-bag-plus me-1"></i> Browse Catalog
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="h4 fw-bold mb-1">
            <i className="bi bi-receipt me-2 text-primary"></i>My Order History
          </h3>
          <p className="text-muted small mb-0">
            Review your persisted orders, status transitions, and item price snapshots
          </p>
        </div>
        <button className="btn btn-outline-secondary btn-sm" onClick={fetchOrders}>
          <i className="bi bi-arrow-clockwise me-1"></i> Refresh Orders
        </button>
      </div>

      {actionFeedback && (
        <div
          className={`alert alert-${actionFeedback.type} alert-dismissible fade show d-flex align-items-center mb-3`}
          role="alert"
        >
          <i
            className={`bi ${
              actionFeedback.type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'
            } me-2`}
          ></i>
          <div>{actionFeedback.message}</div>
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={() => setActionFeedback(null)}
          ></button>
        </div>
      )}

      <div className="d-flex flex-column gap-3">
        {orders.map((order) => {
          const isExpanded = expandedOrderId === order.id;
          const formattedDate = new Date(order.createdAt).toLocaleString();
          const isCancelling = cancellingId === order.id;
          const isPaying = payingId === order.id;
          const isFavoriting = favoritingId === order.id;
          const isReordering = reorderingId === order.id;
          const isFav = Boolean(order.isFavorite);
          const canPay =
            order.paymentStatus === 'UNPAID' &&
            (order.status === 'SUBMITTED' || order.status === 'ACCEPTED');

          return (
            <div key={order.id} className="card shadow-sm border-0 overflow-hidden">
              <div 
                className="card-header bg-white p-3 d-flex justify-content-between align-items-center cursor-pointer"
                style={{ cursor: 'pointer' }}
                onClick={() => toggleExpand(order.id)}
              >
                <div className="d-flex align-items-center gap-3 flex-wrap">
                  <button
                    type="button"
                    className={`btn btn-sm ${isFav ? 'btn-warning text-dark' : 'btn-outline-secondary'}`}
                    aria-label={isFav ? `Unfavorite Order #${order.id}` : `Favorite Order #${order.id}`}
                    title={isFav ? 'Remove from Favorites' : 'Save as Favorite'}
                    disabled={isFavoriting}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleFavorite(order);
                    }}
                  >
                    <i className={`bi ${isFav ? 'bi-star-fill' : 'bi-star'}`}></i>
                  </button>
                  <span className="fw-bold text-dark fs-5">Order #{order.id}</span>
                  {getStatusBadge(order.status)}
                  {getPaymentBadge(order.paymentStatus)}
                  <span className="text-muted small d-none d-md-inline">
                    <i className="bi bi-calendar3 me-1"></i> {formattedDate}
                  </span>
                </div>

                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm fw-semibold"
                    disabled={isReordering || isPaying || isCancelling}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReorder(order.id);
                    }}
                  >
                    {isReordering ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                        Re-Ordering...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-arrow-repeat me-1"></i> Re-Order
                      </>
                    )}
                  </button>
                  {canPay && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm fw-semibold"
                      disabled={isPaying || isCancelling}
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePayOrder(order.id);
                      }}
                    >
                      {isPaying ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                          Paying...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-credit-card me-1"></i> Pay Now
                        </>
                      )}
                    </button>
                  )}
                  {order.status === 'SUBMITTED' && (
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm fw-semibold"
                      disabled={isCancelling || isPaying}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCancelOrder(order.id);
                      }}
                    >
                      {isCancelling ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                          Cancelling...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-x-circle me-1"></i> Cancel Order
                        </>
                      )}
                    </button>
                  )}
                  <span className="fs-5 fw-bold text-primary">
                    ${order.totalAmount}
                  </span>
                  <button className="btn btn-sm btn-light border text-muted">
                    <i className={`bi bi-chevron-${isExpanded ? 'up' : 'down'}`}></i>
                  </button>
                </div>
              </div>

              {order.paymentReference && (order.paymentStatus === 'PAID' || order.paymentStatus === 'REFUNDED') && (
                <div className="px-3 py-2 bg-info bg-opacity-10 border-top text-dark small">
                  <i className="bi bi-receipt-cutoff me-1 text-primary"></i>
                  <strong>Receipt:</strong> <code>{order.paymentReference}</code>
                  {order.paidAt && (
                    <span className="text-muted ms-2">
                      (Paid {new Date(order.paidAt).toLocaleString()} &bull; Total ${order.totalAmount})
                    </span>
                  )}
                </div>
              )}

              {order.status === 'REJECTED' && order.rejectionReason && (
                <div className="px-3 py-2 bg-danger bg-opacity-10 border-top border-danger border-opacity-25 text-danger small">
                  <i className="bi bi-info-circle-fill me-1"></i>
                  <strong>Rejection Reason:</strong> {order.rejectionReason}
                </div>
              )}

              {(order.readyAt || order.completedAt) && (
                <div className="px-3 py-2 bg-light border-top text-muted small d-flex flex-wrap gap-3">
                  {order.readyAt && (
                    <span>
                      <i className="bi bi-bag-check me-1 text-primary"></i>
                      <strong>Ready for Pickup:</strong> {new Date(order.readyAt).toLocaleString()}
                    </span>
                  )}
                  {order.completedAt && (
                    <span>
                      <i className="bi bi-patch-check-fill me-1 text-success"></i>
                      <strong>Completed:</strong> {new Date(order.completedAt).toLocaleString()}
                    </span>
                  )}
                </div>
              )}

              {isExpanded && (
                <div className="card-body p-3 bg-light border-top">
                  <div className="small text-muted mb-2 d-md-none">
                    <i className="bi bi-calendar3 me-1"></i> Placed: {formattedDate}
                  </div>

                  <h6 className="fw-bold small text-muted text-uppercase mb-2">Order Line Items</h6>
                  <div className="table-responsive">
                    <table className="table table-sm table-bordered bg-white mb-0 align-middle">
                      <thead className="table-light">
                        <tr>
                          <th>Item</th>
                          <th className="text-center" style={{ width: '100px' }}>Quantity</th>
                          <th className="text-end" style={{ width: '120px' }}>Snapshot Price</th>
                          <th className="text-end" style={{ width: '120px' }}>Line Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item) => (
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
                          <td className="text-end fw-bold text-primary">${order.totalAmount}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
