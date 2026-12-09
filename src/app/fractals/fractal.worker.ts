self.onmessage = (event) => {
  const { width, height, maxIterations, zoom, offsetX, offsetY, fractalType, juliaReal, juliaImag, colorScheme, colorOffset, pixelScale } = event.data;

  const renderWidth = Math.floor(width / (pixelScale || 1));
  const renderHeight = Math.floor(height / (pixelScale || 1));

  let imageData: Uint8ClampedArray;

  switch (fractalType) {
    case 'mandelbrot':
      imageData = generateMandelbrot(renderWidth, renderHeight, maxIterations, zoom, offsetX, offsetY, colorScheme, colorOffset);
      break;
    case 'julia':
      imageData = generateJuliaSet(renderWidth, renderHeight, maxIterations, zoom, offsetX, offsetY, juliaReal, juliaImag, colorScheme, colorOffset);
      break;
    case 'tricorn':
      imageData = generateTricorn(renderWidth, renderHeight, maxIterations, zoom, offsetX, offsetY, colorScheme, colorOffset);
      break;
    default:
      imageData = new Uint8ClampedArray(renderWidth * renderHeight * 4); // Default to black image
  }

  self.postMessage({ imageData, width: renderWidth, height: renderHeight });
};

// Helper functions for color conversion
function hslToRgb(h: number, s: number, l: number): {r: number, g: number, b: number} {
  h = h % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hPrime = h / 60;
  const x = c * (1 - Math.abs((hPrime % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hPrime >= 0 && hPrime < 1)      { r1 = c; g1 = x; b1 = 0; }
  else if (hPrime >= 1 && hPrime < 2) { r1 = x; g1 = c; b1 = 0; }
  else if (hPrime >= 2 && hPrime < 3) { r1 = 0; g1 = c; b1 = x; }
  else if (hPrime >= 3 && hPrime < 4) { r1 = 0; g1 = x; b1 = c; }
  else if (hPrime >= 4 && hPrime < 5) { r1 = x; g1 = 0; b1 = c; }
  else if (hPrime >= 5 && hPrime < 6) { r1 = c; g1 = 0; b1 = x; }
  const m = l - c/2;
  return { r: Math.floor((r1 + m) * 255), g: Math.floor((g1 + m) * 255), b: Math.floor((b1 + m) * 255) };
}

function getColor(iteration: number, maxIterations: number, colorScheme: string, colorOffset: number): {r: number, g: number, b: number} {
  if (iteration === maxIterations) return { r: 0, g: 0, b: 0 }; // inside set
  switch(colorScheme) {
    case 'rainbow': {
      const hue = (iteration / maxIterations * 360 + colorOffset) % 360;
      return hslToRgb(hue, 1, 0.5);
    }
    case 'grayscale': {
      const grey = Math.floor((iteration / maxIterations) * 255);
      return { r: grey, g: grey, b: grey };
    }
    case 'fire': {
      const t = (iteration / maxIterations + colorOffset / 360) % 1;
      return { r: Math.floor(255 * t), g: Math.floor(150 * t * t), b: 0 };
    }
    case 'electric': {
      const t = (iteration / maxIterations + colorOffset / 360) % 1;
      return { r: Math.floor(150 * t), g: 0, b: Math.floor(255 * t) };
    }
    case 'lava': {
      const step = Math.floor((iteration / maxIterations) * 16);
      const lavaPalette: number[][] = [
        [0, 0, 0],       // 0: black (inside set)
        [30, 5, 0],      // 1: deep dark red
        [80, 10, 0],     // 2: dark brown-red
        [140, 20, 0],    // 3: dark orange
        [180, 40, 0],    // 4: red-orange
        [210, 70, 5],    // 5: orange
        [230, 110, 10],  // 6: bright orange
        [245, 150, 20],  // 7: golden orange
        [255, 190, 40],  // 8: yellow-orange
        [255, 220, 80],  // 9: gold
        [255, 240, 130], // 10: light gold
        [255, 250, 180], // 11: pale yellow
        [255, 255, 220], // 12: near-white yellow
        [255, 255, 240], // 13: white-hot
        [255, 255, 255], // 14: white
        [255, 255, 255], // 15: white (overflow)
      ];
      const c = lavaPalette[Math.min(step, 15)];
      return { r: c[0], g: c[1], b: c[2] };
    }
    default: {
      const grey = Math.floor((iteration / maxIterations) * 255);
      return { r: grey, g: grey, b: grey };
    }
  }
}

function generateMandelbrot(width: number, height: number, maxIterations: number, zoom: number, offsetX: number, offsetY: number, colorScheme: string, colorOffset: number): Uint8ClampedArray {
  const imageData = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const imagC = (y - height / 2) / zoom + offsetY;
    for (let x = 0; x < width; x++) {
      const realC = (x - width / 2) / zoom + offsetX;
      
      let zRe = 0;
      let zIm = 0;
      let iter = 0;

      while(iter < maxIterations) {
        const nextRe = zRe * zRe - zIm * zIm + realC;
        const nextIm = 2 * zRe * zIm + imagC;
        zRe = nextRe;
        zIm = nextIm;

        if(zRe * zRe + zIm * zIm > 4) break;
        iter++;
      }

      const {r, g, b} = getColor(iter, maxIterations, colorScheme, colorOffset);
      const idx = (y * width + x) * 4;
      imageData[idx] = r;
      imageData[idx + 1] = g;
      imageData[idx + 2] = b;
      imageData[idx + 3] = 255;
    }
  }
  return imageData;
}

function generateJuliaSet(width: number, height: number, maxIterations: number, zoom: number, offsetX: number, offsetY: number, juliaReal: number, juliaImag: number, colorScheme: string, colorOffset: number): Uint8ClampedArray {
  const imageData = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const imagC = (y - height / 2) / zoom + offsetY;
    for (let x = 0; x < width; x++) {
      const realC = (x - width / 2) / zoom + offsetX;
      
      let zRe = realC;
      let zIm = imagC;
      let iter = 0;

      while(iter < maxIterations) {
        const nextRe = zRe * zRe - zIm * zIm + juliaReal;
        const nextIm = 2 * zRe * zIm + juliaImag;
        zRe = nextRe;
        zIm = nextIm;

        if(zRe * zRe + zIm * zIm > 4) break;
        iter++;
      }

      const {r, g, b} = getColor(iter, maxIterations, colorScheme, colorOffset);
      const idx = (y * width + x) * 4;
      imageData[idx] = r;
      imageData[idx + 1] = g;
      imageData[idx + 2] = b;
      imageData[idx + 3] = 255;
    }
  }
  return imageData;
}

function generateTricorn(width: number, height: number, maxIterations: number, zoom: number, offsetX: number, offsetY: number, colorScheme: string, colorOffset: number): Uint8ClampedArray {
  const imageData = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const imagC = (y - height / 2) / zoom + offsetY;
    for (let x = 0; x < width; x++) {
      const realC = (x - width / 2) / zoom + offsetX;

      let zRe = 0;
      let zIm = 0;
      let iter = 0;

      while(iter < maxIterations) {
        const nextRe = zRe * zRe - zIm * zIm + realC;
        const nextIm = -2 * zRe * zIm + imagC;
        zRe = nextRe;
        zIm = nextIm;

        if(zRe * zRe + zIm * zIm > 4) break;
        iter++;
      }

      const {r, g, b} = getColor(iter, maxIterations, colorScheme, colorOffset);
      const idx = (y * width + x) * 4;
      imageData[idx] = r;
      imageData[idx + 1] = g;
      imageData[idx + 2] = b;
      imageData[idx + 3] = 255;
    }
  }
  return imageData;
}
