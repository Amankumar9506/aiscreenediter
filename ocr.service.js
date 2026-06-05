import Tesseract from 'tesseract.js';
import Jimp from 'jimp';

/**
 * Perform OCR on an image and analyze styling.
 * @param {Buffer} imageBuffer - The image file buffer.
 * @param {string} lang - The languages to detect (e.g. 'eng+hin').
 */
export async function processImageOCR(imageBuffer, lang = 'eng+hin') {
  try {
    // 1. Run Tesseract OCR
    const ocrResult = await Tesseract.recognize(imageBuffer, lang);
    const { lines } = ocrResult.data;

    // 2. Load image in Jimp for pixel-level color detection
    const image = await Jimp.read(imageBuffer);
    const imgWidth = image.bitmap.width;
    const imgHeight = image.bitmap.height;

    const blocks = [];

    // 3. Process each detected text line
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const { bbox, text, confidence } = line;

      // Filter out empty lines or low-confidence noise
      if (!text.trim() || confidence < 30) continue;

      // Ensure bbox coordinates are within image boundaries
      const x = Math.max(0, bbox.x0);
      const y = Math.max(0, bbox.y0);
      const w = Math.min(imgWidth - x, bbox.x1 - bbox.x0);
      const h = Math.min(imgHeight - y, bbox.y1 - bbox.y0);

      if (w <= 0 || h <= 0) continue;

      // Detect background and text color
      const colors = analyzeBoxColors(image, x, y, w, h);

      blocks.push({
        id: `block-${index}`,
        text: text.trim(),
        x,
        y,
        width: w,
        height: h,
        confidence,
        fontSize: Math.round(h * 0.8), // Approximate font size based on box height
        textColor: colors.textColor,
        backgroundColor: colors.backgroundColor,
        isGradient: colors.isGradient,
        gradientStart: colors.gradientStart,
        gradientEnd: colors.gradientEnd
      });
    }

    return {
      width: imgWidth,
      height: imgHeight,
      blocks
    };
  } catch (error) {
    console.error('Error in OCR Service:', error);
    throw error;
  }
}

/**
 * Analyze the background and text color of a bounding box.
 * Samples the border pixels to find background, and interior pixels for text.
 */
function analyzeBoxColors(image, x, y, w, h) {
  const borderColors = [];
  const interiorColors = [];

  // Sample borders for background (top, bottom, left, right edges)
  for (let i = 0; i < w; i++) {
    borderColors.push(Jimp.intToRGBA(image.getPixelColor(x + i, y)));
    borderColors.push(Jimp.intToRGBA(image.getPixelColor(x + i, y + h - 1)));
  }
  for (let j = 0; j < h; j++) {
    borderColors.push(Jimp.intToRGBA(image.getPixelColor(x, y + j)));
    borderColors.push(Jimp.intToRGBA(image.getPixelColor(x + w - 1, y + j)));
  }

  // Calculate dominant/average background color
  let sumR = 0, sumG = 0, sumB = 0;
  borderColors.forEach(c => {
    sumR += c.r;
    sumG += c.g;
    sumB += c.b;
  });
  const avgBg = {
    r: Math.round(sumR / borderColors.length),
    g: Math.round(sumG / borderColors.length),
    b: Math.round(sumB / borderColors.length)
  };

  const bgHex = rgbToHex(avgBg.r, avgBg.g, avgBg.b);

  // Check if it's a vertical gradient by comparing top and bottom border averages
  const topBorder = [];
  const bottomBorder = [];
  for (let i = 0; i < w; i++) {
    topBorder.push(Jimp.intToRGBA(image.getPixelColor(x + i, y)));
    bottomBorder.push(Jimp.intToRGBA(image.getPixelColor(x + i, y + h - 1)));
  }

  let topR = 0, topG = 0, topB = 0;
  topBorder.forEach(c => { topR += c.r; topG += c.g; topB += c.b; });
  const avgTop = { r: Math.round(topR / w), g: Math.round(topG / w), b: Math.round(topB / w) };

  let botR = 0, botG = 0, botB = 0;
  bottomBorder.forEach(c => { botR += c.r; botG += c.g; botB += c.b; });
  const avgBot = { r: Math.round(botR / w), g: Math.round(botG / w), b: Math.round(botB / w) };

  const diffR = Math.abs(avgTop.r - avgBot.r);
  const diffG = Math.abs(avgTop.g - avgBot.g);
  const diffB = Math.abs(avgTop.b - avgBot.b);
  
  // If top and bottom averages differ noticeably, treat as gradient
  const isGradient = (diffR + diffG + diffB) > 30;
  const gradientStart = rgbToHex(avgTop.r, avgTop.g, avgTop.b);
  const gradientEnd = rgbToHex(avgBot.r, avgBot.g, avgBot.b);

  // Sample interior pixels to determine text color
  // We scan a grid of interior pixels and look for those that differ significantly from the background
  const stepX = Math.max(1, Math.floor(w / 10));
  const stepY = Math.max(1, Math.floor(h / 10));

  for (let i = stepX; i < w - stepX; i += stepX) {
    for (let j = stepY; j < h - stepY; j += stepY) {
      const color = Jimp.intToRGBA(image.getPixelColor(x + i, y + j));
      const dist = colorDistance(color, avgBg);
      if (dist > 50) { // different from background
        interiorColors.push(color);
      }
    }
  }

  // Calculate average text color from contrasting pixels
  let textHex = '#000000'; // Default text color is black
  if (interiorColors.length > 0) {
    let tR = 0, tG = 0, tB = 0;
    interiorColors.forEach(c => {
      tR += c.r;
      tG += c.g;
      tB += c.b;
    });
    textHex = rgbToHex(
      Math.round(tR / interiorColors.length),
      Math.round(tG / interiorColors.length),
      Math.round(tB / interiorColors.length)
    );
  } else {
    // If no contrasting pixels found, contrast with the background
    const brightness = (avgBg.r * 299 + avgBg.g * 587 + avgBg.b * 114) / 1000;
    textHex = brightness > 128 ? '#000000' : '#ffffff';
  }

  return {
    textColor: textHex,
    backgroundColor: bgHex,
    isGradient,
    gradientStart,
    gradientEnd
  };
}

function colorDistance(c1, c2) {
  return Math.sqrt(
    Math.pow(c1.r - c2.r, 2) +
    Math.pow(c1.g - c2.g, 2) +
    Math.pow(c1.b - c2.b, 2)
  );
}

function rgbToHex(r, g, b) {
  const toHex = (c) => {
    const hex = c.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return '#' + toHex(r) + toHex(g) + toHex(b);
}
