// The 3D files of the site: scans of sculptures from the museum itself, and the people. Loaded when a view needs them.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

let loader;
const cache = new Map();
/** The file's scene, or null when it cannot load: the views then show a photograph, or nobody. Clone before use. */
export function loadModel(url) {
  loader ??= new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("draco/"));
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then((g) => g.scene, (e) => { console.warn(`3D file ${url} did not load`, e); cache.delete(url); return null; }));
  return cache.get(url);
}
