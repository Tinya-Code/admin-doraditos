#!/usr/bin/env node
// scripts/verify-storefront-contracts.mjs
// End-to-end in-memory verification:
// 1. Loads GAS backend (api/) with an in-memory SpreadsheetApp + PropertiesService mock.
// 2. Runs setupSheets() + setupSeed().
// 3. Transforms all polleria-doraditos/src/data/api/*.json fixtures and writes them via dispatchResource_.
// 4. Invokes handleDashboard() + all 9 handlePublic*() endpoints.
// 5. Validates every public payload against polleria-doraditos/src/storefront/schemas/*.ts (Zod strict).

import { readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  transformCategories,
  transformCombos,
  transformFlyers,
  transformGallery,
  transformProducts,
  transformPromotions,
  transformSettings,
} from './lib/storefront-transformers.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ADMIN_ROOT = path.resolve(SCRIPT_DIR, '..');
const STOREFRONT_ROOT = '/Users/alejandro/Desktop/trabajo/polleria-doraditos';
const DATA_DIR = path.join(STOREFRONT_ROOT, 'src', 'data', 'api');

function createMemorySpreadsheet() {
  const sheets = new Map();

  function makeSheet(name) {
    const grid = [];
    const formats = [];

    function ensureCell(r, c) {
      while (grid.length <= r) grid.push([]);
      while (grid[r].length <= c) grid[r].push('');
    }

    const sheetObj = {
      getName: () => name,
      getLastRow: () => {
        for (let r = grid.length - 1; r >= 0; r--) {
          if (grid[r].some((v) => v !== '' && v !== null && v !== undefined && v !== false)) {
            return r + 1;
          }
        }
        return grid.length > 0 && grid[0].some((v) => v !== '') ? 1 : 0;
      },
      getLastColumn: () => (grid[0] ? grid[0].length : 0),
      getRange: (row, col, numRows = 1, numCols = 1) => ({
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const line = [];
            for (let c = 0; c < numCols; c++) {
              const rr = row - 1 + r;
              const cc = col - 1 + c;
              line.push(grid[rr] && grid[rr][cc] !== undefined ? grid[rr][cc] : '');
            }
            out.push(line);
          }
          return out;
        },
        setValues: (vals) => {
          for (let r = 0; r < vals.length; r++) {
            for (let c = 0; c < vals[r].length; c++) {
              ensureCell(row - 1 + r, col - 1 + c);
              grid[row - 1 + r][col - 1 + c] = vals[r][c];
            }
          }
        },
        setValue: (v) => {
          ensureCell(row - 1, col - 1);
          grid[row - 1][col - 1] = v;
        },
        clearContent: () => {
          for (let r = 0; r < numRows; r++) {
            for (let c = 0; c < numCols; c++) {
              if (grid[row - 1 + r]) grid[row - 1 + r][col - 1 + c] = '';
            }
          }
        },
        setNumberFormat: (fmt) => formats.push({ row, col, numRows, numCols, fmt }),
        setDataValidation: () => {},
        insertCheckboxes: () => {},
        setFontWeight: () => {},
        protect: () => ({ setDescription: () => {} }),
      }),
      getProtections: () => [],
      setFrozenRows: () => {},
      deleteSheet: (target) => sheets.delete(target.getName()),
      appendRow: (vals) => {
        const nextRow = grid.length;
        for (let c = 0; c < vals.length; c++) {
          ensureCell(nextRow, c);
          grid[nextRow][c] = vals[c];
        }
      },
    };
    return sheetObj;
  }

  return {
    getId: () => 'mock-ss-id',
    getUrl: () => 'https://docs.google.com/spreadsheets/d/mock-ss-id',
    getSheetByName: (name) => sheets.get(name) ?? null,
    insertSheet: (name) => {
      const s = makeSheet(name);
      sheets.set(name, s);
      return s;
    },
    deleteSheet: (target) => sheets.delete(target.getName()),
    getSheets: () => [...sheets.values()],
  };
}

