import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import OrderHistory from '../src/components/OrderHistory';

describe('OrderHistory Component Tests', () => {
  const dummyToken = 'dummy_token_123';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // TEST-15 / AC-09: Render past orders and price snapshots
  it('[TEST-15 / AC-09] renders customer past orders, status badges, and item snapshot prices', async () => {
    const mockOrders = [
      {
        id: 42,
        status: 'SUBMITTED',
        totalAmount: '12.25',
        createdAt: '2026-11-05T10:00:00.000Z',
        updatedAt: '2026-11-05T10:00:00.000Z',
        items: [
          {
            id: 1,
            catalogItemId: 1,
            itemName: 'Iced Matcha Latte',
            unitPrice: '4.50',
            quantity: 2,
            lineTotal: '9.00'
          },
          {
            id: 2,
            catalogItemId: 2,
            itemName: 'Artisan Croissant',
            unitPrice: '3.25',
            quantity: 1,
            lineTotal: '3.25'
          }
        ]
      }
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: mockOrders })
    } as any);

    render(<OrderHistory token={dummyToken} onBrowseCatalog={() => {}} />);

    // Wait for data load
    await waitFor(() => {
      expect(screen.getByText('Order #42')).toBeInTheDocument();
    });

    expect(screen.getByText('SUBMITTED')).toBeInTheDocument();
    expect(screen.getAllByText('$12.25').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Iced Matcha Latte')).toBeInTheDocument();
    expect(screen.getByText('Artisan Croissant')).toBeInTheDocument();
  });

  // Empty state test
  it('renders friendly empty state when customer has no past orders', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: [] })
    } as any);

    render(<OrderHistory token={dummyToken} onBrowseCatalog={() => {}} />);

    await waitFor(() => {
      expect(screen.getByText('No Orders Placed Yet')).toBeInTheDocument();
    });

    expect(screen.getByText(/You haven't placed any orders in this session/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /browse catalog/i })).toBeInTheDocument();
  });

  // TEST-19 / AC-16: Render Cancel Order button only on SUBMITTED orders and update status on click
  it('[TEST-19 / AC-16] renders Cancel Order button only on SUBMITTED orders and updates status to CANCELLED on click', async () => {
    const mockOrders = [
      {
        id: 101,
        status: 'SUBMITTED',
        totalAmount: '4.50',
        createdAt: '2026-11-26T10:00:00.000Z',
        updatedAt: '2026-11-26T10:00:00.000Z',
        items: [
          {
            id: 1,
            catalogItemId: 1,
            itemName: 'Iced Matcha Latte',
            unitPrice: '4.50',
            quantity: 1,
            lineTotal: '4.50'
          }
        ]
      },
      {
        id: 102,
        status: 'ACCEPTED',
        totalAmount: '3.25',
        createdAt: '2026-11-26T09:00:00.000Z',
        updatedAt: '2026-11-26T09:05:00.000Z',
        items: [
          {
            id: 2,
            catalogItemId: 2,
            itemName: 'Artisan Croissant',
            unitPrice: '3.25',
            quantity: 1,
            lineTotal: '3.25'
          }
        ]
      }
    ];

    const fetchMock = vi.fn().mockImplementation((url: string, options?: RequestInit) => {
      if (url === '/api/orders/my-orders') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: mockOrders })
        } as Response);
      }
      if (url === '/api/orders/101/cancel' && options?.method === 'PATCH') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              ...mockOrders[0],
              status: 'CANCELLED',
              updatedAt: '2026-11-26T10:02:00.000Z'
            }
          })
        } as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });
    global.fetch = fetchMock as any;

    render(<OrderHistory token={dummyToken} onBrowseCatalog={() => {}} />);

    await waitFor(() => {
      expect(screen.getByText('Order #101')).toBeInTheDocument();
      expect(screen.getByText('Order #102')).toBeInTheDocument();
    });

    // Only one Cancel Order button should be rendered (for SUBMITTED Order #101, not ACCEPTED Order #102)
    const cancelButtons = screen.getAllByRole('button', { name: /cancel order/i });
    expect(cancelButtons).toHaveLength(1);

    // Click Cancel Order on Order #101
    fireEvent.click(cancelButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders/101/cancel',
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({ Authorization: `Bearer ${dummyToken}` })
      })
    );
    expect(screen.queryByRole('button', { name: /cancel order/i })).not.toBeInTheDocument();
  });

  // TEST-S2-14 (F-07 portion) / AC-S2-05: Render REJECTED badge and rejectionReason to customer
  it('[TEST-S2-14 / AC-S2-05] renders REJECTED badge and operator rejection reason in customer order history', async () => {
    const mockOrders = [
      {
        id: 205,
        status: 'REJECTED',
        rejectionReason: 'Store closed early due to power maintenance',
        totalAmount: '4.50',
        createdAt: '2026-11-26T10:00:00.000Z',
        updatedAt: '2026-11-26T10:05:00.000Z',
        items: [
          {
            id: 1,
            catalogItemId: 1,
            itemName: 'Iced Matcha Latte',
            unitPrice: '4.50',
            quantity: 1,
            lineTotal: '4.50'
          }
        ]
      }
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: mockOrders })
    } as any);

    render(<OrderHistory token={dummyToken} onBrowseCatalog={() => {}} />);

    await waitFor(() => {
      expect(screen.getByText('Order #205')).toBeInTheDocument();
    });

    expect(screen.getByText('REJECTED')).toBeInTheDocument();
    expect(screen.getByText(/Store closed early due to power maintenance/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel order/i })).not.toBeInTheDocument();
  });

  // TEST-S2-14 / AC-S2-10: Pay Now on active UNPAID order -> PAID receipt
  it('[TEST-S2-14 / AC-S2-10] renders Pay Now button for active UNPAID orders and displays PAID receipt after checkout', async () => {
    const mockOrders = [
      {
        id: 301,
        status: 'SUBMITTED',
        paymentStatus: 'UNPAID',
        paymentReference: null,
        paidAt: null,
        totalAmount: '4.50',
        createdAt: '2026-11-26T10:00:00.000Z',
        updatedAt: '2026-11-26T10:00:00.000Z',
        items: [
          {
            id: 1,
            catalogItemId: 1,
            itemName: 'Iced Matcha Latte',
            unitPrice: '4.50',
            quantity: 1,
            lineTotal: '4.50'
          }
        ]
      }
    ];

    const fetchMock = vi.fn().mockImplementation((url: string, options?: RequestInit) => {
      if (url === '/api/orders/my-orders') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: mockOrders })
        } as Response);
      }
      if (url === '/api/orders/301/pay' && options?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              ...mockOrders[0],
              paymentStatus: 'PAID',
              paymentReference: 'PAY-301-1795704000000',
              paidAt: '2026-11-26T10:02:00.000Z',
              updatedAt: '2026-11-26T10:02:00.000Z'
            }
          })
        } as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });
    global.fetch = fetchMock as any;

    render(<OrderHistory token={dummyToken} onBrowseCatalog={() => {}} />);

    await waitFor(() => {
      expect(screen.getByText('Order #301')).toBeInTheDocument();
    });

    expect(screen.getByText('UNPAID')).toBeInTheDocument();
    const payBtn = screen.getByRole('button', { name: /pay now/i });
    fireEvent.click(payBtn);

    await waitFor(() => {
      expect(screen.getByText('PAID')).toBeInTheDocument();
      expect(screen.getAllByText(/PAY-301-1795704000000/i).length).toBeGreaterThanOrEqual(1);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders/301/pay',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: `Bearer ${dummyToken}` })
      })
    );
    expect(screen.queryByRole('button', { name: /pay now/i })).not.toBeInTheDocument();
  });

  // TEST-S3-07 / TEST-S3-08 UI (F-11 / AC-S3-07..09): Favorite toggle, Quick Re-Order, and 422 stock feedback
  it('[TEST-S3-07 / TEST-S3-08] toggles favorite status, triggers Quick Re-Order, and displays stock conflict errors', async () => {
    const mockOrders = [
      {
        id: 401,
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        paymentReference: 'PAY-401-1795704000000',
        paidAt: '2026-12-09T10:02:00.000Z',
        isFavorite: false,
        totalAmount: '4.50',
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T10:15:00.000Z',
        items: [
          {
            id: 1,
            catalogItemId: 1,
            itemName: 'Iced Matcha Latte',
            unitPrice: '4.50',
            quantity: 1,
            lineTotal: '4.50'
          }
        ]
      }
    ];

    let reorderCallCount = 0;
    const fetchMock = vi.fn().mockImplementation((url: string, options?: RequestInit) => {
      if (url === '/api/orders/my-orders') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: mockOrders })
        } as Response);
      }
      if (url === '/api/orders/401/favorite' && options?.method === 'PATCH') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { ...mockOrders[0], isFavorite: true }
          })
        } as Response);
      }
      if (url === '/api/orders/401/reorder' && options?.method === 'POST') {
        reorderCallCount += 1;
        if (reorderCallCount === 1) {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                id: 402,
                status: 'SUBMITTED',
                paymentStatus: 'UNPAID',
                isFavorite: false,
                totalAmount: '5.00',
                createdAt: '2026-12-10T01:00:00.000Z',
                updatedAt: '2026-12-10T01:00:00.000Z',
                items: [
                  {
                    id: 2,
                    catalogItemId: 1,
                    itemName: 'Iced Matcha Latte',
                    unitPrice: '5.00',
                    quantity: 1,
                    lineTotal: '5.00'
                  }
                ]
              }
            })
          } as Response);
        }
        return Promise.resolve({
          ok: false,
          status: 422,
          json: async () => ({
            success: false,
            error: {
              code: 'INSUFFICIENT_STOCK',
              message: 'Insufficient stock for "Iced Matcha Latte". Available: 0, Requested: 1'
            }
          })
        } as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });
    global.fetch = fetchMock as any;

    render(<OrderHistory token={dummyToken} onBrowseCatalog={() => {}} />);

    await waitFor(() => {
      expect(screen.getByText('Order #401')).toBeInTheDocument();
    });

    // 1. Toggle favorite star
    const favBtn = screen.getByRole('button', { name: /favorite order #401/i });
    fireEvent.click(favBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/orders/401/favorite',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ isFavorite: true })
        })
      );
      expect(screen.getByRole('button', { name: /unfavorite order #401/i })).toBeInTheDocument();
    });

    // 2. Click Re-Order -> new Order #402 prepended at $5.00 live price
    const reorderBtn = screen.getByRole('button', { name: /re-order/i });
    fireEvent.click(reorderBtn);

    await waitFor(() => {
      expect(screen.getByText('Order #402')).toBeInTheDocument();
      expect(screen.getByText(/created at current catalog prices/i)).toBeInTheDocument();
    });

    // 3. Second Re-Order fails with 422 stock message
    const reorderBtns = screen.getAllByRole('button', { name: /re-order/i });
    fireEvent.click(reorderBtns[reorderBtns.length - 1]);

    await waitFor(() => {
      expect(screen.getByText(/Insufficient stock for "Iced Matcha Latte"/i)).toBeInTheDocument();
    });
  });
});
