import { paintBackground, BgSpec } from './bgpaint';

self.onmessage = (e: MessageEvent<{ key: string; spec: BgSpec; w: number; h: number; seed: number; unit: number }>) => {
  const { key, spec, w, h, seed, unit } = e.data;
  const px = paintBackground(spec, w, h, seed, unit);
  (self as unknown as Worker).postMessage({ key, w, h, px }, [px.buffer]);
};
