#!/usr/bin/env node
// scripts/seed-storefront.mjs
// Incremental migration script that reads polleria-doraditos/src/data/api/*.json,
// uploads local/external images to Cloudinary via GAS /admin/upload-signature,
// and upserts each resource into the GAS backend.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  transformCategories,
  transformCombos,
  transformEnlaces,
  transformFlyers,
  transformGallery,
  transformLanding,
  transformProducts,
  transformPromotions,
  transformSettings,
  transformTheme,
} from './lib/storefront-transformers.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ADMIN_ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_SOURCE_DIR = '/Users/alejandro/Desktop/trabajo/polleria-doraditos/src/data/api';
const DEFAULT_PUBLIC_DIR = '/Users/alejandro/Desktop/trabajo/polleria-doraditos/public';
const DEFAULT_ENV_FILE = path.join(ADMIN_ROOT, 'api', '.gas-smoke.env');
const CACHE_FILE = path.join(SCRIPT_DIR, '.cloudinary-upload-cache.json');

const ALL_RESOURCES = [
  'settings',
  'categories',
  'products',
  'combos',
  'promotions',
  'gallery',
  'flyers',
  'theme',
  'landing',
  'enlaces',
];

const PUBLIC_VERIFY_MAP = {
  settings: '/public/settings',
  categories: '/public/menu',
  products: '/public/menu',
  combos: '/public/combos',
  promotions: '/public/promotions',
  gallery: '/public/gallery',
  flyers: '/public/flyers',
  theme: '/public/theme',
  landing: '/public/landing',
  enlaces: '/public/enlaces',
};

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

function parseArgs(argv) {
  const opts = {
    only: null,
    all: false,
    item: null,
    offset: 0,
    limit: Infinity,
    dryRun: false,
    skipImages: false,
    verify: false,
    deploy: false,
    sourceDir: DEFAULT_SOURCE_DIR,
    publicDir: DEFAULT_PUBLIC_DIR,
    envFile: DEFAULT_ENV_FILE,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--all') opts.all = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--skip-images') opts.skipImages = true;
    else if (arg === '--verify') opts.verify = true;
    else if (arg === '--deploy') opts.deploy = true;
    else if (arg === '--only' && argv[i + 1]) opts.only = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '--item' && argv[i + 1]) opts.item = argv[++i];
    else if (arg === '--offset' && argv[i + 1]) opts.offset = Math.max(0, Number(argv[++i]) || 0);
    else if (arg === '--limit' && argv[i + 1]) opts.limit = Math.max(1, Number(argv[++i]) || Infinity);
    else if (arg === '--source' && argv[i + 1]) opts.sourceDir = path.resolve(argv[++i]);
    else if (arg === '--public' && argv[i + 1]) opts.publicDir = path.resolve(argv[++i]);
    else if (arg === '--env' && argv[i + 1]) opts.envFile = path.resolve(argv[++i]);
    else throw new Error(`Argumento desconocido o incompleto: ${arg}`);
  }

  return opts;
}

function printHelp() {
  console.log(`Uso: node scripts/seed-storefront.mjs [opciones]

Opciones:
  --only <csv>     Recursos a subir (settings,categories,products,combos,promotions,gallery,flyers,theme,landing,enlaces)
  --all            Sube todos los recursos en orden de dependencias
  --item <id>      Filtra una colección a un solo registro por id
  --offset <n>     Salta los primeros n elementos de cada colección
  --limit <n>      Procesa como máximo n elementos de cada colección
  --dry-run        Simula la carga, valida archivos locales e imprime el plan sin escribir
  --skip-images    Omite la subida a Cloudinary (útil en pruebas con --dry-run)
  --verify         Consulta /public/<recurso> al terminar cada recurso
  --deploy         Dispara POST /admin/deploy ({ force: true }) al finalizar
  --source <dir>   Carpeta con los JSON v2 (default: ${DEFAULT_SOURCE_DIR})
  --public <dir>   Carpeta con los archivos estáticos (default: ${DEFAULT_PUBLIC_DIR})
  --env <file>     Archivo .env con GAS_URL, GAS_EMAIL, GAS_PASSWORD (default: ${DEFAULT_ENV_FILE})
`);
}

