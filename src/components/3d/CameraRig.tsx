'use client';

import React, { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { getWaypointAtProgress } from '@/lib/camera-waypoints';
import { DOOR_LAYOUT } from '@/lib/corridor-layout';

interface CameraRigProps {
  scrollRef: React.MutableRefObject<number>;
  mouseRef: React.RefObject<{ x: number; y: number }>;
  lookAtOverride: React.MutableRefObject<[number, number, number] | null>;
}

const DOOR_POSITIONS = DOOR_LAYOUT.map((door) => ({
  x: door.x,
  z: door.z,
  side: door.side,
}));

const _targetPos = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0, 1.2, 0);
const _overrideLook = new THREE.Vector3();
const CORRIDOR_FOV = 50;
const ROOM_FOV = 70;

export default function CameraRig({ scrollRef, mouseRef, lookAtOverride }: CameraRigProps) {
  const prevProgress = useRef(scrollRef.current);
  const enteringDoor = useRef(false);
  const savedPos = useRef(new THREE.Vector3());
  const savedLookAt = useRef(new THREE.Vector3());
  const { camera } = useThree();

  // ---------- Room mode: walk in, look around 360°, walk back out ----------
  const inRoom = useRef(false);
  const room = useRef({ yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, doorYaw: 0, facing: false });

  useEffect(() => {
    // Door-local offset → world (left doors face +x, right doors face -x)
    const roomPoint = (doorX: number, doorZ: number, isLeft: boolean, localX: number, localZ: number) =>
      isLeft
        ? { x: doorX + localZ, z: doorZ - localX }
        : { x: doorX - localZ, z: doorZ + localX };

    const setLookFromYaw = (yaw: number, pitch: number) => {
      _currentLookAt.set(
        camera.position.x + Math.sin(yaw) * Math.cos(pitch) * 5,
        camera.position.y + Math.sin(pitch) * 5,
        camera.position.z - Math.cos(yaw) * Math.cos(pitch) * 5
      );
    };

    const handleEnter = (e: Event) => {
      if (enteringDoor.current || inRoom.current) return;
      const detail = (e as CustomEvent).detail;
      const doorX = detail.doorX as number;
      const doorZ = detail.doorZ as number;
      const isLeft = detail.isLeft as boolean;

      savedPos.current.copy(camera.position);
      savedLookAt.current.copy(_currentLookAt);
      enteringDoor.current = true;

      const faceDoorX = isLeft ? -2 : 2;
      const inside = roomPoint(doorX, doorZ, isLeft, 0, -1.3); // just inside, so the whole room is in view
      const backWallYaw = isLeft ? -Math.PI / 2 : Math.PI / 2;

      const tl = gsap.timeline();
      // 1. line up with the doorway
      tl.to(camera.position, { x: faceDoorX, y: 1.6, z: doorZ, duration: 0.45, ease: 'power2.inOut' }, 0);
      tl.to(_currentLookAt, { x: isLeft ? -3.9 : 3.9, y: 1.55, z: doorZ, duration: 0.45, ease: 'power2.inOut' }, 0);
      // 2. step through the doorway
      tl.to(camera.position, { x: doorX, z: doorZ, duration: 0.35, ease: 'power1.in' });
      tl.to(_currentLookAt, { x: doorX + (isLeft ? -4 : 4), y: 1.7, z: doorZ, duration: 0.35, ease: 'power1.in' }, '<');
      // 3. walk to the middle of the room, widening the lens so the small room reads as a space
      tl.to(camera.position, { x: inside.x, z: inside.z, duration: 0.45, ease: 'power2.out' });
      tl.to(
        camera,
        {
          fov: ROOM_FOV,
          duration: 0.6,
          ease: 'power2.inOut',
          onUpdate: () => (camera as THREE.PerspectiveCamera).updateProjectionMatrix(),
        },
        '<'
      );
      tl.call(() => {
        const r = room.current;
        r.yaw = r.targetYaw = backWallYaw;
        r.pitch = r.targetPitch = 0;
        r.doorYaw = isLeft ? Math.PI / 2 : -Math.PI / 2;
        r.facing = false;
        setLookFromYaw(r.yaw, r.pitch);
        inRoom.current = true;
        window.dispatchEvent(new CustomEvent('doorEntered', { detail: { projectId: detail.projectId } }));
      });
    };

    const handleExit = () => {
      if (!inRoom.current && !enteringDoor.current) return;
      inRoom.current = false;
      enteringDoor.current = true;
      window.dispatchEvent(new CustomEvent('roomFacingDoor', { detail: { facing: false } }));

      // Back out through the doorway (two legs so we never clip a wall)
      const door = DOOR_POSITIONS.reduce((best, d) =>
        Math.abs(d.z - camera.position.z) < Math.abs(best.z - camera.position.z) ? d : best
      );
      const tl = gsap.timeline();
      tl.to(
        camera,
        {
          fov: CORRIDOR_FOV,
          duration: 0.7,
          ease: 'power2.inOut',
          onUpdate: () => (camera as THREE.PerspectiveCamera).updateProjectionMatrix(),
        },
        0
      );
      tl.to(_currentLookAt, { x: door.x * 0.2, y: 1.55, z: door.z, duration: 0.35, ease: 'power2.inOut' }, 0);
      tl.to(camera.position, { x: door.x, y: 1.6, z: door.z, duration: 0.4, ease: 'power1.in' }, '<0.1');
      tl.to(camera.position, {
        x: savedPos.current.x,
        y: savedPos.current.y,
        z: savedPos.current.z,
        duration: 0.5,
        ease: 'power2.out',
      });
      tl.to(_currentLookAt, {
        x: savedLookAt.current.x,
        y: savedLookAt.current.y,
        z: savedLookAt.current.z,
        duration: 0.5,
        ease: 'power2.out',
      }, '<');
      tl.call(() => {
        enteringDoor.current = false;
        window.dispatchEvent(new CustomEvent('roomExited'));
      });
    };

    // ----- 360° look controls (drag, wheel, arrow keys) while inside a room -----
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const isUiTarget = (t: EventTarget | null) =>
      t instanceof Element && Boolean(t.closest('button, a, dialog, input, [data-room-ui]'));

    const onDown = (e: PointerEvent) => {
      if (!inRoom.current || e.button !== 0 || isUiTarget(e.target)) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging || !inRoom.current) return;
      const r = room.current;
      r.targetYaw -= (e.clientX - lastX) * 0.0055;
      r.targetPitch = THREE.MathUtils.clamp(r.targetPitch + (e.clientY - lastY) * 0.004, -0.6, 0.6);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (!inRoom.current) return;
      room.current.targetYaw += (e.deltaX || e.deltaY) * 0.0025;
    };
    const onKey = (e: KeyboardEvent) => {
      if (!inRoom.current || document.querySelector('dialog[open]')) return;
      const r = room.current;
      if (e.key === 'ArrowLeft' || e.key === 'a') r.targetYaw -= 0.3;
      else if (e.key === 'ArrowRight' || e.key === 'd') r.targetYaw += 0.3;
      else if (e.key === 'ArrowUp') r.targetPitch = Math.min(0.6, r.targetPitch + 0.15);
      else if (e.key === 'ArrowDown') r.targetPitch = Math.max(-0.6, r.targetPitch - 0.15);
      else if (e.key === 'Escape') window.dispatchEvent(new CustomEvent('doorExit'));
    };

    window.addEventListener('doorEnter', handleEnter);
    window.addEventListener('doorExit', handleExit);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('doorEnter', handleEnter);
      window.removeEventListener('doorExit', handleExit);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, [camera]);

  useFrame((state, delta) => {
    // Inside a room: smooth 360° look driven by drag / keys / wheel
    if (inRoom.current) {
      const r = room.current;
      const k = 1 - Math.exp(-10 * Math.min(delta, 0.05));
      r.yaw += (r.targetYaw - r.yaw) * k;
      r.pitch += (r.targetPitch - r.pitch) * k;
      const cp = Math.cos(r.pitch);
      _currentLookAt.set(
        state.camera.position.x + Math.sin(r.yaw) * cp * 5,
        state.camera.position.y + Math.sin(r.pitch) * 5,
        state.camera.position.z - Math.cos(r.yaw) * cp * 5
      );
      state.camera.lookAt(_currentLookAt);

      // Tell the HUD when you are looking back at the doorway
      const diff = Math.atan2(Math.sin(r.yaw - r.doorYaw), Math.cos(r.yaw - r.doorYaw));
      const facing = Math.abs(diff) < 0.6;
      if (facing !== r.facing) {
        r.facing = facing;
        window.dispatchEvent(new CustomEvent('roomFacingDoor', { detail: { facing } }));
      }
      return;
    }
    // When entering/inside a door, don't update camera from scroll
    if (enteringDoor.current) {
      state.camera.lookAt(_currentLookAt);
      return;
    }

    const dt = Math.min(delta, 0.05);
    const currentProgress = scrollRef.current;
    const { position } = getWaypointAtProgress(currentProgress);
    _targetPos.copy(position);

    // Mouse look
    const mx = mouseRef.current ? mouseRef.current.x : 0;
    const my = mouseRef.current ? mouseRef.current.y : 0;

    // Gentle head-turn only (was ±63°, which swung the view into the side walls)
    const yaw = mx * Math.PI * 0.11;
    const pitch = my * Math.PI * 0.05;

    _lookDir.set(
      Math.sin(yaw),
      pitch,
      -Math.cos(yaw)
    ).normalize().multiplyScalar(5);

    let targetLookX = _targetPos.x + _lookDir.x;
    let targetLookY = _targetPos.y + _lookDir.y;
    let targetLookZ = _targetPos.z + _lookDir.z;

    // === AUTO-GLANCE: subtly turn camera toward nearby doors ===
    const camZ = _targetPos.z;
    let glanceStrength = 0;
    let glanceX = 0;

    for (const door of DOOR_POSITIONS) {
      const dist = Math.abs(camZ - door.z);
      if (dist < 6) {
        const t = 1 - dist / 6;
        const eased = t * t * (3 - 2 * t);
        if (eased > glanceStrength) {
          glanceStrength = eased;
          glanceX = door.x * 0.4;
        }
      }
    }

    if (glanceStrength > 0.01) {
      targetLookX += glanceX * glanceStrength;
    }

    // lookAt override (from quotes etc)
    if (lookAtOverride.current) {
      _overrideLook.set(...lookAtOverride.current);
      _currentLookAt.lerp(_overrideLook, 1 - Math.exp(-5 * dt));
      if (Math.abs(currentProgress - prevProgress.current) > 0.005) {
        lookAtOverride.current = null;
      }
    } else {
      const blend = 1 - Math.exp(-7 * dt);
      _currentLookAt.x += (targetLookX - _currentLookAt.x) * blend;
      _currentLookAt.y += (targetLookY - _currentLookAt.y) * blend;
      _currentLookAt.z += (targetLookZ - _currentLookAt.z) * blend;
    }

    // Responsive corridor drift (Lenis already smooths the scroll itself, so a
    // second heavy damping layer here only added perceived input lag)
    const posLambda = 1 - Math.exp(-7.5 * dt);
    state.camera.position.lerp(_targetPos, posLambda);
    state.camera.lookAt(_currentLookAt);

    prevProgress.current = currentProgress;
  });

  return null;
}
