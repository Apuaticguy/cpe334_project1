import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { OrderStatus, PaymentStatus, Role } from '@prisma/client';
import { app } from '../src/app.js';
import { prisma } from '../src/prisma.js';

describe('Feature F-10: Sales Analytics & Reporting Dashboard API Tests', () => {
  let operatorToken: string;
  let customerToken: string;
  let testItemId: number;
  const createdOrderIds: number[] = [];

  beforeAll(async () => {
    await prisma.$connect();

    const opLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'operator1@example.com', password: 'Password123!' });
    operatorToken = opLogin.body.data.token;

    const custLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'customer1@example.com', password: 'Password123!' });
    customerToken = custLogin.body.data.token;

    const item = await prisma.catalogItem.create({
      data: {
        name: `Analytics Test Item ${Date.now()}`,
        description: 'Isolated item for F-10 analytics suite',
        unitPrice: 10.0,
        stockQuantity: 100,
        isActive: true,
      },
    });
    testItemId = item.id;
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.orderItem.deleteMany({ where: { orderId: { in: createdOrderIds } } });
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (testItemId) {
      await prisma.catalogItem.deleteMany({ where: { id: testItemId } });
    }
    await prisma.$disconnect();
  });

  // TEST-S3-05 / AC-S3-04: Accurate realized revenue excluding CANCELLED, REJECTED, and REFUNDED
  it('[TEST-S3-05 / AC-S3-04] GET /api/operator/analytics computes realized revenue and top items excluding cancelled/rejected/refunded orders', async () => {
    // Baseline snapshot before creating test orders
    const baseRes = await request(app)
      .get('/api/operator/analytics')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(baseRes.status).toBe(200);
    const baseRevenue = Number(baseRes.body.data.totalRevenue);
    const baseOrders = baseRes.body.data.totalOrders;
    const baseFulfilled = baseRes.body.data.fulfilledOrders;

    // 1. COMPLETED + PAID order ($20.00) -> INCLUDED
    const o1 = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ items: [{ catalogItemId: testItemId, quantity: 2 }] });
    const o1Id = o1.body.data.id;
    createdOrderIds.push(o1Id);

    await request(app).post(`/api/orders/${o1Id}/pay`).set('Authorization', `Bearer ${customerToken}`);
    await request(app).patch(`/api/operator/orders/${o1Id}/accept`).set('Authorization', `Bearer ${operatorToken}`);
    await request(app).patch(`/api/operator/orders/${o1Id}/ready`).set('Authorization', `Bearer ${operatorToken}`);
    await request(app).patch(`/api/operator/orders/${o1Id}/complete`).set('Authorization', `Bearer ${operatorToken}`);

    // 2. CANCELLED order ($30.00) -> EXCLUDED
    const o2 = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ items: [{ catalogItemId: testItemId, quantity: 3 }] });
    createdOrderIds.push(o2.body.data.id);
    await request(app).patch(`/api/orders/${o2.body.data.id}/cancel`).set('Authorization', `Bearer ${customerToken}`);

    // 3. REJECTED + REFUNDED order ($10.00) -> EXCLUDED
    const o3 = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ items: [{ catalogItemId: testItemId, quantity: 1 }] });
    createdOrderIds.push(o3.body.data.id);
    await request(app).post(`/api/orders/${o3.body.data.id}/pay`).set('Authorization', `Bearer ${customerToken}`);
    await request(app)
      .patch(`/api/operator/orders/${o3.body.data.id}/reject`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ reason: 'Test exclusion' });

    const res = await request(app)
      .get('/api/operator/analytics')
      .set('Authorization', `Bearer ${operatorToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.totalRevenue)).toBeCloseTo(baseRevenue + 20.0, 2);
    expect(res.body.data.totalOrders).toBe(baseOrders + 1);
    expect(res.body.data.fulfilledOrders).toBe(baseFulfilled + 1);
    expect(res.body.data.averageOrderValue).toBeDefined();

    const topItem = res.body.data.topItems.find((i: any) => i.catalogItemId === testItemId);
    expect(topItem).toBeDefined();
    expect(topItem.totalQuantity).toBe(2);
    expect(topItem.totalRevenue).toBe('20.00');
  });

  // TEST-S3-06 / AC-S3-05 & AC-S3-06: Invalid date range -> 400; CUSTOMER -> 403; unauth -> 401
  it('[TEST-S3-06 / AC-S3-05, AC-S3-06] GET /api/operator/analytics rejects invalid date ranges (400), CUSTOMER (403), and unauth (401)', async () => {
    const invertedRes = await request(app)
      .get('/api/operator/analytics?from=2026-12-10&to=2026-12-01')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(invertedRes.status).toBe(400);
    expect(invertedRes.body.success).toBe(false);
    expect(invertedRes.body.error.code).toBe('INVALID_INPUT');

    const malformedRes = await request(app)
      .get('/api/operator/analytics?from=not-a-date')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(malformedRes.status).toBe(400);
    expect(malformedRes.body.error.code).toBe('INVALID_INPUT');

    const custRes = await request(app)
      .get('/api/operator/analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custRes.status).toBe(403);

    const unauthRes = await request(app).get('/api/operator/analytics');
    expect(unauthRes.status).toBe(401);
  });
});
