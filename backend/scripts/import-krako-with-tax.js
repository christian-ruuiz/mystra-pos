#!/usr/bin/env node
'use strict';

// One-command Krako import: creates/reuses the tenant's inclusive 10% VAT,
// then runs the existing safe importer. Requires backend/.env with DATABASE_URL.
const path = require('path');
const { spawnSync } = require('child_process');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const TENANT_ID = 387;
const TAX_TITLE = 'IVA 10% incluido';

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('No encuentro DATABASE_URL en el .env del backend.');
  }

  const { getMySqlPromiseConnection } = require('../src/config/mysql.db');
  const conn = await getMySqlPromiseConnection();
  let taxId;
  try {
    const [tenantRows] = await conn.query(
      `SELECT t.id, t.name, s.store_name
       FROM tenants t LEFT JOIN store_details s ON s.tenant_id = t.id
       WHERE t.id = ?`, [TENANT_ID]
    );
    if (tenantRows.length !== 1) throw new Error(`No existe el tenant ${TENANT_ID}.`);
    const tenant = tenantRows[0];
    const normalize = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    if (normalize(tenant.store_name) !== 'krako' && normalize(tenant.name) !== 'krako') {
      throw new Error(`El tenant ${TENANT_ID} no es Krako (tienda: ${tenant.store_name || 'sin nombre'}).`);
    }

    const [taxes] = await conn.query(
      'SELECT id, title, rate, type FROM taxes WHERE tenant_id = ? AND title = ? AND rate = 10 AND type = ?',
      [TENANT_ID, TAX_TITLE, 'inclusive']
    );
    if (taxes.length > 1) throw new Error('Hay varios impuestos IVA 10% incluido duplicados en Krako. No sigo para evitar asignar uno incorrecto.');
    if (taxes.length === 1) {
      taxId = Number(taxes[0].id);
      console.log(`IVA existente reutilizado: ${TAX_TITLE} (#${taxId}).`);
    } else {
      const [result] = await conn.query(
        'INSERT INTO taxes (title, rate, type, tenant_id) VALUES (?, ?, ?, ?)',
        [TAX_TITLE, 10, 'inclusive', TENANT_ID]
      );
      taxId = Number(result.insertId);
      console.log(`IVA creado: ${TAX_TITLE} (#${taxId}).`);
    }
  } finally {
    conn.release();
  }

  const importer = path.resolve(__dirname, 'import-krako-menu.js');
  const result = spawnSync(process.execPath, [
    importer,
    `--tenant-id=${TENANT_ID}`,
    `--tax-id=${taxId}`,
    '--apply',
    '--download-images',
  ], { stdio: 'inherit', cwd: path.resolve(__dirname, '..') });

  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`El importador terminó con código ${result.status}. El IVA queda creado/reutilizado; vuelve a ejecutar este mismo comando tras corregir el error.`);
  console.log('\nProceso finalizado. Comprueba el catálogo de Krako en RestroPro.');
}

main().catch((err) => {
  console.error(`\nERROR: ${err.message}`);
  process.exitCode = 1;
});
