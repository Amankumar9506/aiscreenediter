import Jimp from 'jimp';

/**
 * Reconstructs the background of specified bounding boxes on an image.
 * @param {Buffer} imageBuffer - The image file buffer.
 * @param {Array} boxes - Array of boxes to inpaint, each containing { x, y, width, height }
 * @returns {Promise<Buffer>} - The processed image buffer.
 */
export async function inpaintImage(imageBuffer, boxes) {
  try {
    const image = await Jimp.read(imageBuffer);
    const imgWidth = image.bitmap.width;
    const imgHeight = image.bitmap.height;

    for (const box of boxes) {
      const { x, y, width: w, height: h } = box;

      // Bound coordinates
      const startX = Math.max(0, Math.floor(x));
      const startY = Math.max(0, Math.floor(y));
      const endX = Math.min(imgWidth - 1, Math.floor(x + w));
      const endY = Math.min(imgHeight - 1, Math.floor(y + h));

      const boxW = endX - startX;
      const boxH = endY - startY;

      if (boxW <= 0 || boxH <= 0) continue;

      // Extract boundary pixels for interpolation
      // We sample one pixel outside the boundary box to get the pure background color
      const leftBorder = [];
      const rightBorder = [];
      const topBorder = [];
      const bottomBorder = [];

      const sampleLeftX = Math.max(0, startX - 1);
      const sampleRightX = Math.min(imgWidth - 1, endX + 1);
      const sampleTopY = Math.max(0, startY - 1);
      const sampleBottomY = Math.min(imgHeight - 1, endY + 1);

      // Collect left and right boundary colors
      for (let py = startY; py <= endY; py++) {
        leftBorder.push(Jimp.intToRGBA(image.getPixelColor(sampleLeftX, py)));
        rightBorder.push(Jimp.intToRGBA(image.getPixelColor(sampleRightX, py)));
      }

      // Collect top and bottom boundary colors
      for (let px = startX; px <= endX; px++) {
        topBorder.push(Jimp.intToRGBA(image.getPixelColor(px, sampleTopY)));
        bottomBorder.push(Jimp.intToRGBA(image.getPixelColor(px, sampleBottomY)));
      }

      // Perform Bilinear Boundary Interpolation
      for (let py = startY; py <= endY; py++) {
        const yIndex = py - startY;
        const dy = boxH > 0 ? yIndex / boxH : 0;
        
        // Colors at left and right boundaries for this specific row
        const leftColor = leftBorder[yIndex] || leftBorder[0];
        const rightColor = rightBorder[yIndex] || rightBorder[0];

        for (let px = startX; px <= endX; px++) {
          const xIndex = px - startX;
          const dx = boxW > 0 ? xIndex / boxW : 0;

          // Colors at top and bottom boundaries for this specific column
          const topColor = topBorder[xIndex] || topBorder[0];
          const bottomColor = bottomBorder[xIndex] || bottomBorder[0];

          // Interpolate horizontally
          const rH = leftColor.r * (1 - dx) + rightColor.r * dx;
          const gH = leftColor.g * (1 - dx) + rightColor.g * dx;
          const bH = leftColor.b * (1 - dx) + rightColor.b * dx;
          const aH = leftColor.a * (1 - dx) + rightColor.a * dx;

          // Interpolate vertically
          const rV = topColor.r * (1 - dy) + bottomColor.r * dy;
          const gV = topColor.g * (1 - dy) + bottomColor.g * dy;
          const bV = topColor.b * (1 - dy) + bottomColor.b * dy;
          const aV = topColor.a * (1 - dy) + bottomColor.a * dy;

          // Average horizontal and vertical interpolations
          const r = Math.round((rH + rV) / 2);
          const g = Math.round((gH + gV) / 2);
          const b = Math.round((bH + bV) / 2);
          const a = Math.round((aH + aV) / 2);

          const finalColor = Jimp.rgbaToInt(r, g, b, a);
          image.setPixelColor(finalColor, px, py);
        }
      }
    }

    return await image.getBufferAsync(Jimp.MIME_PNG);
  } catch (error) {
    console.error('Error in Inpaint Service:', error);
    throw error;
  }
}