function loadEnvFile(envPath) {
  const vars = {};
  if (!existsSync(envPath)) return vars;
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    vars[k] = v;
  }
  return vars;
}

function loadJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function loadCache() {
  if (!existsSync(CACHE_FILE)) return {};
  try {
    return JSON.parse(readFileSync(CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveCache(cache) {
  mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2) + '\n', 'utf8');
}

async function gasRequest(gasUrl, { token = null, method = 'GET', path: apiPath, payload = {} }) {
  const res = await fetch(gasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ token, method, path: apiPath, payload }),
    redirect: 'follow',
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Respuesta no-JSON de GAS (${res.status}) en ${method} ${apiPath}: ${text.slice(0, 200)}`);
  }
  if (json && json.error) {
    const err = new Error(json.error.message || `Error ${json.error.status} en ${method} ${apiPath}`);
    err.status = json.error.status;
    err.details = json.error.errors;
    throw err;
  }
  return json;
}

async function authenticate(gasUrl, email, password, initialToken) {
  if (initialToken) {
    try {
      await gasRequest(gasUrl, { token: initialToken, method: 'POST', path: '/auth/me', payload: {} });
      return initialToken;
    } catch {
      console.log('· Token previo expirado o inválido; iniciando sesión...');
    }
  }
  if (!email || !password) {
    throw new Error('Faltan GAS_EMAIL y GAS_PASSWORD (en api/.gas-smoke.env o variables de entorno).');
  }
  const res = await gasRequest(gasUrl, {
    token: null,
    method: 'POST',
    path: '/auth/login',
    payload: { email, password },
  });
  if (!res?.token) throw new Error('Login exitoso pero sin token en la respuesta.');
  console.log(`✓ Sesión iniciada como ${res.user?.email || email}`);
  return res.token;
}

async function uploadToCloudinary(signature, bytes, filename, mimeType) {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: mimeType }), filename);
  form.append('api_key', String(signature.api_key));
  form.append('timestamp', String(signature.timestamp));
  form.append('signature', String(signature.signature));
  form.append('folder', String(signature.folder));
  form.append('allowed_formats', String(signature.allowed_formats));

  const res = await fetch(signature.upload_url, {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok || !data?.secure_url) {
    throw new Error(`Fallo subida a Cloudinary (${res.status}): ${JSON.stringify(data)}`);
  }
  return data.secure_url;
}

function createImageResolver({ gasUrl, token, publicDir, dryRun, skipImages, cache }) {
  const signaturesByResource = new Map();

  return async function resolveImage(rawValue, resource) {
    if (!rawValue || typeof rawValue !== 'string' || rawValue.trim() === '') return '';
    const trimmed = rawValue.trim();

    if (dryRun || skipImages) {
      if (trimmed.startsWith('/images/')) {
        const localFile = path.join(publicDir, trimmed);
        if (!existsSync(localFile)) {
          throw new Error(`Archivo local faltante para ${resource}: ${localFile}`);
        }
        console.log(`  [DRY-IMG] ${resource} <- ${trimmed}`);
      } else {
        console.log(`  [DRY-IMG] ${resource} <- ${trimmed}`);
      }
      return trimmed;
    }

    const cacheKey = `${trimmed}::${resource}`;
    if (cache[cacheKey]) {
      console.log(`  [CACHE]   ${resource}: ${trimmed} -> ${cache[cacheKey]}`);
      return cache[cacheKey];
    }

    // Request or reuse signature metadata to learn target cloud_name
    // Note: each upload gets a fresh signature because timestamp/rate limit apply cleanly.
    const sigRes = await gasRequest(gasUrl, {
      token,
      method: 'POST',
      path: '/admin/upload-signature',
      payload: { resource },
    });
    signaturesByResource.set(resource, sigRes.cloud_name);

    const expectedPrefix = `https://res.cloudinary.com/${sigRes.cloud_name}/`;
    if (trimmed.startsWith(expectedPrefix)) {
      console.log(`  [REUSE]   ${resource}: ${trimmed}`);
      cache[cacheKey] = trimmed;
      saveCache(cache);
      return trimmed;
    }

    let bytes;
    let filename;
    let mimeType;

    if (trimmed.startsWith('/images/')) {
      const localFile = path.join(publicDir, trimmed);
      if (!existsSync(localFile)) {
        throw new Error(`Archivo local faltante para ${resource}: ${localFile}`);
      }
      bytes = readFileSync(localFile);
      filename = path.basename(localFile);
      const ext = path.extname(localFile).toLowerCase();
      mimeType = MIME_BY_EXT[ext] || 'application/octet-stream';
    } else if (/^https?:\/\//i.test(trimmed)) {
      const resp = await fetch(trimmed);
      if (!resp.ok) {
        throw new Error(`No se pudo descargar imagen externa ${trimmed} (${resp.status})`);
      }
      bytes = Buffer.from(await resp.arrayBuffer());
      const contentType = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
      const ext = contentType.split('/')[1] || 'jpg';
      filename = `external-${Date.now()}.${ext}`;
      mimeType = contentType;
    } else {
      throw new Error(`Ruta de imagen no soportada en ${resource}: ${trimmed}`);
    }

    const secureUrl = await uploadToCloudinary(sigRes, bytes, filename, mimeType);
    console.log(`  [UPLOAD]  ${resource}: ${trimmed} -> ${secureUrl}`);
    cache[cacheKey] = secureUrl;
    saveCache(cache);
    return secureUrl;
  };
}

