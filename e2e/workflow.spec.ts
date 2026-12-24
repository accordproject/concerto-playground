import { test, expect, type Page } from '@playwright/test';

async function prependEditorComment(page: Page, text: string) {
  const editor = page.locator('.monaco-editor').first();
  await expect(editor).toBeVisible({ timeout: 10000 });
  await page.evaluate((suffix) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const editor = (window as any).monaco.editor.getEditors()[0];
    editor.getModel().setValue(`// ${suffix}\n${editor.getValue()}`);
  }, text);
}

async function readEditorCto(page: Page): Promise<string> {
  await expect(page.locator('.monaco-editor').first())
    .toBeVisible({ timeout: 10000 });

  return page.evaluate(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (window as any).monaco.editor.getEditors()[0].getValue();
  });
}

test.describe('CTO Panel Toggle', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Concerto Schema')).toBeVisible({ timeout: 15000 });
  });

  test('should hide CTO panel when toggle is clicked', async ({ page }) => {
    // Main toolbar toggle title starts with "Hide CTO panel" (graph toolbar uses
    // "Hide CTO text"); prefix match because the title also carries the shortcut hint.
    const toggleBtn = page.locator('button[title^="Hide CTO panel"]');
    await expect(toggleBtn).toBeVisible();

    await toggleBtn.click();

    await expect(page.getByText('Concerto Schema')).toBeHidden();
    await expect(page.locator('button[title^="Show CTO panel"]')).toBeVisible();
  });

  test('should re-show CTO panel after toggling twice', async ({ page }) => {
    await page.locator('button[title^="Hide CTO panel"]').click();
    await expect(page.getByText('Concerto Schema')).toBeHidden();

    await page.locator('button[title^="Show CTO panel"]').click();
    await expect(page.getByText('Concerto Schema')).toBeVisible();
  });
});

test.describe('View Mode Switching', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Use .first() — ReactFlow may render extra elements that also match "Graph"
    await expect(page.getByRole('button', { name: 'Graph' }).first()).toBeVisible({ timeout: 15000 });
  });

  test('should switch to Code view and show output tabs', async ({ page }) => {
    await page.getByRole('button', { name: 'Code' }).click();

    await expect(page.getByRole('button', { name: 'TypeScript' })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: 'JSON Schema' })).toBeVisible();
    await expect(page.locator('button[aria-haspopup="menu"]')).toBeVisible();
  });

  test('should switch to Form view', async ({ page }) => {
    await page.getByRole('button', { name: 'Form' }).click();

    // CTO editor is hidden in form view (App.tsx: showCto && viewMode !== "form")
    await expect(page.getByText('Concerto Schema')).toBeHidden({ timeout: 5000 });
  });

  test('should switch back to Graph view from Code view', async ({ page }) => {
    await page.getByRole('button', { name: 'Code' }).click();
    await expect(page.getByRole('button', { name: 'TypeScript' })).toBeVisible({ timeout: 5000 });

    await page.getByRole('button', { name: 'Graph' }).first().click();

    await expect(page.getByRole('button', { name: 'TypeScript' })).toBeHidden({ timeout: 5000 });
    await expect(page.getByText('Concerto Schema')).toBeVisible();
  });

  test('Graph button is visible in the toolbar', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Graph' }).first()).toBeVisible();
  });

  test('should show and navigate with the graph minimap', async ({ page }) => {
    const minimap = page.locator('.react-flow__minimap');
    await expect(minimap).toBeVisible();

    const viewport = page.locator('.react-flow__viewport');
    const beforeZoom = await viewport.getAttribute('style');
    await minimap.hover();
    await page.mouse.wheel(0, -120);
    await expect.poll(() => viewport.getAttribute('style')).not.toBe(beforeZoom);

    await page.getByRole('button', { name: 'Form' }).click();
    await expect(minimap).toBeHidden();

    await page.getByRole('button', { name: 'Graph' }).first().click();
    await expect(minimap).toBeVisible();
  });
});

