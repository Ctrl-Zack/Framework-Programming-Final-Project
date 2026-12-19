import type { WebGLRenderer } from 'three';

/**
 * A rough guess whether the GPU is too weak for transmission glass (FRONTEND_ITERATIVE 5.5): a
 * software renderer (no real GPU), or a machine with very few CPU cores. Transmission draws the
 * scene a second time for each View that has it; such machines get the see-through version.
 */
export function isLowPowerGpu(gl: WebGLRenderer): boolean {
  const context = gl.getContext();
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const renderer = info ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  const software = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  return software || (navigator.hardwareConcurrency ?? 8) <= 2;
}
