import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { env } from '../config/env.js';

const router = express.Router();

fs.mkdirSync(env.uploadDir, { recursive: true });

const ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
  'text/markdown',
  'application/json',
]);

const BLOCKED_EXTS = new Set(['.exe', '.bat', '.cmd', '.sh', '.dll', '.msi', '.ps1', '.vbs']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (BLOCKED_EXTS.has(ext)) {
      return cb(new Error(`Executable file type ${ext} is not permitted`));
    }
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
    cb(null, true);
  },
});

/**
 * Simulated AV / EICAR scan hook
 */
function scanFileForThreats(filePath) {
  const buf = fs.readFileSync(filePath);
  const sample = buf.subarray(0, 4096).toString('utf8');
  if (sample.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')) {
    return 'quarantined';
  }
  return 'clean';
}

router.post(
  '/',
  authenticate,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const scanStatus = scanFileForThreats(req.file.path);
    if (scanStatus === 'quarantined') {
      fs.unlinkSync(req.file.path);
      return res.status(422).json({ error: 'File failed security/virus scan and was rejected.' });
    }

    const inserted = await query(
      `INSERT INTO attachments (uploader_id, filename, original_name, mime_type, size_bytes, storage_path, scan_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        req.user.id,
        req.file.filename,
        req.file.originalname,
        req.file.mimetype,
        req.file.size,
        `/uploads/${req.file.filename}`,
        scanStatus,
      ]
    );

    res.status(201).json({
      attachment: inserted.rows[0],
      url: `/uploads/${req.file.filename}`,
    });
  })
);

export default router;
