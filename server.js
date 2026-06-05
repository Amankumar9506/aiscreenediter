import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { processImageOCR } from './services/ocr.service.js';
import { inpaintImage } from './services/inpaint.service.js';
import { db } from './services/db.service.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS and parsing middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Ensure upload directory exists
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Serve uploaded files statically
app.use('/uploads', express.static(UPLOADS_DIR));

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `screenshot-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp/;
    const mimeType = allowedTypes.test(file.mimetype);
    const extName = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    if (mimeType && extName) {
      return cb(null, true);
    }
    cb(new Error('Only images (PNG, JPG, JPEG, WEBP) are allowed.'));
  }
});

// Helper to construct full URL for uploaded files
function getFileUrl(req, filename) {
  const host = req.get('host');
  const protocol = req.protocol;
  return `${protocol}://${host}/uploads/${filename}`;
}

// ----------------------------------------------------
// OCR / Processing Routes
// ----------------------------------------------------

// OCR Text Block Detection Endpoint
app.post('/api/ocr', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    const start = Date.now();
    const imagePath = req.file.path;
    const imageBuffer = fs.readFileSync(imagePath);

    // Default to eng+hin OCR, allow overriding
    const lang = req.body.lang || 'eng+hin';

    const ocrResult = await processImageOCR(imageBuffer, lang);
    const executionTime = Date.now() - start;

    // Log this OCR request for admin statistics
    let totalChars = 0;
    ocrResult.blocks.forEach(b => totalChars += b.text.length);

    await db.ocr_logs.create({
      user_id: req.body.userId || 'guest-user',
      file_size_kb: Math.round(req.file.size / 1024),
      detected_language: lang,
      char_count: totalChars,
      execution_time_ms: executionTime
    });

    // Update usage counters on user profile
    const profile = await db.profiles.get(req.body.userId || 'guest-user');
    if (profile) {
      await db.profiles.update(profile.id, { usage_count: (profile.usage_count || 0) + 1 });
    }

    res.json({
      imageUrl: getFileUrl(req, req.file.filename),
      ...ocrResult,
      executionTimeMs: executionTime
    });
  } catch (error) {
    console.error('OCR route error:', error);
    res.status(500).json({ error: 'Failed to process OCR. Ensure image contains readable text.' });
  }
});

// AI Background Inpainting Endpoint
app.post('/api/inpaint', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    if (!req.body.boxes) {
      return res.status(400).json({ error: 'No boxes specified for inpainting.' });
    }

    const boxes = JSON.parse(req.body.boxes);
    const imagePath = req.file.path;
    const imageBuffer = fs.readFileSync(imagePath);

    const inpaintedBuffer = await inpaintImage(imageBuffer, boxes);
    
    // Save processed image
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const inpaintedFilename = `inpainted-${uniqueSuffix}.png`;
    const inpaintedPath = path.join(UPLOADS_DIR, inpaintedFilename);
    
    fs.writeFileSync(inpaintedPath, inpaintedBuffer);

    res.json({
      imageUrl: getFileUrl(req, inpaintedFilename)
    });
  } catch (error) {
    console.error('Inpaint route error:', error);
    res.status(500).json({ error: 'Failed to perform background inpainting.' });
  }
});

// ----------------------------------------------------
// Project CRUD Routes
// ----------------------------------------------------

app.get('/api/projects', async (req, res) => {
  try {
    const userId = req.query.userId || 'guest-user';
    const projects = await db.projects.list(userId);
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: 'Failed to list projects.' });
  }
});

app.post('/api/projects', async (req, res) => {
  try {
    const project = await db.projects.create(req.body);
    res.status(201).json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create project.' });
  }
});

app.put('/api/projects/:id', async (req, res) => {
  try {
    const updated = await db.projects.update(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update project.' });
  }
});

app.delete('/api/projects/:id', async (req, res) => {
  try {
    await db.projects.delete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete project.' });
  }
});

// ----------------------------------------------------
// Profile Routes
// ----------------------------------------------------

app.get('/api/profiles/:id', async (req, res) => {
  try {
    const profile = await db.profiles.get(req.params.id);
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found.' });
    }
    res.json(profile);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve profile.' });
  }
});

app.put('/api/profiles/:id', async (req, res) => {
  try {
    const updated = await db.profiles.update(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Profile not found.' });
    }
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ----------------------------------------------------
// Feedback Routes
// ----------------------------------------------------

app.post('/api/feedback', async (req, res) => {
  try {
    const feedback = await db.feedback.create(req.body);
    res.status(201).json(feedback);
  } catch (error) {
    res.status(500).json({ error: 'Failed to submit feedback.' });
  }
});

// ----------------------------------------------------
// Ads Routes (Public/Admin)
// ----------------------------------------------------

app.get('/api/ads', async (req, res) => {
  try {
    const ads = await db.advertisements.list();
    res.json(ads);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch ads.' });
  }
});

app.post('/api/ads/:id/impression', async (req, res) => {
  try {
    await db.advertisements.recordImpression(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to record impression.' });
  }
});

app.post('/api/ads/:id/click', async (req, res) => {
  try {
    await db.advertisements.recordClick(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to record click.' });
  }
});

// ----------------------------------------------------
// Admin Specific Routes
// ----------------------------------------------------

app.get('/api/admin/stats', async (req, res) => {
  try {
    const logs = await db.ocr_logs.list();
    const profiles = await db.profiles.list();
    const projects = await db.projects.list();
    const ads = await db.advertisements.list();

    const totalOCRCalls = logs.length;
    const totalImageEdits = projects.length;
    const premiumUsers = profiles.filter(p => p.billing_tier === 'premium').length;
    const freeUsers = profiles.filter(p => p.billing_tier === 'free').length;

    // Calculate total character counts and average execution times
    let totalChars = 0;
    let totalExecTime = 0;
    logs.forEach(l => {
      totalChars += l.char_count || 0;
      totalExecTime += l.execution_time_ms || 0;
    });

    const averageOcrTimeMs = totalOCRCalls > 0 ? Math.round(totalExecTime / totalOCRCalls) : 0;

    res.json({
      ocrCount: totalOCRCalls,
      totalImageEdits,
      premiumUsers,
      freeUsers,
      averageOcrTimeMs,
      totalCharactersProcessed: totalChars,
      recentLogs: logs.slice(-10).reverse(), // Last 10 logs
      userList: profiles
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to compile admin statistics.' });
  }
});

app.get('/api/admin/feedback', async (req, res) => {
  try {
    const feedbacks = await db.feedback.list();
    res.json(feedbacks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch feedback list.' });
  }
});

app.put('/api/admin/feedback/:id', async (req, res) => {
  try {
    const updated = await db.feedback.update(req.params.id, req.body);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update feedback.' });
  }
});

app.post('/api/admin/ads', async (req, res) => {
  try {
    const ad = await db.advertisements.create(req.body);
    res.status(201).json(ad);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create ad.' });
  }
});

app.put('/api/admin/ads/:id', async (req, res) => {
  try {
    const updated = await db.advertisements.update(req.params.id, req.body);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update ad.' });
  }
});

app.delete('/api/admin/ads/:id', async (req, res) => {
  try {
    await db.advertisements.delete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete ad.' });
  }
});

// ----------------------------------------------------
// Health Check & Entry
// ----------------------------------------------------

app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
});
