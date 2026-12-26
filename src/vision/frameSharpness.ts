/**
 * Pure frame-sharpness scorer using mean squared Laplacian / Sobel-like edge energy
 * on a compact grayscale buffer. Higher scores indicate sharper, better-focused
 * text and food textures (lower motion blur / autofocus hunting).
 */
export function computeSharpnessScore(
  gray: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): number {
  if (width < 3 || height < 3 || gray.length < width * height) {
    return 0;
  }

  let sumSq = 0;
  let count = 0;

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      // Discrete 4-neighbor Laplacian kernel: 4*c - (l + r + u + d)
      const lap =
        4 * gray[idx] -
        gray[idx - 1] -
        gray[idx + 1] -
        gray[idx - width] -
        gray[idx + width];
      sumSq += lap * lap;
      count += 1;
    }
  }

  if (count === 0) return 0;
  return sumSq / count;
}

/**
 * Computes RGBA -> grayscale luminance buffer (ITU-R BT.601 weights).
 */
export function rgbaToGrayscale(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const total = width * height;
  const out = new Uint8Array(total);
  for (let p = 0, i = 0; p < total && i + 2 < rgba.length; p++, i += 4) {
    out[p] = Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]);
  }
  return out;
}

/**
 * Picks the index of the sharpest candidate frame (returns 0 on empty/tied lists).
 */
export function selectSharpestIndex(scores: ReadonlyArray<number>): number {
  if (scores.length === 0) return 0;
  let bestIdx = 0;
  let bestScore = scores[0];
  for (let i = 1; i < scores.length; i++) {
    if (scores[i] > bestScore) {
      bestScore = scores[i];
      bestIdx = i;
    }
  }
  return bestIdx;
}
