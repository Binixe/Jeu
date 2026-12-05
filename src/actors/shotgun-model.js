import * as THREE from "/node_modules/three/build/three.module.js";

export function createShotgunModel() {
	const root = new THREE.Group();
	const wood = new THREE.MeshStandardMaterial({ color: 0x83523a, roughness: 0.71 });
	const metal = new THREE.MeshStandardMaterial({ color: 0x48545a, metalness: 0.55, roughness: 0.39 });
	const edge = new THREE.MeshStandardMaterial({ color: 0x788589, metalness: 0.53, roughness: 0.34 });
	const dark = new THREE.MeshStandardMaterial({ color: 0x23282a, roughness: 0.88 });

	function add(geometry, material, y, z) {
		const mesh = new THREE.Mesh(geometry, material);
		mesh.position.set(0, y, z);
		mesh.castShadow = true;
		root.add(mesh);
		return mesh;
	}

	add(new THREE.BoxGeometry(0.12, 0.13, 0.23), metal, 0.04, 0.05);
	add(new THREE.BoxGeometry(0.099, 0.17, 0.14), wood, -0.07, -0.08).rotation.x = -0.38;
	add(new THREE.BoxGeometry(0.10, 0.13, 0.35), wood, -0.059, -0.25).rotation.x = -0.08;
	add(new THREE.BoxGeometry(0.105, 0.15, 0.047), dark, -0.07, -0.43);
	add(new THREE.CylinderGeometry(0.034, 0.037, 0.57, 14), metal, 0.078, 0.38).rotation.x = Math.PI / 2;
	add(new THREE.CylinderGeometry(0.032, 0.032, 0.39, 12), edge, 0.015, 0.32).rotation.x = Math.PI / 2;
	add(new THREE.BoxGeometry(0.107, 0.082, 0.22), wood, 0.005, 0.30);
	for (const z of [0.222, 0.274, 0.326, 0.378]) {
		add(new THREE.BoxGeometry(0.11, 0.085, 0.014), dark, 0.005, z);
	}
	add(new THREE.CircleGeometry(0.025, 14), dark, 0.078, 0.667);
	add(new THREE.BoxGeometry(0.026, 0.024, 0.036), edge, 0.116, 0.61);
	return root;
}
