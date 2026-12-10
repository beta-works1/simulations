/* ======================================================================
   INPUT — controllers, tracked hands and the mouse, as one kind of "pointer".
   A pointer has a ray (origin + direction) and, in VR, a grab point in the
   hand. Pressing near a grabbable object grabs it directly; otherwise the ray
   picks what it points at, like a laser pointer.
   ====================================================================== */
import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { CONFIG } from './config.js';

const tmpM = new THREE.Matrix4();

export class Input {
  /* hooks: {
       targets(): [{ object, type, id? }]   things the ray can hit (layer 0 meshes)
       grabbables(): [{ type, pos: Vector3, radius }]   things a hand can grab directly
       press(pointer, hit), grabMove(pointer), release(pointer),
       teleport(point), turned(), scrub(amount), buttonA()
     } */
  constructor(renderer, camera, rig, scene, hooks) {
    this.renderer = renderer; this.camera = camera; this.rig = rig; this.scene = scene; this.hooks = hooks;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 40;
    this.pointers = [];
    this.makeXRPointers();
    this.makeMouse();
    this.makeFader();
    this.makeArc();
  }

  /* ---------------- VR controllers and hands ---------------- */
  makeXRPointers() {
    const hands = new XRHandModelFactory();
    for (let i = 0; i < 2; i++) {
      const ray = this.renderer.xr.getController(i);
      const grip = this.renderer.xr.getControllerGrip(i);
      const hand = this.renderer.xr.getHand(i);
      this.rig.add(ray, grip, hand);
      hand.add(hands.createHandModel(hand, 'spheres'));

      // a slim controller body (no model download needed)
      const body = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.09, 6, 16),
        new THREE.MeshStandardMaterial({ color: 0x1c2330, metalness: 0.4, roughness: 0.45 }));
      shell.rotation.x = Math.PI / 2 - 0.5; shell.position.set(0, -0.012, 0.045);
      const tip = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x45d0ff, toneMapped: false }));
      tip.rotation.x = Math.PI / 2 - 0.5; tip.position.set(0, 0.012, -0.012);
      body.add(shell, tip);
      grip.add(body);

      // laser + cursor
      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
      const laser = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.8, toneMapped: false }));
      laser.scale.z = 2;
      ray.add(laser);
      const cursor = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.011, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false, transparent: true }));
      cursor.renderOrder = 50; cursor.visible = false;
      this.scene.add(cursor);

      const p = {
        kind: 'xr', index: i, ray, grip, hand, body, laser, cursor, source: null,
        origin: new THREE.Vector3(), dir: new THREE.Vector3(), grabPoint: new THREE.Vector3(),
        down: false, hit: null, grab: null, stick: { turnArmed: true, aiming: false }, aBtn: false,
      };
      ray.addEventListener('connected', e => {
        p.source = e.data;
        const isHand = !!e.data.hand;
        body.visible = !isHand;
        laser.visible = true;
      });
      ray.addEventListener('disconnected', () => { p.source = null; p.cursor.visible = false; this.release(p); });
      ray.addEventListener('selectstart', () => this.pressStart(p));
      ray.addEventListener('selectend', () => this.release(p));
      ray.addEventListener('squeezestart', () => this.pressStart(p, true));
      ray.addEventListener('squeezeend', () => this.release(p));
      this.pointers.push(p);
    }
  }

  /* ---------------- mouse + keyboard (no headset) ---------------- */
  makeMouse() {
    const el = this.renderer.domElement;
    const p = { kind: 'mouse', origin: new THREE.Vector3(), dir: new THREE.Vector3(), down: false, hit: null, grab: null,
      ndc: new THREE.Vector2(), inside: false, look: null };
    this.mouse = p;
    this.pointers.push(p);
    this.yaw = 0; this.pitch = -0.12;
    this.keys = new Set();
    const toNdc = e => {
      const r = el.getBoundingClientRect();
      p.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    el.addEventListener('pointermove', e => {
      toNdc(e); p.inside = true;
      if (p.look) {
        this.yaw -= (e.clientX - p.look.x) * 0.0042;
        this.pitch = THREE.MathUtils.clamp(this.pitch - (e.clientY - p.look.y) * 0.0042, -1.3, 1.3);
        p.look.x = e.clientX; p.look.y = e.clientY;
      }
    });
    el.addEventListener('pointerleave', () => { p.inside = false; });
    el.addEventListener('pointerdown', e => {
      if (this.renderer.xr.isPresenting) return;
      toNdc(e); this.updateMouseRay();
      el.setPointerCapture(e.pointerId);
      const hit = this.pick(p);
      if (hit && hit.type !== 'floor') { p.hit = hit; this.pressStart(p); }
      else p.look = { x: e.clientX, y: e.clientY };
    });
    const up = () => { if (p.look) p.look = null; else this.release(p); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    addEventListener('keydown', e => {
      if (this.renderer.xr.isPresenting) return;
      this.keys.add(e.code);
      if (e.code === 'Space') { e.preventDefault(); this.hooks.buttonA(); }
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
  }

  updateMouseRay() {
    const p = this.mouse;
    this.raycaster.setFromCamera(p.ndc, this.camera);
    p.origin.copy(this.raycaster.ray.origin);
    p.dir.copy(this.raycaster.ray.direction);
  }

  /* ---------------- shared ---------------- */
  pick(p) {
    this.raycaster.set(p.origin, p.dir);
    const list = this.hooks.targets();
    const objs = list.map(t => t.object);
    const hits = this.raycaster.intersectObjects(objs, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !objs.includes(o)) o = o.parent;
      const t = list.find(x => x.object === o);
      if (t && o.visible !== false) return { ...t, point: h.point, uv: h.uv, distance: h.distance, face: h.face };
    }
    return null;
  }

  directGrabCandidate(p) {
    if (p.kind !== 'xr') return null;
    let best = null, bestD = Infinity;
    for (const g of this.hooks.grabbables()) {
      const d = g.pos.distanceTo(p.grabPoint) - g.radius;
      if (d < 0.07 && d < bestD) { best = g; bestD = d; }
    }
    return best;
  }

  pressStart(p, squeeze = false) {
    if (p.grab) return;
    p.down = true;
    const near = this.directGrabCandidate(p);
    if (near) { p.grab = { type: near.type, direct: true }; this.hooks.press(p, { type: near.type, direct: true }); this.buzz(p, 0.4, 25); return; }
    if (squeeze) return;   // squeeze only grabs things in reach
    const hit = p.hit || this.pick(p);
    if (!hit) return;
    const handled = this.hooks.press(p, hit);
    if (handled === 'grab') { p.grab = { type: hit.type, direct: false }; this.buzz(p, 0.3, 20); }
  }

  release(p) {
    p.down = false;
    if (p.grab) { this.hooks.release(p); p.grab = null; }
  }

  buzz(p, strength = 0.5, ms = 30) {
    const h = p.source && p.source.gamepad && p.source.gamepad.hapticActuators && p.source.gamepad.hapticActuators[0];
    if (h && h.pulse) h.pulse(strength, ms);
  }
  buzzAll(strength, ms) { this.pointers.forEach(p => p.grab && this.buzz(p, strength, ms)); }

  /* ---------------- comfort: fade to black when teleporting ---------------- */
  makeFader() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 8),
      new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    m.renderOrder = 999;
    this.camera.add(m);
    this.fader = m; this.fade = 0; this.fadeAction = null;
  }
  teleportTo(pt) {
    if (this.fadeAction) return;
    this.fadeAction = { t: 0, pt: pt.clone(), done: false };
  }
  applyTeleport(pt) {
    const head = new THREE.Vector3();
    this.camera.getWorldPosition(head);
    this.rig.position.x += pt.x - head.x;
    this.rig.position.z += pt.z - head.z;
    this.hooks.teleport(pt);
  }

  /* ---------------- teleport arc ---------------- */
  makeArc() {
    const n = 40;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.arc = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x45d0ff, transparent: true, opacity: 0.9, toneMapped: false }));
    this.arc.frustumCulled = false; this.arc.visible = false;
    this.arcMarker = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.18, 40),
      new THREE.MeshBasicMaterial({ color: 0x45d0ff, toneMapped: false, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    this.arcMarker.rotation.x = -Math.PI / 2; this.arcMarker.visible = false;
    this.scene.add(this.arc, this.arcMarker);
    this.arcN = n; this.arcTarget = null;
  }
  aimArc(p) {
    const pos = this.arc.geometry.attributes.position;
    const o = p.origin.clone(), v = p.dir.clone().multiplyScalar(6.5), g = new THREE.Vector3(0, -9.8, 0);
    let land = null, k = 0;
    const dt = 0.03;
    for (; k < this.arcN; k++) {
      pos.setXYZ(k, o.x, o.y, o.z);
      if (o.y <= 0.01 && k > 0) { land = o.clone(); land.y = 0; break; }
      v.addScaledVector(g, dt); o.addScaledVector(v, dt);
    }
    for (let j = k + 1; j < this.arcN; j++) pos.setXYZ(j, o.x, o.y, o.z);
    pos.needsUpdate = true;
    const ok = land && Math.hypot(land.x, land.z) <= CONFIG.DECK_FLOOR_R;
    this.arc.material.color.set(ok ? 0x45d0ff : 0xff5577);
    this.arc.visible = true;
    this.arcMarker.visible = !!ok;
    if (ok) this.arcMarker.position.set(land.x, 0.02, land.z);
    this.arcTarget = ok ? land : null;
  }

  snapTurn(sign) {
    const head = new THREE.Vector3();
    this.camera.getWorldPosition(head);
    const a = -sign * Math.PI / 6;
    // rotate the rig about the head, so you turn on the spot
    this.rig.position.sub(head).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(head);
    this.rig.rotation.y += a;
    this.hooks.turned();
  }

  /* ---------------- per frame ---------------- */
  update(dt) {
    const xr = this.renderer.xr.isPresenting;

    // fade for teleports
    if (this.fadeAction) {
      const f = this.fadeAction; f.t += dt;
      if (!f.done && f.t >= 0.14) { this.applyTeleport(f.pt); f.done = true; }
      this.fader.material.opacity = f.t < 0.14 ? f.t / 0.14 : Math.max(0, 1 - (f.t - 0.14) / 0.18);
      if (f.t > 0.32) { this.fadeAction = null; this.fader.material.opacity = 0; }
    }

    if (!xr) {
      // desktop: look with the mouse, walk with WASD (kept on the deck)
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
      const mv = new THREE.Vector3();
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mv.add(f);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mv.sub(f);
      if (this.keys.has('KeyD')) mv.add(r);
      if (this.keys.has('KeyA')) mv.sub(r);
      if (mv.lengthSq()) {
        mv.normalize().multiplyScalar(dt * 1.6);
        const np = this.rig.position.clone().add(mv);
        const rr = Math.hypot(np.x, np.z);
        if (rr > CONFIG.DECK_FLOOR_R) np.multiplyScalar(CONFIG.DECK_FLOOR_R / rr);
        this.rig.position.copy(np);
        this.hooks.teleport(np, true);
      }
      if (this.keys.has('ArrowLeft')) this.hooks.scrub(-dt * 1.2);
      if (this.keys.has('ArrowRight')) this.hooks.scrub(dt * 1.2);
      const p = this.mouse;
      if (p.inside || p.grab) {
        this.updateMouseRay();
        if (p.grab) this.hooks.grabMove(p);
        else p.hit = p.look ? null : this.pick(p);
      } else p.hit = null;
      this.pointers.forEach(q => { if (q.kind === 'xr') { q.cursor.visible = false; } });
      this.arc.visible = this.arcMarker.visible = false;
      return;
    }

    for (const p of this.pointers) {
      if (p.kind !== 'xr') continue;
      if (!p.source) { p.cursor.visible = false; continue; }
      p.ray.updateMatrixWorld();
      tmpM.identity().extractRotation(p.ray.matrixWorld);
      p.origin.setFromMatrixPosition(p.ray.matrixWorld);
      p.dir.set(0, 0, -1).applyMatrix4(tmpM).normalize();
      // grab point: pinch point for hands, grip for controllers
      if (p.source.hand && p.hand.joints && p.hand.joints['index-finger-tip'] && p.hand.joints['thumb-tip']) {
        const a = new THREE.Vector3(), b = new THREE.Vector3();
        p.hand.joints['index-finger-tip'].getWorldPosition(a);
        p.hand.joints['thumb-tip'].getWorldPosition(b);
        p.grabPoint.copy(a).add(b).multiplyScalar(0.5);
      } else {
        p.grip.getWorldPosition(p.grabPoint);
      }

      if (p.grab) this.hooks.grabMove(p);
      p.hit = p.grab ? null : this.pick(p);
      const near = !p.grab && this.directGrabCandidate(p);
      p.near = near;
      const len = p.hit ? p.hit.distance : 2.5;
      p.laser.scale.z = len;
      p.laser.visible = !p.grab && !near && !p.stick.aiming;
      p.cursor.visible = !!p.hit && !p.stick.aiming;
      if (p.hit) {
        p.cursor.position.copy(p.hit.point);
        p.cursor.lookAt(p.origin);
      }

      // thumbsticks / buttons
      const gp = p.source.gamepad;
      if (gp && gp.axes && gp.axes.length >= 4) {
        const ax = gp.axes[2], ay = gp.axes[3];
        const right = p.source.handedness !== 'left';
        if (right) {
          if (Math.abs(ax) > 0.7 && p.stick.turnArmed && !p.stick.aiming) { this.snapTurn(Math.sign(ax)); p.stick.turnArmed = false; }
          if (Math.abs(ax) < 0.3) p.stick.turnArmed = true;
          if (ay < -0.6) { p.stick.aiming = true; this.aimArc(p); }
          else if (p.stick.aiming && ay > -0.3) {
            p.stick.aiming = false;
            this.arc.visible = this.arcMarker.visible = false;
            if (this.arcTarget) this.teleportTo(this.arcTarget);
          }
        } else if (Math.abs(ax) > 0.15) {
          this.hooks.scrub(ax * dt * 1.4, p);
        }
        const a = gp.buttons[4] && gp.buttons[4].pressed;
        if (a && !p.aBtn) this.hooks.buttonA();
        p.aBtn = a;
      }
    }
  }
}
