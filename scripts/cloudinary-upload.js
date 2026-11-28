#!/usr/bin/env node
/**
 * Cloudinary Upload Script
 * ------------------------
 * Lädt eine oder mehrere Bilddateien zu Cloudinary hoch und gibt die URLs zurück.
 *
 * Verwendung:
 *   node scripts/cloudinary-upload.js <bildpfad> [<bildpfad2> ...] [--folder Homepage/News]
 *
 * Beispiele:
 *   node scripts/cloudinary-upload.js uploads/mein-bild.jpg
 *   node scripts/cloudinary-upload.js uploads/bild1.jpg uploads/bild2.jpg --folder Homepage/News
 *
 * Voraussetzung: .env-Datei mit CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
 */

import { v2 as cloudinary } from 'cloudinary';
import { readFileSync, existsSync } from 'fs';
import { resolve, basename, extname } from 'path';

// --- .env manuell laden (kein dotenv-Package nötig) ---
const envPath = new URL('../.env', import.meta.url).pathname;
if (!existsSync(envPath)) {
  console.error('❌ Keine .env-Datei gefunden. Bitte .env.example kopieren und ausfüllen.');
  console.error('   cp .env.example .env');
  process.exit(1);
}

const envContent = readFileSync(envPath, 'utf-8');
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eqIdx = trimmed.indexOf('=');
  if (eqIdx === -1) continue;
  const key = trimmed.slice(0, eqIdx).trim();
  const val = trimmed.slice(eqIdx + 1).trim();
  if (!process.env[key]) process.env[key] = val;
}

// --- Credentials prüfen ---
const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, CLOUDINARY_UPLOAD_FOLDER } = process.env;

if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  console.error('❌ Fehlende Cloudinary-Credentials in .env');
  console.error('   Benötigt: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET');
  process.exit(1);
}

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
  secure: true,
});

// --- Argumente parsen ---
const args = process.argv.slice(2);
const folderIdx = args.indexOf('--folder');
const folder = folderIdx !== -1 ? args[folderIdx + 1] : (CLOUDINARY_UPLOAD_FOLDER || 'Homepage');
const filePaths = args.filter((a, i) => a !== '--folder' && i !== folderIdx + 1);

if (filePaths.length === 0) {
  console.error('❌ Kein Bildpfad angegeben.');
  console.error('   Verwendung: node scripts/cloudinary-upload.js uploads/bild.jpg');
  process.exit(1);
}

// --- Upload ---
async function uploadFile(filePath) {
  const absPath = resolve(filePath);
  if (!existsSync(absPath)) {
    console.error(`❌ Datei nicht gefunden: ${absPath}`);
    return null;
  }

  const name = basename(filePath, extname(filePath));
  console.log(`⬆️  Lade hoch: ${filePath} → Cloudinary/${folder}/...`);

  try {
    const result = await cloudinary.uploader.upload(absPath, {
      folder,
      use_filename: true,
      unique_filename: true,
      overwrite: false,
      resource_type: 'image',
    });

    console.log(`✅ Erfolgreich hochgeladen!`);
    console.log(`   URL:        ${result.secure_url}`);
    console.log(`   Public ID:  ${result.public_id}`);
    console.log(`   Format:     ${result.format} | ${result.width}×${result.height}px`);
    return result.secure_url;
  } catch (err) {
    console.error(`❌ Fehler beim Upload von ${filePath}:`, err.message);
    return null;
  }
}

const results = [];
for (const filePath of filePaths) {
  const url = await uploadFile(filePath);
  if (url) results.push(url);
}

if (results.length > 0) {
  console.log('\n📋 Cloudinary-URLs (zum Einfügen in News-Posts):');
  for (const url of results) {
    console.log(`   ${url}`);
  }
}
