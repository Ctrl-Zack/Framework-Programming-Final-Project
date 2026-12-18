/**
 * True when the browser can create a WebGL context. Kept out of `src/three/` on purpose: it runs
 * before the 3D code is loaded, so Lite mode never downloads three.js (FRONTEND_PLAN 8).
 */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // free the test context right away
    return true;
  } catch {
    return false;
  }
}
