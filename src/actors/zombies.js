import * as THREE from "/node_modules/three/build/three.module.js";
import { addGelPart, addSlimeArm, addSlimeLeg, addSlimeTorso } from "./slime.js";
import { createZombieModel, loadZombieModel } from "./zombie-model.js";

export const biteImpactTime = 320;
export const bitePushTime = 540;
export const biteAnimationDuration = 840;
export const missedBiteStunDuration = 800;
const zombieDeathDuration = 1.25;

export function updateZombieDeath(enemy, delta) {
	const previous = enemy.deathElapsed;
	enemy.deathElapsed = Math.min(previous + delta, zombieDeathDuration);
	if (previous === zombieDeathDuration) return;
	poseZombieDeath(enemy);
}

function poseZombieDeath(enemy) {
	const progress = enemy.deathElapsed / zombieDeathDuration;
	if (enemy.model) {
		enemy.model.poseDeath(progress);
		return;
	}
	poseZombieBite(enemy, 0);
	const fall = THREE.MathUtils.smoothstep(progress, 0, 0.8);
	enemy.group.rotation.z = Math.PI / 2 * fall;
	enemy.group.position.y = enemy.spawnPosition.y - (enemy.building ? 0.31 : 0.70) * fall;
}

export function isInsideZombieGrab(origin, forward, target) {
	const x = target.x - origin.x;
	const z = target.z - origin.z;
	const depth = x * forward.x + z * forward.z;
	const side = x * forward.z - z * forward.x;
	return depth >= 0 && depth <= 1.35 && Math.abs(side) <= 0.55;
}

export function poseZombieStun(enemy, remaining) {
	if (enemy.model) {
		if (remaining > 0) enemy.model.pose("Hit_reaction", 2 * (1 - remaining / missedBiteStunDuration));
		else enemy.model.pose("Idle", enemy.phase, true);
		return;
	}
	poseZombieBite(enemy, 0);
	enemy.group.rotation.z = 0;
	if (remaining <= 0) return;
	const weight = remaining / missedBiteStunDuration;
	enemy.group.rotation.x = 0.35 * weight;
	enemy.group.rotation.z = Math.sin((1 - weight) * Math.PI * 5) * 0.22 * weight;
}

export function poseZombieBite(enemy, elapsed) {
	if (enemy.model) {
		const contactFrame = 1.1;
		const time = elapsed <= biteImpactTime
			? contactFrame * elapsed / biteImpactTime
			: contactFrame + 1.53 * (elapsed - biteImpactTime) / (biteAnimationDuration - biteImpactTime);
		enemy.model.pose("Attack", time);
		return;
	}
	const windup = THREE.MathUtils.smoothstep(elapsed, 0, 125);
	const snap = THREE.MathUtils.smoothstep(elapsed, 245, biteImpactTime);
	const recovery = 1 - THREE.MathUtils.smoothstep(elapsed, bitePushTime, bitePushTime + 120);
	const recoil = Math.sin(Math.PI * THREE.MathUtils.smoothstep(elapsed, bitePushTime, biteAnimationDuration));
	const openness = windup * (1 - snap);
	const lunge = snap * recovery;
	enemy.mouth.visible = openness < 0.05;
	enemy.openMouth.visible = !enemy.mouth.visible;
	enemy.openMouth.scale.y = 0.12 + 0.88 * openness;
	enemy.group.rotation.x = 0.24 * lunge - 0.16 * openness - 0.50 * recoil;
	enemy.group.scale.set(1, 1 + 0.32 * openness, 1 + 0.46 * lunge);
	for (const arm of enemy.arms) arm.rotation.x = -0.4 - 1.1 * windup * recovery;
	for (const { group, knee } of enemy.legs) {
		group.rotation.x = 0;
		knee.rotation.x = 0;
	}
}

export function poseZombieWalk(enemy, time, moving) {
	if (enemy.model) {
		enemy.model.pose(moving ? "Walk" : "Idle", time * (moving ? 0.8 : 1) + enemy.phase, true);
		return;
	}
	const step = moving ? Math.sin(time * 8 + enemy.phase) * 0.26 : 0;
	for (let index = 0; index < enemy.legs.length; index++) {
		const swing = index === 0 ? step : -step;
		const { group, knee } = enemy.legs[index];
		group.rotation.x = swing;
		knee.rotation.x = Math.max(0, swing) * 0.58;
		enemy.arms[index].rotation.x = -0.4 - swing * 0.45;
	}
}

export function setZombieHitFlash(enemy, active) {
	if (enemy.model) enemy.model.flash(active);
	else enemy.body.material.color.setHex(active ? 0xb55249 : enemy.baseColor);
}

