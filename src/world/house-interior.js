import * as THREE from "/node_modules/three/build/three.module.js";
import { setFloorTextureScale } from "./interior-textures.js";

export function createHouseInteriorBuilder(materials, decor) {
	const {
		interiorFloorMaterial, interiorWallTexture, interiorRugTexture, interiorTrimMaterial,
		furnitureMaterial, fabricMaterial, searchMaterials, doorMaterials, tileFloorMaterial, interiorWallRelief, wallpaper,
	} = materials;
	const rugMaterial = new THREE.MeshStandardMaterial({ map: interiorRugTexture, roughness: 1 });
	const counterMaterial = new THREE.MeshStandardMaterial({ color: 0xb9c9bf, roughness: 0.42, metalness: 0.16 });
	const applianceMaterial = new THREE.MeshStandardMaterial({ color: 0x35444a, roughness: 0.55 });
	const handleMaterial = new THREE.MeshStandardMaterial({ color: 0xcaa569, metalness: 0.55, roughness: 0.42 });
	const duvetMaterials = [0xaec6c6, 0xe9b8a4].map(color => {
		const material = fabricMaterial.clone();
		material.color.setHex(color);
		return material;
	});
	const wallpaperMaterials = [0xefdec2, 0xcad3ec].map(color =>
		new THREE.MeshStandardMaterial({ color, map: wallpaper, bumpMap: interiorWallRelief, bumpScale: 0.014, roughness: 0.93 }),
	);
	const halfWidth = 5.2;
	const halfDepth = 4.5;

	return function buildHouseInterior(house, index) {
		const interior = new THREE.Group();
		interior.visible = false;
		house.add(interior);
		const wallMaterial = new THREE.MeshStandardMaterial({
			color: [0xffffff, 0xf3eee2, 0xe8f0e5, 0xf3e7df][index % 4],
			map: interiorWallTexture, bumpMap: interiorWallRelief, bumpScale: 0.021, roughness: 0.9,
		});
		const roomBounds = { x: halfWidth - 0.42, z: halfDepth - 0.42 };

		function createFloor(height) {
			const group = new THREE.Group();
			group.position.y = height;
			interior.add(group);
			return { group, height, containers: [], collisionSolids: [], stairPosition: new THREE.Vector3(-3.85, 0, -2.72) };
		}

		const groundFloor = createFloor(0);
		const upperFloor = createFloor(2.85);
		upperFloor.group.visible = false;
		groundFloor.zombieSpawns = [
			new THREE.Vector3(-1.4, 0.475, -1.45),
			new THREE.Vector3(3.15, 0.475, -1.1),
			new THREE.Vector3(2.05, 0.475, 1.3),
		];
		upperFloor.zombieSpawns = [
			new THREE.Vector3(-1.42, 0.475, 1.0),
			new THREE.Vector3(1.42, 0.475, 1.0),
			new THREE.Vector3(1.85, 0.475, -2.65),
		];

		function box(parent, width, height, depth, x, y, z, material) {
			const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
			mesh.position.set(x, y, z);
			parent.add(mesh);
			return mesh;
		}

		function wall(floor, x, z, width, depth, partition = false) {
			const mesh = box(floor.group, width, 1.42, depth, x, 0.88, z, wallMaterial);
			box(floor.group, width + 0.035, 0.07, depth + 0.035, x, 1.62, z, interiorTrimMaterial);
			if (partition) floor.collisionSolids.push({ group: mesh, halfWidth: width / 2, halfDepth: depth / 2 });
		}

		function addContainer(floor, label, x, z, width, height, depth, loot) {
			const material = searchMaterials[(index + floor.containers.length) % searchMaterials.length];
			const mesh = box(floor.group, width, height, depth, x, 0.17 + height / 2, z, material);
			floor.containers.push({ mesh, label, loot: loot[index % loot.length], searched: false });
			return mesh;
		}

		function addWardrobe(floor, label, x, z, loot) {
			const depth = 0.52;
			const cabinet = addContainer(floor, label, x, z, 0.94, 1.33, depth, loot);
			for (const side of [-1, 1]) {
				box(floor.group, 0.415, 1.19, 0.045, x + side * 0.227, cabinet.position.y, z + depth / 2, cabinet.material);
				box(floor.group, 0.039, 0.12, 0.038, x + side * 0.076, cabinet.position.y, z + depth / 2 + 0.032, handleMaterial);
			}
		}

		setFloorTextureScale(box(groundFloor.group, 2 * halfWidth, 0.17, 2 * halfDepth, 0, 0.085, 0, interiorFloorMaterial));
		for (const [left, right, back, front] of [
			[-halfWidth, halfWidth, -2.72, halfDepth],
			[-halfWidth, halfWidth, -halfDepth, -4.02],
			[-halfWidth, -4.57, -4.02, -2.72],
			[-3.13, halfWidth, -4.02, -2.72],
		]) {
			setFloorTextureScale(box(upperFloor.group, right - left, 0.17, front - back,
				(left + right) / 2, 0.085, (back + front) / 2, interiorFloorMaterial));
		}
		const stairOpening = new THREE.Object3D();
		stairOpening.position.set(-3.85, 0, -3.37);
		upperFloor.group.add(stairOpening);
		upperFloor.collisionSolids.push({ group: stairOpening, halfWidth: 0.72, halfDepth: 0.65 });
		for (const floor of [groundFloor, upperFloor]) {
			wall(floor, 0, -halfDepth, 2 * halfWidth, 0.14);
			for (const side of [-1, 1]) {
				wall(floor, side * halfWidth, 0, 0.14, 2 * halfDepth);
			}
		}
		wall(upperFloor, 0, halfDepth, 2 * halfWidth, 0.14);
		for (const side of [-1, 1]) wall(groundFloor, side * 3, halfDepth, 4.4, 0.14);

		const interiorDoor = new THREE.Group();
		interiorDoor.position.set(-0.74, 0.17, 4.42);
		groundFloor.group.add(interiorDoor);
		box(interiorDoor, 1.48, 1.44, 0.09, 0.74, 0.72, 0, doorMaterials[index % doorMaterials.length]);
		box(interiorDoor, 0.11, 0.06, 0.11, 1.26, 0.72, -0.07, handleMaterial);

		// The kitchen has a separate tiled floor and an opening into the hall.
		const ground = groundFloor.group;
		setFloorTextureScale(box(ground, 4.08, 0.023, 8.86, 3.08, 0.177, 0, tileFloorMaterial), 2.8);
		wall(groundFloor, 1.04, -2.825, 0.15, 3.35, true);
		wall(groundFloor, 1.04, 2.7, 0.15, 3.6, true);
		addContainer(groundFloor, "placard de cuisine", 2.7, -3.86, 1.75, 0.8, 0.72, ["boîte de haricots", "bouteille d’eau", "conserve"]);
		box(ground, 1.84, 0.10, 0.79, 2.7, 1.01, -3.86, counterMaterial);
		box(ground, 0.58, 0.025, 0.39, 2.5, 1.071, -3.82, applianceMaterial);
		box(ground, 0.06, 0.22, 0.06, 2.5, 1.17, -4.08, counterMaterial);
		box(ground, 3.65, 0.48, 0.022, 3.14, 1.23, -4.417, tileFloorMaterial);
		decor.dishes(ground, 3.23, 1.06, -3.82);
		decor.mug(ground, 3.45, 1.06, -3.83, index);
		addContainer(groundFloor, "réfrigérateur", 4.28, -3.77, 0.88, 1.47, 0.85, ["bouteille d’eau", "boîte de haricots", "conserve"]);
		box(ground, 0.07, 0.28, 0.09, 4.63, 1.12, -3.28, handleMaterial);
		box(ground, 0.76, 0.92, 0.79, 4.55, 0.63, -2.59, applianceMaterial);
		for (const x of [4.38, 4.71]) {
			for (const z of [-2.77, -2.45]) box(ground, 0.2, 0.025, 0.2, x, 1.1, z, counterMaterial);
		}
		box(ground, 1.46, 0.11, 1.1, 3.46, 0.82, 2.12, furnitureMaterial);
		decor.dishes(ground, 3.13, 0.875, 2.07);
		decor.mug(ground, 3.87, 0.875, 2.15, index + 1);
		for (const x of [2.91, 4.01]) {
			for (const z of [1.73, 2.51]) box(ground, 0.12, 0.65, 0.12, x, 0.49, z, furnitureMaterial);
		}
		addContainer(groundFloor, "buffet", 4.46, 3.78, 0.82, 0.92, 0.57, ["paquet de biscuits", "boîte de conserve", "couteau de cuisine"]);
		decor.supplies(ground, 4.46, 1.09, 3.76, 0.75, index);

		box(ground, 2.25, 0.025, 1.8, -2.57, 0.182, 1.65, rugMaterial);
		box(ground, 2.15, 0.42, 0.88, -3.17, 0.42, 3.28, furnitureMaterial);
		box(ground, 2.07, 0.2, 0.79, -3.17, 0.72, 3.27, fabricMaterial);
		box(ground, 2.15, 0.62, 0.18, -3.17, 0.88, 3.68, fabricMaterial);
		box(ground, 1.15, 0.48, 0.62, -3.0, 0.42, 1.68, furnitureMaterial);
		decor.books(ground, -3.33, 0.66, 1.65, index);
		decor.mug(ground, -2.72, 0.66, 1.71, index + 3);
		addContainer(groundFloor, "bibliothèque", -4.58, 0.02, 0.74, 1.42, 0.58, ["bandage", "boîte de haricots", "médicaments"]);
		decor.books(ground, -4.71, 1.59, 0.02, index + 2);
		decor.plant(ground, -4.59, 0.17, 2.83, 1.42);
		decor.lamp(ground, -1.86, 0.17, 3.69, 2.35);
		box(ground, 1.32, 0.42, 0.45, -2.90, 0.38, 0.26, furnitureMaterial);
		decor.screen(ground, -2.90, 0.59, 0.26, 1.0);
		for (const [x, color] of [[-3.68, 0], [-2.64, 1]]) {
			const cushion = box(ground, 0.38, 0.34, 0.16, x, 0.91, 3.50, duvetMaterials[color]);
			cushion.rotation.x = -0.24;
		}
		decor.picture(ground, -1.65, 1.12, -4.40, 1.04, 0.68);
		addWardrobe(groundFloor, "armoire de service", -0.55, -4.07,
			["clé anglaise", "pied-de-biche", "tuyau", "bandage", "bouteille d’eau"]);
		addWardrobe(groundFloor, "armoire de cuisine", 4.52, 0.65,
			["conserve", "couteau de cuisine", "poêle", "boîte de haricots", "paquet de biscuits"]);

		// A back landing links the two bedrooms and keeps both doorways open.
		wall(upperFloor, 0, 1.54, 0.15, 5.9, true);
		for (const [x, width] of [[-4.45, 1.5], [0, 3.0], [4.45, 1.5]]) {
			wall(upperFloor, x, -1.42, width, 0.15, true);
		}
		for (const side of [-1, 1]) {
			const x = side * 2.72;
			const upper = upperFloor.group;
			const palette = side === -1 ? 0 : 1;
			box(upper, 2.95, 1.31, 0.023, x, 0.85, 4.416, wallpaperMaterials[(palette + index) % 2]);
			box(upper, 2.85, 0.023, 2.65, x, 0.18, 1.97, rugMaterial);
			box(upper, 1.36, 0.32, 2.16, x, 0.36, 2.62, furnitureMaterial);
			box(upper, 1.27, 0.23, 2.05, x, 0.63, 2.62, duvetMaterials[side === -1 ? 0 : 1]);
			box(upper, 0.92, 0.15, 0.38, x, 0.81, 3.38, fabricMaterial);
			box(upper, 1.44, 0.72, 0.14, x, 0.59, 3.72, furnitureMaterial);
			const bedsideX = x + side * 1.06;
			addContainer(upperFloor, "table de chevet", bedsideX, 3.30, 0.49, 0.58, 0.52, ["bandage", "médicaments", "paquet de biscuits"]);
			decor.lamp(upper, bedsideX, 0.75, 3.31, 0.82);
			decor.books(upper, x - side * 0.35, 0.745, 2.14, index + palette);
			decor.picture(upper, side * 4.44, 1.14, -1.33, 0.73, 0.46);
			decor.plant(upper, x - side * 1.54, 0.17, 3.72, 1.1);
			addWardrobe(upperFloor, "armoire de chambre", side * 4.50, 1.28,
				side === -1 ? ["batte de baseball", "vêtements", "club de golf", "sac à dos léger", "médicaments"]
					: ["chemise à carreaux", "batte de baseball", "bandage", "veste en cuir"]);
			addContainer(upperFloor, side === -1 ? "armoire" : "coffre", x + side * 1.5, -0.55, 0.85, side === -1 ? 1.45 : 0.62, 0.68,
				side === -1 ? ["sac à dos léger", "chemise à carreaux", "veste en cuir"] : ["pistolet", "médicaments", "couteau de cuisine", "tenue de protection", "fusil à pompe", "veste renforcée"]);
		}

		for (let step = 0; step < 6; step++) {
			const height = (step + 1) * 0.18;
			box(ground, 1.38, height, 0.29, -3.85, 0.17 + height / 2, -2.32 - step * 0.28, furnitureMaterial);
		}
		box(ground, 0.08, 0.68, 0.08, -3.14, 0.51, -2.28, interiorTrimMaterial);
		box(ground, 0.08, 0.7, 0.08, -3.14, 1.37, -3.77, interiorTrimMaterial);
		const handrail = box(ground, 0.09, 0.09, 1.76, -3.14, 0.95, -3.03, interiorTrimMaterial);
		handrail.rotation.x = 0.5;
		for (let step = 0; step < 4; step++) {
			box(upperFloor.group, 1.38, 0.09, 0.25, -3.85, 0.13 - step * 0.12, -2.83 - step * 0.24, furnitureMaterial);
		}
		box(upperFloor.group, 1.45, 0.72, 0.12, -3.85, 0.53, -3.96, interiorTrimMaterial);
		decor.picture(upperFloor.group, -1.55, 1.14, -4.4);
		decor.plant(upperFloor.group, 4.30, 0.17, -3.65, 1.03);

		return {
			interior, groundFloor, upperFloor, roomBounds, interiorDoor,
			interiorEntryPosition: new THREE.Vector3(0, 0.95, 3.3),
			interiorDoorPosition: new THREE.Vector3(0, 0.95, 4.31),
		};
	};
}
