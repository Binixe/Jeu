import * as THREE from "/node_modules/three/build/three.module.js";

import { createBuildingMaterials } from "./building-materials.js";
import { addHouses } from "./houses.js";
import { addLandmarks } from "./landmarks.js";
import { createGroundMaterials } from "./ground-materials.js";
import { createInteriorDecor } from "./interior-decor.js";

function createSurfaceGeometry(width, depth, tileSize, centerX = 0, centerZ = 0, segments = 1) {
	const geometry = new THREE.PlaneGeometry(width, depth, segments, segments);
	const position = geometry.attributes.position;
	const uv = geometry.attributes.uv;
	for (let index = 0; index < uv.count; index++) {
		uv.setXY(index, (position.getX(index) + centerX) / tileSize, (position.getY(index) - centerZ) / tileSize);
	}
	return geometry;
}

export function createWorld(scene) {
	const mapBounds = { minX: -110, maxX: 110, minZ: -115, maxZ: 135 };
	const avenuePositions = [-68, -34, 0, 34, 68];
	const crossings = Array.from({ length: 11 }, (_, index) => -90 + index * 20);
	const roadStart = crossings[0] - 13;
	const roadEnd = crossings.at(-1) + 13;
	const roadLength = roadEnd - roadStart;
	const roadCenter = (roadStart + roadEnd) / 2;
	const crossStreetHalfWidth = 84;
	const groundMaterials = createGroundMaterials();
	const terrain = createSurfaceGeometry(
		mapBounds.maxX - mapBounds.minX, mapBounds.maxZ - mapBounds.minZ, 7.5, 0, roadCenter, 45,
	);
	const terrainVertices = terrain.attributes.position;
	const grassTint = new Float32Array(terrainVertices.count * 3);
	for (let index = 0; index < terrainVertices.count; index++) {
		const x = terrainVertices.getX(index);
		const z = terrainVertices.getY(index);
		const patch = (Math.sin(x * 0.19 + z * 0.09) + Math.cos(z * 0.23 + Math.sin(x * 0.12))) * 0.065;
		grassTint.set([0.89 + patch, 0.92 + patch * 0.7, 0.83 + patch * 0.8], index * 3);
	}
	terrain.setAttribute("color", new THREE.BufferAttribute(grassTint, 3));
	const ground = new THREE.Mesh(terrain, groundMaterials.grass);
	ground.rotation.x = -Math.PI / 2;
	ground.position.set(0, -1.14, roadCenter);
	ground.receiveShadow = true;
	scene.add(ground);

	const town = new THREE.Group();
	scene.add(town);
	const interactiveBuildings = [];
	const collisionSolids = [];
	const roadMaterial = groundMaterials.asphalt;
	const sidewalkMaterial = groundMaterials.paving;
	const lanePaint = new THREE.MeshStandardMaterial({
		color: 0xd5ccad, bumpMap: roadMaterial.bumpMap, bumpScale: 0.006, roughness: 0.96,
	});
	const laneDashes = new THREE.InstancedMesh(
		new THREE.PlaneGeometry(0.11, 1.8), lanePaint, avenuePositions.length * Math.ceil(roadLength / 3.6),
	);
	const lanePose = new THREE.Object3D();
	lanePose.rotation.x = -Math.PI / 2;
	let dashCount = 0;
	for (const avenueX of avenuePositions) {
		for (let z = roadStart + 2; z < roadEnd - 1; z += 3.6) {
			const distanceToCrossing = Math.abs(THREE.MathUtils.euclideanModulo(z - crossings[0] + 10, 20) - 10);
			if (distanceToCrossing < 3.5) continue;
			lanePose.position.set(avenueX, -1.101, z);
			lanePose.updateMatrix();
			laneDashes.setMatrixAt(dashCount++, lanePose.matrix);
		}
		const avenue = new THREE.Mesh(createSurfaceGeometry(7.2, roadLength, 5.5, avenueX, roadCenter), roadMaterial);
		avenue.rotation.x = -Math.PI / 2;
		avenue.position.set(avenueX, -1.115, roadCenter);
		town.add(avenue);

		for (const side of [-1, 1]) {
			const x = avenueX + side * 4.25;
			const sidewalk = new THREE.Mesh(createSurfaceGeometry(1.35, roadLength, 2.4, x, roadCenter), sidewalkMaterial);
			sidewalk.rotation.x = -Math.PI / 2;
			sidewalk.position.set(x, -1.105, roadCenter);
			town.add(sidewalk);
		}
	}

	laneDashes.count = dashCount;
	town.add(laneDashes);

	const sidewalkEnds = [-crossStreetHalfWidth, ...avenuePositions.flatMap(x => [x - 3.6, x + 3.6]), crossStreetHalfWidth];
	const curbEnds = [roadStart, ...crossings.flatMap(z => [z - 3.8, z + 3.8]), roadEnd];
	const curbs = new THREE.InstancedMesh(
		new THREE.BoxGeometry(1, 1, 1), groundMaterials.curb,
		avenuePositions.length * curbEnds.length + crossings.length * sidewalkEnds.length,
	);
	const curbPose = new THREE.Object3D();
	let curbCount = 0;
	function addCurb(x, z, width, depth) {
		curbPose.position.set(x, -1.095, z);
		curbPose.scale.set(width, 0.077, depth);
		curbPose.updateMatrix();
		curbs.setMatrixAt(curbCount++, curbPose.matrix);
	}
	for (const avenueX of avenuePositions) {
		for (const side of [-1, 1]) {
			for (let index = 0; index < curbEnds.length; index += 2) {
				const start = curbEnds[index];
				const end = curbEnds[index + 1];
				addCurb(avenueX + side * 3.66, (start + end) / 2, 0.12, end - start);
			}
		}
	}
	const crosswalks = new THREE.InstancedMesh(
		new THREE.PlaneGeometry(0.52, 1.45), lanePaint, crossings.length * avenuePositions.length * 18,
	);
	let stripeCount = 0;
	for (const crossingZ of crossings) {
		const sideRoad = new THREE.Mesh(createSurfaceGeometry(crossStreetHalfWidth * 2, 3.8, 5.5, 0, crossingZ), roadMaterial);
		sideRoad.rotation.x = -Math.PI / 2;
		sideRoad.position.set(0, -1.108, crossingZ);
		town.add(sideRoad);

		for (const side of [-1, 1]) {
			for (let index = 0; index < sidewalkEnds.length; index += 2) {
				const left = sidewalkEnds[index];
				const right = sidewalkEnds[index + 1];
				const x = (left + right) / 2;
				const z = crossingZ + side * 2.35;
				const crossingSidewalk = new THREE.Mesh(createSurfaceGeometry(right - left, 0.8, 2.4, x, z), sidewalkMaterial);
				crossingSidewalk.rotation.x = -Math.PI / 2;
				crossingSidewalk.position.set(x, -1.102, z);
				town.add(crossingSidewalk);
				addCurb(x, crossingZ + side * 1.98, right - left, 0.12);
			}
			for (const avenueX of avenuePositions) {
				for (let stripe = -4; stripe <= 4; stripe++) {
					lanePose.position.set(avenueX + stripe * 0.72, -1.096, crossingZ + side * 2.8);
					lanePose.updateMatrix();
					crosswalks.setMatrixAt(stripeCount++, lanePose.matrix);
				}
			}
		}
	}
	town.add(crosswalks);
	town.add(curbs);

	const buildingMaterials = createBuildingMaterials();
	const decor = createInteriorDecor(buildingMaterials);
	addHouses(town, interactiveBuildings, collisionSolids, buildingMaterials, decor);

	const { addUrbanSign, urbanRoofMaterial, urbanMetalMaterial, urbanGlassMaterial } = addLandmarks(town, interactiveBuildings, collisionSolids, buildingMaterials, decor);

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
			glowMaterial.opacity = 0.82 * level;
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
		for (const crossingZ of crossings.filter((_, index) => index % 2 === 0)) {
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
		[-62.2, -70, 0.12, 0x687a80],
		[62.2, -50, Math.PI, 0x826b5d],
		[-73.8, 30, Math.PI, 0x756f61],
		[73.8, 70, 0.04, 0x697b7d],
		[-5.8, 90, 0.08, 0x737d77],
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
	curbs.castShadow = false;
	return { interactiveBuildings, collisionSolids, town, ground, streetLighting, mapBounds };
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
