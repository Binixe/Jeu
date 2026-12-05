import * as THREE from "/node_modules/three/build/three.module.js";

export function attachMeleeWeapons(mount) {
	const wood = new THREE.MeshStandardMaterial({ color: 0xa9774d, roughness: 0.79 });
	const grip = new THREE.MeshStandardMaterial({ color: 0x343b38, roughness: 0.92 });
	const steel = new THREE.MeshStandardMaterial({ color: 0x8e9da2, metalness: 0.45, roughness: 0.39 });
	const redPaint = new THREE.MeshStandardMaterial({ color: 0xa35544, metalness: 0.34, roughness: 0.54 });
	const knife = new THREE.Group();
	for (const part of mount.children.slice()) knife.add(part);
	const bat = new THREE.Group();
	const crowbar = new THREE.Group();
	const wrench = new THREE.Group();
	const pipe = new THREE.Group();
	const golfClub = new THREE.Group();
	const fryingPan = new THREE.Group();

	function add(parent, shape, material, x, y, angle = 0) {
		const mesh = new THREE.Mesh(shape, material);
		mesh.position.set(x, y, 0);
		mesh.rotation.z = angle;
		mesh.castShadow = true;
		parent.add(mesh);
	}

	add(bat, new THREE.CylinderGeometry(0.048, 0.038, 0.31, 10), grip, 0, 0.02);
	add(bat, new THREE.CylinderGeometry(0.087, 0.041, 0.62, 12), wood, 0, 0.45);
	add(bat, new THREE.SphereGeometry(0.087, 10, 7), wood, 0, 0.76);

	add(crowbar, new THREE.BoxGeometry(0.065, 0.72, 0.057), redPaint, 0, 0.26);
	add(crowbar, new THREE.BoxGeometry(0.064, 0.22, 0.057), redPaint, 0.061, 0.68, -0.75);
	add(crowbar, new THREE.BoxGeometry(0.065, 0.15, 0.057), steel, 0.15, 0.72, -1.32);

	add(wrench, new THREE.BoxGeometry(0.082, 0.53, 0.065), steel, 0, 0.19);
	add(wrench, new THREE.BoxGeometry(0.14, 0.10, 0.075), steel, 0, 0.45);
	for (const side of [-1, 1]) {
		add(wrench, new THREE.BoxGeometry(0.042, 0.14, 0.075), steel, side * 0.064, 0.51, -side * 0.12);
	}

	add(pipe, new THREE.CylinderGeometry(0.057, 0.057, 0.88, 14), steel, 0, 0.32);
	add(pipe, new THREE.CylinderGeometry(0.068, 0.068, 0.13, 14), redPaint, 0, 0.65);
	add(pipe, new THREE.CylinderGeometry(0.064, 0.064, 0.07, 14), steel, 0, 0.73);
	add(pipe, new THREE.CylinderGeometry(0.039, 0.039, 0.007, 14), grip, 0, 0.768);

	add(golfClub, new THREE.CylinderGeometry(0.034, 0.034, 0.30, 12), grip, 0, 0.015);
	add(golfClub, new THREE.CylinderGeometry(0.016, 0.023, 0.72, 10), steel, 0, 0.49);
	add(golfClub, new THREE.BoxGeometry(0.21, 0.085, 0.10), steel, 0.084, 0.85, 0.23);
	add(golfClub, new THREE.BoxGeometry(0.156, 0.034, 0.104), grip, 0.100, 0.85, 0.23);

	add(fryingPan, new THREE.BoxGeometry(0.082, 0.32, 0.08), grip, 0, 0.07);
	add(fryingPan, new THREE.BoxGeometry(0.09, 0.15, 0.075), steel, 0, 0.27);
	const panBody = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.065, 24), grip);
	panBody.position.y = 0.52;
	panBody.rotation.x = Math.PI / 2;
	panBody.castShadow = true;
	fryingPan.add(panBody);
	const panRim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.014, 8, 24), steel);
	panRim.position.set(0, 0.52, 0.032);
	fryingPan.add(panRim);

	const models = { knife, bat, crowbar, wrench, pipe, golfClub, fryingPan };
	mount.add(...Object.values(models));
	return models;
}
