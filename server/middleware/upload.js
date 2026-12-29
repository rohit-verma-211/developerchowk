import express from 'express';
import { randomUUID } from 'node:crypto';
import { query, one } from '../config/db.js';
import { fail } from '../utils/http.js';

export const MAX_UPLOAD = 3 * 1024 * 1024;

// Check the file's real signature, not the name or the type the browser claims.
function imageType(buf) {
  if (buf.length > 12) {
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
    if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) return 'png';
    if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  }
  return null;
}

/** Parses multipart/form-data with Node's built-in parser. Fields go to req.body, the file to req.file. */
export const multipart = [
  express.raw({ type: 'multipart/form-data', limit: MAX_UPLOAD + 100 * 1024 }),
  async (req, res, next) => {
    if (!Buffer.isBuffer(req.body)) fail(415, 'Send this request as multipart/form-data');
    let form;
    try {
      form = await new Response(req.body, { headers: { 'content-type': req.get('content-type') } }).formData();
    } catch {
      fail(400, 'Could not read the upload');
    }
    const body = {};
    for (const [key, value] of form) {
      if (typeof value === 'string') body[key] = value;
      else if (key === 'file' && value.size) {
        if (value.size > MAX_UPLOAD) fail(413, 'Image must be 3 MB or smaller');
        const buffer = Buffer.from(await value.arrayBuffer());
        const ext = imageType(buffer);
        if (!ext) fail(400, 'Only JPG, PNG or WEBP images are accepted');
        req.file = { buffer, ext };
      }
    }
    req.body = body;
    next();
  },
];

/** folder: 'public' (UPI QR) or 'private' (payment screenshots) */
export async function saveFile(file, folder) {
  const name = `${folder}/${randomUUID()}.${file.ext}`;
  await query('INSERT INTO files (name,data) VALUES ($1,$2)', [name, file.buffer]);
  return name;
}
export const removeFile = (name) => name && query('DELETE FROM files WHERE name=$1', [name]);
export async function sendFile(res, name) {
  const row = await one('SELECT data FROM files WHERE name=$1', [name]);
  if (!row) fail(404, 'Not found');
  res.type(name.split('.').pop()).send(row.data);
}
