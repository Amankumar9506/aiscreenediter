import fs from 'fs';
import path from 'path';

// Local storage paths
const DATA_DIR = path.resolve('./data');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const FEEDBACK_FILE = path.join(DATA_DIR, 'feedback.json');
const ADS_FILE = path.join(DATA_DIR, 'advertisements.json');
const OCR_LOGS_FILE = path.join(DATA_DIR, 'ocr_logs.json');

// Ensure database directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Helper to load JSON files
function loadJSON(filePath, defaultValue = []) {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2));
      return defaultValue;
    }
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error loading file ${filePath}:`, error);
    return defaultValue;
  }
}

// Helper to save JSON files
function saveJSON(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error(`Error saving file ${filePath}:`, error);
  }
}

// Initialize tables with mock/starter data if empty
const starterAds = [
  {
    id: "ad-1",
    title: "Upgrade to Premium Screenshot Editor Pro",
    image_url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=60",
    link: "/pricing",
    display_location: "editor_sidebar",
    active: true,
    impressions: 42,
    clicks: 3,
    created_at: new Date().toISOString()
  },
  {
    id: "ad-2",
    title: "Get 50% Off Annual Plan Today!",
    image_url: "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=800&auto=format&fit=crop&q=60",
    link: "/pricing",
    display_location: "dashboard",
    active: true,
    impressions: 98,
    clicks: 12,
    created_at: new Date().toISOString()
  }
];

const starterProfiles = [
  {
    id: "guest-user",
    full_name: "Guest User",
    avatar_url: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=60",
    role: "user",
    billing_tier: "free",
    usage_count: 5,
    ocr_limit: 50,
    inpainting_limit: 50,
    created_at: new Date().toISOString()
  },
  {
    id: "admin-user",
    full_name: "System Admin",
    avatar_url: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=120&auto=format&fit=crop&q=60",
    role: "admin",
    billing_tier: "premium",
    usage_count: 12,
    ocr_limit: 9999,
    inpainting_limit: 9999,
    created_at: new Date().toISOString()
  }
];

loadJSON(PROFILES_FILE, starterProfiles);
loadJSON(PROJECTS_FILE, []);
loadJSON(FEEDBACK_FILE, [
  {
    id: "feedback-1",
    user_id: "guest-user",
    name: "Aman L.",
    email: "amanl@example.com",
    rating: 5,
    message: "This text editor works instantly. Background fill matches perfectly!",
    status: "pending",
    created_at: new Date().toISOString()
  }
]);
loadJSON(ADS_FILE, starterAds);
loadJSON(OCR_LOGS_FILE, [
  {
    id: "log-1",
    user_id: "guest-user",
    file_size_kb: 120,
    detected_language: "eng",
    char_count: 45,
    execution_time_ms: 1200,
    created_at: new Date().toISOString()
  }
]);

// DB Wrapper Object
export const db = {
  // Profiles
  profiles: {
    async get(id) {
      const list = loadJSON(PROFILES_FILE, starterProfiles);
      return list.find(u => u.id === id) || null;
    },
    async list() {
      return loadJSON(PROFILES_FILE, starterProfiles);
    },
    async create(profile) {
      const list = loadJSON(PROFILES_FILE, starterProfiles);
      list.push(profile);
      saveJSON(PROFILES_FILE, list);
      return profile;
    },
    async update(id, updates) {
      const list = loadJSON(PROFILES_FILE, starterProfiles);
      const idx = list.findIndex(u => u.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
        saveJSON(PROFILES_FILE, list);
        return list[idx];
      }
      return null;
    }
  },

  // Projects
  projects: {
    async list(userId = null) {
      const list = loadJSON(PROJECTS_FILE);
      if (userId) {
        return list.filter(p => p.user_id === userId);
      }
      return list;
    },
    async get(id) {
      const list = loadJSON(PROJECTS_FILE);
      return list.find(p => p.id === id) || null;
    },
    async create(project) {
      const list = loadJSON(PROJECTS_FILE);
      const newProj = {
        id: Math.random().toString(36).substr(2, 9),
        title: project.title || 'Untitled Screenshot',
        user_id: project.user_id || 'guest-user',
        original_image_url: project.original_image_url,
        edited_image_url: project.edited_image_url || null,
        canvas_data: project.canvas_data || {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      list.push(newProj);
      saveJSON(PROJECTS_FILE, list);
      return newProj;
    },
    async update(id, updates) {
      const list = loadJSON(PROJECTS_FILE);
      const idx = list.findIndex(p => p.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
        saveJSON(PROJECTS_FILE, list);
        return list[idx];
      }
      return null;
    },
    async delete(id) {
      const list = loadJSON(PROJECTS_FILE);
      const filtered = list.filter(p => p.id !== id);
      saveJSON(PROJECTS_FILE, filtered);
      return true;
    }
  },

  // Feedback
  feedback: {
    async list() {
      return loadJSON(FEEDBACK_FILE);
    },
    async create(data) {
      const list = loadJSON(FEEDBACK_FILE);
      const newFeedback = {
        id: Math.random().toString(36).substr(2, 9),
        user_id: data.user_id || 'guest-user',
        name: data.name,
        email: data.email,
        rating: data.rating,
        message: data.message,
        status: 'pending',
        created_at: new Date().toISOString()
      };
      list.push(newFeedback);
      saveJSON(FEEDBACK_FILE, list);
      return newFeedback;
    },
    async update(id, updates) {
      const list = loadJSON(FEEDBACK_FILE);
      const idx = list.findIndex(f => f.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates };
        saveJSON(FEEDBACK_FILE, list);
        return list[idx];
      }
      return null;
    }
  },

  // Ads
  advertisements: {
    async list() {
      return loadJSON(ADS_FILE, starterAds);
    },
    async create(data) {
      const list = loadJSON(ADS_FILE, starterAds);
      const newAd = {
        id: Math.random().toString(36).substr(2, 9),
        title: data.title,
        image_url: data.image_url,
        link: data.link,
        display_location: data.display_location || 'dashboard',
        active: data.active !== undefined ? data.active : true,
        impressions: 0,
        clicks: 0,
        created_at: new Date().toISOString()
      };
      list.push(newAd);
      saveJSON(ADS_FILE, list);
      return newAd;
    },
    async update(id, updates) {
      const list = loadJSON(ADS_FILE, starterAds);
      const idx = list.findIndex(a => a.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates };
        saveJSON(ADS_FILE, list);
        return list[idx];
      }
      return null;
    },
    async recordImpression(id) {
      const list = loadJSON(ADS_FILE, starterAds);
      const ad = list.find(a => a.id === id);
      if (ad) {
        ad.impressions = (ad.impressions || 0) + 1;
        saveJSON(ADS_FILE, list);
      }
    },
    async recordClick(id) {
      const list = loadJSON(ADS_FILE, starterAds);
      const ad = list.find(a => a.id === id);
      if (ad) {
        ad.clicks = (ad.clicks || 0) + 1;
        saveJSON(ADS_FILE, list);
      }
    },
    async delete(id) {
      const list = loadJSON(ADS_FILE, starterAds);
      const filtered = list.filter(a => a.id !== id);
      saveJSON(ADS_FILE, filtered);
      return true;
    }
  },

  // OCR Logs
  ocr_logs: {
    async list() {
      return loadJSON(OCR_LOGS_FILE);
    },
    async create(data) {
      const list = loadJSON(OCR_LOGS_FILE);
      const log = {
        id: Math.random().toString(36).substr(2, 9),
        user_id: data.user_id || 'guest-user',
        file_size_kb: data.file_size_kb,
        detected_language: data.detected_language || 'eng',
        char_count: data.char_count,
        execution_time_ms: data.execution_time_ms,
        created_at: new Date().toISOString()
      };
      list.push(log);
      saveJSON(OCR_LOGS_FILE, list);
      return log;
    }
  }
};
