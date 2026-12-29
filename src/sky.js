import * as THREE from 'three';
import { DEG } from './util.js';
export const SKIES = {
  morning: { tr: 'Sabah', el: 16, az: 60, sun: [1, .80, .58], si: 3.4, top: [.16, .31, .56], hor: [.80, .74, .66], fog: .00105, cloud: .42, amb: .85, exp: 1 },
  noon:    { tr: 'Öğle', el: 52, az: 40, sun: [1, .95, .86], si: 3.9, top: [.11, .27, .56], hor: [.64, .74, .84], fog: .0007, cloud: .45, amb: 1, exp: .95 },
  sunset:  { tr: 'Gün batımı', el: 8, az: 285, sun: [1, .56, .28], si: 3.3, top: [.13, .20, .40], hor: [.90, .56, .34], fog: .0011, cloud: .5, amb: .75, exp: 1.08 },
  rain:    { tr: 'Yağmur', el: 42, az: 120, sun: [.78, .84, .92], si: .8, top: [.27, .31, .36], hor: [.50, .54, .57], fog: .0026, cloud: .98, amb: 1.25, exp: 1.05, rain: 1 },
  fog:     { tr: 'Sis', el: 24, az: 90, sun: [1, .90, .78], si: 1.5, top: [.45, .50, .55], hor: [.70, .71, .70], fog: .0052, cloud: .85, amb: 1.2, exp: 1 },
};
export class Sky {
  constructor(scene, renderer, U) {
    this.scene = scene; this.r = renderer; this.U = U;
    this.uni = { sd: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color() }, tp: { value: new THREE.Color() }, hz: { value: new THREE.Color() }, cl: { value: .4 }, uT: U.time };
    this.mat = new THREE.ShaderMaterial({ defines: { OCT: 5 }, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uni, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 sd,sc,tp,hz;uniform float cl,uT;
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*7.13);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<OCT;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.),m=max(dot(v,sd),0.);
        vec3 c=mix(hz,tp,pow(1.-exp(-y*4.2),.85));c+=sc*(pow(m,7.)*.13+pow(m,60.)*.35)*(1.-cl*.75);
        if(v.y>.015){vec2 p=v.xz/(v.y+.12)*1.25+uT*.004;float a=fb(p),b=fb(p+sd.xz*.22);float k=smoothstep(1.-cl-.28,1.-cl+.24,a+.08);
          vec3 cc=mix(hz*.62+tp*.12,vec3(1.)*.35+sc*.8,clamp(.55+(a-b)*2.6,0.,1.));cc=mix(cc,hz*.8,cl*cl*.65);cc+=sc*pow(m,12.)*.5*(1.-k*.6);c=mix(c,cc,k*smoothstep(.015,.2,v.y)*.92);c+=sc*smoothstep(.99955,.9998,m)*9.*(1.-k);}
        else c=mix(c,hz*.55,smoothstep(0.,-.2,v.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = 50; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x4a4430, .5); scene.add(this.hemi); this.dir = this.uni.sd.value;
    scene.fog = new THREE.FogExp2(0xffffff, .001);
    const r = 700; const g = new THREE.BufferGeometry(), P = []; for (let i = 0; i < 1800; i++) { const x = Math.random() * 40 - 20, y = Math.random() * 18, z = Math.random() * 40 - 20; P.push(x, y, z, x + .03, y + .55, z); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.time, cp: { value: new THREE.Vector3() } }, vertexShader: 'uniform float uT;uniform vec3 cp;varying float a;void main(){vec3 p=position;float top=0.;p.y=mod(p.y-uT*21.-cp.y,18.)-7.;p.x=mod(p.x-cp.x,40.)-20.;p.z=mod(p.z-cp.z,40.)-20.;a=1.-smoothstep(8.,20.,length(p.xz));gl_Position=projectionMatrix*viewMatrix*vec4(p+cp,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.75,.8,.86,a*.32);}' }));
    this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
  }
  set(k) {
    const s = this.cur = SKIES[k], a = s.az * DEG, e = s.el * DEG; this.dir.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
    this.uni.sc.value.setRGB(...s.sun); this.uni.tp.value.setRGB(...s.top); this.uni.hz.value.setRGB(...s.hor); this.uni.cl.value = s.cloud;
    this.sun.color.setRGB(...s.sun); this.sun.intensity = s.si; this.hemi.color.setRGB(...s.hor); this.hemi.intensity = .35 * s.amb; this.scene.fog.color.setRGB(...s.hor).multiplyScalar(.92); this.scene.fog.density = s.fog; this.r.toneMappingExposure = s.exp;
    this.rain.visible = !!s.rain; this.U.wet.value = s.rain ? 1 : 0;
    const es = new THREE.Scene(), dome = new THREE.Mesh(this.dome.geometry, this.mat), pm = new THREE.PMREMGenerator(this.r), tm = this.r.toneMapping; es.add(dome); this.r.toneMapping = THREE.NoToneMapping;
    const rt = pm.fromScene(es, .02, .1, 100); this.r.toneMapping = tm; this.env?.dispose(); this.env = rt; this.light(); this.scene.environmentIntensity = .62 * s.amb; pm.dispose();
  }
  // Telefonda çevre yansıması yerine sade gök ışığı
  light() { const s = this.cur; if (!s) return; this.scene.environment = this.lite ? null : this.env.texture; this.hemi.intensity = (this.lite ? 3.1 : .35) * s.amb; this.hemi.groundColor.set(this.lite ? 0x7a7462 : 0x4a4430); if (this.lite) this.hemi.color.setRGB(...s.hor.map((v, i) => v * .8 + s.top[i] * .2)); else this.hemi.color.setRGB(...s.hor); }
  setLite(l) { if (this.lite === l) return; this.lite = l; this.mat.defines.OCT = l ? 3 : 5; this.mat.needsUpdate = true; this.light(); }
  shadow(size) { this.sun.castShadow = size > 0; if (!size) return; const s = this.sun.shadow; if (s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; } s.bias = -.0006; s.normalBias = .05; }
  update(cam, focus, ext = 75) {
    const s = this.sun.shadow, c = s.camera; if (c.right !== ext) { c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 700; c.updateProjectionMatrix(); }
    const q = ext * 2 / (s.mapSize.x || 1024) * 4, x = Math.round(focus.x / q) * q, y = Math.round(focus.y / q) * q, z = Math.round(focus.z / q) * q;
    this.sun.target.position.set(x, y, z); this.sun.position.set(x, y, z).addScaledVector(this.dir, 340); this.rain.material.uniforms.cp.value.copy(cam.position);
  }
}