async function upsertSingleton(gasUrl, token, resource, payload, dryRun) {
  if (dryRun) {
    console.log(`[DRY-PUT] /admin/${resource} (${Object.keys(payload).length} claves)`);
    return;
  }
  await gasRequest(gasUrl, {
    token,
    method: 'PUT',
    path: `/admin/${resource}`,
    payload,
  });
  console.log(`[UPDATE]  /admin/${resource} OK`);
}

async function upsertCollectionItem(gasUrl, token, resource, item, dryRun) {
  const key = item.id;
  if (dryRun) {
    console.log(`[DRY-UPSERT] /admin/${resource}/${key}`);
    return;
  }
  let exists = false;
  try {
    await gasRequest(gasUrl, {
      token,
      method: 'GET',
      path: `/admin/${resource}/${encodeURIComponent(key)}`,
      payload: {},
    });
    exists = true;
  } catch (err) {
    if (err.status !== 404) throw err;
  }

  if (exists) {
    const updatePayload = { ...item };
    delete updatePayload.id;
    await gasRequest(gasUrl, {
      token,
      method: 'PUT',
      path: `/admin/${resource}/${encodeURIComponent(key)}`,
      payload: updatePayload,
    });
    console.log(`[UPDATE]  /admin/${resource}/${key}`);
  } else {
    await gasRequest(gasUrl, {
      token,
      method: 'POST',
      path: `/admin/${resource}`,
      payload: item,
    });
    console.log(`[CREATE]  /admin/${resource}/${key}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const targets = opts.all ? ALL_RESOURCES : opts.only;
  if (!targets || targets.length === 0) {
    printHelp();
    throw new Error('Especifica --all o --only <recurso1,recurso2,...>');
  }
  for (const t of targets) {
    if (!ALL_RESOURCES.includes(t)) {
      throw new Error(`Recurso desconocido: ${t}. Válidos: ${ALL_RESOURCES.join(', ')}`);
    }
  }

  const fileEnv = loadEnvFile(opts.envFile);
  const gasUrl = process.env.GAS_URL || fileEnv.GAS_URL || '';
  const gasEmail = process.env.GAS_EMAIL || fileEnv.GAS_EMAIL || '';
  const gasPassword = process.env.GAS_PASSWORD || fileEnv.GAS_PASSWORD || '';
  const initialToken = process.env.GAS_TOKEN || fileEnv.GAS_TOKEN || '';

  if (!opts.dryRun && (!gasUrl || gasUrl.includes('<DEPLOYMENT_ID>'))) {
    throw new Error('Falta GAS_URL válida (configúrala en api/.gas-smoke.env o env GAS_URL).');
  }

  const token = opts.dryRun ? null : await authenticate(gasUrl, gasEmail, gasPassword, initialToken);
  const cache = loadCache();
  const resolveImage = createImageResolver({
    gasUrl,
    token,
    publicDir: opts.publicDir,
    dryRun: opts.dryRun,
    skipImages: opts.skipImages,
    cache,
  });

  const readFixture = (name) => loadJson(path.join(opts.sourceDir, `${name}.json`));

  const sliceCollection = (items) => {
    let list = items;
    if (opts.item) list = list.filter((it) => it.id === opts.item);
    return list.slice(opts.offset, opts.offset + opts.limit);
  };

  for (const resource of targets) {
    console.log(`\n── Procesando: ${resource} ──────────────────────────`);
    if (resource === 'settings') {
      const payload = await transformSettings(readFixture('settings'), resolveImage);
      await upsertSingleton(gasUrl, token, 'settings', payload, opts.dryRun);
    } else if (resource === 'categories') {
      const items = sliceCollection(transformCategories(readFixture('menu')));
      for (const item of items) await upsertCollectionItem(gasUrl, token, 'categories', item, opts.dryRun);
    } else if (resource === 'products') {
      const items = sliceCollection(await transformProducts(readFixture('menu'), resolveImage));
      for (const item of items) await upsertCollectionItem(gasUrl, token, 'products', item, opts.dryRun);
    } else if (resource === 'combos') {
      const items = sliceCollection(await transformCombos(readFixture('combos'), resolveImage));
      for (const item of items) await upsertCollectionItem(gasUrl, token, 'combos', item, opts.dryRun);
    } else if (resource === 'promotions') {
      const items = sliceCollection(await transformPromotions(readFixture('promotions'), resolveImage));
      for (const item of items) await upsertCollectionItem(gasUrl, token, 'promotions', item, opts.dryRun);
    } else if (resource === 'gallery') {
      const items = sliceCollection(await transformGallery(readFixture('gallery'), resolveImage));
      for (const item of items) await upsertCollectionItem(gasUrl, token, 'gallery', item, opts.dryRun);
    } else if (resource === 'flyers') {
      const payload = await transformFlyers(readFixture('flyers'), resolveImage);
      await upsertSingleton(gasUrl, token, 'flyers', payload, opts.dryRun);
    } else if (resource === 'theme') {
      const payload = await transformTheme(readFixture('theme'), resolveImage);
      await upsertSingleton(gasUrl, token, 'theme', payload, opts.dryRun);
    } else if (resource === 'landing') {
      const payload = await transformLanding(readFixture('landing'), resolveImage);
      await upsertSingleton(gasUrl, token, 'landing', payload, opts.dryRun);
    } else if (resource === 'enlaces') {
      const payload = await transformEnlaces(readFixture('enlaces'), resolveImage);
      await upsertSingleton(gasUrl, token, 'enlaces', payload, opts.dryRun);
    }

    if (opts.verify && !opts.dryRun) {
      const pubPath = PUBLIC_VERIFY_MAP[resource];
      const pubRes = await gasRequest(gasUrl, { token: null, method: 'GET', path: pubPath, payload: {} });
      console.log(`[VERIFY]  GET ${pubPath} OK (${JSON.stringify(pubRes).length} bytes)`);
    }
  }

  if (opts.deploy && !opts.dryRun) {
    console.log('\n── Disparando deploy en Vercel ──────────────────────');
    const deployRes = await gasRequest(gasUrl, {
      token,
      method: 'POST',
      path: '/admin/deploy',
      payload: { force: true },
    });
    console.log(
      `[DEPLOY]  triggered=${deployRes.triggered} status=${deployRes.status} throttled=${deployRes.throttled} (${deployRes.reason})`,
    );
  }

  console.log('\n✓ Proceso completado.');
}

main().catch((err) => {
  console.error('✗ Error en seed-storefront:', err.message);
  if (err.details) console.error('  Detalles:', JSON.stringify(err.details, null, 2));
  process.exit(1);
});
