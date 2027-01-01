/**
 * Unified Cross-Device Input Controller (PC Pointer Lock + Mobile Touch).
 * Auto-detects touch devices and seamlessly supports both desktop & phone/tablet play.
 */
import { WEAPON_ORDER } from "./config.js";

export class Controls {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.isTouch =
      "ontouchstart" in window ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      window.matchMedia("(pointer: coarse)").matches;

    this.active = false; // True when actively playing (not in lobby/pause)
    this.pointerLocked = false;

    this.yaw = 0;
    this.pitch = 0;
    this.mouseSens = 0.0022;
    this.touchSens = 0.0048;

    this.keys = new Set();
    this.mouseDown = false;
    this.touchShoot = false;
    this.touchJump = false;
    this.touchReload = false;
    this.scoreboardHeld = false;

    this.selectedWeapon = "ar";
    this.moveStick = { active: false, id: null, startX: 0, startY: 0, x: 0, y: 0 };
    this.aimTouch = { active: false, id: null, lastX: 0, lastY: 0 };

    // DOM elements for mobile overlay
    this.mobileEl = document.getElementById("mobile-controls");
    this.stickBase = document.getElementById("touch-stick-base");
    this.stickKnob = document.getElementById("touch-stick-knob");
    this.aimZone = document.getElementById("touch-aim-zone");
    this.btnFire = document.getElementById("touch-fire");
    this.btnJump = document.getElementById("touch-jump");
    this.btnReload = document.getElementById("touch-reload");
    this.btnSwitch = document.getElementById("touch-switch");