test.describe('Loading Examples', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'NDA' })).toBeVisible({ timeout: 15000 });
  });

  test('should load Vehicles example', async ({ page }) => {
    await page.getByRole('button', { name: 'Vehicles' }).click();
    await expect(page.getByText('Concerto Schema')).toBeVisible();
  });

  test('should load Service Agreement example', async ({ page }) => {
    await page.getByRole('button', { name: 'Service Agreement' }).click();
    await expect(page.getByText('Concerto Schema')).toBeVisible();
  });

  test('should load NDA example after switching away', async ({ page }) => {
    await page.getByRole('button', { name: 'Vehicles' }).click();
    await page.getByRole('button', { name: 'NDA' }).click();
    await expect(page.getByText('Concerto Schema')).toBeVisible();
  });

  test('loading an example keeps a freshly added namespace', async ({ page }) => {
    await page.locator('button[title="Add namespace"]').click();
    const userNamespaceTab = page.locator('div[title^="org.example.new"]');
    await expect(userNamespaceTab).toBeVisible({ timeout: 5000 });

    await page.getByRole('button', { name: 'NDA' }).click();

    await expect(userNamespaceTab).toBeVisible();
  });

  test('re-clicking the same example keeps local edits', async ({ page }) => {
    await prependEditorComment(page, 'MYEDIT');
    await expect(page.locator('.view-lines').first()).toContainText('MYEDIT');

    await page.getByRole('button', { name: 'NDA' }).click();

    await expect(page.locator('.view-lines').first()).toContainText('MYEDIT');
  });

  test('edits survive a round trip through another example', async ({ page }) => {
    await prependEditorComment(page, 'MYEDIT');
    await expect(page.locator('.view-lines').first()).toContainText('MYEDIT');

    await page.getByRole('button', { name: 'Vehicles' }).click();
    await expect(page.locator('.view-lines').first()).toContainText('sample.vehicles', { timeout: 5000 });

    await page.getByRole('button', { name: 'NDA' }).click();
    await expect(page.locator('.view-lines').first()).toContainText('MYEDIT');
  });

  test('edits made in both examples are kept across switches', async ({ page }) => {
    // Edit NDA, switch to Vehicles, edit it too, then bounce back and forth:
    // each example must show its own edited version.
    await prependEditorComment(page, 'NDAEDIT');
    await expect(page.locator('.view-lines').first()).toContainText('NDAEDIT');

    await page.getByRole('button', { name: 'Vehicles' }).click();
    await expect(page.locator('.view-lines').first()).toContainText('sample.vehicles', { timeout: 5000 });
    await prependEditorComment(page, 'VEHEDIT');
    await expect(page.locator('.view-lines').first()).toContainText('VEHEDIT');

    await page.getByRole('button', { name: 'NDA' }).click();
    await expect(page.locator('.view-lines').first()).toContainText('NDAEDIT');

    await page.getByRole('button', { name: 'Vehicles' }).click();
    await expect(page.locator('.view-lines').first()).toContainText('VEHEDIT');
  });

  test('edited example stays open as a visible tab after switching away', async ({ page }) => {
    // No hidden state: work in progress must stay visible in the tab strip,
    // so share/export/codegen include it.
    await prependEditorComment(page, 'MYEDIT');
    await expect(page.locator('.view-lines').first()).toContainText('MYEDIT');

    await page.getByRole('button', { name: 'Vehicles' }).click();

    await expect(page.locator('div[title="org.accordproject.nda@1.0.0"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('div[title="sample.vehicles@1.0.0"]')).toBeVisible();
  });

  test('untouched example is swapped out instead of piling up as a tab', async ({ page }) => {
    await expect(page.locator('.monaco-editor').first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Vehicles' }).click();
    await expect(page.locator('.view-lines').first()).toContainText('sample.vehicles', { timeout: 5000 });

    // The pristine NDA model was replaced, so no tab strip appears
    await expect(page.locator('div[title="org.accordproject.nda@1.0.0"]')).toBeHidden();
  });

  test('closing an edited example tab resets it to pristine on next load', async ({ page }) => {
    await prependEditorComment(page, 'MYEDIT');
    await expect(page.locator('.view-lines').first()).toContainText('MYEDIT');

    // Switching away keeps the edited NDA open; closing its tab discards it
    await page.getByRole('button', { name: 'Vehicles' }).click();
    const ndaTab = page.locator('div[title="org.accordproject.nda@1.0.0"]');
    await expect(ndaTab).toBeVisible({ timeout: 5000 });
    await ndaTab.locator('span[title="Remove"]').click();
    await expect(ndaTab).toBeHidden();

    await page.getByRole('button', { name: 'NDA' }).click();

    await expect(page.locator('.view-lines').first()).toContainText('org.accordproject.nda');
    await expect(page.locator('.view-lines').first()).not.toContainText('MYEDIT');
  });

  test('user namespace stays open while switching between examples', async ({ page }) => {
    await page.locator('button[title="Add namespace"]').click();
    const userNamespaceTab = page.locator('div[title^="org.example.new"]');
    await expect(userNamespaceTab).toBeVisible({ timeout: 5000 });

    await page.getByRole('button', { name: 'Vehicles' }).click();
    await expect(userNamespaceTab).toBeVisible();

    await page.getByRole('button', { name: 'NDA' }).click();
    await expect(userNamespaceTab).toBeVisible();
  });

  test('example buttons persist across view mode switches', async ({ page }) => {
    await page.getByRole('button', { name: 'Code' }).click();
    await expect(page.getByRole('button', { name: 'Vehicles' })).toBeVisible({ timeout: 5000 });

    await page.getByRole('button', { name: 'Vehicles' }).click();
    await expect(page.getByRole('button', { name: 'TypeScript' })).toBeVisible();
  });
});

test.describe('Multi-Namespace Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Concerto Schema')).toBeVisible({ timeout: 15000 });
  });

  test('should add a new namespace', async ({ page }) => {
    // The single-namespace "Add namespace" button is titled "Add namespace"
    const addNsBtn = page.locator('button[title="Add namespace"]');
    await expect(addNsBtn).toBeVisible();
    await addNsBtn.click();

    // After adding, the tab strip appears with its own "Add namespace" button
    await expect(page.locator('button[title="Add namespace"]')).toBeVisible({ timeout: 5000 });
    // The Concerto Schema panel remains visible
    await expect(page.getByText('Concerto Schema')).toBeVisible();
  });
});


test.describe('Graph identifier validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Concerto Schema'))
      .toBeVisible({ timeout: 15000 });
  });

  test('rejects invalid declaration names without modifying CTO', async ({ page }) => {
    const originalCto = await readEditorCto(page);

    await page.getByText('+ Add', { exact: true }).click();

    await page.getByPlaceholder('Name (e.g. MyContract)')
      .fill('My Contract');

    await page.getByRole('button', {
      name: 'Add',
      exact: true,
    }).click();

    await expect(page.getByRole('alert').filter({
      hasText: /spaces/i,
    })).toBeVisible();

    expect(await readEditorCto(page)).toBe(originalCto);
  });

  test('rejects invalid property names without modifying CTO', async ({ page }) => {
    const originalCto = await readEditorCto(page);

    const partyNode = page.getByTestId('rf__node-Party');

    await partyNode.getByRole('button', {
      name: '+ Add Property',
      exact: true,
  }).click();

    await page.getByPlaceholder('Property name')
      .fill('my prop');

    await page.getByRole('button', {
      name: 'Add',
      exact: true,
    }).click();

    await expect(page.getByRole('alert').filter({
      hasText: /spaces/i,
    })).toBeVisible();

    expect(await readEditorCto(page)).toBe(originalCto);
  });
});
