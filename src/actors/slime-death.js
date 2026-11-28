import * as THREE from "/node_modules/three/build/three.module.js";

const fallEnd = 0.65;
const riseStart = 1.65;
const riseEnd = 2.65;

export function createSlimeDeathAnimation({ slime, armPivots, legPivots, setZombieAppearance, knifeModel, poseImportedModel }) {
	let elapsed = 0;
	let standHeight = 0;
	let fallAngle = 0;

	return {
		start() {
			elapsed = 0;
			standHeight = slime.position.y;
			fallAngle = slime.rotation.z;
			knifeModel.visible = false;
		},
		update(delta) {
			elapsed = Math.min(elapsed + delta, riseEnd);
			const fall = THREE.MathUtils.smoothstep(elapsed, 0, fallEnd);
			const rise = THREE.MathUtils.smoothstep(elapsed, riseStart, riseEnd);
			const laidDown = fall * (1 - rise);
			const transformation = THREE.MathUtils.smoothstep(elapsed, fallEnd, riseStart);

			const lowered = poseImportedModel?.(rise) ? 1.28 : 0.96;
			slime.position.y = standHeight - lowered * slime.scale.y * laidDown;
			slime.rotation.z = fallAngle * (1 - fall) + Math.PI / 2 * laidDown;
			slime.rotation.x = -0.13 * rise;
			setZombieAppearance(transformation);

			for (const { group, side } of armPivots) {
				group.rotation.set(-1.05 * rise, 0, side * (0.09 + 0.5 * laidDown));
			}
			for (const { group, knee, side } of legPivots) {
				group.rotation.x = side * 0.12 * laidDown;
				knee.rotation.x = 0.18 * laidDown;
			}
		},
		get finished() {
			return elapsed >= riseEnd;
		},
		reset() {
			elapsed = 0;
			slime.rotation.set(0, 0, 0);
			setZombieAppearance(0);
		},
	};
}
