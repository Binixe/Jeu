export function resolveHouseCollision(collisionSolids, position, previousPosition, radius, excludedBuilding = null) {
	for (const solid of collisionSolids) {
		if (solid.group === excludedBuilding?.group) continue;
		solid.group.updateWorldMatrix(true, false);
		const localPosition = solid.group.worldToLocal(position.clone());
		const previousLocalPosition = solid.group.worldToLocal(previousPosition.clone());
		const matrix = solid.group.matrixWorld.elements;
		const localRadius = radius / Math.hypot(matrix[0], matrix[1], matrix[2]);
		const centerX = solid.centerX ?? 0;
		const centerZ = solid.centerZ ?? 0;
		localPosition.x -= centerX;
		localPosition.z -= centerZ;
		previousLocalPosition.x -= centerX;
		previousLocalPosition.z -= centerZ;
		const halfWidth = solid.halfWidth + localRadius;
		const halfDepth = solid.halfDepth + localRadius;
		if (Math.abs(localPosition.x) >= halfWidth || Math.abs(localPosition.z) >= halfDepth) continue;

		const enteredFromX = Math.abs(previousLocalPosition.x) >= halfWidth;
		const enteredFromZ = Math.abs(previousLocalPosition.z) >= halfDepth;
		const overlapX = halfWidth - Math.abs(localPosition.x);
		const overlapZ = halfDepth - Math.abs(localPosition.z);
		if ((enteredFromX && !enteredFromZ) || (!enteredFromX && !enteredFromZ && overlapX < overlapZ)) {
			localPosition.x = Math.sign(previousLocalPosition.x || localPosition.x) * halfWidth;
		} else {
			localPosition.z = Math.sign(previousLocalPosition.z || localPosition.z) * halfDepth;
		}
		localPosition.x += centerX;
		localPosition.z += centerZ;
		position.copy(solid.group.localToWorld(localPosition));
	}
}
