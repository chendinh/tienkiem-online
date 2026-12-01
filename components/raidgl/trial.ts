// The switch of the WebGPU trial page (app/demo/webgpu). The game never sets it, so Phó Bản draws with WebGL as before. No imports: both the page and
// stage.ts (loaded on demand, with PixiJS) read it.
export const gpuTrial: {
  webgpu: boolean;                                              // ask PixiJS for WebGPU first (WebGL when the browser has none)
  frame: null | ((ms: number, renderer: string) => void);       // after each drawn frame: how long the CPU took to hand it over, and who drew it
} = { webgpu: false, frame: null };
