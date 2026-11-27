// The map layer as one lazy chunk: three.js, the model, and everything drawn on it (unit picker, timeline, FM).
// main.js imports this file with import() only when the visitor's path has a map screen, so paths without one
// (and the first paint of every path) never download or run the 3D code.
export { world, loadWorld, start } from './world.js';
export * as S from './sale.js';
export * as TL from './timeline.js';
export * as FM from './fm.js';
export * as TW from './twin.js';
