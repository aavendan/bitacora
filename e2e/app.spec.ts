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

test('navigates from the dashboard to the new maintenance form and back', async ({ page }) => {
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/.json', (route) => route.fulfill({ json: null }));
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/tipo.json', (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { a: { nombre: 'Gasolina', short: 'gasolina' } },
    }),
  );
  await page.goto('/');
  await page.getByRole('link', { name: 'Nuevo' }).click();
  await expect(page).toHaveURL(/\/tab2$/);
  await expect(page.getByRole('heading', { name: 'Nuevo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nuevo' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByLabel('Escoja un tipo')).toBeEnabled();
  await page.getByLabel('Escoja un tipo').selectOption('gasolina');
  await expect(page.getByLabel('Escoja un tipo')).toHaveValue('gasolina');
  await expect(page.getByLabel('días')).toBeVisible();
  await expect(page.getByLabel('km', { exact: true })).toBeVisible();
  await expect(page.getByLabel('dólares')).toBeVisible();
  await page.getByRole('link', { name: 'Próximo' }).click();
  await expect(page).toHaveURL(/\/tab1$/);
  await expect(page.getByText('Último recorrido')).toBeVisible();
});

test('saves a maintenance record with the selected type and entered amount', async ({ page }) => {
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/tipo.json', (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { a: { nombre: 'Gasolina', short: 'gasolina' } },
    }),
  );
  let saved: unknown;
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/mantenimiento.json', (route) => {
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'content-type',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    saved = route.request().postDataJSON();
    return route.fulfill({ headers, json: { name: '-new-key' } });
  });
  await page.clock.setFixedTime(new Date(2026, 11, 16, 12));
  await page.goto('/tab2');
  await page.getByLabel('Escoja un tipo').selectOption('gasolina');
  await expect(page.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  await page.getByLabel('dólares').fill('12,50');
  await page.getByRole('button', { name: 'GUARDAR' }).click();
  await expect(page.getByText('Mantenimiento guardado.')).toBeVisible();
  expect(saved).toEqual({ tipo: 'gasolina', hoy: '12/16/2026', dolares: '12,50' });
});

test('opens the type form from the maintenance navigation', async ({ page }) => {
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/tipo.json', (route) =>
    route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: null }),
  );
  await page.goto('/tab2');
  await page.getByRole('link', { name: 'Tipo' }).click();
  await expect(page).toHaveURL(/\/tab3$/);
  await expect(page.getByRole('heading', { name: 'Tipo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tipo' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByLabel('Nombre')).toBeVisible();
  await expect(page.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  await page.getByRole('link', { name: 'Nuevo' }).click();
  await expect(page).toHaveURL(/\/tab2$/);
});

test('creates a type and lists it in Nuevo', async ({ page }) => {
  let created = false;
  let saved: unknown;
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/tipo.json', (route) => {
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'content-type',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (route.request().method() === 'POST') {
      saved = route.request().postDataJSON();
      created = true;
      return route.fulfill({ headers, json: { name: '-key' } });
    }
    return route.fulfill({
      headers,
      json: created ? { a: { nombre: 'Revisión general', short: 'revisióngeneral' } } : null,
    });
  });
  await page.goto('/tab3');
  await page.getByLabel('Nombre').fill('Revisión general');
  await page.getByRole('button', { name: 'GUARDAR' }).click();
  await expect(page.getByText('Tipo guardado.')).toBeVisible();
  expect(saved).toEqual({ nombre: 'Revisión general', short: 'revisióngeneral' });
  await page.getByRole('link', { name: 'Nuevo' }).click();
  await expect(page.getByRole('option', { name: 'Revisión general' })).toHaveValue('revisióngeneral');
});

test('opens Bitácora and Recorrido from the main menu', async ({ page }) => {
  const headers = { 'Access-Control-Allow-Origin': '*' };
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/.json', (route) =>
    route.fulfill({ headers, json: null }),
  );
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/registro.json', (route) =>
    route.fulfill({
      headers,
      json: {
        a: { fecha: '11/22/2026', km: '364096' },
        b: { fecha: '11/19/2026', km: '364035' },
      },
    }),
  );
  await page.goto('/tab1');
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByRole('menuitem', { name: 'Bitácora' }).click();
  await expect(page).toHaveURL(/\/bitacora$/);
  await expect(page.getByText('Nov 22, 2026')).toBeVisible();
  await expect(page.getByText('2 días')).toBeVisible();
  await expect(page.getByText('61 kms')).toBeVisible();
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByRole('menuitem', { name: 'Recorrido' }).click();
  await expect(page).toHaveURL(/\/recorrido$/);
  await expect(page.getByLabel('Fecha')).toBeVisible();
  await expect(page.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByRole('menuitem', { name: 'Mantenimiento' }).click();
  await expect(page).toHaveURL(/\/tab1$/);
});

test('saves a trip with the date selected in the calendar', async ({ page }) => {
  let saved: unknown;
  await page.route('https://bitacora-21-default-rtdb.firebaseio.com/registro.json', (route) => {
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'content-type',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    saved = route.request().postDataJSON();
    return route.fulfill({ headers, json: { name: '-key' } });
  });
  await page.goto('/recorrido');
  await page.getByLabel('Fecha').fill('2026-11-25');
  await expect(page.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  await page.getByLabel('km').fill('364199');
  await page.getByRole('button', { name: 'GUARDAR' }).click();
  await expect(page.getByText('Recorrido guardado.')).toBeVisible();
  expect(saved).toEqual({ fecha: '11/25/2026', km: '364199' });
});
