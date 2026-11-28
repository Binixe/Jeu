import * as THREE from "/node_modules/three/build/three.module.js";

export const slimeTorso = { radiusX: 0.55, radiusZ: 0.38, centerY: -0.16 };

const gelGeometry = new THREE.SphereGeometry(1, 32, 24);
const torsoGeometry = new THREE.LatheGeometry([
	[0, -0.61], [0.29, -0.59], [0.39, -0.48], [0.40, -0.30],
	[0.46, -0.16], [0.55, 0], [0.58, 0.19], [0.54, 0.35],
	[0.38, 0.48], [0.20, 0.54], [0, 0.55],
].map(([x, y]) => new THREE.Vector2(x, y)), 32);

export function addSlimeTorso(parent, material, scale = 1) {
	const torso = new THREE.Mesh(torsoGeometry, material);
	torso.position.y = slimeTorso.centerY;
	torso.scale.set(scale, scale, scale * slimeTorso.radiusZ / slimeTorso.radiusX);
	torso.castShadow = true;
	parent.add(torso);
	return torso;
}

export function addGelPart(parent, material, x, y, z, width, height, depth) {
	const mesh = new THREE.Mesh(gelGeometry, material);
	mesh.position.set(x, y, z);
	mesh.scale.set(width, height, depth);
	mesh.castShadow = true;
	parent.add(mesh);
	return mesh;
}

export function addSlimeArm(parent, side, skin, extremities) {
	const group = new THREE.Group();
	group.position.set(side * 0.47, 0.18, 0.015);
	parent.add(group);
	const upper = addGelPart(group, skin, side * 0.085, -0.14, 0, 0.165, 0.29, 0.17);
	upper.rotation.z = side * 0.29;
	const forearm = addGelPart(group, skin, side * 0.23, -0.475, 0.045, 0.127, 0.25, 0.135);
	forearm.rotation.z = side * 0.24;
	forearm.rotation.x = -0.23;
	const hand = addGelPart(group, extremities, side * 0.27, -0.70, 0.12, 0.128, 0.155, 0.116);
	addGelPart(group, extremities, side * 0.163, -0.66, 0.17, 0.065, 0.097, 0.066);
	return { group, side, hand, reachDirection: hand.position.clone().normalize() };
}

export function addSlimeLeg(parent, side, skin, extremities) {
	const group = new THREE.Group();
	group.position.set(side * 0.235, -0.57, 0);
	parent.add(group);
	const knee = new THREE.Group();
	knee.position.set(0, -0.47, 0.015);
	group.add(knee);
	addGelPart(group, skin, 0, -0.215, 0, 0.183, 0.32, 0.20);
	addGelPart(knee, skin, 0, -0.145, 0, 0.148, 0.25, 0.154);
	addGelPart(knee, extremities, 0, -0.33, 0.09, 0.177, 0.14, 0.26);
	return { group, knee, side };
}

