// EVERGLADE - water plane with ripples, fresnel sky reflection, sun glint, shore fade
import * as THREE from 'three';

const VERT = /* glsl */`
varying vec3 vWPos;
varying vec2 vUv;
uniform float uTime;
void main(){
  vec3 p = position;
  p.y += sin(p.x * 0.06 + uTime * 1.1) * 0.12 + cos(p.z * 0.05 + uTime * 0.9) * 0.12;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWPos = wp.xyz;
  vUv = wp.xz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */`
varying vec3 vWPos;
varying vec2 vUv;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform float uNight;
uniform vec3 fogColor;
uniform float fogDensity;
uniform sampler2D uDepthTex;
uniform vec2 uOrigin;
uniform float uSpan;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main(){
  vec2 p = vUv;
  // ripple normal from two scrolling noise layers
  float e = 0.55;
  float n0 = vnoise(p * 0.55 + uTime * vec2(0.23, 0.31)) + vnoise(p * 1.7 - uTime * vec2(0.4, 0.2)) * 0.5;
  float nx = vnoise(p * 0.55 + vec2(e, 0.0) + uTime * vec2(0.23, 0.31)) + vnoise(p * 1.7 + vec2(e, 0.0) - uTime * vec2(0.4, 0.2)) * 0.5;
  float nz = vnoise(p * 0.55 + vec2(0.0, e) + uTime * vec2(0.23, 0.31)) + vnoise(p * 1.7 + vec2(0.0, e) - uTime * vec2(0.4, 0.2)) * 0.5;
  float viewDist = length(cameraPosition - vWPos);
  float rippleFade = exp(-viewDist * 0.006);
  vec3 N = normalize(vec3((n0 - nx) * 0.55 * rippleFade, 1.0, (n0 - nz) * 0.55 * rippleFade));
  vec2 duv = (vWPos.xz - uOrigin) / uSpan + 0.5;
  float inside = 1.0 - smoothstep(0.36, 0.48, max(abs(duv.x - 0.5), abs(duv.y - 0.5)));
  float bedD = texture2D(uDepthTex, clamp(duv, 0.0, 1.0)).r * 8.0 - 1.0;
  float d = mix(6.0, bedD, inside);
  if (inside > 0.5 && d < -0.3) discard;
  bool under = cameraPosition.y < 0.0;
  if (under) N.y = -N.y;
  vec3 V = normalize(cameraPosition - vWPos);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 sky = mix(uHorizon, uZenith, 0.35);
  vec3 lagoon = mix(uShallow, vec3(0.20, 0.52, 0.50), 0.45);
  vec3 base = mix(lagoon, mix(uShallow, uDeep, 0.6 + 0.4 * n0), smoothstep(0.2, 5.0, d));
  vec3 col = mix(base, sky, clamp(fres * 0.85 + 0.08, 0.0, 1.0));
  // sun glint
  vec3 R = reflect(-V, N);
  float g = pow(max(dot(R, uSunDir), 0.0), 220.0) * 2.6 + pow(max(dot(R, uSunDir), 0.0), 14.0) * 0.18;
  col += uSunColor * g;
  col *= (1.0 - uNight * 0.75);
  float alpha = mix(0.30, 0.90, smoothstep(0.0, 3.0, d));
  // shoreline foam: lapping band that moves in and out, plus soft wet edge
  float thr = 0.42 + 0.22 * sin(uTime * 1.3 + p.x * 0.35 + p.y * 0.2);
  float fn = 0.55 + 0.45 * vnoise(p * 2.2 + uTime * 0.35);
  float foam = smoothstep(thr, thr - 0.3, d) * smoothstep(-0.3, -0.05, d) * fn;
  foam += smoothstep(1.3, 0.9, d) * smoothstep(0.8, 0.9, vnoise(p * 3.1 - uTime * 0.2)) * 0.5 * step(-0.1, d);
  foam = clamp(foam, 0.0, 1.0) * inside * (1.0 - uNight * 0.5);
  col = mix(col, vec3(0.93, 0.97, 0.98) * (1.0 - uNight * 0.6), foam);
  alpha = max(alpha, foam * 0.95);
  if (under) { col = mix(uDeep * 1.4, sky, 0.18 + 0.3 * fres); alpha = 0.92; }
  // manual exp2 fog
  float dist = viewDist;
  float f = 1.0 - exp(-fogDensity * fogDensity * dist * dist);
  col = mix(col, fogColor, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const TN = 64, TSPAN = 96;
export function makeWater(env, world, seaLevel = 0) {
  const tdata = new Uint8Array(TN * TN);
  const tex = new THREE.DataTexture(tdata, TN, TN, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  const origin = new THREE.Vector2(1e9, 1e9);
  function rebuild(cx, cz) {
    for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) {
      const x = cx + ((i + 0.5) / TN - 0.5) * TSPAN, z = cz + ((j + 0.5) / TN - 0.5) * TSPAN;
      const dd = seaLevel - world.height(x, z);
      tdata[j * TN + i] = Math.max(0, Math.min(255, Math.round((dd + 1) / 8 * 255)));
    }
    tex.needsUpdate = true; origin.set(cx, cz);
  }
  const geo = new THREE.PlaneGeometry(5000, 5000, 96, 96);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: env.timeUniform,
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(0xffd9a0) },
    uHorizon: env.horizonUniform,
    uZenith: env.zenithUniform,
    uDeep: { value: new THREE.Color(0x14384a).convertSRGBToLinear() },
    uShallow: { value: new THREE.Color(0x2b6f74).convertSRGBToLinear() },
    uNight: { value: 0 },
    fogColor: { value: new THREE.Color(0xc3d5e2) },
    fogDensity: { value: 0.00085 },
    uDepthTex: { value: tex }, uOrigin: { value: origin }, uSpan: { value: TSPAN },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sky, camPos, scene) {
      mesh.position.set(camPos.x, 0, camPos.z);
      if (Math.hypot(camPos.x - origin.x, camPos.z - origin.y) > 14) rebuild(camPos.x, camPos.z);
      uniforms.uSunDir.value.copy(sky.sunDir);
      uniforms.uSunColor.value.copy(sky.uniforms.uSunTint.value);
      uniforms.uNight.value = sky.uniforms.uNight.value;
      uniforms.fogColor.value.copy(scene.fog.color);
      uniforms.fogDensity.value = scene.fog.density;
    },
  };
}
