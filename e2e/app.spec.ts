import { expect, test } from '@playwright/test';

test('shows the latest data from the bitácora', async ({ page }) => {
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/.json', (route) =>
    route.fulfill({
      json: {
        registro: { a: { fecha: '11/22/2026', km: '364096' } },
        tipo: {
          a: { nombre: 'Cambio de aceite', short: 'aceite' },
          b: { nombre: 'Gasolina', short: 'gasolina' },
        },
        mantenimiento: {
          a: { hoy: '08/26/2026', km: '364336', tipo: 'aceite' },
          b: { hoy: '11/14/2026', dolares: '20', tipo: 'gasolina' },
        },
      },
    }),
  );
  await page.clock.setFixedTime(new Date(2026, 11, 15));
  await page.goto('/');
  await expect(page.getByText('Nov 22, 2026')).toBeVisible();
  await expect(page.getByRole('row', { name: /Cambio de aceite/ })).toContainText('240 km');
  const expense = page.getByRole('row', { name: /Gasolina/ });
  await expect(expense.getByText('Nov 14, 2026')).toBeVisible();
  await expect(expense.getByText('$20')).toBeVisible();
  await expect(expense.getByText('31', { exact: true })).toBeVisible();
});

test('allows retrying a failed request', async ({ page }) => {
  let requests = 0;
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/.json', (route) => {
    requests += 1;
    return requests === 1 ? route.fulfill({ status: 503 }) : route.fulfill({ json: null });
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('HTTP 503');
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText('Sin mantenimientos por kilometraje.')).toBeVisible();
});
