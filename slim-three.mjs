// Makes the 3D engine (three.js) smaller as it's packed into the page. three.js comes with the drawing instructions
// ("shaders") for every kind of material and effect it can do, comments and all; the app uses a few of them. This leaves
// out the ones the app never asks for, and squeezes the comments and spaces out of the rest. Nothing on screen changes.
// What's left out is worked out from the app's own code, so using one of these features later brings it back by itself.
import { readFileSync, readdirSync } from "node:fs";

const SHADERS = new URL("./node_modules/three/src/renderers/shaders/", import.meta.url);

// Each feature: the words that would show the app uses it, and the switches (#defines) three.js turns on when it does.
const PHYSICAL = "MeshPhysicalMaterial";
const FEATURES = [
  [PHYSICAL, "PHYSICAL IOR USE_SPECULAR USE_SPECULAR_COLORMAP USE_SPECULAR_INTENSITYMAP USE_CLEARCOAT USE_CLEARCOATMAP USE_CLEARCOAT_NORMALMAP USE_CLEARCOAT_ROUGHNESSMAP USE_IRIDESCENCE USE_IRIDESCENCEMAP USE_IRIDESCENCE_THICKNESSMAP USE_SHEEN USE_SHEEN_COLORMAP USE_SHEEN_ROUGHNESSMAP USE_RETROREFLECTION USE_ANISOTROPY USE_ANISOTROPYMAP USE_TRANSMISSION USE_TRANSMISSIONMAP USE_THICKNESSMAP USE_DISPERSION"],
  ["normalMap", "USE_NORMALMAP USE_NORMALMAP_OBJECTSPACE USE_NORMALMAP_TANGENTSPACE USE_PACKED_NORMALMAP"],
  ["normalMap|" + PHYSICAL, "USE_TANGENT"],
  ["displacementMap", "USE_DISPLACEMENTMAP"], ["lightMap", "USE_LIGHTMAP"], ["aoMap", "USE_AOMAP"],
  ["specularMap", "USE_SPECULARMAP"], ["roughnessMap", "USE_ROUGHNESSMAP"], ["metalnessMap", "USE_METALNESSMAP"],
  ["alphaMap", "USE_ALPHAMAP"], ["alphaHash", "USE_ALPHAHASH"], ["gradientMap", "USE_GRADIENTMAP"],
  ["envMap", "ENVMAP_TYPE_CUBE"], ["alphaToCoverage", "ALPHA_TO_COVERAGE"], ["dithering", "DITHERING"],
  ["premultipliedAlpha", "PREMULTIPLIED_ALPHA"], ["VideoTexture", "DECODE_VIDEO_TEXTURE DECODE_VIDEO_TEXTURE_EMISSIVE"],
  ["SkinnedMesh", "USE_SKINNING"], ["BatchedMesh", "USE_BATCHING USE_BATCHING_COLOR"],
  ["morph\\w*", "USE_MORPHTARGETS USE_MORPHNORMALS USE_MORPHCOLORS USE_INSTANCING_MORPH"],
  ["logarithmicDepthBuffer", "USE_LOGARITHMIC_DEPTH_BUFFER"], ["reversedDepthBuffer", "USE_REVERSED_DEPTH_BUFFER"],
  ["FogExp2", "FOG_EXP2"], ["VSMShadowMap", "SHADOWMAP_TYPE_VSM"], ["LightProbe\\w*", "USE_LIGHT_PROBES USE_LIGHT_PROBES_GRID"],
  ["MeshLambertMaterial", "LAMBERT"], ["MeshPhongMaterial", "PHONG"],
  // these two are counts rather than switches: left out means the count is always 0
  ["SunLight", "NUM_SUN_LIGHTS NUM_SUN_LIGHT_SHADOWS"], ["RectAreaLight", "NUM_RECT_AREA_LIGHTS"], ["clip\\w*Planes|clipping", "NUM_CLIPPING_PLANES"],
];
// Whole shaders only one material uses.
const MATERIALS = {meshlambert:"MeshLambertMaterial", meshphong:"MeshPhongMaterial", meshtoon:"MeshToonMaterial", meshmatcap:"MeshMatcapMaterial",
  meshnormal:"MeshNormalMaterial", linedashed:"LineDashedMaterial", shadow:"ShadowMaterial", vsm:"VSMShadowMap"};

