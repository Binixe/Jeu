import * as THREE from "/node_modules/three/build/three.module.js";


export function addHouses(town, buildings, interactiveBuildings, collisionSolids, materials) {
	const {
		facadeMaterials, roofMaterials, trimMaterial, doorMaterials, glassMaterial,
		interiorFloorMaterial, interiorWallTexture, interiorRugTexture, interiorPictureTexture,
		interiorTrimMaterial, furnitureMaterial, fabricMaterial, searchMaterials,
	} = materials;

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
		const interior = new THREE.Group();
		interior.visible = false;
		house.add(interior);
		const roomShell = new THREE.Group();
		roomShell.scale.setScalar(2);
		interior.add(roomShell);
		const furnitureGroup = new THREE.Group();
		furnitureGroup.scale.setScalar(1.2);
		interior.add(furnitureGroup);
		const interiorWallMaterial = new THREE.MeshStandardMaterial({
			color: [0xffffff, 0xf3eee2, 0xe8f0e5, 0xf3e7df][index % 4],
			map: interiorWallTexture,
			roughness: 0.9,
			side: THREE.DoubleSide,
		});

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
		}

		const chimney = new THREE.Mesh(
			new THREE.BoxGeometry(0.38, 0.85, 0.42),
			roofMaterial,
		);
		chimney.position.set(-0.88, ridgeY - 0.88 * roofPitch + 0.28, -0.72);
		exterior.add(chimney);

		const floor = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 3.15), interiorFloorMaterial);
		floor.position.y = 0.04;
		roomShell.add(floor);

		const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1, 0.12), interiorWallMaterial);
		backWall.position.set(0, 0.58, -1.53);
		roomShell.add(backWall);
		const entryHalfWidth = 0.32;
		const entryTop = 0.73;
		const floorTop = 0.08;
		const frontSectionWidth = 1.65 - entryHalfWidth;
		const frontSectionCenter = entryHalfWidth + frontSectionWidth / 2;
		for (const wallSide of [-1, 1]) {
			const frontWallSection = new THREE.Mesh(new THREE.BoxGeometry(frontSectionWidth, 1, 0.12), interiorWallMaterial);
			frontWallSection.position.set(wallSide * frontSectionCenter, 0.58, 1.53);
			roomShell.add(frontWallSection);
		}
		const lintelHeight = 1.08 - entryTop;
		const doorLintelWall = new THREE.Mesh(new THREE.BoxGeometry(2 * entryHalfWidth, lintelHeight, 0.12), interiorWallMaterial);
		doorLintelWall.position.set(0, entryTop + lintelHeight / 2, 1.53);
		roomShell.add(doorLintelWall);
		for (const wallSide of [-1, 1]) {
			const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 3.1), interiorWallMaterial);
			sideWall.position.set(wallSide * 1.62, 0.58, 0);
			roomShell.add(sideWall);
		}
		const ceiling = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.12, 3.15), interiorWallMaterial);
		ceiling.position.y = 2.94;
		ceiling.visible = false;
		roomShell.add(ceiling);

		const interiorDoorFrameMaterial = interiorTrimMaterial;
		for (const frameSide of [-1, 1]) {
			const doorFramePost = new THREE.Mesh(
				new THREE.BoxGeometry(0.06, entryTop - floorTop, 0.14),
				interiorDoorFrameMaterial,
			);
			doorFramePost.position.set(frameSide * entryHalfWidth, (entryTop + floorTop) / 2, 1.48);
			roomShell.add(doorFramePost);
		}
		const interiorDoorHeader = new THREE.Mesh(
			new THREE.BoxGeometry(2 * entryHalfWidth + 0.06, 0.06, 0.14),
			interiorDoorFrameMaterial,
		);
		interiorDoorHeader.position.set(0, entryTop + 0.03, 1.48);
		roomShell.add(interiorDoorHeader);

		const interiorDoor = new THREE.Group();
		const leafWidth = 2 * entryHalfWidth - 0.08;
		const leafHeight = entryTop - floorTop - 0.02;
		interiorDoor.position.set(-leafWidth / 2, floorTop + 0.01, 1.45);
		roomShell.add(interiorDoor);
		const interiorDoorLeaf = new THREE.Mesh(
			new THREE.BoxGeometry(leafWidth, leafHeight, 0.045),
			doorMaterials[index % doorMaterials.length],
		);
		interiorDoorLeaf.position.set(leafWidth / 2, leafHeight / 2, 0);
		interiorDoor.add(interiorDoorLeaf);
		const interiorDoorHandle = new THREE.Mesh(
			new THREE.SphereGeometry(0.025, 12, 10),
			new THREE.MeshStandardMaterial({ color: 0xd8b45d, metalness: 0.55, roughness: 0.32 }),
		);
		interiorDoorHandle.position.set(leafWidth - 0.075, leafHeight * 0.48, 0.04);
		interiorDoor.add(interiorDoorHandle);

		const baseboardBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.08), interiorTrimMaterial);
		baseboardBack.position.set(0, 0.16, -1.45);
		roomShell.add(baseboardBack);
		for (const wallSide of [-1, 1]) {
			const baseboardFront = new THREE.Mesh(new THREE.BoxGeometry(frontSectionWidth, 0.14, 0.08), interiorTrimMaterial);
			baseboardFront.position.set(wallSide * frontSectionCenter, 0.16, 1.45);
			roomShell.add(baseboardFront);
			const baseboardSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 2.9), interiorTrimMaterial);
			baseboardSide.position.set(wallSide * 1.54, 0.16, 0);
			roomShell.add(baseboardSide);
		}

		const pictureFrame = new THREE.Mesh(
			new THREE.BoxGeometry(0.82, 0.62, 0.07),
			interiorTrimMaterial,
		);
		pictureFrame.position.set(0, 0.76, -1.42);
		roomShell.add(pictureFrame);
		const picture = new THREE.Mesh(
			new THREE.PlaneGeometry(0.68, 0.48),
			new THREE.MeshBasicMaterial({ map: interiorPictureTexture }),
		);
		picture.position.set(0, 0.76, -1.378);
		roomShell.add(picture);

		const rug = new THREE.Mesh(
			new THREE.BoxGeometry(1.45, 0.025, 1.05),
			new THREE.MeshStandardMaterial({ map: interiorRugTexture, roughness: 1 }),
		);
		rug.position.set(0.12, 0.095, 0.12);
		furnitureGroup.add(rug);

		const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.3, 1.7), furnitureMaterial);
		bedBase.position.set(-0.88, 0.24, 0.14);
		furnitureGroup.add(bedBase);
		const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 1.62), fabricMaterial);
		mattress.position.set(-0.88, 0.46, 0.14);
		furnitureGroup.add(mattress);
		const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.38), fabricMaterial);
		pillow.position.set(-0.88, 0.59, -0.43);
		furnitureGroup.add(pillow);

		const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.85), furnitureMaterial);
		tableTop.position.set(0.48, 0.75, 0.42);
		furnitureGroup.add(tableTop);
		for (const tableX of [0.02, 0.94]) {
			for (const tableZ of [0.12, 0.72]) {
				const tableLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.1), furnitureMaterial);
				tableLeg.position.set(tableX, 0.38, tableZ);
				furnitureGroup.add(tableLeg);
			}
		}

		const containers = [];
		const containerSpecs = [
			{ label: "buffet", position: [-1.72, 0.48, -1.52], size: [0.82, 0.82, 0.56], loot: ["boîte de haricots", "bouteille d’eau", "conserve"] },
			{ label: "commode", position: [1.72, 0.43, -1.52], size: [0.76, 0.72, 0.52], loot: ["bandage", "médicaments", "boîte de conserve", "chemise à carreaux", "imperméable jaune", "veste en cuir"] },
			{ label: "placard", position: [-1.72, 0.55, 1.52], size: [0.72, 0.95, 0.5], loot: ["médicaments", "couteau de cuisine", "paquet de biscuits", "vêtements", "sweat à capuche", "veste renforcée"] },
			{ label: "bibliothèque", position: [1.72, 0.68, 1.52], size: [0.78, 1.16, 0.48], loot: ["bandage", "boîte de haricots", "médicaments"] },
			{ label: "coffre", position: [-2.05, 0.34, 0], size: [0.68, 0.56, 0.72], loot: ["pistolet", "médicaments", "couteau de cuisine", "tenue de protection", "pistolet", "veste renforcée"] },
			{ label: "table de chevet", position: [2.05, 0.36, 0], size: [0.62, 0.6, 0.64], loot: ["bouteille d’eau", "sac à dos léger", "paquet de biscuits"] },
		];
		for (const [containerIndex, spec] of containerSpecs.entries()) {
			const furniture = new THREE.Mesh(
				new THREE.BoxGeometry(...spec.size),
				searchMaterials[(index + containerIndex) % searchMaterials.length],
			);
			furniture.position.set(...spec.position);
			furnitureGroup.add(furniture);
			containers.push({ mesh: furniture, label: spec.label, loot: spec.loot[index % spec.loot.length], searched: false });
		}

		const building = {
			group: house,
			exterior,
			interior,
			ceiling,
			containers,
			roomBounds: { x: 2.75, z: 2.55 },
			hasZombieEncounter: Math.random() < 0.4,
			interiorZombie: null,
			doorPosition: new THREE.Vector3(0, 0.95, 1.72),
			exitPosition: new THREE.Vector3(0, 0.95, 2.15),
			interiorDoor,
			interiorDoorOpen: false,
			interiorDoorPosition: new THREE.Vector3(0, 1, 2.9),
		};
		buildings.push(building);
		interactiveBuildings.push(building);
		collisionSolids.push({ group: house, halfWidth: 1.875, halfDepth: 1.775 });
		house.scale.setScalar(1.6);
	}

	for (let index = 0; index < 6; index += 1) {
		const z = -40 + index * 20;
		addHouse(-7.7, z, -1, index);
		addHouse(7.7, z, 1, index + 1);
		addHouse(-42, z, -1, index + 12);
		addHouse(42, z, 1, index + 13);
	}
}
