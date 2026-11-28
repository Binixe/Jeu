import * as THREE from "three";

export const pistolRange = 16;

export function pistolSpread(speed) {
	return 7 + 4 * speed;
}

export function samplePistolAim(x, y, radius, angleRoll = Math.random(), distanceRoll = Math.random()) {
	const angle = angleRoll * 2 * Math.PI;
	const distance = radius * Math.sqrt(distanceRoll);
	return { x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance };
}

export function findPistolTarget(ray, enemies, room, origin) {
	const silhouette = new THREE.Box3();
	const hit = new THREE.Vector3();
	let target = null;
	let nearest = Infinity;
	for (const enemy of enemies) {
		if (!enemy.alive || enemy.building !== room) continue;
		const { x, y, z } = enemy.group.position;
		silhouette.min.set(x - 0.46, y - (room ? 0.62 : 1.12), z - 0.46);
		silhouette.max.set(x + 0.46, y + (room ? 1.14 : 0.96), z + 0.46);
		if (!ray.intersectBox(silhouette, hit) || hit.distanceTo(origin) > pistolRange) continue;
		const depth = hit.distanceToSquared(ray.origin);
		if (depth >= nearest) continue;
		nearest = depth;
		target = { enemy, point: hit.clone() };
	}
	return target;
}