export function createSlime(scene) {
	const slime = new THREE.Group();
	slime.rotation.order = "YXZ";
	const slimeWorldScale = 0.7;
	slime.scale.setScalar(slimeWorldScale);
	scene.add(slime);

	const bodyMaterial = new THREE.MeshPhysicalMaterial({
		color: 0x67cf94,
		roughness: 0.2,
		metalness: 0.02,
		clearcoat: 0.85,
		clearcoatRoughness: 0.14,
	});
	const accentMaterial = bodyMaterial.clone();
	accentMaterial.color.setHex(0xade8ac);
	const footMaterial = bodyMaterial.clone();
	footMaterial.color.setHex(0x49ac7c);

	addSlimeTorso(slime, bodyMaterial);
	addGelPart(slime, accentMaterial, 0, -0.17, 0.295, 0.26, 0.31, 0.10);
	addGelPart(slime, bodyMaterial, 0, 0.45, 0, 0.185, 0.25, 0.183);
	const legPivots = [-1, 1].map(side => addSlimeLeg(slime, side, bodyMaterial, footMaterial));

	const bandagePatch = new THREE.Mesh(
		new THREE.BoxGeometry(0.44, 0.25, 0.065),
		new THREE.MeshStandardMaterial({ color: 0xfff0d4, roughness: 0.95 }),
	);
	const gauzePad = new THREE.Mesh(
		new THREE.BoxGeometry(0.2, 0.19, 0.026),
		new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
	);
	gauzePad.position.z = 0.037;
	bandagePatch.add(gauzePad);
	bandagePatch.visible = false;
	slime.add(bandagePatch);
	const appliedBandages = new THREE.Group();
	slime.add(appliedBandages);

	const bandageReach = new THREE.Vector3();
	const bandageArmRotation = new THREE.Quaternion();

	const armPivots = [-1, 1].map(side => addSlimeArm(slime, side, bodyMaterial, footMaterial));

	const rightArm = armPivots.find((arm) => arm.side === 1);
	const knifeModel = new THREE.Group();
	const knifeHandleMaterial = new THREE.MeshStandardMaterial({ color: 0x68442d, roughness: 0.72 });
	const knifeMetalMaterial = new THREE.MeshStandardMaterial({ color: 0xc6d1d2, metalness: 0.88, roughness: 0.24 });
	const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.28, 12), knifeHandleMaterial);
	knifeHandle.position.y = -0.15;
	knifeModel.add(knifeHandle);
	const knifeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.1), knifeMetalMaterial);
	knifeGuard.position.y = 0.015;
	knifeModel.add(knifeGuard);
	const knifeBladeShape = new THREE.Shape();
	knifeBladeShape.moveTo(-0.085, 0);
	knifeBladeShape.lineTo(0.085, 0);
	knifeBladeShape.lineTo(0.07, 0.54);
	knifeBladeShape.lineTo(0, 0.82);
	knifeBladeShape.lineTo(-0.075, 0.54);
	knifeBladeShape.closePath();
	const knifeBlade = new THREE.Mesh(
		new THREE.ExtrudeGeometry(knifeBladeShape, {
			depth: 0.035,
			bevelEnabled: true,
			bevelSegments: 2,
			steps: 1,
			bevelSize: 0.01,
			bevelThickness: 0.01,
		}),
		knifeMetalMaterial,
	);
	knifeBlade.position.y = 0.045;
	knifeBlade.position.z = -0.018;
	knifeModel.add(knifeBlade);
	const knifeEdge = new THREE.Mesh(
		new THREE.BoxGeometry(0.012, 0.45, 0.008),
		new THREE.MeshStandardMaterial({ color: 0xf0f4eb, metalness: 0.82, roughness: 0.2 }),
	);
	knifeEdge.position.set(0.025, 0.34, 0.025);
	knifeModel.add(knifeEdge);
	knifeModel.position.copy(rightArm.hand.position);
	knifeModel.rotation.x = Math.PI / 2;
	knifeModel.visible = false;
	rightArm.group.add(knifeModel);

	const face = new THREE.Group();
	face.scale.setScalar(0.88);
	face.position.y = 0.16;
	slime.add(face);
	addGelPart(face, bodyMaterial, 0, 0.82, 0.01, 0.53, 0.49, 0.46);
	addGelPart(face, bodyMaterial, 0, 0.59, 0.12, 0.34, 0.25, 0.30);
	const crest = addGelPart(face, accentMaterial, 0.10, 1.23, 0.08, 0.27, 0.12, 0.22);
	crest.rotation.z = -0.23;
	addGelPart(face, accentMaterial, 0, 0.78, 0.438, 0.064, 0.073, 0.063);

	const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.24 });
	const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x24453c, roughness: 0.18 });
	for (const x of [-0.19, 0.19]) {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.123, 24, 18), eyeWhite);
		eye.position.set(x, 0.86, 0.43);
		eye.scale.set(0.82, 1.08, 0.52);
		face.add(eye);

		const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.059, 20, 14), pupilMaterial);
		pupil.position.set(x + 0.015, 0.85, 0.49);
		face.add(pupil);

		const glint = new THREE.Mesh(
			new THREE.SphereGeometry(0.021, 16, 12),
			new THREE.MeshBasicMaterial({ color: 0xffffff }),
		);
		glint.position.set(x + 0.025, 0.87, 0.54);
		face.add(glint);
	}

	const smileCurve = new THREE.QuadraticBezierCurve3(
		new THREE.Vector3(-0.12, 0.69, 0.455),
		new THREE.Vector3(0, 0.61, 0.47),
		new THREE.Vector3(0.12, 0.69, 0.455),
	);
	const smile = new THREE.Mesh(
		new THREE.TubeGeometry(smileCurve, 20, 0.025, 8, false),
		new THREE.MeshStandardMaterial({ color: 0x426c48, roughness: 0.4 }),
	);
	face.add(smile);

	const frownCurve = new THREE.QuadraticBezierCurve3(
		new THREE.Vector3(-0.15, 0.62, 0.43),
		new THREE.Vector3(0, 0.75, 0.48),
		new THREE.Vector3(0.15, 0.62, 0.43),
	);
	const frown = new THREE.Mesh(
		new THREE.TubeGeometry(frownCurve, 16, 0.024, 8, false),
		smile.material,
	);
	frown.visible = false;
	face.add(frown);

	const skinColors = [
		[bodyMaterial.color, 0x77836b],
		[accentMaterial.color, 0x65765c],
		[footMaterial.color, 0x485448],
		[eyeWhite.color, 0x4d5446],
		[pupilMaterial.color, 0xa92e26],
	].map(([color, zombieColor]) => ({ color, original: color.clone(), zombie: new THREE.Color(zombieColor) }));
	pupilMaterial.emissive.setHex(0xa92e26);
	pupilMaterial.emissiveIntensity = 0;

	function setZombieAppearance(weight) {
		for (const { color, original, zombie } of skinColors) color.copy(original).lerp(zombie, weight);
		pupilMaterial.emissiveIntensity = weight;
		smile.visible = weight < 0.5;
		frown.visible = !smile.visible;
	}

	const shadow = new THREE.Mesh(
		new THREE.CircleGeometry(1, 64),
		new THREE.MeshBasicMaterial({ color: 0x547b70, transparent: true, opacity: 0.14, depthWrite: false }),
	);
	shadow.rotation.x = -Math.PI / 2;
	shadow.position.set(0, -1.51, 0);
	shadow.scale.set(1.35, 0.46, 1);
	slime.add(shadow);

	return { slime, slimeWorldScale, armPivots, legPivots, knifeModel, setZombieAppearance,
		bandagePatch, appliedBandages, bandageReach, bandageArmRotation };
}
