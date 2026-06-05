# AI Screenshot Editor

A production-ready full-stack web application designed to upload screenshots, automatically map text blocks using OCR (Tesseract), and allow users to select, edit, and restyle text directly on the image. It automatically reconstructs the background under modified text regions using **Bilinear Boundary Interpolation** for seamless, trace-free image manipulation.

---

## Architecture & Technology Stack

```mermaid
graph TD
    User[Client Browser] -->|Drag & Drop Upload| NextJS[Next.js Frontend]
    NextJS -->|HTML5 Canvas Engine| Canvas[Interactive Editor Workspace]
    NextJS -->|API Requests| Express[Node.js Express Backend]
    Express -->|OCR block detection| Tesseract[Tesseract.js OCR Service]
    Express -->|Color / Pixel scan| Jimp[Jimp Image Analysis]
    Express -->|Fallback DB / Logs| LocalDB[Local JSON DB Fallback]
    Express -.->|Production DB & Storage| Supabase[Supabase DB / Auth / Buckets]
```

### 1. Frontend (Next.js Client)
- **Framework**: Next.js 16+ (App Router) & React 19.
- **Styling**: Tailwind CSS v4, Lucide React icons, and Framer Motion animations.
- **Image Workspace**: Custom HTML5 Canvas Engine (`canvas-editor.jsx`) with pan, zoom, overlay text editing, undo/redo stack, and local browser-side Bilinear Inpainting for zero network latency during typing.

### 2. Backend (Express Server)
- **Framework**: Node.js & Express.
- **OCR Scanning**: `tesseract.js` (JavaScript port of Tesseract engine, runs natively without requiring external local binary setups).
- **Pixel Manipulation**: `jimp` (pure JS image processing, samples border colors, identifies gradients, and maps text contrasts).
- **Inpainting Service**: Bilinear boundary interpolation reconstructs screenshot backgrounds from boundary averages.

### 3. Database & Authentication
- **Supabase PostgreSQL**: Schema provided for tables (Profiles, Projects, Ads, Feedback logs, OCR Performance stats).
- **Local Fallback**: Automatically switches to local JSON files (`backend/data/*.json`) when Supabase keys are not configured. Fully functional out of the box with Guest and Admin bypass.

---

## File Structure

```text
ai-screenshot-editor/
├── backend/                  # Express Node Server
│   ├── data/                 # Local JSON database storage (fallback)
│   ├── services/
│   │   ├── db.service.js     # Supabase DB integration & JSON Fallback
│   │   ├── ocr.service.js    # Tesseract.js parser & color scanning
│   │   └── inpaint.service.js# Bilinear interpolation background fill
│   ├── server.js             # Main server logic and uploads routing
│   └── package.json
├── frontend/                 # Next.js App Router Client
│   ├── src/
│   │   ├── app/              # Next.js pages (Landing, Dashboard, Editor, Admin)
│   │   ├── components/
│   │   │   └── canvas-editor.jsx # Interactive Canvas Workspace Engine
│   │   └── context/
│   │       └── AppContext.js # React Auth, State, and API triggers
│   ├── package.json
│   └── tailwind.config.js
└── supabase/
    └── schema.sql            # Supabase PG schema initialization migrations
```

---

## Running the Application Locally

Follow these steps to run both the frontend client and the backend server on your machine.

### Prerequisites
- Node.js (v18 or higher)
- NPM (v9 or higher)

### Step 1: Run the Backend Server
Open a command prompt in the `backend/` directory:
```bash
# Install dependencies
npm install

# Start the Express server
npm start
```
The backend will launch at **`http://localhost:5000`**. It will automatically create an `uploads/` static directory and initialize local databases in `data/*.json`.

### Step 2: Run the Frontend Client
Open a command prompt in the `frontend/` directory:
```bash
# Install dependencies
npm install

# Run the development server
npm run dev
```
The client will start at **`http://localhost:3000`**.

---

## Testing Key Features

1. **Dashboard & Guest Uploads**: Navigate to `http://localhost:3000/dashboard`, upload any screenshot containing text, and watch the progressive stage scanner extract bounds.
2. **Text Replacements**: Double click any highlighted box in the canvas, type new text, and blur or hit Enter. The background will instantly blend to match its borders.
3. **Typography & Styling**: Select a layer and use the right panel to change font size, color, alignments, or manually input custom colors.
4. **Compare Original**: Toggle the "Compare Original" button in the editor workspace toolbar to inspect your alterations side-by-side.
5. **System Admin panel**: In the dashboard sidebar, click **"Set Admin"** to log in as an administrator. Then click **"Admin Panel"** in the top bar to inspect user base tables, system performance telemetry logs, feedback moderation, and publish banner advertisements.
