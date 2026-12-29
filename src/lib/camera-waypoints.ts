import * as THREE from 'three';
import {
  ABOUT_START,
  CONTACT_WALL_Z,
  DOOR_LAYOUT,
  DOOR_SPACING,
  DOOR_START_Z,
  GITHUB_DESK_Z,
  GITHUB_START,
  LETS_BUILD_DOOR_Z,
  NOTEBOOK_VIEW_DIST,
  NOTEBOOK_Z,
  PROJECTS_START,
  SKILLS_START,
  SKILLS_Z,
} from '@/lib/corridor-layout';

export interface Waypoint {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  threshold: number;
}

function buildWaypoints(): Waypoint[] {
  const aboutMid = ABOUT_START + (PROJECTS_START - ABOUT_START) * 0.45;
  const projectCount = Math.max(1, DOOR_LAYOUT.length);
  const perProject = (SKILLS_START - PROJECTS_START) / projectCount;

  const waypoints: Waypoint[] = [
    { position: new THREE.Vector3(0, 1.6, 5), lookAt: new THREE.Vector3(0, 1.2, 0), threshold: 0 },
    { position: new THREE.Vector3(0, 1.6, -3.5), lookAt: new THREE.Vector3(0, 1.5, NOTEBOOK_Z), threshold: ABOUT_START * 0.65 },
    { position: new THREE.Vector3(0, 1.6, NOTEBOOK_Z + NOTEBOOK_VIEW_DIST), lookAt: new THREE.Vector3(0, 1.55, NOTEBOOK_Z), threshold: aboutMid },
    { position: new THREE.Vector3(0, 1.6, -24), lookAt: new THREE.Vector3(0, 1.2, -30), threshold: PROJECTS_START - 0.01 },
    {
      position: new THREE.Vector3(0, 1.6, DOOR_START_Z + 5),
      lookAt: new THREE.Vector3(0, 1.2, DOOR_START_Z),
      threshold: PROJECTS_START + perProject * 0.1,
    },
  ];

  DOOR_LAYOUT.forEach((door, i) => {
    waypoints.push({
      position: new THREE.Vector3(0, 1.6, door.z - 1),
      lookAt: new THREE.Vector3(0, 1.2, door.z - 6),
      threshold: door.center,
    });

    if (i < DOOR_LAYOUT.length - 1) {
      const midZ = door.z - DOOR_SPACING * 0.5;
      waypoints.push({
        position: new THREE.Vector3(0, 1.6, midZ),
        lookAt: new THREE.Vector3(0, 1.2, midZ - 5),
        threshold: door.sliceStart + perProject,
      });
    }
  });

  waypoints.push(
    {
      position: new THREE.Vector3(0, 1.9, SKILLS_Z + 5),
      lookAt: new THREE.Vector3(0, 1.3, SKILLS_Z),
      threshold: SKILLS_START,
    },
    {
      position: new THREE.Vector3(0, 1.9, SKILLS_Z - 4),
      lookAt: new THREE.Vector3(0, 1.3, SKILLS_Z - 9),
      threshold: SKILLS_START + (GITHUB_START - SKILLS_START) * 0.5,
    },
    {
      position: new THREE.Vector3(0, 1.6, GITHUB_DESK_Z + 3.2),
      lookAt: new THREE.Vector3(0, 1.25, GITHUB_DESK_Z - 0.2),
      threshold: GITHUB_START,
    },
    {
      position: new THREE.Vector3(0, 1.6, LETS_BUILD_DOOR_Z + 3),
      lookAt: new THREE.Vector3(0, 1.2, LETS_BUILD_DOOR_Z - 2),
      threshold: 0.955,
    },
    {
      position: new THREE.Vector3(0, 1.6, CONTACT_WALL_Z + 3),
      lookAt: new THREE.Vector3(0, 1.4, CONTACT_WALL_Z - 3),
      threshold: 1.0,
    }
  );

  return waypoints;
}

export const WAYPOINT_SEQUENCE: Waypoint[] = buildWaypoints();

const _posResult = new THREE.Vector3();
const _lookResult = new THREE.Vector3();

const smoothstep = (min: number, max: number, value: number): number => {
  const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return x * x * (3 - 2 * x);
};

export const getWaypointAtProgress = (progress: number): { position: THREE.Vector3; lookAt: THREE.Vector3 } => {
  if (progress <= 0) return { position: WAYPOINT_SEQUENCE[0].position.clone(), lookAt: WAYPOINT_SEQUENCE[0].lookAt.clone() };
  if (progress >= 1) return { position: WAYPOINT_SEQUENCE[WAYPOINT_SEQUENCE.length - 1].position.clone(), lookAt: WAYPOINT_SEQUENCE[WAYPOINT_SEQUENCE.length - 1].lookAt.clone() };

  let startIndex = 0;
  for (let i = 0; i < WAYPOINT_SEQUENCE.length - 1; i++) {
    if (progress >= WAYPOINT_SEQUENCE[i].threshold && progress <= WAYPOINT_SEQUENCE[i + 1].threshold) {
      startIndex = i;
      break;
    }
  }

  const start = WAYPOINT_SEQUENCE[startIndex];
  const end = WAYPOINT_SEQUENCE[startIndex + 1];

  const span = end.threshold - start.threshold;
  const localProgress = span > 0 ? (progress - start.threshold) / span : 0;
  const easedProgress = smoothstep(0, 1, localProgress);

  _posResult.lerpVectors(start.position, end.position, easedProgress);
  _lookResult.lerpVectors(start.lookAt, end.lookAt, easedProgress);

  return { position: _posResult, lookAt: _lookResult };
};