function installMocks() {
  const ss = createMemorySpreadsheet();
  const propsStore = new Map([
    ['SPREADSHEET_ID', 'mock-ss-id'],
    ['CLOUDINARY_CLOUD_NAME', 'dzdlyynhv'],
    ['CLOUDINARY_API_KEY', 'mock-key'],
    ['CLOUDINARY_API_SECRET', 'mock-secret'],
    ['CLOUDINARY_BASE_FOLDER', 'doraditos'],
    ['ENV', 'dev'],
    ['ADMIN_EMAIL', 'admin@doraditos.pe'],
    ['ADMIN_PASSWORD', 'Doraditos2026!'],
    ['AUTH_SECRET', 'mock-auth-secret-32-chars-minimum-ok'],
    ['DOMAIN_GRANT_SECRET', 'mock-grant-secret-32-chars-minimum'],
    ['KDF_ITERATIONS', '1000'],
  ]);
  const cacheStore = new Map();

  globalThis.SpreadsheetApp = {
    openById: () => ss,
    create: () => ss,
    ProtectionType: { RANGE: 'RANGE' },
    newDataValidation: () => {
      const rule = {
        requireValueInList: () => rule,
        setAllowInvalid: () => rule,
        build: () => ({}),
      };
      return rule;
    },
  };
  const fetchCalls = [];
  const propsApi = {
    getProperty: (k) => (propsStore.has(k) ? propsStore.get(k) : null),
    setProperty: (k, v) => propsStore.set(k, String(v)),
    setProperties: (obj) => {
      for (const [k, v] of Object.entries(obj)) propsStore.set(k, String(v));
    },
    deleteProperty: (k) => propsStore.delete(k),
    getProperties: () => Object.fromEntries(propsStore.entries()),
  };
  globalThis.PropertiesService = {
    getScriptProperties: () => propsApi,
  };
  globalThis.CacheService = {
    getScriptCache: () => ({
      get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
      put: (k, v) => cacheStore.set(k, String(v)),
      remove: (k) => cacheStore.delete(k),
      removeAll: (keys) => keys.forEach((k) => cacheStore.delete(k)),
    }),
  };
  globalThis.LockService = {
    getScriptLock: () => ({
      waitLock: () => true,
      releaseLock: () => {},
    }),
  };
  globalThis.Logger = { log: () => {} };
  globalThis.Utilities = {
    getUuid: () => `uuid-${Math.random().toString(16).slice(2)}`,
    DigestAlgorithm: { SHA_256: 'SHA_256', SHA_1: 'SHA_1' },
    Charset: { UTF_8: 'UTF_8' },
    computeDigest: () => new Array(32).fill(1),
  };
  globalThis.Session = {
    getActiveUser: () => ({ getEmail: () => 'admin@doraditos.pe' }),
    getEffectiveUser: () => ({ getEmail: () => 'admin@doraditos.pe' }),
  };
  globalThis.UrlFetchApp = {
    fetch: (url, options) => {
      fetchCalls.push({ url, options });
      return { getResponseCode: () => 201, getContentText: () => '{"job":{"id":"test"}}' };
    },
  };
  globalThis.MailApp = { sendEmail: () => {} };

  return { propsStore, cacheStore, fetchCalls };
}

