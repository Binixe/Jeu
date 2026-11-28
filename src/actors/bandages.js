import * as THREE from "/node_modules/three/build/three.module.js";

export function createBandageAnimator(bandagePatch, appliedBandages) {
	const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
	const bandageDuration = 950;
	const slime = bandagePatch.parent;
	const patches = new Set();
	const parentRotation = new THREE.Quaternion();
	let bandageApplication = null;

	function startBandageApplication(now, position, normal, parent = appliedBandages, armSide = 0) {
		if (bandageApplication) bandageApplication.patch.visible = true;
		const patch = bandagePatch.clone();
		patch.scale.setScalar(parent === appliedBandages ? 1 : 0.65);
		patch.position.copy(position).addScaledVector(normal, 0.065);
		patch.rotation.y = Math.atan2(normal.x, normal.z);
		patch.visible = false;
		parent.add(patch);
		patches.add(patch);
		bandageApplication = { position, normal, parent, armSide, patch, startedAt: now };
	}

	function updateBandageAnimation(now, gameOver) {
		const progress = bandageApplication ? (now - bandageApplication.startedAt) / bandageDuration : 1;
		const active = !gameOver && progress < 1;
		if (bandageApplication && !active) {
			bandageApplication.patch.visible = true;
			bandageApplication = null;
		}
		bandagePatch.visible = active;
		if (!active) return null;

		const { position, normal, parent, armSide, patch } = bandageApplication;
		bandagePatch.scale.copy(patch.scale);
		const press = reducedMotion.matches ? 1 : THREE.MathUtils.smoothstep(progress, 0, 0.46);
		bandagePatch.position.copy(position).addScaledVector(normal, 0.065 + (1 - press) * 0.28);
		slime.worldToLocal(parent.localToWorld(bandagePatch.position));
		parent.getWorldQuaternion(parentRotation);
		slime.getWorldQuaternion(bandagePatch.quaternion).invert().multiply(parentRotation).multiply(patch.quaternion);
		const weight = press * (1 - THREE.MathUtils.smoothstep(progress, 0.68, 1));
		return { armSide: armSide || (position.x < 0 ? -1 : 1), weight, progress };
	}

	function resetBandages() {
		bandageApplication = null;
		for (const patch of patches) patch.removeFromParent();
		patches.clear();
	}

	return { startBandageApplication, updateBandageAnimation, resetBandages };
}
