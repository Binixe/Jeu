import * as THREE from "/node_modules/three/build/three.module.js";

export function addLandmarks(town, interactiveBuildings, collisionSolids, buildingMaterials) {
	const {
		doorMaterials, trimMaterial, interiorWallTexture, interiorFloorMaterial,
		interiorTrimMaterial, furnitureMaterial, fabricMaterial, searchMaterials, roofMaterials,
	} = buildingMaterials;
	const urbanFacadeMaterials = [0xd4c4a4, 0xb9c2b5, 0xcbb5a2, 0xb8bec1].map((color) =>
		new THREE.MeshStandardMaterial({ color, roughness: 0.88 }),
	);
	const urbanRoofMaterial = new THREE.MeshStandardMaterial({ color: 0x555c59, roughness: 0.92 });
	const urbanConcreteMaterial = new THREE.MeshStandardMaterial({ color: 0xbab5a5, roughness: 0.94 });
	const urbanFrameMaterial = new THREE.MeshStandardMaterial({ color: 0xe8ddc4, roughness: 0.78 });
	const urbanGlassMaterial = new THREE.MeshStandardMaterial({
		color: 0x83aeb7,
		metalness: 0.08,
		roughness: 0.28,
		emissive: 0x263e43,
		emissiveIntensity: 0.08,
	});
	const stainedGlassMaterials = [
		0x6da6a0,
		0x9b758b,
		0xd0a76e,
	].map((color) => new THREE.MeshStandardMaterial({
		color,
		emissive: color,
		emissiveIntensity: 0.18,
		roughness: 0.35,
	}));
	const urbanMetalMaterial = new THREE.MeshStandardMaterial({ color: 0x676f6b, metalness: 0.35, roughness: 0.62 });

	function addUrbanWindow(group, x, y, z, width, height, paneMaterial = urbanGlassMaterial) {
		const frame = new THREE.Mesh(
			new THREE.BoxGeometry(width + 0.16, height + 0.16, 0.14),
			urbanFrameMaterial,
		);
		frame.position.set(x, y, z);
		group.add(frame);

		const pane = new THREE.Mesh(
			new THREE.BoxGeometry(width, height, 0.08),
			paneMaterial,
		);
		pane.position.set(x, y, z + 0.08);
		group.add(pane);

		const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, height, 0.035), urbanFrameMaterial);
		mullion.position.set(x, y, z + 0.14);
		group.add(mullion);
		const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.09, 0.22), urbanFrameMaterial);
		sill.position.set(x, y - height / 2 - 0.12, z + 0.02);
		group.add(sill);
	}

	function addUrbanSign(group, text, x, y, z, width, backgroundColor) {
		const signCanvas = document.createElement("canvas");
		signCanvas.width = 512;
		signCanvas.height = 96;
		const context = signCanvas.getContext("2d");
		context.fillStyle = backgroundColor;
		context.fillRect(0, 0, signCanvas.width, signCanvas.height);
		context.strokeStyle = "rgba(246, 232, 198, 0.7)";
		context.lineWidth = 6;
		context.strokeRect(5, 5, signCanvas.width - 10, signCanvas.height - 10);
		let fontSize = 36;
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.fillStyle = "#f4ead1";
		context.font = `bold ${fontSize}px Trebuchet MS, sans-serif`;
		while (context.measureText(text).width > signCanvas.width - 32 && fontSize > 18) {
			fontSize -= 2;
			context.font = `bold ${fontSize}px Trebuchet MS, sans-serif`;
		}
		context.fillText(text, signCanvas.width / 2, signCanvas.height / 2);

		const texture = new THREE.CanvasTexture(signCanvas);
		texture.colorSpace = THREE.SRGBColorSpace;
		const sign = new THREE.Mesh(
			new THREE.PlaneGeometry(width, 0.62),
			new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }),
		);
		sign.position.set(x, y, z);
		group.add(sign);
		return sign;
	}

	function createLandmarkInterior(group, index, type) {
		const interior = new THREE.Group();
		interior.visible = false;
		group.add(interior);
		const wallMaterial = new THREE.MeshStandardMaterial({
			color: [0xf0ede2, 0xe9e6d9, 0xe8eee8][index % 3],
			map: interiorWallTexture,
			roughness: 0.92,
			side: THREE.DoubleSide,
		});
		const addBox = (width, height, depth, x, y, z, material) => {
			const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
			mesh.position.set(x, y, z);
			interior.add(mesh);
			return mesh;
		};
		const containers = [];
		const addContainer = (label, x, z, width, height, depth, loot) => {
			const mesh = addBox(
				width,
				height,
				depth,
				x,
				height / 2,
				z,
				searchMaterials[(index + containers.length) % searchMaterials.length],
			);
			containers.push({
				mesh,
				label,
				loot: loot[(index + containers.length) % loot.length],
				searched: false,
			});
			return mesh;
		};
		const addShelf = (label, x, z, width, height, loot) => {
			const shelf = addContainer(label, x, z, width, height, 0.55, loot);
			for (const shelfY of [0.35, 0.82, 1.29]) {
				if (shelfY < height - 0.1) {
					addBox(width + 0.08, 0.06, 0.62, x, shelfY, z, interiorTrimMaterial);
				}
			}
			return shelf;
		};
		const addTable = (x, z, width = 1.25, depth = 0.8) => {
			addBox(width, 0.12, depth, x, 0.74, z, furnitureMaterial);
			for (const legX of [-1, 1]) {
				for (const legZ of [-1, 1]) {
					addBox(0.09, 0.68, 0.09, x + legX * (width / 2 - 0.1), 0.38, z + legZ * (depth / 2 - 0.1), furnitureMaterial);
				}
			}
		};
		const addChair = (x, z) => {
			addBox(0.48, 0.1, 0.48, x, 0.48, z, furnitureMaterial);
			addBox(0.48, 0.62, 0.09, x, 0.8, z - 0.2, furnitureMaterial);
			for (const legX of [-1, 1]) {
				for (const legZ of [-1, 1]) {
					addBox(0.07, 0.46, 0.07, x + legX * 0.18, 0.25, z + legZ * 0.18, furnitureMaterial);
				}
			}
		};
		const addBed = (x, z) => {
			addBox(1.3, 0.2, 2.05, x, 0.2, z, urbanMetalMaterial);
			addBox(1.22, 0.22, 1.95, x, 0.42, z, fabricMaterial);
			addBox(0.86, 0.12, 0.36, x, 0.59, z + 0.7, interiorTrimMaterial);
		};
		addBox(7.2, 0.08, 7.2, 0, 0.04, 0, interiorFloorMaterial);
		addBox(7.2, 3.1, 0.18, 0, 1.62, -3.51, wallMaterial);
		addBox(0.18, 3.1, 7.2, -3.51, 1.62, 0, wallMaterial);
		addBox(0.18, 3.1, 7.2, 3.51, 1.62, 0, wallMaterial);
		for (const wallSide of [-1, 1]) {
			addBox(2.72, 3.1, 0.18, wallSide * 2.24, 1.62, 3.51, wallMaterial);
			addBox(0.12, 2.25, 0.16, wallSide * 0.82, 1.18, 3.38, interiorTrimMaterial);
		}
		addBox(1.76, 0.46, 0.16, 0, 2.95, 3.38, wallMaterial);
		const ceiling = addBox(7.2, 0.12, 7.2, 0, 3.22, 0, wallMaterial);
		ceiling.visible = false;

		const interiorDoor = new THREE.Group();
		interiorDoor.position.set(-0.76, 0.05, 3.38);
		interior.add(interiorDoor);
		const doorLeaf = new THREE.Mesh(
			new THREE.BoxGeometry(1.48, 2.12, 0.08),
			doorMaterials[index % doorMaterials.length],
		);
		doorLeaf.position.set(0.74, 1.06, 0);
		interiorDoor.add(doorLeaf);
		const doorHandle = new THREE.Mesh(
			new THREE.SphereGeometry(0.055, 12, 10),
			new THREE.MeshStandardMaterial({ color: 0xd8b45d, metalness: 0.55, roughness: 0.32 }),
		);
		doorHandle.position.set(1.29, 1.03, 0.065);
		interiorDoor.add(doorHandle);

		if (type === "diner") {
			addContainer("comptoir", 0, -2.62, 3.7, 0.95, 0.7, ["conserve", "bouteille d’eau", "boîte de haricots"]);
			addShelf("meuble de réserve", -2.48, -1.55, 0.72, 1.55, ["boîte de haricots", "conserve"]);
			for (const [x, z] of [[-1.55, -0.5], [1.55, -0.5], [0, -1.7]]) {
				addTable(x, z, 1.15, 0.78);
				addChair(x - 0.82, z);
				addChair(x + 0.82, z);
			}
		} else if (type === "hospital") {
			addBed(-2.05, -0.25);
			addBed(2.05, -0.25);
			addContainer("placard médical", -2.55, -2.55, 0.72, 1.65, 0.55, ["bandage", "médicaments"]);
			addContainer("chariot médical", 2.55, -2.5, 0.78, 0.82, 0.58, ["médicaments", "bandage"]);
			addBox(0.52, 0.9, 0.5, 0, 0.45, -2.45, searchMaterials[index % searchMaterials.length]);
		} else if (type === "pharmacy") {
			addShelf("rayon de médicaments", -2.45, -0.7, 0.82, 1.85, ["médicaments", "bandage"]);
			addShelf("vitrine de soins", 2.45, -0.7, 0.82, 1.55, ["bandage", "médicaments"]);
			addContainer("comptoir", 0, -2.55, 2.6, 0.9, 0.72, ["médicaments", "bandage"]);
		} else if (type === "shop") {
			addShelf("rayon d’épicerie", -2.4, -0.45, 0.82, 1.8, ["conserve", "boîte de haricots"]);
			addShelf("étagère de provisions", 2.4, -0.45, 0.82, 1.8, ["bouteille d’eau", "paquet de biscuits"]);
			addContainer("comptoir", 0, -2.55, 2.5, 0.9, 0.72, ["conserve", "boîte de haricots"]);
		} else if (type === "school") {
			for (const z of [-1.25, 0.2]) {
				for (const x of [-1.7, 0, 1.7]) {
					addTable(x, z, 1.05, 0.72);
					addChair(x, z + 0.62);
				}
			}
			addContainer("casier", -2.55, -2.55, 0.72, 1.65, 0.52, ["bandage", "paquet de biscuits"]);
			addContainer("bureau du professeur", 2.2, -2.6, 1.35, 0.82, 0.72, ["bouteille d’eau", "conserve"]);
		} else if (type === "church") {
			for (const z of [-1.35, 0.15]) {
				for (const x of [-1.35, 1.35]) {
					addBox(1.65, 0.12, 0.48, x, 0.58, z, furnitureMaterial);
					for (const legX of [-1, 1]) {
						addBox(0.08, 0.54, 0.08, x + legX * 0.68, 0.28, z, furnitureMaterial);
					}
					addBox(1.65, 0.62, 0.1, x, 0.95, z - 0.19, furnitureMaterial);
				}
			}
			addBox(2.2, 0.22, 0.72, 0, 0.85, -2.45, furnitureMaterial);
			addContainer("coffre de la sacristie", 2.55, -2.45, 0.7, 0.82, 0.55, ["bandage", "bouteille d’eau"]);
		} else if (type === "office") {
			for (const x of [-1.65, 1.65]) {
				addTable(x, -0.1, 1.45, 0.85);
				addChair(x, 0.85);
			}
			addShelf("classeur", -2.55, -2.55, 0.72, 1.8, ["bandage", "bouteille d’eau"]);
			addContainer("bureau d’accueil", 1.9, -2.55, 1.3, 0.9, 0.72, ["conserve", "paquet de biscuits"]);
		} else if (type === "apartments") {
			addBed(-2, -0.55);
			addShelf("armoire", -2.5, -2.5, 0.72, 1.75, ["sac de randonnée"]);
			addBox(1.9, 0.62, 0.72, 1.55, 0.48, -1.2, fabricMaterial);
			addBox(1.9, 0.72, 0.16, 1.55, 0.82, -0.85, fabricMaterial);
			addTable(1.1, 0.65, 1.05, 0.72);
			addContainer("meuble de cuisine", 2.45, 2.45, 0.78, 1.25, 0.55, ["conserve", "bouteille d’eau"]);
		} else if (type === "warehouse") {
			addShelf("rayonnage de stockage", -2.45, -1.45, 0.78, 1.9, ["boîte de haricots", "conserve"]);
			addShelf("étagère de réserve", 2.45, -1.45, 0.78, 1.9, ["bouteille d’eau", "paquet de biscuits"]);
			addContainer("caisse de livraison", 0, -2.55, 1.25, 0.82, 0.8, ["sac d’expédition"]);
		} else if (type === "gas") {
			addContainer("comptoir de la station", 0, -2.55, 2.5, 0.9, 0.72, ["bouteille d’eau", "paquet de biscuits"]);
			addShelf("réserve de la station", -2.45, -1.2, 0.78, 1.6, ["conserve", "bouteille d’eau"]);
		}

		return {
			interior,
			interiorDoor,
			containers,
			interiorDoorPosition: new THREE.Vector3(0, 0.95, 2.9),
			roomBounds: { x: 3.05, z: 3.15 },
		};
	}

	function addLandmark(type, x, z, side, label, paletteIndex) {
		const group = new THREE.Group();
		group.position.set(x, -1.14, z);
		group.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
		town.add(group);
		const exterior = new THREE.Group();
		group.add(exterior);

		const wallMaterial = urbanFacadeMaterials[paletteIndex % urbanFacadeMaterials.length];
		let halfWidth = 4.1;
		let halfDepth = 4.8;
		let collisionCenterZ = 0;
		let doorZ = 4.8;
		const addBox = (width, height, depth, position, material) => {
			const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
			mesh.position.set(...position);
			exterior.add(mesh);
			return mesh;
		};
		const addBase = (width, depth) =>
			addBox(width, 0.3, depth, [0, 0.15, 0], urbanConcreteMaterial);

		if (type === "church") {
			halfWidth = 4.2;
			halfDepth = 5.3;
			addBase(8.2, 10.3);
			addBox(7.7, 3.7, 9.7, [0, 1.95, 0], wallMaterial);
			for (const slope of [-1, 1]) {
				const roof = addBox(4.45, 0.26, 10, [slope * 1.72, 4.02, 0], urbanRoofMaterial);
				roof.rotation.z = -slope * 0.42;
			}
			addBox(2.4, 5.2, 2.4, [0, 4.55, 3.6], wallMaterial);
			const steeple = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.3, 4), urbanRoofMaterial);
			steeple.position.set(0, 8.78, 3.6);
			steeple.rotation.y = Math.PI / 4;
			exterior.add(steeple);
			addBox(0.16, 1.25, 0.16, [0, 10.72, 3.6], urbanFrameMaterial);
			addBox(0.82, 0.16, 0.16, [0, 10.88, 3.6], urbanFrameMaterial);
			addBox(1.25, 2.35, 0.14, [0, 1.28, 4.92], doorMaterials[1]);
			doorZ = 4.92;
			addUrbanSign(exterior, label, 0, 3.08, 4.97, 1.8, "#4e6258");
			for (const windowX of [-2.55, 2.55]) {
				addUrbanWindow(exterior, windowX, 1.82, 4.91, 0.72, 1.9, stainedGlassMaterials[Math.abs(Math.round(windowX)) % stainedGlassMaterials.length]);
			}
		} else if (type === "school") {
			halfWidth = 4.25;
			halfDepth = 5.3;
			doorZ = 4.02;
			addBase(8.3, 10.2);
			addBox(7.9, 4.2, 8.2, [0, 2.25, -0.25], wallMaterial);
			addBox(2.2, 3.1, 4.5, [2.7, 1.7, -3.1], urbanFacadeMaterials[(paletteIndex + 1) % urbanFacadeMaterials.length]);
			addBox(8.25, 0.28, 8.55, [0, 4.5, -0.25], urbanRoofMaterial);
			addUrbanSign(exterior, label, 0, 3.78, 4.02, 4.5, "#4b5e59");
			addBox(1.3, 2.3, 0.13, [0, 1.25, 4.02], doorMaterials[0]);
			for (const windowX of [-2.8, 0, 2.8]) {
				addUrbanWindow(exterior, windowX, 1.68, 4.03, 1.05, 1.25);
				addUrbanWindow(exterior, windowX, 3.12, 4.03, 1.05, 1.15);
			}
			const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 6, 8), urbanMetalMaterial);
			pole.position.set(3.35, 3, 3.85);
			exterior.add(pole);
			addBox(0.95, 0.52, 0.04, [3.82, 5.38, 3.85], new THREE.MeshStandardMaterial({ color: 0x9c5e4d, roughness: 0.8 }));
		} else if (type === "shop" || type === "diner" || type === "pharmacy") {
			halfWidth = 4.15;
			halfDepth = 4.8;
			doorZ = 4.3;
			addBase(8.1, 9.2);
			addBox(7.8, 3.8, 8.5, [0, 1.95, -0.1], wallMaterial);
			addBox(8.05, 0.3, 8.75, [0, 3.98, -0.1], urbanRoofMaterial);
			addBox(8, 0.2, 0.78, [0, 2.82, 4.18], roofMaterials[paletteIndex % roofMaterials.length]);
			addUrbanSign(exterior, label, 0, 3.48, 4.22, 6.5, type === "pharmacy" ? "#4c6a62" : "#795846");
			addUrbanWindow(exterior, -2.15, 1.75, 4.18, 2.35, 1.55);
			addUrbanWindow(exterior, 2.15, 1.75, 4.18, 2.35, 1.55);
			addBox(1.05, 2.25, 0.12, [0, 1.18, 4.3], doorMaterials[paletteIndex % doorMaterials.length]);
			if (type === "pharmacy") {
				const green = new THREE.MeshStandardMaterial({ color: 0x79a88b, emissive: 0x254532, emissiveIntensity: 0.25 });
				addBox(0.18, 0.92, 0.16, [3.3, 2.18, 4.55], green);
				addBox(0.92, 0.18, 0.16, [3.3, 2.18, 4.55], green);
			}
			if (type === "diner") {
				for (let stripe = 0; stripe < 7; stripe += 1) {
					addBox(0.16, 0.2, 0.8, [-3.35 + stripe * 1.1, 2.82, 4.18], stripe % 2 === 0 ? trimMaterial : urbanRoofMaterial);
				}
			}
		} else if (type === "hospital" || type === "office" || type === "apartments") {
			const isHospital = type === "hospital";
			const isApartment = type === "apartments";
			const floors = isApartment ? 5 : isHospital ? 3 : 4;
			const floorHeight = isApartment ? 2.2 : 2;
			const height = floors * floorHeight;
			halfWidth = 4.15;
			halfDepth = 4.9;
			doorZ = 4.54;
			addBase(8.2, 9.4);
			addBox(7.8, height, 8.8, [0, height / 2 + 0.3, 0], wallMaterial);
			addBox(8.05, 0.35, 9.05, [0, height + 0.48, 0], urbanRoofMaterial);
			for (let floor = 0; floor < floors; floor += 1) {
				const windowY = 1.18 + floor * floorHeight;
				for (const windowX of [-2.75, -0.92, 0.92, 2.75]) {
					addUrbanWindow(exterior, windowX, windowY, 4.48, 0.88, 1.05);
					if (isApartment) {
						addBox(1.05, 0.1, 0.42, [windowX, windowY - 0.64, 4.75], urbanConcreteMaterial);
					}
				}
			}
			addUrbanSign(exterior, label, 0, isApartment ? 1 : height + 0.05, 4.56, isApartment ? 3.8 : 5.6, isHospital ? "#536b68" : "#555d5b");
			addBox(1.2, 2.2, 0.14, [0, 1.15, 4.54], doorMaterials[1]);
			if (isHospital) {
				const red = new THREE.MeshStandardMaterial({ color: 0xb85649, emissive: 0x3e130f, emissiveIntensity: 0.2 });
				addBox(0.2, 1.1, 0.15, [0, height + 1.5, 4.62], red);
				addBox(0.9, 0.2, 0.15, [0, height + 1.5, 4.62], red);
			}
		} else if (type === "warehouse") {
			halfWidth = 4.9;
			halfDepth = 5.25;
			doorZ = 4.98;
			addBase(9.6, 10.2);
			addBox(9.2, 4.6, 9.8, [0, 2.45, 0], wallMaterial);
			addBox(9.45, 0.35, 10.05, [0, 4.92, 0], urbanRoofMaterial);
			addUrbanSign(exterior, label, 0, 4.05, 4.98, 6.8, "#555d59");
			addBox(3.8, 2.7, 0.14, [0, 1.55, 4.98], urbanMetalMaterial);
			for (let stripe = 0; stripe < 9; stripe += 1) {
				addBox(3.75, 0.035, 0.16, [0, 0.35 + stripe * 0.29, 5.08], urbanFrameMaterial);
			}
			for (const windowX of [-3.25, 3.25]) addUrbanWindow(exterior, windowX, 2.8, 4.98, 0.9, 0.85);
		} else if (type === "gas") {
			halfWidth = 5.25;
			halfDepth = 3.25;
			collisionCenterZ = -1.1;
			doorZ = 2.2;
			addBase(9.8, 9.8);
			addBox(6.6, 3.6, 6.5, [0, 1.85, -1.1], wallMaterial);
			addBox(6.85, 0.32, 6.75, [0, 3.8, -1.1], urbanRoofMaterial);
			addBox(9, 0.28, 4.2, [0, 3.1, 1.45], urbanRoofMaterial);
			for (const pumpX of [-3.15, 3.15]) {
				for (const pumpZ of [0.35, 2.45]) {
					addBox(0.16, 2.75, 0.16, [pumpX, 1.38, pumpZ], urbanMetalMaterial);
				}
			}
			for (const pumpX of [-3.15, 3.15]) {
				addBox(0.72, 1.05, 0.55, [pumpX, 0.72, 1.45], doorMaterials[0]);
				addBox(0.48, 0.26, 0.08, [pumpX, 1.05, 1.74], urbanGlassMaterial);
			}
			addUrbanSign(exterior, label, 0, 3.4, 2.18, 5.4, "#6a5947");
			addUrbanWindow(exterior, -1.8, 1.75, 2.18, 1.7, 1.5);
			addUrbanWindow(exterior, 1.8, 1.75, 2.18, 1.7, 1.5);
			addBox(1.15, 2.2, 0.14, [0, 1.15, 2.2], doorMaterials[0]);
		}

		const room = createLandmarkInterior(group, paletteIndex, type);
		collisionSolids.push({ group, halfWidth, halfDepth, centerZ: collisionCenterZ });
		return {
			group,
			exterior,
			...room,
			doorPosition: new THREE.Vector3(0, 0.95, doorZ),
			exitPosition: new THREE.Vector3(0, 0.95, Math.max(doorZ, collisionCenterZ + halfDepth) + 0.55),
			interiorDoorOpen: false,
			interiorZombie: null,
			isLandmark: true,
		};
	}

	const landmarks = [
		["church", -20.5, -40, -1, "ÉGLISE SAINTE-CLAIRE"],
		["school", 20.5, -40, 1, "ÉCOLE DES TILLEULS"],
		["shop", -20.5, -20, -1, "ÉPICERIE DU CENTRE"],
		["diner", 20.5, -20, 1, "CAFÉ DE LA GARE"],
		["hospital", -20.5, 0, -1, "CLINIQUE SAINT-MARC"],
		["pharmacy", 20.5, 0, 1, "PHARMACIE DU PARC"],
		["school", -20.5, 20, -1, "COLLÈGE DU CANAL"],
		["apartments", 20.5, 20, 1, "RÉSIDENCE DES PINS"],
		["warehouse", -20.5, 40, -1, "ENTREPÔT MUNICIPAL"],
		["gas", 20.5, 40, 1, "STATION DES RIVES"],
		["office", -20.5, 60, -1, "HÔTEL DE VILLE"],
		["apartments", 20.5, 60, 1, "RÉSIDENCE DU SQUARE"],
	];
	for (const [index, [type, x, z, side, label]] of landmarks.entries()) {
		interactiveBuildings.push(addLandmark(type, x, z, side, label, index));
	}

	return { addUrbanSign, urbanRoofMaterial, urbanMetalMaterial, urbanGlassMaterial };
}
