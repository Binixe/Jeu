import * as THREE from "three";

const defaultRange = 16;
const damageMultipliers = { head: 2, body: 1, legs: 0.65 };

export function getProjectileDamage(damage, zone) {
	return Math.round(damage * damageMultipliers[zone]);
}

export function firearmSpread(weapon, speed) {
	return (weapon.spread ?? 7) + 4 * speed;
}

export function sampleFirearmAim(x, y, radius, angleRoll = Math.random(), distanceRoll = Math.random()) {
	const angle = angleRoll * 2 * Math.PI;
	const distance = radius * Math.sqrt(distanceRoll);
	return { x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance };
}

export function findFirearmTarget(ray, enemies, room, origin, floor = null, range = defaultRange) {
	const torso = new THREE.Box3();
	const legs = new THREE.Box3();
	const head = new THREE.Sphere();
	const point = new THREE.Vector3();
	const zones = [["head", head], ["body", torso], ["legs", legs]];
	let target = null;
	let nearest = Infinity;
	for (const enemy of enemies) {
		if (!enemy.alive || enemy.building !== room || enemy.floor !== floor) continue;
		const { x, y, z } = enemy.group.position;
		if (Math.hypot(x - origin.x, z - origin.z) > range + 1) continue;
		enemy.hitHead.getWorldPosition(head.center);
		head.center.y += room ? 0.11 : 0.15;
		head.radius = room ? 0.25 : 0.29;
		const hip = y + (room ? 0.21 : -0.18);
		torso.min.set(x - 0.44, hip, z - 0.40);
		torso.max.set(x + 0.44, Math.max(hip + 0.2, head.center.y - head.radius * 0.45), z + 0.40);
		legs.min.set(x - 0.33, y - (room ? 0.62 : 1.12), z - 0.36);
		legs.max.set(x + 0.33, hip, z + 0.36);
		for (const [zone, shape] of zones) {
			const hit = zone === "head" ? ray.intersectSphere(shape, point) : ray.intersectBox(shape, point);
			if (!hit || hit.distanceToSquared(origin) > range ** 2) continue;
			const depth = hit.distanceToSquared(ray.origin);
			if (depth >= nearest) continue;
			nearest = depth;
			target = { enemy, point: hit.clone(), zone };
		}
	}
	return target;
}
