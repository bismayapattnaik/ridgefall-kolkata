const PRESETS = {
  low:    { label: 'Low',    scale: 0.68, maxPixelRatio: 1.0, shadowMapSize: 768, anisotropy: 2 },
  medium: { label: 'Balanced', scale: 0.82, maxPixelRatio: 1.15, shadowMapSize: 1024, anisotropy: 4 },
  high:   { label: 'High',   scale: 1.0,  maxPixelRatio: 1.25, shadowMapSize: 1536, anisotropy: 8 },
  ultra:  { label: 'Ultra', scale: 1.12, maxPixelRatio: 1.5, shadowMapSize: 2048, anisotropy: 16 }
};

function autoPreset() {
  const memory = Number(navigator.deviceMemory || 0);
  const cores = Number(navigator.hardwareConcurrency || 0);
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (mobile && (memory && memory <= 4 || cores && cores <= 4)) return 'low';
  if (mobile) return 'medium';
  return 'high';
}

export function getGraphicsProfile() {
  const params = new URLSearchParams(location.search);
  const requested = params.get('quality');
  const valid = Object.prototype.hasOwnProperty.call(PRESETS, requested);
  const key = valid ? requested : autoPreset();
  return { key, ...PRESETS[key], requested: valid ? requested : 'auto' };
}

export function getRenderPixelRatio(width, height, profile) {
  const deviceRatio = Math.min(1.25, 1570 / Math.max(1, width), 1000 / Math.max(1, height), devicePixelRatio || 1);
  return Math.min(profile.maxPixelRatio, deviceRatio * profile.scale);
}