export function createZombies(scene, buildings) {
	const enemies = [];
	const zombieScarMaterial = new THREE.MeshStandardMaterial({ color: 0x485448, roughness: 0.9 });
	const zombieEyeMaterial = new THREE.MeshStandardMaterial({
		color: 0x8d3e35,
		emissive: 0xa92e26,
		emissiveIntensity: 1.1,
		roughness: 0.3,
	});

	function createZombieSlime(x, z, index, building = null, y = 0) {
		const group = new THREE.Group();
		group.rotation.order = "YXZ";
		const baseColor = [0x77836b, 0x697b70, 0x85836a, 0x65766c][index % 4];
		const bodyMaterial = new THREE.MeshPhysicalMaterial({
			color: baseColor,
			roughness: 0.48,
			metalness: 0.02,
			clearcoat: 0.3,
			clearcoatRoughness: 0.4,
		});
		const rig = new THREE.Group();
		rig.scale.setScalar(building ? 0.65 : 0.75);
		rig.position.y = building ? 0.35 : 0;
		group.add(rig);

		const body = addSlimeTorso(rig, bodyMaterial);
		addGelPart(rig, zombieScarMaterial, 0, -0.19, 0.28, 0.23, 0.30, 0.10);
		addGelPart(rig, bodyMaterial, 0, 0.44, 0.02, 0.185, 0.23, 0.183);
		const head = new THREE.Group();
		head.position.set(0, 0.86, 0.08);
		head.scale.setScalar(0.9);
		head.rotation.z = index % 2 === 0 ? -0.09 : 0.09;
		rig.add(head);
		addGelPart(head, bodyMaterial, 0, 0, 0, 0.54, 0.48, 0.44);
		addGelPart(head, bodyMaterial, 0, -0.22, 0.09, 0.33, 0.24, 0.29);
		addGelPart(head, bodyMaterial, 0, -0.035, 0.43, 0.069, 0.071, 0.061);
		const crest = addGelPart(head, zombieScarMaterial, 0.14, 0.41, 0.02, 0.23, 0.12, 0.16);
		crest.rotation.z = -0.28;

		for (const side of [-1, 1]) {
			const eyeX = side * 0.19;
			const eyeY = side < 0 ? 0.08 : 0.025;
			addGelPart(head, zombieScarMaterial, eyeX, eyeY, 0.4, 0.135, 0.107, 0.059);
			addGelPart(head, zombieEyeMaterial, eyeX, eyeY, 0.45, 0.071, 0.072, 0.04);
			const brow = addGelPart(head, zombieScarMaterial, eyeX, eyeY + 0.11, 0.393, 0.12, 0.033, 0.053);
			brow.rotation.z = side * 0.26;
		}

		const mouthCurve = new THREE.CatmullRomCurve3([
			new THREE.Vector3(-0.19, -0.18, 0.39),
			new THREE.Vector3(-0.035, -0.15, 0.42),
			new THREE.Vector3(0.18, -0.19, 0.39),
		]);
		const mouth = new THREE.Mesh(
			new THREE.TubeGeometry(mouthCurve, 10, 0.04, 6, false),
			zombieScarMaterial,
		);
		head.add(mouth);

		const openMouth = new THREE.Group();
		openMouth.position.set(0, -0.18, 0.45);
		const cavity = new THREE.Mesh(
			new THREE.SphereGeometry(1, 14, 10),
			new THREE.MeshStandardMaterial({ color: 0x271820 }),
		);
		cavity.scale.set(0.27, 0.20, 0.085);
		openMouth.add(cavity);
		const toothGeometry = new THREE.ConeGeometry(0.045, 0.1, 5);
		const toothMaterial = new THREE.MeshStandardMaterial({ color: 0xe3ddbd });
		for (const x of [-0.13, 0, 0.13]) {
			const tooth = new THREE.Mesh(toothGeometry, toothMaterial);
			tooth.position.set(x, 0.11, 0.073);
			tooth.rotation.z = Math.PI;
			openMouth.add(tooth);
		}
		openMouth.visible = false;
		head.add(openMouth);

		const arms = [];
		const legs = [];
		for (const side of [-1, 1]) {
			const { group } = addSlimeArm(rig, side, bodyMaterial, zombieScarMaterial);
			group.rotation.set(-0.4, 0, side * 0.19);
			arms.push(group);
			legs.push(addSlimeLeg(rig, side, bodyMaterial, zombieScarMaterial));
		}

		const spawnPosition = new THREE.Vector3(x, y, z);
		group.position.copy(spawnPosition);
		group.visible = !building;
		scene.add(group);
		enemies.push({
			group,
			body,
			mouth,
			openMouth,
			arms,
			legs,
			baseColor,
			spawnPosition,
			building,
			health: 2,
			speed: 0.56 + (index % 3) * 0.06,
			attackReadyAt: 0,
			stunnedUntil: 0,
			flashUntil: 0,
			phase: index * 1.7,
			alive: true,
			deathElapsed: 0,
		});
	}

	[
		[-3.2, 9],
		[3.4, 15],
		[-2.2, 23],
		[2.8, 31],
		[-5.4, -32],
		[5.6, -12],
		[-5.6, 28],
		[5.4, 48],
		[-28.6, -30],
		[28.5, 10],
		[-28.5, 50],
		[28.5, -50],
	].forEach(([x, z], index) => createZombieSlime(x, z, index));

	for (const [index, building] of buildings.entries()) {
		if (!building.hasZombieEncounter) continue;
		building.group.updateWorldMatrix(true, false);
		const interiorPosition = building.interior.localToWorld(new THREE.Vector3(
			index % 2 === 0 ? -1.6 : 1.6,
			0.475,
			index % 3 === 0 ? -0.9 : 0.9,
		));
		createZombieSlime(interiorPosition.x, interiorPosition.z, index + 4, building, interiorPosition.y);
		building.interiorZombie = enemies.at(-1);
	}

	loadZombieModel().then(asset => {
		for (const enemy of enemies) {
			const model = createZombieModel(asset, Boolean(enemy.building));
			enemy.group.clear();
			enemy.group.add(model.root);
			enemy.group.rotation.x = 0;
			enemy.group.rotation.z = 0;
			enemy.group.scale.setScalar(1);
			enemy.model = model;
			if (enemy.alive) model.pose("Idle", enemy.phase, true);
			else {
				enemy.group.position.y = enemy.spawnPosition.y;
				poseZombieDeath(enemy);
			}
		}
	}).catch(error => console.warn("Le modèle de zombie n’a pas pu être chargé.", error));

	return enemies;
}
