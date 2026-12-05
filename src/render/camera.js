import * as THREE from "/node_modules/three/build/three.module.js";

const viewOffset = new THREE.Vector3(14, 14, 14);
const diagonal = Math.SQRT1_2;

export function getScreenMovement(forward, sideways, target) {
	return target.set((sideways - forward) * diagonal, 0, (-sideways - forward) * diagonal);
}

export function createIsometricCamera() {
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 90);
	const focus = new THREE.Vector3();
	const target = new THREE.Vector3();
	let zoom = 1;
	let currentRoom;
	let snap = true;

	function resize(width, height) {
		const aspect = width / Math.max(1, height);
		const halfHeight = 7.5 / Math.min(1, aspect);
		camera.left = -halfHeight * aspect;
		camera.right = halfHeight * aspect;
		camera.top = halfHeight;
		camera.bottom = -halfHeight;
		camera.updateProjectionMatrix();
	}

	function zoomBy(factor) {
		zoom = THREE.MathUtils.clamp(zoom * factor, 0.7, 1.85);
	}

	function snapToPlayer() {
		snap = true;
	}

	function update(playerPosition, room, delta, floorElevation = 0) {
		const roomChanged = currentRoom !== room;
		currentRoom = room;
		// Keep the view steady while the slime bobs in place.
		target.set(playerPosition.x, 0.15 + floorElevation, playerPosition.z);
		const weight = snap || roomChanged ? 1 : 1 - Math.exp(-14 * delta);
		focus.lerp(target, weight);
		camera.position.copy(focus).add(viewOffset);
		camera.lookAt(focus);
		const targetZoom = zoom * (room ? 1.22 : 1);
		const nextZoom = THREE.MathUtils.lerp(camera.zoom, targetZoom, weight);
		if (nextZoom !== camera.zoom) {
			camera.zoom = Math.abs(nextZoom - targetZoom) < 0.001 ? targetZoom : nextZoom;
			camera.updateProjectionMatrix();
		}
		snap = false;
	}

	return { camera, resize, zoomBy, snapToPlayer, update };
}