// The engine's own files with shaders in them (for the sky's light and the final picture).
const ENGINE_SHADERS = ["../../extras/PMREMGenerator.js", "../WebGLCubeRenderTarget.js", "../webgl/WebGLOutput.js"];

// Squeezes comments and spaces out of shader code. Lines starting with # have to keep a line to themselves.
export function squeezeShader(code){
  const out = []; let run = "";
  const flush = () => { if (run) out.push(run.replace(/\s+/g, " ").replace(/ ?([*\/=<>,;:(){}\[\]?&|!]) ?/g, "$1").replace(/(?<![+\-]) ?([+\-]) ?(?![+\-])/g, "$1").trim()); run = ""; };
  for (const line of code.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/.*/g, "").split("\n").map(l => l.trim())){
    if (line[0] === "#"){ flush(); out.push(line.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")")); }
    else run += " " + line;
  }
  flush(); return out.filter(Boolean).join("\n");
}
export const squeezeTagged = code => code.replace(/\/\* ?glsl ?\*\/ ?`([^`]*)`/g, (_, s) => "`" + squeezeShader(s) + "`");

// Whether an #if test is always true or always false once the left-out switches are off; undefined if it depends.
function decide(test, off){
  const tok = test.match(/\w+|\|\||&&|[<>=!]=|[<>!()]/g); let i = 0;
  const or = () => { let a = and(); while (tok[i] === "||"){ i++; const b = and(); a = a === true || b === true ? true : a === false && b === false ? false : undefined; } return a; };
  const and = () => { let a = not(); while (tok[i] === "&&"){ i++; const b = not(); a = a === false || b === false ? false : a === true && b === true ? true : undefined; } return a; };
  const not = () => { if (tok[i] !== "!") return one(); i++; const a = not(); return a === undefined ? a : !a; };
  const one = () => {
    if (tok[i] === "("){ i++; const a = or(); i++; return a; }
    if (tok[i] === "defined"){ i++; const br = tok[i] === "("; if (br) i++; const n = tok[i++]; if (br) i++; return off.has(n) ? false : undefined; }
    const a = tok[i++], op = tok[i], b = tok[i + 1]; if (!/^([<>]|[<>=!]=)$/.test(op)) return undefined;
    i += 2; return off.has(a) && op === ">" && b === "0" || off.has(b) && op === "<" ? false : undefined;   // (nothing's more than a count of 0, or less than it)
  };
  const v = or(); if (i !== tok.length) throw new Error("slim-three: can't read this shader test: " + test);
  return v;
}
// Takes out the parts of a shader that only run with a left-out switch on.
function trim(code, off, name){
  const lines = code.split("\n"); let i = 0;
  const block = top => {
    const out = [];
    while (i < lines.length){
      if (/^#(elif|else|endif)/.test(lines[i])){ if (top) throw new Error("slim-three: unmatched #if in " + name); return out; }
      if (!/^#if/.test(lines[i])){ out.push(lines[i++]); continue; }
      const kept = []; let settled = false;
      for (;;){
        const [, word, rest] = lines[i++].match(/^#(\w+) ?(.*)/), body = block(false);
        if (i >= lines.length) throw new Error("slim-three: unfinished #if in " + name);
        const v = settled ? false : word === "else" ? true : word === "ifdef" ? decide(`defined(${rest})`, off) : word === "ifndef" ? decide(`!defined(${rest})`, off) : decide(rest, off);
        if (v !== false) kept.push([v ? "#else" : word === "elif" ? (kept.length ? "#elif " : "#if ") + rest : `#${word} ${rest}`, body]);
        if (v) settled = true;
        if (lines[i] === "#endif"){ i++; break; }
      }
      if (kept.length && kept[0][0] === "#else") out.push(...kept[0][1]);
      else if (kept.some(k => k[1].length)){ for (const [head, body] of kept) out.push(head, ...body); out.push("#endif"); }
    }
    return out;
  };
  return block(true).join("\n");
}

