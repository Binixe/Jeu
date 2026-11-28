import * as THREE from "/node_modules/three/build/three.module.js";

export function createOcclusionView(buildings) {
	const exteriors = buildings.map(({ exterior }) => {
		exterior.updateWorldMatrix(true, true);
		const meshes = [];
		exterior.traverseVisible(object => {
			if (object.isMesh) meshes.push(object);
		});
		return { exterior, meshes, bounds: new THREE.Box3().setFromObject(exterior) };
	});
	const originals = new Map();
	const fadedMaterials = new WeakMap();
	const raycaster = new THREE.Raycaster();
	const direction = new THREE.Vector3();
	const target = new THREE.Vector3();
	const cameraOffset = new THREE.Vector3();
	const candidates = [];
	const interiorMeshes = [];
	const hits = [];
	const blocked = new Set();

	function getFadedMaterial(material) {
		let faded = fadedMaterials.get(material);
		if (!faded) {
			faded = material.clone();
			faded.transparent = true;
			faded.depthWrite = false;
			faded.opacity = Math.min(material.opacity, 0.22);
			fadedMaterials.set(material, faded);
		}
		return faded;
	}

	function update(camera, playerPosition, activeBuilding) {
		camera.getWorldDirection(direction).negate();
		interiorMeshes.length = 0;
		if (activeBuilding) {
			activeBuilding.interior.updateWorldMatrix(true, true);
			activeBuilding.interior.traverseVisible(object => {
				if (object.isMesh) interiorMeshes.push(object);
			});
		}
		blocked.clear();
		for (const height of [0.1, 0.55]) {
			target.copy(playerPosition);
			target.y += height;
			raycaster.set(target, direction);
			raycaster.near = 0.05;
			raycaster.far = cameraOffset.copy(camera.position).sub(target).dot(direction);
			candidates.length = 0;

			if (!activeBuilding) {
				for (const { exterior, meshes, bounds } of exteriors) {
					if (exterior.visible && raycaster.ray.intersectsBox(bounds)) candidates.push(...meshes);
				}
			}

			// Cast from the camera side so front-facing walls also register.
			raycaster.ray.origin.addScaledVector(direction, raycaster.far);
			raycaster.ray.direction.negate();
			hits.length = 0;
			raycaster.intersectObjects(activeBuilding ? interiorMeshes : candidates, false, hits);
			for (const { object } of hits) blocked.add(object);
			raycaster.ray.direction.negate();
		}

		for (const [mesh, { original, faded }] of originals) {
			if (mesh.material === faded) {
				if (blocked.has(mesh)) continue;
				mesh.material = original;
			}
			originals.delete(mesh);
		}
		for (const mesh of blocked) {
			if (originals.has(mesh)) continue;
			const original = mesh.material;
			const faded = Array.isArray(original) ? original.map(getFadedMaterial) : getFadedMaterial(original);
			originals.set(mesh, { original, faded });
			mesh.material = faded;
		}
	}

	return { update };
}
