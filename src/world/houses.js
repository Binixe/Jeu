import * as THREE from "/node_modules/three/build/three.module.js";
import { createHouseInteriorBuilder } from "./house-interior.js";
export function addHouses(town, interactiveBuildings, collisionSolids, materials, decor) {
	const {
		facadeMaterials, roofMaterials, trimMaterial, doorMaterials, glassMaterial,
	} = materials;
	const buildInterior = createHouseInteriorBuilder(materials, decor);

	const wallWidth = 3.45;
	const wallDepth = 3.25;
	const wallHeight = 2.25;
	const wallCenterY = 1.28;
	const wallTop = wallCenterY + wallHeight / 2;
	const roofOverhang = 0.22;
	const roofHalfWidth = wallWidth / 2 + roofOverhang;
	const roofDepth = wallDepth + 2 * roofOverhang;
	const roofPitch = Math.tan(0.46);
	const ridgeY = wallTop + wallWidth / 2 * roofPitch;
	const eaveY = wallTop - roofOverhang * roofPitch;
	const roofThickness = 0.18;

	const gableShape = new THREE.Shape();
	gableShape.moveTo(-wallWidth / 2, wallTop);
	gableShape.lineTo(0, ridgeY);
	gableShape.lineTo(wallWidth / 2, wallTop);
	gableShape.closePath();
	const gableGeometry = new THREE.ExtrudeGeometry(gableShape, { depth: wallDepth, bevelEnabled: false });

	const roofShape = new THREE.Shape();
	roofShape.moveTo(-roofHalfWidth, eaveY);
	roofShape.lineTo(0, ridgeY);
	roofShape.lineTo(roofHalfWidth, eaveY);
	roofShape.lineTo(roofHalfWidth, eaveY + roofThickness);
	roofShape.lineTo(0, ridgeY + roofThickness);
	roofShape.lineTo(-roofHalfWidth, eaveY + roofThickness);
	roofShape.closePath();
	const roofGeometry = new THREE.ExtrudeGeometry(roofShape, { depth: roofDepth, bevelEnabled: false });

	function addHouse(x, z, side, index) {
		const house = new THREE.Group();
		house.position.set(x, -1.14, z);
		house.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
		town.add(house);
		const exterior = new THREE.Group();
		house.add(exterior);

		const foundation = new THREE.Mesh(
			new THREE.BoxGeometry(3.75, 0.22, 3.55),
			trimMaterial,
		);
		foundation.position.y = 0.12;
		exterior.add(foundation);

		const walls = new THREE.Mesh(
			new THREE.BoxGeometry(wallWidth, wallHeight, wallDepth),
			facadeMaterials[index % facadeMaterials.length],
		);
		walls.position.y = wallCenterY;
		exterior.add(walls);

		const roofMaterial = roofMaterials[index % roofMaterials.length];
		const gable = new THREE.Mesh(gableGeometry, walls.material);
		gable.position.z = -wallDepth / 2;
		exterior.add(gable);
		const roof = new THREE.Mesh(roofGeometry, roofMaterial);
		roof.position.z = -roofDepth / 2;
		exterior.add(roof);

		const door = new THREE.Mesh(
			new THREE.BoxGeometry(0.76, 1.48, 0.13),
			doorMaterials[index % doorMaterials.length],
		);
		door.position.set(0, 0.86, 1.68);
		exterior.add(door);

		const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.58, 0.08), trimMaterial);
		doorFrame.position.set(0, 0.92, 1.62);
		exterior.add(doorFrame);
		door.position.z = 1.7;

		const doorHandle = new THREE.Mesh(
			new THREE.SphereGeometry(0.055, 12, 10),
			new THREE.MeshStandardMaterial({ color: 0xd8b45d, metalness: 0.55, roughness: 0.32 }),
		);
		doorHandle.position.set(0.23, 0.82, 1.79);
		exterior.add(doorHandle);

		for (const windowX of [-1.05, 1.05]) {
			const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.12), trimMaterial);
			windowFrame.position.set(windowX, 1.68, 1.66);
			exterior.add(windowFrame);

			const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.13), glassMaterial);
			windowGlass.position.set(windowX, 1.68, 1.73);
			exterior.add(windowGlass);

			const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.6, 0.025), trimMaterial);
			mullion.position.set(windowX, 1.68, 1.81);
			exterior.add(mullion);

			const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.045, 0.025), trimMaterial);
			crossbar.position.set(windowX, 1.68, 1.81);
			exterior.add(crossbar);
			const sill = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.075, 0.23), trimMaterial);
			sill.position.set(windowX, 1.27, 1.76);
			exterior.add(sill);
			for (const side of [-1, 1]) {
				const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.76, 0.075), doorMaterials[index % doorMaterials.length]);
				shutter.position.set(windowX + side * 0.44, 1.67, 1.68);
				exterior.add(shutter);
			}
			decor.plant(exterior, windowX + 0.16, 1.31, 1.78, 0.43);
		}

		const chimney = new THREE.Mesh(
			new THREE.BoxGeometry(0.38, 0.85, 0.42),
			roofMaterial,
		);
		chimney.position.set(-0.88, ridgeY - 0.88 * roofPitch + 0.28, -0.72);
		exterior.add(chimney);

		const building = {
			group: house,
			exterior,
			...buildInterior(house, index),
			doorPosition: new THREE.Vector3(0, 0.95, 1.72),
			exitPosition: new THREE.Vector3(0, 0.95, 2.15),
			interiorDoorOpen: false,
		};
		interactiveBuildings.push(building);
		collisionSolids.push({ group: house, halfWidth: 1.875, halfDepth: 1.775 });
		house.scale.setScalar(1.6);
	}

	for (let index = 0; index < 10; index += 1) {
		const z = -80 + index * 20;
		addHouse(-7.7, z, -1, index + 10);
		addHouse(7.7, z, 1, index + 11);
		addHouse(-42, z, -1, index + 10);
		addHouse(42, z, 1, index + 11);
		addHouse(-76, z, -1, index + 24);
		addHouse(76, z, 1, index + 25);
	}
}
