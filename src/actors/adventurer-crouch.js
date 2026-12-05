import * as THREE from "three";

export function createCrouchPose(root) {
	const body = root.getObjectByName("Body");
	const abdomen = root.getObjectByName("Abdomen");
	const legs = ["L", "R"].map(side => {
		const thigh = root.getObjectByName(`UpperLeg${side}`);
		const shin = root.getObjectByName(`LowerLeg${side}`);
		const ankle = root.getObjectByName(`LowerLeg${side}_end`);
		return { thigh, shin, ankle, target: new THREE.Vector3() };
	});
	const joints = [abdomen, ...legs.flatMap(({ thigh, shin }) => [thigh, shin])];
	const originalRotations = joints.map(() => new THREE.Quaternion());
	const originalBodyPosition = new THREE.Vector3();
	const forward = new THREE.Vector3();
	const right = new THREE.Vector3();
	const up = new THREE.Vector3();
	const hip = new THREE.Vector3();
	const knee = new THREE.Vector3();
	const ankle = new THREE.Vector3();
	const direction = new THREE.Vector3();
	const bend = new THREE.Vector3();
	const animatedBend = new THREE.Vector3();
	const desiredKnee = new THREE.Vector3();
	const currentDirection = new THREE.Vector3();
	const desiredDirection = new THREE.Vector3();
	const parentRotation = new THREE.Quaternion();
	const rotation = new THREE.Quaternion();
	let applied = false;

	function rotateInWorld(joint, worldRotation) {
		joint.parent.getWorldQuaternion(parentRotation).invert();
		joint.quaternion.premultiply(worldRotation.premultiply(parentRotation).multiply(parentRotation.invert()));
	}

	function pointBone(joint, from, currentEnd, desiredEnd) {
		currentDirection.subVectors(currentEnd, from).normalize();
		desiredDirection.subVectors(desiredEnd, from).normalize();
		rotateInWorld(joint, rotation.setFromUnitVectors(currentDirection, desiredDirection));
	}

	function restore() {
		if (!applied) return;
		body.position.copy(originalBodyPosition);
		joints.forEach((joint, index) => joint.quaternion.copy(originalRotations[index]));
		applied = false;
	}

	function apply(weight, running) {
		if (weight < 0.001) return;
		applied = true;
		originalBodyPosition.copy(body.position);
		joints.forEach((joint, index) => originalRotations[index].copy(joint.quaternion));
		root.updateWorldMatrix(true, true);
		forward.set(0, 0, 1).transformDirection(root.matrixWorld);
		right.set(1, 0, 0).transformDirection(root.matrixWorld);
		up.set(0, 1, 0).transformDirection(root.matrixWorld);

		for (const { ankle, target } of legs) ankle.getWorldPosition(target);
		const first = legs[0];
		first.thigh.getWorldPosition(hip);
		first.shin.getWorldPosition(knee);
		const legLength = hip.distanceTo(knee) + knee.distanceTo(first.target);
		body.getWorldPosition(hip);
		hip.addScaledVector(up, -legLength * 0.24 * weight);
		hip.addScaledVector(forward, -legLength * 0.08 * weight);
		body.position.copy(body.parent.worldToLocal(hip));
		rotateInWorld(abdomen, rotation.setFromAxisAngle(right, (running ? 0.38 : 0.26) * weight));

		// Reposition both knees while keeping the ankles on their animated paths.
		for (const { thigh, shin, ankle: ankleJoint, target } of legs) {
			thigh.getWorldPosition(hip);
			shin.getWorldPosition(knee);
			ankleJoint.getWorldPosition(ankle);
			const upperLength = hip.distanceTo(knee);
			const lowerLength = knee.distanceTo(ankle);
			direction.subVectors(target, hip);
			const distance = THREE.MathUtils.clamp(
				direction.length(), Math.abs(upperLength - lowerLength) + 0.001, upperLength + lowerLength - 0.001,
			);
			direction.normalize();
			bend.copy(forward).addScaledVector(direction, -forward.dot(direction)).normalize();
			animatedBend.subVectors(knee, hip);
			animatedBend.addScaledVector(direction, -animatedBend.dot(direction)).normalize();
			bend.lerp(animatedBend, 1 - weight).normalize();
			const along = (upperLength ** 2 + distance ** 2 - lowerLength ** 2) / (2 * distance);
			const height = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
			desiredKnee.copy(hip).addScaledVector(direction, along).addScaledVector(bend, height);
			pointBone(thigh, hip, knee, desiredKnee);
			shin.getWorldPosition(knee);
			ankleJoint.getWorldPosition(ankle);
			pointBone(shin, knee, ankle, target);
		}
	}

	return { apply, restore };
}
