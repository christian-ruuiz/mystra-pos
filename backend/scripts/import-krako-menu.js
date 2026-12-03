#!/usr/bin/env node
'use strict';

/**
 * Safe, tenant-scoped Krako menu importer for RestroPro.
 * Dry-run by default. Use --apply to write categories and products.
 * Tax is deliberately explicit: pass --tax-id=<id> or --allow-no-tax.
 * Optional verified product images: --download-images
 */

const path = require('path');
const fs = require('fs/promises');

const STORE_NAME = 'Krako';

const CATEGORIES = [
  'Hamburgueses',
  'Croquetes',
  'Tapes',
  'Salses',
  'Begudes',
  'Extres',
  'Postres',
];

// Only URLs previously verified against Krako's public menu site are included.
const PRODUCTS = [
  { title: 'Krakomel', category: 'Hamburgueses', price: 15, description: 'Sobrassada, mel del Berguedà, formatge de cabra, cotnes de porc i 180gr de txuletón', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/del-mes.png' },
  { title: 'Smash Meat', category: 'Hamburgueses', price: 8, description: '120 g de disc smash de vedella, salsa burguer, cheddar i pa brioix', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/smashmeat1.webp' },
  { title: 'Krako Original', category: 'Hamburgueses', price: 8, description: 'Pollastre estil Kentucky, mostassamel oriental, cogombret', allergens: ['gluten', 'lactosa'] },
  { title: 'Krako Spice', category: 'Hamburgueses', price: 8, description: 'Pollastre estil Kentucky, salsa BBQ una mica picant, ceba dolça i enciam', allergens: ['gluten'], spicyLevel: 1, imageUrl: 'https://krako.cat/menu/krakopollo-spice.webp' },
  { title: 'Meat Cheesebacon', category: 'Hamburgueses', price: 9, description: '130 g de vedella, cheddar, bacó i pa brioix', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/meat-cheesebacon.png' },
  { title: 'Txuletón Bacon', category: 'Hamburgueses', price: 14, description: '180 g de txuletón, bacó i cheddar', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/txuleton-bacon.webp' },
  { title: 'Txuletón Tòfona', category: 'Hamburgueses', price: 15, description: '180 g de txuletón i salsa de tòfona', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/trufa.png' },
  { title: 'Pulled', category: 'Hamburgueses', price: 13, description: 'Pulled de vedella, salsa BBQ, cheddar, ceba dolça i patates cruixents', allergens: ['lactosa'], imageUrl: 'https://krako.cat/menu/mechada.webp' },
  { title: 'Chettos', category: 'Hamburgueses', price: 12, description: '120 g de disc smash, ceba dolça, melmelada de bacó, bacó, salsa Chettos i pa brioix', allergens: ['gluten', 'lactosa'], spicyLevel: 1, imageUrl: 'https://krako.cat/menu/cheetos.webp' },
  { title: 'La Ibèrica', category: 'Hamburgueses', price: 15, description: '180gr txuleton, Formatge camembert, Pernil casa Figuls, Virutes de pernil, Glaçejat', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/la-iberica.webp' },
  { title: 'Krakobrie', category: 'Hamburgueses', price: 17, description: '180 g de txuletón, medalló de foie, ceba dolça, ceba cruixent, maionesa sriracha, formatge brie, patates cruixents i pa brioix de patata', allergens: ['gluten', 'lactosa'], spicyLevel: 1, imageUrl: 'https://krako.cat/menu/krakobrie.png' },
  { title: 'Suprema Smash', category: 'Hamburgueses', price: 15, description: '180 g de txuletón smash, melmelada de bacó, bacó, cheddar fos i ceba cruixent', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/supreme-smash.webp' },
  { title: 'Doble smash Tòfona', category: 'Hamburgueses', price: 13, description: 'Dos discos smash, salsa de tòfona, cheddar i ceba dolça', allergens: ['gluten', 'lactosa'], imageUrl: 'https://krako.cat/menu/doble-smash-tofona1.webp' },

  { title: 'Croqueta de txuletón de buey', category: 'Croquetes', price: 3, description: 'Per unitat', allergens: ['gluten', 'lactosa'] },
  { title: 'Croqueta de Carabiner', category: 'Croquetes', price: 3, description: 'Per unitat', allergens: ['gluten', 'lactosa'] },
  { title: 'Croqueta de parmesà i tomàquet sec', category: 'Croquetes', price: 2, description: 'Per unitat', allergens: ['gluten', 'lactosa'] },
  { title: 'Croqueta de pernil ibèric', category: 'Croquetes', price: 2.5, description: 'Per unitat', allergens: ['gluten', 'lactosa'] },
  { title: 'Croqueta de ceps', category: 'Croquetes', price: 2.5, description: 'Per unitat', allergens: ['gluten', 'lactosa'] },

  { title: 'Patates trufades amb parmesà', category: 'Tapes', price: 5, allergens: ['lactosa'] },
  { title: 'Patates cheese bacon', category: 'Tapes', price: 4, allergens: ['lactosa'] },
  { title: 'Patates Krakopollo', category: 'Tapes', price: 4 },
  { title: 'Patates fregides', category: 'Tapes', price: 3, veggie: true },
  { title: 'Krakobraves', category: 'Tapes', price: 6, description: 'Patates amb la salsa brava de Krako' },
  { title: 'Aletes', category: 'Tapes', price: 4 },
  { title: 'Aletes BBQ Spice', category: 'Tapes', price: 5 },
  { title: 'Tires de pollastre Kentucky', category: 'Tapes', price: 5 },
  { title: 'Gyozas de papada ibèrica', category: 'Tapes', price: 7, description: '4 unitats' },
  { title: 'Gyozas de bou a la parrilla', category: 'Tapes', price: 7, description: '4 unitats' },

  { title: 'Trufa', category: 'Salses', price: 2 },
  { title: 'BBQ Spice', category: 'Salses', price: 1.5 },
  { title: 'Burguer', category: 'Salses', price: 1.5 },
  { title: 'Cheddar', category: 'Salses', price: 1.5, allergens: ['lactosa'] },
  { title: 'Mostassa i mel oriental', category: 'Salses', price: 2 },
  { title: 'Melmelada de bacó', category: 'Salses', price: 1.5 },

  { title: 'Llaunes', category: 'Begudes', price: 2 },
  { title: 'Cervesa', category: 'Begudes', price: 2 },
  { title: 'Canya', category: 'Begudes', price: 2.5 },
  { title: 'Aigua', category: 'Begudes', price: 1.2 },

  { title: 'Ceba', category: 'Extres', price: 1 },
  { title: 'Ou', category: 'Extres', price: 1 },
  { title: 'Bacó', category: 'Extres', price: 1 },
  { title: 'Cheddar', category: 'Extres', price: 1, allergens: ['lactosa'] },
  { title: 'Fes-ho menú', category: 'Extres', price: 3, description: 'Patates + beguda' },

  { title: 'Pastís de formatge', category: 'Postres', price: 5, allergens: ['lactosa'] },
  { title: 'Pastís de Lotus', category: 'Postres', price: 6, allergens: ['lactosa', 'gluten'] },
];

function buildDescription(product) {
  const parts = [];
  if (product.description) parts.push(product.description);
  if (product.allergens?.length) parts.push(`Al·lèrgens declarats: ${product.allergens.join(', ')}`);
  if (product.veggie) parts.push('Opció vegetariana');
  if (product.spicyLevel) parts.push('Picant suau');
  return parts.length ? parts.join(' · ') : null;
}

function argValue(name) {
  const prefix = `--${name}=`;
  const item = process.argv.find((arg) => arg.startsWith(prefix));
  return item ? item.slice(prefix.length) : null;
}

const APPLY = process.argv.includes('--apply');
const ALLOW_NO_TAX = process.argv.includes('--allow-no-tax');
const DOWNLOAD_IMAGES = process.argv.includes('--download-images');
const TAX_ID_ARG = argValue('tax-id');
const TENANT_ID_ARG = argValue('tenant-id');

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase('ca');
}

function printUsage() {
  console.log(`\nKrako menu importer\n\nDry-run (default):\n  node scripts/import-krako-menu.js\n\nApply after checking the preview:\n  node scripts/import-krako-menu.js --apply --tax-id=YOUR_TAX_ID\n  node scripts/import-krako-menu.js --apply --allow-no-tax\n\nOptional:\n  --download-images   Download only the verified menu photos into backend/public\n  --tenant-id=ID      Explicit tenant override (must still be the Krako store)\n`);
}

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  printUsage();
  process.exit(0);
}

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function resolveTenant(conn) {
  if (TENANT_ID_ARG) {
    const [rows] = await conn.query(
      `SELECT t.id AS tenant_id, t.name AS tenant_name, s.store_name
       FROM tenants t LEFT JOIN store_details s ON s.tenant_id = t.id
       WHERE t.id = ?`, [Number(TENANT_ID_ARG)]
    );
    if (rows.length !== 1) throw new Error('No existe el tenant indicado.');
    const row = rows[0];
    if (normalize(row.store_name) !== normalize(STORE_NAME) && normalize(row.tenant_name) !== normalize(STORE_NAME)) {
      throw new Error(`El tenant ${row.tenant_id} no corresponde a Krako (tienda: ${row.store_name || 'sin nombre'}).`);
    }
    return row;
  }

  const [rows] = await conn.query(
    `SELECT DISTINCT t.id AS tenant_id, t.name AS tenant_name, s.store_name
     FROM tenants t
     LEFT JOIN store_details s ON s.tenant_id = t.id
     WHERE LOWER(t.name) = LOWER(?) OR LOWER(s.store_name) = LOWER(?)`,
    [STORE_NAME, STORE_NAME]
  );

  const unique = [...new Map(rows.map((row) => [row.tenant_id, row])).values()];
  if (unique.length !== 1) {
    const detail = rows.map((row) => `tenant=${row.tenant_id}, tienda=${row.store_name || 'sin nombre'}, tenant_name=${row.tenant_name || 'sin nombre'}`).join('; ') || 'no hay coincidencias por nombre';
    throw new Error(`No se pudo identificar una única tienda llamada Krako. Resultado: ${detail}. Puedes indicar --tenant-id=ID si has comprobado el ID correcto.`);
  }
  return unique[0];
}

async function downloadAndAttachImage(conn, tenantId, menuItemId, url) {
  const parsed = new URL(url);
  const ext = path.extname(parsed.pathname).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) throw new Error(`Extensión de imagen no permitida: ${ext}`);

  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.startsWith('image/')) throw new Error(`El recurso no es una imagen (${contentType || 'sin content-type'})`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > 8 * 1024 * 1024) throw new Error('Tamaño de imagen vacío o superior a 8 MB');

  const publicDir = path.resolve(__dirname, '../public', String(tenantId));
  await fs.mkdir(publicDir, { recursive: true });
  const filename = `${menuItemId}${ext}`;
  await fs.writeFile(path.join(publicDir, filename), buffer);
  const imagePath = `/public/${tenantId}/${filename}`;
  await conn.query('UPDATE menu_items SET image = ? WHERE id = ? AND tenant_id = ?', [imagePath, menuItemId, tenantId]);
  return imagePath;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL. Configura el archivo backend/.env antes de conectar con la base de datos.');
  }
  const { getMySqlPromiseConnection } = require('../src/config/mysql.db');
  if (APPLY && !TAX_ID_ARG && !ALLOW_NO_TAX) {
    throw new Error('Antes de importar, indica --tax-id=ID o confirma explícitamente --allow-no-tax. No asigno un IVA por suposición.');
  }
  if (TAX_ID_ARG && (!/^\d+$/.test(TAX_ID_ARG) || Number(TAX_ID_ARG) <= 0)) {
    throw new Error('--tax-id debe ser un ID numérico positivo.');
  }

  const conn = await getMySqlPromiseConnection();
  try {
    const tenant = await resolveTenant(conn);
    const tenantId = Number(tenant.tenant_id);
    const taxId = TAX_ID_ARG ? Number(TAX_ID_ARG) : null;
    const [availableTaxes] = await conn.query(
      'SELECT id, title, rate, type FROM taxes WHERE tenant_id = ? ORDER BY id', [tenantId]
    );

    if (taxId) {
      const selectedTax = availableTaxes.find((tax) => Number(tax.id) === taxId);
      if (!selectedTax) throw new Error(`El impuesto ${taxId} no existe o no pertenece a Krako.`);
      console.log(`Impuesto seleccionado: #${selectedTax.id} ${selectedTax.title} (${selectedTax.rate}%, ${selectedTax.type})`);
    } else if (availableTaxes.length) {
      console.log('\nImpuestos configurados en Krako (elige el ID correcto para aplicar):');
      for (const tax of availableTaxes) console.log(`  #${tax.id} — ${tax.title} — ${tax.rate}% — ${tax.type}`);
    } else {
      console.log('\nKrako todavía no tiene impuestos configurados en RestroPro.');
    }

    const [existingCategories] = await conn.query('SELECT id, title FROM categories WHERE tenant_id = ?', [tenantId]);
    const categoryMap = new Map(existingCategories.map((row) => [normalize(row.title), Number(row.id)]));
    const missingCategories = CATEGORIES.filter((title) => !categoryMap.has(normalize(title)));

    const [existingProducts] = await conn.query(
      'SELECT id, title, price, category, image FROM menu_items WHERE tenant_id = ?', [tenantId]
    );

    const categoryIdsByTitle = new Map(existingCategories.map((row) => [Number(row.id), normalize(row.title)]));
    const toInsert = [];
    const alreadyPresent = [];
    const priceConflicts = [];

    for (const product of PRODUCTS) {
      const categoryId = categoryMap.get(normalize(product.category));
      const existing = existingProducts.find((row) =>
        normalize(row.title) === normalize(product.title) &&
        (categoryId ? Number(row.category) === categoryId : categoryIdsByTitle.get(Number(row.category)) === normalize(product.category))
      );
      if (existing) {
        if (Math.abs(Number(existing.price || 0) - product.price) > 0.001) {
          priceConflicts.push({ product, existing });
        } else {
          alreadyPresent.push({ product, existing });
        }
      } else {
        toInsert.push(product);
      }
    }

    console.log(`\n${APPLY ? 'IMPORTACIÓN' : 'SIMULACIÓN'} — ${tenant.store_name || tenant.tenant_name} (tenant ${tenantId})`);
    console.log(`Categorías: ${CATEGORIES.length} previstas; ${missingCategories.length} nuevas; ${CATEGORIES.length - missingCategories.length} reutilizadas.`);
    console.log(`Productos: ${PRODUCTS.length} en origen; ${toInsert.length} por crear; ${alreadyPresent.length} ya existentes; ${priceConflicts.length} conflicto(s) de precio.`);
    if (!taxId) console.log('IVA: sin asignar. Para aplicar debes usar --tax-id=ID o --allow-no-tax.');
    if (DOWNLOAD_IMAGES) console.log('Fotos: se descargarán solo las imágenes oficiales verificadas indicadas en el catálogo.');

    if (missingCategories.length) console.log(`Categorías nuevas: ${missingCategories.join(', ')}`);
    if (priceConflicts.length) {
      console.log('\nConflictos (no se actualizarán automáticamente):');
      for (const { product, existing } of priceConflicts) console.log(`- ${product.title}: BD ${Number(existing.price).toFixed(2)} € / carta ${product.price.toFixed(2)} €`);
    }
    if (!APPLY) {
      console.log('\nNo se han realizado cambios. Ejecuta con --apply después de revisar el resultado.');
      return;
    }
    if (priceConflicts.length) throw new Error('Hay conflictos de precio. Resuélvelos antes de aplicar la importación.');

    await conn.beginTransaction();
    try {
      for (const title of missingCategories) {
        const [result] = await conn.query(
          'INSERT INTO categories (title, tenant_id, is_enabled) VALUES (?, ?, 1)', [title, tenantId]
        );
        categoryMap.set(normalize(title), Number(result.insertId));
      }

      const inserted = [];
      for (const product of toInsert) {
        const categoryId = categoryMap.get(normalize(product.category));
        const [result] = await conn.query(
          `INSERT INTO menu_items
           (title, description, price, net_price, tax_id, image, category, tenant_id, is_enabled)
           VALUES (?, ?, ?, NULL, ?, NULL, ?, ?, 1)`,
          [product.title, buildDescription(product), product.price, taxId, categoryId, tenantId]
        );
        inserted.push({ product, id: Number(result.insertId) });
      }
      await conn.commit();

      console.log(`\nImportación completada: ${missingCategories.length} categorías y ${inserted.length} productos creados.`);
      if (DOWNLOAD_IMAGES) {
        let downloaded = 0;
        let failed = 0;
        const imageJobs = [
          ...inserted.map((entry) => entry),
          ...alreadyPresent.filter(({ existing, product }) => !existing.image && product.imageUrl).map(({ product, existing }) => ({ product, id: Number(existing.id) })),
        ].filter((entry) => entry.product.imageUrl);
        for (const entry of imageJobs) {
          try {
            const imagePath = await downloadAndAttachImage(conn, tenantId, entry.id, entry.product.imageUrl);
            downloaded += 1;
            console.log(`  Imagen añadida: ${entry.product.title} -> ${imagePath}`);
          } catch (error) {
            failed += 1;
            console.warn(`  Imagen omitida (${entry.product.title}): ${error.message}`);
          }
        }
        console.log(`Fotos: ${downloaded} descargadas; ${failed} omitidas.`);
      }
      console.log('Los productos existentes se han dejado intactos.');
    } catch (error) {
      await conn.rollback();
      throw error;
    }
  } finally {
    conn.release();
  }
}

main().catch((error) => {
  console.error(`\nERROR: ${error.message}`);
  process.exitCode = 1;
});
