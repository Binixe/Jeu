import * as THREE from "/node_modules/three/build/three.module.js";

import { createBuildingMaterials } from "./building-materials.js";
import { addHouses } from "./houses.js";
import { addLandmarks } from "./landmarks.js";

export function createWorld(scene) {
	const ground = new THREE.Mesh(
		new THREE.PlaneGeometry(180, 180),
		new THREE.MeshStandardMaterial({ map: createTerrainMap(), roughness: 1 }),
	);
	ground.rotation.x = -Math.PI / 2;
	ground.position.y = -1.14;
	ground.receiveShadow = true;
	scene.add(ground);

	const town = new THREE.Group();
	scene.add(town);
	const buildings = [];
	const interactiveBuildings = [];
	const collisionSolids = [];
	const avenuePositions = [-34, 0, 34];
	const roadMaterial = new THREE.MeshStandardMaterial({ color: 0x626967, roughness: 0.94 });
	const crossingSidewalkMaterial = new THREE.MeshStandardMaterial({ color: 0xd5cdb5, roughness: 0.92 });
	const sidewalkMaterial = new THREE.MeshStandardMaterial({ color: 0xd5cdb5, roughness: 0.92 });
	const sidewalkStones = new THREE.MeshStandardMaterial({ color: 0xb9b59f, roughness: 0.9 });
	const lanePaint = new THREE.MeshStandardMaterial({ color: 0xc7bb90, roughness: 0.96 });
	const laneDashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 1.8), lanePaint, 114);
	const lanePose = new THREE.Object3D();
	lanePose.rotation.x = -Math.PI / 2;
	let dashCount = 0;
	for (const avenueX of avenuePositions) {
		for (let z = -60; z <= 76; z += 3.6) {
			const distanceToCrossing = Math.abs(THREE.MathUtils.euclideanModulo(z + 60, 20) - 10);
			if (distanceToCrossing < 3.5) continue;
			lanePose.position.set(avenueX, -1.101, z);
			lanePose.updateMatrix();
			laneDashes.setMatrixAt(dashCount++, lanePose.matrix);
		}
		const avenue = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 140), roadMaterial);
		avenue.rotation.x = -Math.PI / 2;
		avenue.position.set(avenueX, -1.115, 7);
		town.add(avenue);

		for (const side of [-1, 1]) {
			const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 140), sidewalkMaterial);
			sidewalk.rotation.x = -Math.PI / 2;
			sidewalk.position.set(avenueX + side * 4.25, -1.105, 7);
			town.add(sidewalk);

			for (let index = 0; index < 19; index += 1) {
				const seam = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.012, 0.035), sidewalkStones);
				seam.position.set(avenueX + side * 4.25, -1.095, -59 + index * 7.5);
				town.add(seam);
			}
		}
	}

	laneDashes.count = dashCount;
	town.add(laneDashes);

	for (let crossingZ = -50; crossingZ <= 70; crossingZ += 20) {
		const sideRoad = new THREE.Mesh(new THREE.PlaneGeometry(84, 3.8), roadMaterial);
		sideRoad.rotation.x = -Math.PI / 2;
		sideRoad.position.set(0, -1.108, crossingZ);
		town.add(sideRoad);

		for (const side of [-1, 1]) {
			const crossingSidewalk = new THREE.Mesh(
				new THREE.PlaneGeometry(84, 0.8),
				crossingSidewalkMaterial,
			);
			crossingSidewalk.rotation.x = -Math.PI / 2;
			crossingSidewalk.position.set(0, -1.102, crossingZ + side * 2.35);
			town.add(crossingSidewalk);
		}
	}

	const buildingMaterials = createBuildingMaterials();
	addHouses(town, buildings, interactiveBuildings, collisionSolids, buildingMaterials);

	const { addUrbanSign, urbanRoofMaterial, urbanMetalMaterial, urbanGlassMaterial } = addLandmarks(town, interactiveBuildings, collisionSolids, buildingMaterials);

	const bulbMaterial = new THREE.MeshStandardMaterial({
		color: 0xb4a98a, emissive: 0xffbd66, emissiveIntensity: 0,
	});
	const glowMaterial = new THREE.MeshBasicMaterial({
		map: createLampGlow(), color: 0xffc87c, transparent: true, opacity: 0,
		depthWrite: false, blending: THREE.AdditiveBlending,
	});
	const glowGeometry = new THREE.PlaneGeometry(7, 7);
	const streetLighting = {
		setLevel(level) {
			bulbMaterial.emissiveIntensity = 2.5 * level;
			glowMaterial.opacity = 0.68 * level;
			glowMaterial.visible = level > 0;
		},
	};

	function addStreetLamp(x, z) {
		const lamp = new THREE.Group();
		lamp.position.set(x, -1.14, z);
		const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 3.7, 8), urbanMetalMaterial);
		pole.position.y = 1.85;
		lamp.add(pole);
		const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.08), urbanMetalMaterial);
		arm.position.set(0.28, 3.55, 0);
		lamp.add(arm);
		const shade = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.38), urbanMetalMaterial);
		shade.position.set(0.55, 3.45, 0);
		lamp.add(shade);
		const bulb = new THREE.Mesh(
			new THREE.SphereGeometry(0.15, 10, 8),
			bulbMaterial,
		);
		bulb.position.set(0.55, 3.31, 0);
		lamp.add(bulb);
		const glow = new THREE.Mesh(glowGeometry, glowMaterial);
		glow.rotation.x = -Math.PI / 2;
		glow.position.set(0.55, 0.043, 0);
		lamp.add(glow);
		town.add(lamp);
	}

	for (const avenueX of avenuePositions) {
		for (const crossingZ of [-50, -10, 30, 70]) {
			for (const side of [-1, 1]) addStreetLamp(avenueX + side * 4.8, crossingZ);
		}
	}

	function addAbandonedCar(x, z, rotation, bodyColor) {
		const car = new THREE.Group();
		car.position.set(x, -1.14, z);
		car.rotation.y = rotation;
		const paint = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.82, metalness: 0.08 });
		const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.72, 1.12), paint);
		body.position.y = 0.72;
		car.add(body);
		const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.62, 0.94), urbanGlassMaterial);
		cabin.position.set(-0.1, 1.32, 0);
		car.add(cabin);
		for (const wheelX of [-0.72, 0.78]) {
			for (const wheelZ of [-0.58, 0.58]) {
				const wheel = new THREE.Mesh(
					new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12),
					new THREE.MeshStandardMaterial({ color: 0x303634, roughness: 0.96 }),
				);
				wheel.rotation.z = Math.PI / 2;
				wheel.position.set(wheelX, 0.42, wheelZ);
				car.add(wheel);
			}
		}
		const windowTint = new THREE.MeshStandardMaterial({ color: 0x415452, roughness: 0.5 });
		for (const side of [-1, 1]) {
			const sideWindow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.35, 0.035), windowTint);
			sideWindow.position.set(-0.1, 1.34, side * 0.49);
			car.add(sideWindow);
		}
		town.add(car);
	}

	[
		[-5.8, -30, 0.08, 0x737d77],
		[5.8, 10, -0.08, 0x826b5d],
		[-5.8, 50, 0.06, 0x697b7d],
		[5.8, -50, Math.PI, 0x756f61],
		[-28.8, 10, Math.PI, 0x7d6a5e],
		[28.8, 50, 0.05, 0x6c7770],
	].forEach(([x, z, rotation, color]) => addAbandonedCar(x, z, rotation, color));

	const cityEntry = new THREE.Group();
	cityEntry.position.set(-10.5, -1.14, -57);
	const entryPillarMaterial = new THREE.MeshStandardMaterial({ color: 0x64756a, roughness: 0.86 });
	for (const pillarX of [-4.3, 4.3]) {
		const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.8, 0.5), entryPillarMaterial);
		pillar.position.set(pillarX, 1.9, 0);
		cityEntry.add(pillar);
	}
	const entrySign = new THREE.Mesh(new THREE.BoxGeometry(9, 1.25, 0.34), urbanRoofMaterial);
	entrySign.position.set(0, 3.35, 0);
	cityEntry.add(entrySign);
	addUrbanSign(cityEntry, "RIVIÈRE-CENDRE · 18 204 HABITANTS", 0, 3.35, 0.19, 8.7, "#495a51");
	town.add(cityEntry);

	town.traverse(object => {
		if (!object.isMesh || object.material === glowMaterial) return;
		object.receiveShadow = true;
		object.castShadow = object.geometry.type !== "PlaneGeometry"
			&& ![object.material].flat().some(material => material.transparent);
	});
	return { buildings, interactiveBuildings, collisionSolids, town, ground, streetLighting };
}

function createTerrainMap() {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 128;
	const context = canvas.getContext("2d");
	const pixels = context.createImageData(canvas.width, canvas.height);
	let seed = 28;
	for (let index = 0; index < pixels.data.length; index += 4) {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		const grain = (seed >>> 24) % 28;
		pixels.data[index] = 84 + grain;
		pixels.data[index + 1] = 105 + grain;
		pixels.data[index + 2] = 73 + grain;
		pixels.data[index + 3] = 255;
	}
	context.putImageData(pixels, 0, 0);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
	texture.repeat.set(36, 36);
	texture.anisotropy = 4;
	return texture;
}

function createLampGlow() {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 64;
	const context = canvas.getContext("2d");
	const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
	gradient.addColorStop(0, "rgba(255,255,255,1)");
	gradient.addColorStop(0.45, "rgba(255,255,255,0.35)");
	gradient.addColorStop(1, "rgba(255,255,255,0)");
	context.fillStyle = gradient;
	context.fillRect(0, 0, 64, 64);
	return new THREE.CanvasTexture(canvas);
}