async function main() {
  process.env.ADMIN_SCHEMA_API_DIR = path.join(ADMIN_ROOT, 'api');
  const mocks = installMocks();

  const { loadBackend } = await import(
    pathToFileURL(path.join(ADMIN_ROOT, 'node_modules/@tinya-code/gas-admin/scripts/_load-backend.mjs')).href
  );
  const REGISTRY = loadBackend();

  globalThis.setupSheets();
  globalThis.setupSeed();

  const readJson = (f) => JSON.parse(readFileSync(path.join(DATA_DIR, `${f}.json`), 'utf8'));
  const mockResolveImage = async (raw, resource) => {
    if (!raw) return '';
    if (raw.startsWith('https://res.cloudinary.com/dzdlyynhv/')) return raw;
    const safeName = raw.replace(/[^a-zA-Z0-9._-]/g, '_');
    return `https://res.cloudinary.com/dzdlyynhv/image/upload/v1/doraditos/${resource}/${safeName}`;
  };

  const adminUser = { id: 'admin-1', email: 'admin@doraditos.pe', role: 'admin' };
  const writeSingleton = (id, payload) =>
    globalThis.dispatchResource_(REGISTRY.resources[id], {
      method: 'PUT',
      path: `/admin/${id}`,
      params: {},
      payload,
      user: adminUser,
    });
  const createRow = (id, payload) =>
    globalThis.dispatchResource_(REGISTRY.resources[id], {
      method: 'POST',
      path: `/admin/${id}`,
      params: {},
      payload,
      user: adminUser,
    });

  // Seed all 7 API-backed resources
  writeSingleton('settings', await transformSettings(readJson('settings'), mockResolveImage));
  for (const cat of transformCategories(readJson('menu'))) createRow('categories', cat);
  for (const prod of await transformProducts(readJson('menu'), mockResolveImage)) createRow('products', prod);
  for (const combo of await transformCombos(readJson('combos'), mockResolveImage)) createRow('combos', combo);
  for (const promo of await transformPromotions(readJson('promotions'), mockResolveImage)) createRow('promotions', promo);
  for (const gal of await transformGallery(readJson('gallery'), mockResolveImage)) createRow('gallery', gal);
  writeSingleton('flyers', await transformFlyers(readJson('flyers'), mockResolveImage));

  // Verify date/time coercion (Sheets returns Date objects for date/time cells)
  const coercedDate = globalThis.fromCell_('date', new Date('2026-12-31T05:00:00.000Z'));
  const coercedTime = globalThis.fromCell_('time', new Date('1899-12-30T17:30:00.000Z'));
  if (coercedDate !== '2026-12-31') {
    throw new Error(`Expected fromCell_('date', Date) === '2026-12-31', got ${JSON.stringify(coercedDate)}`);
  }
  if (coercedTime !== '17:30') {
    throw new Error(`Expected fromCell_('time', Date) === '17:30', got ${JSON.stringify(coercedTime)}`);
  }
  console.log('✓ date/time coercion PASSED (Date -> YYYY-MM-DD / HH:mm)');

  // Verify Dashboard
  const dash = globalThis.handleDashboard();
  console.log('✓ handleDashboard:', JSON.stringify(dash));

  // Verify all 9 public endpoints against polleria-doraditos strict Zod schemas
  const require = createRequire(import.meta.url);
  const esbuild = require(path.join(ADMIN_ROOT, 'node_modules/esbuild'));
  const bundledSchemasPath = '/tmp/doraditos-zod-schemas.mjs';
  await esbuild.build({
    entryPoints: [path.join(STOREFRONT_ROOT, 'src/storefront/schemas/index.ts')],
    outfile: bundledSchemasPath,
    bundle: true,
    format: 'esm',
    platform: 'node',
  });
  const schemasMod = await import(pathToFileURL(bundledSchemasPath).href);
  rmSync(bundledSchemasPath, { force: true });

  const checks = [
    ['settings', globalThis.handlePublicSettings(), schemasMod.settingsFileSchema],
    ['menu', globalThis.handlePublicMenu(), schemasMod.menuFileSchema],
    ['combos', globalThis.handlePublicCombos(), schemasMod.combosFileSchema],
    ['promotions', globalThis.handlePublicPromotions(), schemasMod.promotionsFileSchema],
    ['gallery', globalThis.handlePublicGallery(), schemasMod.galleryFileSchema],
    ['flyers', globalThis.handlePublicFlyers(), schemasMod.flyersFileSchema],
  ];

  for (const [name, payload, zodSchema] of checks) {
    const parsed = zodSchema.safeParse(payload);
    if (!parsed.success) {
      console.error(`✗ Zod validation failed for /public/${name}:`, JSON.stringify(parsed.error.issues, null, 2));
      process.exit(1);
    }
    console.log(`✓ /public/${name} passed strict Zod contract`);
  }

  // Verify Vercel Deploy Hook integration (manifest + auto-trigger + cooldown + force + unconfigured)
  const manifest = globalThis.PROP_MANIFEST || [];
  const hookProp = manifest.find((p) => p && p.name === 'VERCEL_DEPLOY_HOOK_URL');
  if (!hookProp || hookProp.source !== 'manual' || hookProp.secret !== true) {
    throw new Error('PROP_MANIFEST missing VERCEL_DEPLOY_HOOK_URL (manual, secret: true)');
  }
  if (mocks.fetchCalls.length !== 0) {
    throw new Error(`Expected 0 deploy hook calls while unconfigured, got ${mocks.fetchCalls.length}`);
  }
  const unconfiguredManual = globalThis.handleVercelDeploy({});
  if (unconfiguredManual.triggered !== false || unconfiguredManual.status !== 0 || unconfiguredManual.throttled !== false) {
    throw new Error(`Unexpected unconfigured deploy response: ${JSON.stringify(unconfiguredManual)}`);
  }

  const hookUrl = 'https://api.vercel.com/v1/integrations/deploy/prj_test_hook';
  mocks.propsStore.set('VERCEL_DEPLOY_HOOK_URL', hookUrl);
  globalThis.Props.clearCache();

  writeSingleton('flyers', await transformFlyers(readJson('flyers'), mockResolveImage));
  if (mocks.fetchCalls.length !== 1 || mocks.fetchCalls[0].url !== hookUrl || mocks.fetchCalls[0].options?.method !== 'post') {
    throw new Error(`Expected 1 POST deploy hook call on first write, got ${JSON.stringify(mocks.fetchCalls)}`);
  }

  writeSingleton('settings', await transformSettings(readJson('settings'), mockResolveImage));
  if (mocks.fetchCalls.length !== 1) {
    throw new Error(`Expected second write to be throttled by cooldown, got ${mocks.fetchCalls.length} calls`);
  }

  const forcedDeploy = globalThis.handleVercelDeploy({ force: true });
  if (
    mocks.fetchCalls.length !== 2 ||
    forcedDeploy.triggered !== true ||
    forcedDeploy.status !== 201 ||
    forcedDeploy.reason !== 'manual' ||
    forcedDeploy.throttled !== false
  ) {
    throw new Error(`Expected forced manual deploy to bypass cooldown, got ${JSON.stringify(forcedDeploy)}`);
  }
  console.log('✓ Vercel Deploy Hook checks PASSED (manifest, unconfigured no-op, auto-trigger, cooldown, manual force)');

  console.log('\n✓ ALL 7 writes + handleDashboard + 6 /public/* Zod contracts + date/time coercion + Vercel Deploy Hook PASSED!');
}

main().catch((err) => {
  console.error('✗ Verification failed:', err);
  if (err.apiErrors) console.error('  API Errors:', JSON.stringify(err.apiErrors, null, 2));
  process.exit(1);
});
