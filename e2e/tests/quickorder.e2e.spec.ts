import { test, expect } from '@playwright/test';

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'Password123!';

test.describe('QuickOrder Browser E2E Suite (Real Express + PostgreSQL)', () => {
  test('[DEBT-QO-01] Customer checkout, reload persistence, F-11 favorite/reorder & Operator F-10 analytics', async ({
    page,
  }) => {
    await page.goto('/');

    // Wait for real /api/health probe through unified Express + Vite bundle
    await expect(page.getByText('Backend: Online')).toBeVisible();

    // 1. Customer logs in via real Login form against PostgreSQL + bcrypt
    await page.getByPlaceholder('e.g. customer1@example.com').fill('customer1@example.com');
    await page.getByPlaceholder('••••••••').fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();

    await expect(page.getByText('Welcome, Alice Customer!')).toBeVisible();
    await expect(page.getByText('Browse Catalog & Menu')).toBeVisible();

    // 2. Select seeded item from real PostgreSQL catalog via + button and place order
    const latteCard = page.locator('.card.h-100', { hasText: 'Iced Matcha Latte' });
    await latteCard.getByRole('button', { name: 'Increase quantity' }).click();
    await page.getByRole('button', { name: /place order/i }).click();

    const successAlert = page.locator('.alert-success', { hasText: 'Order Placed Successfully!' });
    await expect(successAlert).toBeVisible();
    const orderMatch = (await successAlert.textContent())?.match(/#(\d+)/);
    expect(orderMatch).not.toBeNull();
    const createdOrderId = orderMatch![1];

    // 3. Open Order History, toggle F-11 Favorite, Pay Now, Re-Order & reload to verify PostgreSQL persistence
    await page.getByRole('button', { name: /my order history/i }).click();
    const createdCard = page.locator('.card.overflow-hidden', { hasText: `Order #${createdOrderId}` });
    await expect(createdCard).toBeVisible();

    await createdCard.getByRole('button', { name: `Favorite Order #${createdOrderId}` }).click();
    await expect(createdCard.getByRole('button', { name: `Unfavorite Order #${createdOrderId}` })).toBeVisible();

    await createdCard.getByRole('button', { name: /pay now/i }).click();
    await expect(page.locator('.alert-success', { hasText: `Payment confirmed for Order #${createdOrderId}` })).toBeVisible();

    await createdCard.getByRole('button', { name: /re-order/i }).click();
    await expect(page.locator('.alert-success', { hasText: /created at current catalog prices/i })).toBeVisible();

    // Hard browser reload must preserve JWT session + DB state
    await page.reload();
    await page.getByRole('button', { name: /my order history/i }).click();
    const reloadedCard = page.locator('.card.overflow-hidden', { hasText: `Order #${createdOrderId}` });
    await expect(reloadedCard).toBeVisible();
    await expect(reloadedCard.getByRole('button', { name: `Unfavorite Order #${createdOrderId}` })).toBeVisible();

    // 4. Sign out and verify Operator F-05 queue + F-10 Analytics dashboard against live PostgreSQL
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page.getByText('Sign In to QuickOrder')).toBeVisible();

    await page.getByPlaceholder('e.g. customer1@example.com').fill('operator1@example.com');
    await page.getByPlaceholder('••••••••').fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();

    await expect(page.getByText('Welcome, Bob Operator!')).toBeVisible();
    await expect(page.getByText(`#${createdOrderId}`).first()).toBeVisible();

    await page.getByRole('button', { name: /analytics/i }).click();
    await expect(page.getByText('Sales Analytics & Reporting')).toBeVisible();
    await expect(page.getByText('Total Revenue').first()).toBeVisible();
    await expect(page.getByText('Top Selling Items')).toBeVisible();
  });
});