    this._bindKeyboardMouse();
    this._bindTouch();
  }

  setActive(active) {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.mouseDown = false;
      this.touchShoot = false;
      this.touchJump = false;
      this.touchReload = false;
      this.scoreboardHeld = false;
      this.moveStick.active = false;
      this.moveStick.x = 0;
      this.moveStick.y = 0;
      this._resetStickVisual();
      this.exitPointerLock();
    }
    this._updateMobileVisibility();
  }

  _updateMobileVisibility() {
    if (!this.mobileEl) return;
    if (this.isTouch && this.active) {
      this.mobileEl.classList.remove("hidden");
    } else {
      this.mobileEl.classList.add("hidden");
    }
  }

  setAngles(yaw, pitch) {
    this.yaw = yaw;
    this.pitch = Math.max(-1.48, Math.min(1.48, pitch));
  }

  addRecoil(amount) {
    this.pitch = Math.min(1.48, this.pitch + amount);
  }

  setWeapon(weaponId) {
    if (WEAPON_ORDER.includes(weaponId) && this.selectedWeapon !== weaponId) {
      this.selectedWeapon = weaponId;
      if (this.callbacks.onWeaponSwitch) {
        this.callbacks.onWeaponSwitch(weaponId);
      }
    }
  }

  cycleWeapon() {
    const idx = WEAPON_ORDER.indexOf(this.selectedWeapon);
    const next = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
    this.setWeapon(next);
  }

  requestPointerLock() {
    if (this.isTouch) return;
    if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
      try {
        const res = this.canvas.requestPointerLock();
        if (res && typeof res.catch === "function") res.catch(() => {});
      } catch {
        // Ignore browser rejections when tab not focused
      }
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
  }

  _bindKeyboardMouse() {
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === this.canvas;
      this.pointerLocked = locked;
      if (!locked && this.active && !this.isTouch && this.callbacks.onPause) {
        this.callbacks.onPause();
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (!this.active || this.isTouch) return;
      if (!this.pointerLocked) return;
      this.yaw -= e.movementX * this.mouseSens;
      this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch - e.movementY * this.mouseSens));
    });

    this.canvas.addEventListener("mousedown", (e) => {
      if (!this.active || this.isTouch) return;
      if (!this.pointerLocked) {
        this.requestPointerLock();
        return;
      }
      if (e.button === 0) this.mouseDown = true;
    });

    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouseDown = false;
    });

    window.addEventListener("keydown", (e) => {
      if (["Space", "Tab"].includes(e.code) && this.active) {
        e.preventDefault();
      }

      if (!this.active) return;

      if (e.code === "Tab") {
        this.scoreboardHeld = true;
        if (this.callbacks.onScoreboard) this.callbacks.onScoreboard(true);
        return;
      }

      if (e.code === "Escape") {
        if (this.callbacks.onPause) this.callbacks.onPause();
        return;
      }

      this.keys.add(e.code);

      if (e.code === "Digit1") this.setWeapon("ar");
      else if (e.code === "Digit2") this.setWeapon("shotgun");
      else if (e.code === "Digit3") this.setWeapon("sniper");
      else if (e.code === "KeyR" && this.callbacks.onReload) this.callbacks.onReload();
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "Tab") {
        this.scoreboardHeld = false;
        if (this.callbacks.onScoreboard) this.callbacks.onScoreboard(false);
        return;
      }
      this.keys.delete(e.code);
    });

    window.addEventListener("wheel", (e) => {
      if (!this.active || this.isTouch || !this.pointerLocked) return;
      if (e.deltaY > 0) this.cycleWeapon();
      else if (e.deltaY < 0) {
        const idx = WEAPON_ORDER.indexOf(this.selectedWeapon);
        const prev = WEAPON_ORDER[(idx - 1 + WEAPON_ORDER.length) % WEAPON_ORDER.length];
        this.setWeapon(prev);
      }
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouseDown = false;
      this.scoreboardHeld = false;
    });
  }

  _resetStickVisual() {
    if (this.stickKnob) {
      this.stickKnob.style.transform = "translate(0px, 0px)";
    }
  }

  _bindTouch() {
    if (this.stickBase) {
      const maxR = 44;
      this.stickBase.addEventListener(
        "touchstart",
        (e) => {
          e.preventDefault();
          const t = e.changedTouches[0];
          const rect = this.stickBase.getBoundingClientRect();
          this.moveStick.active = true;
          this.moveStick.id = t.identifier;
          this.moveStick.startX = rect.left + rect.width / 2;
          this.moveStick.startY = rect.top + rect.height / 2;
        },
        { passive: false }
      );

      this.stickBase.addEventListener(
        "touchmove",
        (e) => {
          e.preventDefault();
          if (!this.moveStick.active) return;
          for (const t of e.changedTouches) {
            if (t.identifier !== this.moveStick.id) continue;
            let dx = t.clientX - this.moveStick.startX;
            let dy = t.clientY - this.moveStick.startY;
            const dist = Math.hypot(dx, dy);
            if (dist > maxR) {
              dx = (dx / dist) * maxR;
              dy = (dy / dist) * maxR;
            }
            this.moveStick.x = dx / maxR;
            this.moveStick.y = -dy / maxR; // up = +forward
            if (this.stickKnob) {
              this.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
            }
          }
        },
        { passive: false }
      );

      const endStick = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.moveStick.id) {
            this.moveStick.active = false;
            this.moveStick.id = null;
            this.moveStick.x = 0;
            this.moveStick.y = 0;
            this._resetStickVisual();
          }
        }
      };
      this.stickBase.addEventListener("touchend", endStick, { passive: true });
      this.stickBase.addEventListener("touchcancel", endStick, { passive: true });
    }

    if (this.aimZone) {
      this.aimZone.addEventListener(
        "touchstart",
        (e) => {
          e.preventDefault();
          if (this.aimTouch.active) return;
          const t = e.changedTouches[0];
          this.aimTouch.active = true;
          this.aimTouch.id = t.identifier;
          this.aimTouch.lastX = t.clientX;
          this.aimTouch.lastY = t.clientY;
        },
        { passive: false }
      );

      this.aimZone.addEventListener(
        "touchmove",
        (e) => {
          e.preventDefault();
          for (const t of e.changedTouches) {
            if (t.identifier !== this.aimTouch.id) continue;
            const dx = t.clientX - this.aimTouch.lastX;
            const dy = t.clientY - this.aimTouch.lastY;
            this.aimTouch.lastX = t.clientX;
            this.aimTouch.lastY = t.clientY;
            this.yaw -= dx * this.touchSens;
            this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch - dy * this.touchSens));
          }
        },
        { passive: false }
      );

      const endAim = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.aimTouch.id) {
            this.aimTouch.active = false;
            this.aimTouch.id = null;
          }
        }
      };
      this.aimZone.addEventListener("touchend", endAim, { passive: true });
      this.aimZone.addEventListener("touchcancel", endAim, { passive: true });
    }

    const bindHoldBtn = (el, setter) => {
      if (!el) return;
      el.addEventListener(
        "touchstart",
        (e) => {
          e.preventDefault();
          setter(true);
          el.classList.add("pressed");
        },
        { passive: false }
      );
      const release = (e) => {
        e.preventDefault();
        setter(false);
        el.classList.remove("pressed");
      };
      el.addEventListener("touchend", release, { passive: false });
      el.addEventListener("touchcancel", release, { passive: false });
    };

    bindHoldBtn(this.btnFire, (v) => (this.touchShoot = v));
    bindHoldBtn(this.btnJump, (v) => (this.touchJump = v));
    bindHoldBtn(this.btnReload, (v) => {
      this.touchReload = v;
      if (v && this.callbacks.onReload) this.callbacks.onReload();
    });

    if (this.btnSwitch) {
      this.btnSwitch.addEventListener(
        "touchstart",
        (e) => {
          e.preventDefault();
          this.cycleWeapon();
          this.btnSwitch.classList.add("pressed");
        },
        { passive: false }
      );
      this.btnSwitch.addEventListener("touchend", () => {
        this.btnSwitch.classList.remove("pressed");
      });
    }
  }

  getInput(seq) {
    let moveX = 0;
    let moveZ = 0;

    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) moveX += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) moveX -= 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveZ += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveZ -= 1;

    if (this.moveStick.active) {
      moveX = this.moveStick.x;
      moveZ = this.moveStick.y;
    }

    const sprint =
      this.keys.has("ShiftLeft") ||
      this.keys.has("ShiftRight") ||
      (this.moveStick.active && this.moveStick.y > 0.88);

    return {
      type: "input",
      seq,
      moveX: Number(moveX.toFixed(3)),
      moveZ: Number(moveZ.toFixed(3)),
      yaw: Number(this.yaw.toFixed(4)),
      pitch: Number(this.pitch.toFixed(4)),
      jump: this.keys.has("Space") || this.touchJump,
      sprint,
      shoot: this.mouseDown || this.touchShoot,
      reload: this.keys.has("KeyR") || this.touchReload,
      weapon: this.selectedWeapon,
    };
  }
}
