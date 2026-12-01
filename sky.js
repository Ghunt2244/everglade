// EVERGLADE - sky dome, sun/moon lighting, time of day
import * as THREE from 'three';
import { DAY_LENGTH, START_TIME } from './config.js';

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w; // push to far plane
}`;

const SKY_FRAG = /* glsl */`
varying vec3 vDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunTint;
uniform float uGlow;
uniform float uSunI;
uniform float uNight;
uniform float uMoonI;
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main(){
  vec3 dir = normalize(vDir);
  float y = max(dir.y, -0.08);
  vec3 col = mix(uHorizon, uZenith, pow(clamp(y * 1.25, 0.0, 1.0), 0.55));
  float s = max(dot(dir, uSunDir), 0.0);
  col += uSunTint * (pow(s, 750.0) * 3.2 + pow(s, 9.0) * uGlow) * uSunI;
  vec3 md = -uSunDir;
  float m = max(dot(dir, md), 0.0);
  col += vec3(0.82, 0.87, 0.95) * (smoothstep(0.99955, 0.99985, m) * 1.5 + pow(m, 28.0) * 0.05) * uMoonI;
  if (uNight > 0.002) {
    vec3 sp = floor(dir * 230.0);
    float h = hash13(sp);
    float star = smoothstep(0.9975, 1.0, h);
    float tw = 0.72 + 0.28 * sin(h * 97.0);
    col += vec3(0.85, 0.9, 1.0) * star * tw * uNight * smoothstep(0.0, 0.18, dir.y);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export class SkyRig {
  constructor(scene, quality) {
    this.scene = scene;
    this.time = START_TIME;
    this.paused = true;

    this.uniforms = {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunTint: { value: new THREE.Color(0xffd9a0) },
      uGlow: { value: 0.4 },
      uSunI: { value: 1 },
      uNight: { value: 0 },
      uMoonI: { value: 0 },
    };
    const geo = new THREE.SphereGeometry(4200, 32, 16);
    const mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.dome = new THREE.Mesh(geo, mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = quality.shadow > 0;
    const s = quality.shadowArea;
    const cam = this.sun.shadow.camera;
    cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s;
    cam.near = 1; cam.far = 1400;
    this.sun.shadow.mapSize.set(quality.shadow, quality.shadow);
    this.sun.shadow.bias = -0.00015;
    this.sun.shadow.normalBias = 3.0;
    if ('intensity' in this.sun.shadow) this.sun.shadow.intensity = 0.8;
    this.target = new THREE.Object3D();
    scene.add(this.target);
    this.sun.target = this.target;
    scene.add(this.sun);

    this.moon = new THREE.DirectionalLight(0x93a7c8, 0);
    scene.add(this.moon);
    this.moon.target = this.target;

    this.hemi = new THREE.HemisphereLight(0xbcd6ee, 0x5d6a4c, 0.55);
    scene.add(this.hemi);

    scene.fog = new THREE.FogExp2(0xc3d5e2, 0.00085);
    this.fogColor = new THREE.Color();
    this.cloudTint = new THREE.Color();
    this.sunDir = new THREE.Vector3();
    this.elev = 0;
    this.golden = 0;
  }

  advance(dt) { if (!this.paused) this.time = (this.time + dt / DAY_LENGTH) % 1; }

  update(camPos) {
    const ang = (this.time - 0.25) * Math.PI * 2;
    const elev = Math.sin(ang);
    const az = Math.cos(ang);
    this.elev = elev;
    const sd = this.sunDir.set(az * 0.82, elev, 0.57 * az + 0.31).normalize();
    this.uniforms.uSunDir.value.copy(sd);

    const dayMix = smooth(-0.05, 0.35, elev);
    const golden = clamp01(1 - Math.abs(elev - 0.02) * 3.0) * dayMix;
    this.golden = golden;
    const nf = smooth(0.04, -0.2, elev);

    const zen = new THREE.Color(0x080d18).lerp(new THREE.Color(0x1e4f9e), dayMix);
    const dayHor = new THREE.Color(0xa4c2e0).lerp(new THREE.Color(0xf8a44f), golden);
    const hor = new THREE.Color(0x0e1621).lerp(dayHor, dayMix);
    this.uniforms.uZenith.value.copy(zen);
    this.uniforms.uHorizon.value.copy(hor);
    this.uniforms.uSunTint.value.set(0xffe7c4).lerp(new THREE.Color(0xff9e56), golden);
    this.uniforms.uGlow.value = 0.10 + golden * 0.38;
    this.uniforms.uSunI.value = smooth(-0.1, 0.015, elev);
    this.uniforms.uNight.value = nf;
    this.uniforms.uMoonI.value = nf;

    // sun light
    const sunI = smooth(-0.07, 0.12, elev) * 2.9;
    this.sun.intensity = sunI;
    this.sun.color.set(0xfff4e0).lerp(new THREE.Color(0xffab63), clamp01(golden * 1.2));
    const px = Math.round(camPos.x / 4) * 4, pz = Math.round(camPos.z / 4) * 4;
    this.target.position.set(px, 0, pz);
    this.sun.position.set(px + sd.x * 620, sd.y * 620 + 40, pz + sd.z * 620);
    this.sun.visible = sunI > 0.001;

    // moon light
    this.moon.intensity = nf * 0.9;
    this.moon.position.set(px - sd.x * 500, -sd.y * 500 + 60, pz - sd.z * 500);
    this.moon.visible = nf > 0.001;
    this.moon.castShadow = false;

    // hemisphere
    this.hemi.intensity = 0.42 + dayMix * 0.5;
    this.hemi.color.copy(zen).lerp(new THREE.Color(0xcfe2f2), 0.6);
    this.hemi.groundColor.set(0x5d6a4c).multiplyScalar(0.4 + dayMix * 0.6);

    // fog
    this.fogColor.copy(hor).lerp(zen, 0.22);
    this.scene.fog.color.copy(this.fogColor);
    this.scene.fog.density = 0.00068 * (1 + nf * 0.6);

    this.cloudTint.set(0x1c2733).lerp(new THREE.Color(0xf2f5f8).lerp(new THREE.Color(0xffd9ae), golden), dayMix);

    this.dome.position.copy(camPos);
  }
}