// The app never goes into a VR headset, so three.js's VR code is swapped for this: the few things the renderer asks of it.
const NO_VR = `import { EventDispatcher } from "../../core/EventDispatcher.js";
export class WebXRManager extends EventDispatcher {
  constructor(){ super(); this.enabled = this.isPresenting = false; }
  getEnvironmentBlendMode(){} setAnimationLoop(){} dispose(){}
}`;

// The esbuild plugin. `app` is all of the app's own code.
export function slimThree(app){
  const uses = words => new RegExp(`\\b(${words})\\b`).test(app);
  const off = new Set(FEATURES.filter(f => !uses(f[0])).flatMap(f => f[1].split(" ")));
  const chunks = {}, used = new Set();
  for (const dir of ["ShaderChunk/", "ShaderLib/"]) for (const file of readdirSync(new URL(dir, SHADERS))){
    const text = readFileSync(new URL(dir + file, SHADERS), "utf8"), name = file.replace(".glsl.js", "");
    if (dir === "ShaderChunk/") chunks[name] = trim(squeezeShader(text.match(/`([^`]*)`/)[1]), off, name);
    else if (!MATERIALS[name] || uses(MATERIALS[name])) chunks["lib " + name] = [...text.matchAll(/`([^`]*)`/g)].map(m => m[1]).join("\n");
  }
  // keep the pieces a kept shader is made of; the rest become empty
  const walk = code => { for (const [, n] of code.matchAll(/#include <([\w.]+)>/g)) if (!used.has(n)){ used.add(n); if (chunks[n]) walk(chunks[n]); } };
  walk(app); for (const f of ENGINE_SHADERS) walk(readFileSync(new URL(f, SHADERS), "utf8"));
  for (const n in chunks) if (n.startsWith("lib ")) walk(trim(squeezeShader(chunks[n]), off, n));
  const read = p => readFileSync(p, "utf8"), js = contents => ({contents, loader:"js"});
  return {name:"slim-three", setup(build){
    const root = new URL("../../", SHADERS).pathname;
    // use three.js's separate source files, one per part, instead of its ready-made bundle
    build.onResolve({filter:/^three$/}, () => ({path:root + "Three.js", sideEffects:false}));
    build.onLoad({filter:/three\/src\/renderers\/shaders\/ShaderChunk\/.*\.glsl\.js$/}, a => {
      const n = a.path.match(/([^/]+)\.glsl\.js$/)[1]; return js("export default " + JSON.stringify(used.has(n) || n.startsWith("default_") ? chunks[n] : "")); });
    build.onLoad({filter:/three\/src\/renderers\/shaders\/ShaderLib\/.*\.glsl\.js$/}, a => {
      const n = a.path.match(/([^/]+)\.glsl\.js$/)[1], keep = !!chunks["lib " + n];
      return js(read(a.path).replace(/`([^`]*)`/g, (_, s) => JSON.stringify(keep ? trim(squeezeShader(s), off, n) : ""))); });
    build.onLoad({filter:/three\/src\/renderers\/webxr\/WebXRManager\.js$/}, () => js(NO_VR));
    build.onLoad({filter:/three\/src\/(extras\/PMREMGenerator|renderers\/(WebGLCubeRenderTarget|webgl\/WebGLOutput))\.js$/}, a => js(squeezeTagged(read(a.path))));
  }};
}
