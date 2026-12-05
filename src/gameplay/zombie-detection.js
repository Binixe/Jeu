import * as THREE from "/node_modules/three/build/three.module.js";

const sightConeCosine = Math.cos(Math.PI / 3);
const memoryDuration = 3200;

export function footstepRadius(speed, crouching) {
	if (speed < 0.12) return 0;
	if (crouching) return Math.min(3.6, speed * 1.2);
	return speed * (speed > 2.6 ? 2.35 : 1.85);
}

export function rememberPlayer(enemy, position, now) {
	enemy.lastKnownPlayer.copy(position);
	enemy.alertUntil = now + memoryDuration;
}

function crossesFootprint(start, end, bounds) {
	let entry = 0;
	let exit = 1;
	for (const axis of ["x", "z"]) {
		const origin = start[axis] - bounds.center[axis];
		const direction = end[axis] - start[axis];
		const halfSize = bounds.halfSize[axis];
		if (Math.abs(direction) < 0.000001) {
			if (Math.abs(origin) >= halfSize) return false;
			continue;
		}
		const near = (-halfSize - origin) / direction;
		const far = (halfSize - origin) / direction;
		entry = Math.max(entry, Math.min(near, far));
		exit = Math.min(exit, Math.max(near, far));
		if (entry >= exit) return false;
	}
	return true;
}

export function createZombieDetection(collisionSolids, buildings = []) {
	function toFootprint({ group, halfWidth, halfDepth, centerX = 0, centerZ = 0 }) {
		group.updateWorldMatrix(true, false);
		return {
			inverse: group.matrixWorld.clone().invert(),
			center: { x: centerX, z: centerZ },
			halfSize: { x: halfWidth, z: halfDepth },
		};
	}
	const footprints = collisionSolids.map(toFootprint);
	const interiorFootprints = new Map(buildings.filter(building => building.groundFloor)
		.flatMap(building => [building.groundFloor, building.upperFloor])
		.map(floor => [floor, floor.collisionSolids.map(toFootprint)]));
	const start = new THREE.Vector3();
	const end = new THREE.Vector3();

	function hasCover(enemy, position) {
		const blockers = enemy.building ? interiorFootprints.get(enemy.floor) : footprints;
		return Boolean(blockers?.some(bounds => crossesFootprint(
			start.copy(enemy.group.position).applyMatrix4(bounds.inverse),
			end.copy(position).applyMatrix4(bounds.inverse),
			bounds,
		)));
	}

	function sensesPlayer(enemy, position, crouching, noiseRadius) {
		const x = position.x - enemy.group.position.x;
		const z = position.z - enemy.group.position.z;
		const distance = Math.hypot(x, z);
		const yaw = enemy.group.rotation.y;
		const inSight = distance <= 1.25 || (distance <= (crouching ? 6 : 14)
			&& x * Math.sin(yaw) + z * Math.cos(yaw) >= distance * sightConeCosine);
		if (!(inSight || distance <= noiseRadius)) return false;
		return !hasCover(enemy, position) || distance <= noiseRadius * 0.35;
	}

	function hearsNoise(enemy, position, radius) {
		const distance = Math.hypot(position.x - enemy.group.position.x, position.z - enemy.group.position.z);
		return distance <= radius && (!hasCover(enemy, position) || distance <= radius * 0.35);
	}

	return { sensesPlayer, hearsNoise, hasCover };
}
