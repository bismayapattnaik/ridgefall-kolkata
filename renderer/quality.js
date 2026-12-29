const PRESETS = {
  low:    { label: 'Low',    scale: 0.68, maxPixelRatio: 1.0, shadowMapSize: 768, anisotropy: 2 },
  medium: { label: 'Balanced', scale: 0.88, maxPixelRatio: 1.2, shadowMapSize: 1280, anisotropy: 4 },
  high:   { label: 'High',   scale: 1.06, maxPixelRatio: 1.45, shadowMapSize: 2048, anisotropy: 8 },
  ultra:  { label: 'Ultra',  scale: 1.32, maxPixelRatio: 1.8, shadowMapSize: 4096, anisotropy: 16 }
};

function isMobileDevice() {
  return matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function autoPreset() {
  const memory = Number(navigator.deviceMemory || 0);
  const cores = Number(navigator.hardwareConcurrency || 0);
  if (isMobileDevice() && (memory && memory <= 4 || cores && cores <= 4)) return 'low';
  if (isMobileDevice()) return 'high';
  // Reserve the full Ultra preset for machines with a meaningful memory/CPU
  // headroom; keep unknown hardware on High rather than guessing.
  if (memory >= 8 && cores >= 8) return 'ultra';
  return 'high';
}

export function getGraphicsProfile() {
  const params = new URLSearchParams(location.search);
  const requested = params.get('quality');
  const valid = Object.prototype.hasOwnProperty.call(PRESETS, requested);
  const key = valid ? requested : autoPreset();
  const profile = { ...PRESETS[key] };
  // Keep the mobile Ultra preset visually rich without requesting a desktop-sized shadow atlas.
  if (isMobileDevice()) profile.shadowMapSize = Math.min(profile.shadowMapSize, 2048);
  return { key, ...profile, requested: valid ? requested : 'auto' };
}

export function getRenderPixelRatio(width, height, profile) {
  const mobile = isMobileDevice();
  const maxWidth = mobile ? 2200 : 3840;
  const maxHeight = mobile ? 1300 : 2160;
  const deviceCap = mobile ? 1.5 : 1.8;
  const deviceRatio = Math.min(deviceCap, maxWidth / Math.max(1, width), maxHeight / Math.max(1, height), devicePixelRatio || 1);
  return Math.min(profile.maxPixelRatio, deviceRatio * profile.scale);
}
