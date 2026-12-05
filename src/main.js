import * as THREE from "/node_modules/three/build/three.module.js";
import { createWorld } from "./world/create-world.js";
import { resolveHouseCollision } from "./world/collisions.js";
import { createBandageAnimator } from "./actors/bandages.js";
import { createHealthView } from "./ui/health.js";
import { bindHudDrag } from "./ui/hud-drag.js";
import { bindZoomControls } from "./input/zoom.js";
import { createIsometricCamera, getScreenMovement } from "./render/camera.js";
import { createOcclusionView } from "./render/occlusion.js";
import { createDayNightCycle } from "./render/day-night.js";
import { hideZombieHealth, showZombieHealth } from "./render/zombie-health.js";
import { createSlime, slimeTorso } from "./actors/slime.js";
import { createSlimeDeathAnimation } from "./actors/slime-death.js";
import { loadAdventurer, loadPistol } from "./actors/adventurer.js";
import { createShotgunModel } from "./actors/shotgun-model.js";
import { attachMeleeWeapons } from "./actors/melee-weapons.js";
import { createBackpackView, createOutfitView } from "./actors/outfits.js";
import {
	biteAnimationDuration, biteImpactTime, bitePushTime, missedBiteStunDuration,
	createZombies, isInsideZombieGrab, poseZombieBite, poseZombieStun, poseZombieWalk, setZombieHitFlash,
	updateZombieDeath,
} from "./actors/zombies.js";
import { createInventory, createGroundItems } from "./gameplay/inventory.js";
import { createInventoryView } from "./ui/inventory.js";
import { createInventoryItem, outfitBlocksWound } from "./gameplay/items.js";
import { createSurvivalState, tickBleeding, woundTypes } from "./gameplay/survival.js";
import { biteLocations, pickBiteLocation } from "./gameplay/bites.js";
import { findFirearmTarget, getProjectileDamage, firearmSpread, sampleFirearmAim } from "./gameplay/firearms.js";
import { createZombieDetection, footstepRadius, rememberPlayer } from "./gameplay/zombie-detection.js";

const canvas = document.querySelector("#scene");
const scene = new THREE.Scene();
const cameraView = createIsometricCamera();
const { camera } = cameraView;
const healthToggle = document.querySelector("#health-toggle");
const healthPanel = document.querySelector("#health-panel");
const healthClose = document.querySelector("#health-close");
const inventoryStatus = document.querySelector("#inventory-status");
const lootFound = document.querySelector("#loot-found");
const inventoryPanel = document.querySelector("#inventory-panel");
const inventoryClose = document.querySelector("#inventory-close");
const startScreen = document.querySelector("#start-screen");
const startButton = document.querySelector("#start-button");
const creditsToggle = document.querySelector("#credits-toggle");
const creditsDialog = document.querySelector("#credits-dialog");
const settingsToggle = document.querySelector("#settings-toggle");
const settingsDialog = document.querySelector("#settings-dialog");
const pauseToggle = document.querySelector("#pause-toggle");
const pauseDialog = document.querySelector("#pause-dialog");
const aimReticle = document.querySelector("#aim-reticle");
let aimPointer = null;
let aimHeld = false;
const pressedKeys = new Set();
let gameStarted = false;
let gameTime = 0;
const inventory = createInventory();
const groundItems = createGroundItems();
const survival = createSurvivalState();
const { playerHealth, playerNeeds, wounds } = survival;
const { updateHealthPanel, updateStatusIcons } = createHealthView(healthPanel, survival);
let survivalSeconds = 0;
let survivalRemainder = 0;
const movementVelocity = new THREE.Vector3();
const desiredVelocity = new THREE.Vector3();
const playerStartPosition = new THREE.Vector3(0, 0, 0);
let attackAnimationStartedAt = -Infinity;
let activeBuilding = null;
let activeHouseFloor = null;
let lootFoundUntil = 0;
let floorElevation = 0;
let nextAttackAt = 0;
const pushDuration = 350;
const pushImpactTime = 90;
let pushStartedAt = -Infinity;
let gameOver = false;
let stunnedUntil = 0;
let zombieGrab = null;
let actualMoveSpeed = 0;
let crouchEnabled = false;
let crouchWeight = 0;
let locomotionTime = 0;
const pushReach = new THREE.Vector3();
const pushArmRotation = new THREE.Quaternion();

function startGame() {
	if (gameStarted) return;
	gameStarted = true;
	startScreen.hidden = true;
	pauseToggle.hidden = false;
	canvas.focus();
}

startButton.addEventListener("click", startGame);
creditsToggle.addEventListener("click", () => {
	pressedKeys.clear();
	clearAim();
	creditsDialog.showModal();
});
settingsToggle.addEventListener("click", () => settingsDialog.showModal());
pauseToggle.addEventListener("click", () => {
	pressedKeys.clear();
	clearAim();
	pauseDialog.showModal();
});
pauseDialog.addEventListener("close", () => canvas.focus());

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
document.querySelector("#shadow-setting").addEventListener("change", event => {
	renderer.shadowMap.enabled = event.currentTarget.checked;
});

const { interactiveBuildings, collisionSolids, town, ground, streetLighting, mapBounds } = createWorld(scene);
const zombieDetection = createZombieDetection(collisionSolids, interactiveBuildings);
const dayNight = createDayNightCycle(scene, streetLighting, document.querySelector("#world-clock"));
const occlusionView = createOcclusionView(interactiveBuildings);

const playerModel = createSlime(scene);
const { slime, slimeWorldScale, armPivots, legPivots, knifeModel, bandagePatch, appliedBandages,
	bandageReach, bandageArmRotation } = playerModel;
const meleeModels = attachMeleeWeapons(knifeModel);
const originalPlayerMeshes = [];
const playerAttachments = new Set();
for (const attachment of [knifeModel, bandagePatch]) attachment.traverse(object => playerAttachments.add(object));
slime.traverse(object => {
	if (object.isMesh && !playerAttachments.has(object)) originalPlayerMeshes.push(object);
});
let adventurer;
const deathAnimation = createSlimeDeathAnimation({
	...playerModel,
	setZombieAppearance(weight) {
		if (adventurer) adventurer.setZombieAppearance(weight);
		else playerModel.setZombieAppearance(weight);
	},
	poseImportedModel(rise) {
		if (!adventurer) return false;
		if (rise > 0) adventurer.pose("HitRecieve", rise * 0.21);
		else adventurer.pose("Idle", 0, true);
		return true;
	},
});
const showOutfit = createOutfitView(slime, armPivots);
const showBackpack = createBackpackView(slime);

const { startBandageApplication, updateBandageAnimation, resetBandages } =
	createBandageAnimator(bandagePatch, appliedBandages);
const enemies = createZombies(scene, interactiveBuildings, collisionSolids, playerStartPosition, mapBounds);
const firearmMount = new THREE.Group();
firearmMount.visible = false;
firearmMount.position.copy(knifeModel.position);
knifeModel.parent.add(firearmMount);
const firearmModels = { pistol: new THREE.Group(), shotgun: createShotgunModel() };
firearmMount.add(...Object.values(firearmModels));
loadPistol(firearmModels.pistol).catch(error => console.warn("Le modèle Pistol n’a pas pu être chargé.", error));
loadAdventurer(knifeModel, firearmMount).then(model => {
	adventurer = model;
	for (const mesh of originalPlayerMeshes) mesh.visible = false;
	slime.add(model.root);
	updateEquipmentAppearance();
}).catch(error => console.warn("Le modèle Adventurer n’a pas pu être chargé.", error));

function updateEquipmentAppearance() {
	const equippedMeleeModel = inventory.equipment.hand?.meleeModel;
	knifeModel.visible = !gameOver && Object.hasOwn(meleeModels, equippedMeleeModel);
	for (const [name, model] of Object.entries(meleeModels)) model.visible = name === equippedMeleeModel;
	const equippedFirearm = inventory.equipment.hand?.firearmModel;
	firearmMount.visible = !gameOver && Object.hasOwn(firearmModels, equippedFirearm);
	for (const [name, model] of Object.entries(firearmModels)) model.visible = name === equippedFirearm;
	const outfit = inventory.equipment.outfit?.appearance;
	const pack = inventory.equipment.backpack?.appearance;
	showOutfit(adventurer ? undefined : outfit);
	showBackpack(adventurer ? undefined : pack);
	adventurer?.showEquipment(outfit, pack);
	updateAimReticle();
}

function resize() {
	const width = window.innerWidth;
	const height = window.innerHeight;
	cameraView.resize(width, height);
	renderer.setSize(width, height, false);
}

window.addEventListener("resize", resize);
resize();

function setHealthOpen(isOpen, restoreFocus = true) {
	healthPanel.hidden = !isOpen;
	healthToggle.setAttribute("aria-expanded", String(isOpen));
	updatePanelLayout();
	if (isOpen) {
		updateHealthPanel(gameOver);
		healthClose.focus();
	} else if (restoreFocus) {
		healthToggle.focus();
	}
}

const inventoryView = createInventoryView(inventory, {
	isAlive: () => !gameOver,
	canUse: canUseItem,
	use: useItem,
	equip(item) {
		inventory.equip(item);
		updateEquipmentAppearance();
		inventoryView.render();
	},
	unequip(slot) {
		inventory.unequip(slot);
		updateEquipmentAppearance();
		inventoryView.render();
	},
	drop(item) {
		if (!inventory.remove(item)) return;
		groundItems.drop(item, activeHouseFloor ?? activeBuilding, slime.position);
		updateEquipmentAppearance();
		updateNearbyGround();
		inventoryView.render();
	},
	take(entry) {
		if (!groundItems.take(entry, inventory)) return;
		updateNearbyGround();
		inventoryView.render();
	},
});

function updateNearbyGround() {
	inventoryView.updateNearby(groundItems.nearby(activeHouseFloor ?? activeBuilding, slime.position));
}

function setInventoryOpen(isOpen, restoreFocus = false) {
	inventoryPanel.hidden = !isOpen;
	inventoryStatus.setAttribute("aria-expanded", String(isOpen));
	updatePanelLayout();
	if (isOpen) {
		updateNearbyGround();
		inventoryView.render();
		inventoryClose.focus();
	} else if (restoreFocus) {
		canvas.focus();
	}
}

function canUseItem(item) {
	if (gameOver) return false;
	const stat = playerNeeds[item.kind] || playerHealth;
	return stat.current < stat.max || (item.kind === "medical" && wounds.size > 0);
}

function useItem(item) {
	if (!canUseItem(item) || !inventory.remove(item)) return;
	const stat = playerNeeds[item.kind] || playerHealth;
	const restored = Math.min(item.restoring ?? item.healing, stat.max - stat.current);
	stat.current += restored;
	if (item.kind === "medical") {
		const treatedWound = woundTypes.find(type => wounds.has(type));
		const wound = wounds.get(treatedWound);
		if (treatedWound === "bite") {
			const location = wound.locations.values().next().value;
			wound.locations.delete(location);
			if (wound.locations.size === 0) wounds.delete(treatedWound);
			if (item.name === "bandage") {
				const { position, side } = biteLocations[location];
				const anchor = adventurer?.anchors[location];
				const parent = anchor ?? armPivots.find(arm => arm.side === side)?.group;
				startBandageApplication(gameTime, anchor ? new THREE.Vector3() : new THREE.Vector3(...position), new THREE.Vector3(0, 0, 1), parent, side ? -side : 0);
			}
		} else if (wound) {
			wounds.delete(treatedWound);
			if (item.name === "bandage") {
				const { position } = wound;
				const normal = new THREE.Vector3(position.x / slimeTorso.radiusX ** 2, 0, position.z / slimeTorso.radiusZ ** 2).normalize();
				startBandageApplication(gameTime, position, normal);
			}
		}
	}
	updateStatusIcons(gameOver);
	inventoryView.render();
}

const placeHealthPanel = bindHudDrag(healthToggle, healthPanel, () => inventoryPanel.hidden);
const placeInventoryPanel = bindHudDrag(inventoryStatus, inventoryPanel, () => healthPanel.hidden);

function updatePanelLayout() {
	canvas.parentElement.classList.toggle("both-hud-panels", !healthPanel.hidden && !inventoryPanel.hidden);
	placeHealthPanel();
	placeInventoryPanel();
}
healthToggle.addEventListener("click", () => setHealthOpen(healthPanel.hidden));
healthClose.addEventListener("click", () => setHealthOpen(false));
inventoryStatus.addEventListener("click", () => setInventoryOpen(inventoryPanel.hidden, true));
inventoryClose.addEventListener("click", () => setInventoryOpen(false, true));

bindZoomControls(canvas, cameraView.zoomBy);

const aimRaycaster = new THREE.Raycaster();
const aimNdc = new THREE.Vector2();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
const aimPoint = new THREE.Vector3();

function clearAim() {
	aimHeld = false;
	aimPointer = null;
	updateAimReticle();
}

function updateAimReticle() {
	const visible = Boolean(aimPointer && (aimHeld || firearmMount.visible) && gameStarted && !gameOver);
	aimReticle.hidden = !visible;
	canvas.classList.toggle("is-aiming", visible);
	if (!visible) return;
	aimReticle.style.left = `${aimPointer.x}px`;
	aimReticle.style.top = `${aimPointer.y}px`;
	const diameter = firearmMount.visible ? 2 * firearmSpread(inventory.equipment.hand, movementVelocity.length()) : 14;
	aimReticle.style.setProperty("--aim-diameter", `${diameter}px`);
}

function pointerRay({ x, y }) {
	const bounds = canvas.getBoundingClientRect();
	aimNdc.set((x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2);
	camera.updateMatrixWorld();
	aimRaycaster.setFromCamera(aimNdc, camera);
	return aimRaycaster.ray;
}

function canAim() {
	return gameStarted && !gameOver && !pauseDialog.open && !creditsDialog.open && !settingsDialog.open;
}

function updateAimPointer(event) {
	aimPointer = { x: event.clientX, y: event.clientY };
	updateAimReticle();
}

canvas.addEventListener("pointermove", event => {
	if (event.pointerType === "touch" || !canAim()) return;
	aimHeld = aimHeld && Boolean(event.buttons & 2);
	updateAimPointer(event);
});
canvas.addEventListener("mousedown", event => {
	if (event.button !== 2 || !canAim()) return;
	event.preventDefault();
	aimHeld = true;
	updateAimPointer(event);
});
window.addEventListener("mouseup", event => {
	if (event.button !== 2 || !aimHeld) return;
	aimHeld = false;
	updateAimReticle();
});
canvas.addEventListener("contextmenu", event => {
	if (canAim()) event.preventDefault();
});
canvas.addEventListener("pointerleave", clearAim);
canvas.addEventListener("pointercancel", clearAim);
canvas.addEventListener("click", event => {
	if (!canAim()) return;
	if (firearmMount.visible) shootFirearm({ x: event.clientX, y: event.clientY });
	else attackZombieSlime();
});

function facePointer(pointer) {
	aimPlane.constant = -slime.position.y;
	if (!pointerRay(pointer).intersectPlane(aimPlane, aimPoint)) return;
	const x = aimPoint.x - slime.position.x;
	const z = aimPoint.z - slime.position.z;
	if (x * x + z * z > 0.000001) slime.rotation.y = Math.atan2(x, z);
}

function shootFirearm(pointer) {
	const now = gameTime;
	if (zombieGrab?.hit || now < stunnedUntil || now < nextAttackAt) return;
	const gun = inventory.equipment.hand;
	nextAttackAt = now + (gun.cooldown ?? 430);
	attackAnimationStartedAt = now;
	facePointer(pointer);
	for (const enemy of enemies) {
		if (enemy.alive && isEnemyInPlayerArea(enemy) && zombieDetection.hearsNoise(enemy, slime.position, gun.noiseRadius ?? 22)) {
			rememberPlayer(enemy, slime.position, now);
		}
	}
	const origin = slime.position.clone();
	origin.y += 0.22;
	const pellets = gun.pellets ?? 1;
	const radius = firearmSpread(gun, movementVelocity.length());
	const injuries = new Map();
	let obstacles;
	for (let index = 0; index < pellets; index++) {
		const sample = pellets > 1 && index === 0 ? pointer : sampleFirearmAim(pointer.x, pointer.y, radius);
		const hit = findFirearmTarget(pointerRay(sample), enemies, activeBuilding, origin, activeHouseFloor, gun.reach);
		if (!hit) continue;
		if (!obstacles) {
			obstacles = [];
			town.traverseVisible(object => {
				if (object.isMesh && !object.userData.decorative && !object.material.transparent) obstacles.push(object);
			});
		}
		const direction = hit.point.clone().sub(origin);
		const distance = direction.length();
		const line = new THREE.Raycaster(origin, direction.normalize(), 0.05, distance);
		if (line.intersectObjects(obstacles, false).length) continue;
		const injury = injuries.get(hit.enemy) ?? { damage: 0, zone: "body" };
		injury.damage += getProjectileDamage(gun.damage, hit.zone);
		if (hit.zone === "legs") injury.zone = "legs";
		injuries.set(hit.enemy, injury);
	}
	for (const [enemy, injury] of injuries) hitZombie(enemy, injury.damage, now, injury.zone);
}

const walkSpeed = 2.4;
const runSpeed = 4.0;
const crouchSpeed = 1.15;
const crouchRunSpeed = 2.85;
const movementKeys = new Set([
	"KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight", "ShiftLeft", "ShiftRight",
]);

function isRunHeld() {
	return pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight");
}
window.addEventListener("keydown", (event) => {
	if (pauseDialog.open || creditsDialog.open || settingsDialog.open) return;
	if (!gameStarted) {
		if (event.target instanceof HTMLButtonElement) return;
		if (event.code === "Enter" || event.code === "NumpadEnter") {
			event.preventDefault();
			startGame();
		}
		return;
	}
	if (event.code === "KeyR" && gameOver) {
		event.preventDefault();
		restartSurvival();
		return;
	}
	if (event.code === "KeyI") {
		event.preventDefault();
		if (!event.repeat) setInventoryOpen(inventoryPanel.hidden, true);
		return;
	}
	if (event.code === "KeyH") {
		event.preventDefault();
		if (!event.repeat) {
			const isOpen = healthPanel.hidden;
			setHealthOpen(isOpen, false);
			if (!isOpen) canvas.focus();
		}
		return;
	}
	if (event.code === "Escape" && (!healthPanel.hidden || !inventoryPanel.hidden)) {
		if (!healthPanel.hidden && (inventoryPanel.hidden || healthPanel.contains(document.activeElement))) {
			setHealthOpen(false, false);
		} else {
			setInventoryOpen(false);
		}
		canvas.focus();
		return;
	}
	if (event.code === "Space") {
		if (event.target instanceof HTMLButtonElement) return;
		event.preventDefault();
		if (!event.repeat) pushZombieSlime();
		return;
	}
	if (event.code === "KeyE") {
		event.preventDefault();
		if (!event.repeat) interact();
		return;
	}
	if (event.code === "KeyC") {
		event.preventDefault();
		if (!event.repeat && !gameOver) crouchEnabled = !crouchEnabled;
		return;
	}
	if (!movementKeys.has(event.code)) return;
	event.preventDefault();
	pressedKeys.add(event.code);
});
window.addEventListener("keyup", (event) => { pressedKeys.delete(event.code); });
window.addEventListener("blur", () => {
	pressedKeys.clear();
	clearAim();
});

function moveSlime(delta) {
	actualMoveSpeed = 0;
	if (gameOver || zombieGrab?.hit || gameTime < stunnedUntil) return;
	const forward = Number(pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp")) - Number(pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown"));
	const sideways = Number(pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight")) - Number(pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft"));
	getScreenMovement(forward, sideways, desiredVelocity);

	if (desiredVelocity.lengthSq() > 1) desiredVelocity.normalize();
	const crouching = crouchEnabled;
	const speed = isRunHeld() ? (crouching ? crouchRunSpeed : runSpeed) : (crouching ? crouchSpeed : walkSpeed);
	desiredVelocity.multiplyScalar(speed);
	const smoothing = 1 - Math.exp(-(desiredVelocity.lengthSq() > 0 ? 9 : 6) * delta);
	movementVelocity.lerp(desiredVelocity, smoothing);
	const previousPosition = slime.position.clone();
	slime.position.x += movementVelocity.x * delta;
	slime.position.z += movementVelocity.z * delta;
	if (activeBuilding) {
		activeBuilding.group.updateWorldMatrix(true, false);
		const localPosition = activeBuilding.group.worldToLocal(slime.position.clone());
		localPosition.x = THREE.MathUtils.clamp(localPosition.x, -activeBuilding.roomBounds.x, activeBuilding.roomBounds.x);
		localPosition.z = THREE.MathUtils.clamp(localPosition.z, -activeBuilding.roomBounds.z, activeBuilding.roomBounds.z);
		slime.position.copy(activeBuilding.group.localToWorld(localPosition));
	} else {
		slime.position.x = THREE.MathUtils.clamp(slime.position.x, mapBounds.minX + 0.48, mapBounds.maxX - 0.48);
		slime.position.z = THREE.MathUtils.clamp(slime.position.z, mapBounds.minZ + 0.48, mapBounds.maxZ - 0.48);
	}
	resolveHouseCollision(collisionSolids, slime.position, previousPosition, 0.48, activeBuilding);
	if (activeHouseFloor) {
		resolveHouseCollision(activeHouseFloor.collisionSolids, slime.position, previousPosition, 0.48);
	}
	if (delta > 0) actualMoveSpeed = Math.hypot(slime.position.x - previousPosition.x, slime.position.z - previousPosition.z) / delta;

	if (!aimHeld && movementVelocity.lengthSq() > 0.0025) {
		const targetRotation = Math.atan2(movementVelocity.x, movementVelocity.z);
		const rotationDelta = Math.atan2(
			Math.sin(targetRotation - slime.rotation.y),
			Math.cos(targetRotation - slime.rotation.y),
		);
		slime.rotation.y += rotationDelta * (1 - Math.exp(-12 * delta));
	}
}

function isEnemyInPlayerArea(enemy) {
	return enemy.building === activeBuilding && enemy.floor === activeHouseFloor;
}

function updateEnemyVisibility() {
	for (const enemy of enemies) enemy.group.visible = isEnemyInPlayerArea(enemy);
}

function enterBuilding(building) {
	activeBuilding = building;
	activeHouseFloor = building.groundFloor ?? null;
	if (activeHouseFloor) {
		activeHouseFloor.group.visible = true;
		building.upperFloor.group.visible = false;
	}
	building.exterior.visible = false;
	building.interior.visible = true;
	ground.visible = false;
	for (const townObject of town.children) townObject.visible = townObject === building.group;
	building.group.updateWorldMatrix(true, false);
	building.interiorDoorOpen = true;
	updateEnemyVisibility();
	const entry = building.interiorEntryPosition?.clone() ?? new THREE.Vector3(0, 0.95, 2.15);
	slime.position.copy(building.group.localToWorld(entry));
	slime.rotation.y = building.group.rotation.y;
	slime.scale.setScalar(slimeWorldScale * 0.72);
	movementVelocity.set(0, 0, 0);
}

function exitBuilding() {
	if (!activeBuilding) return;
	const building = activeBuilding;
	building.group.updateWorldMatrix(true, false);
	slime.position.copy(building.group.localToWorld(building.exitPosition.clone()));
	building.interiorDoorOpen = false;
	building.exterior.visible = true;
	building.interior.visible = false;
	activeBuilding = null;
	activeHouseFloor = null;
	floorElevation = 0;
	ground.visible = true;
	for (const townObject of town.children) townObject.visible = true;
	updateEnemyVisibility();
	slime.scale.setScalar(slimeWorldScale);
	movementVelocity.set(0, 0, 0);
}

function changeHouseFloor() {
	activeHouseFloor.group.visible = false;
	activeHouseFloor = activeHouseFloor === activeBuilding.groundFloor ? activeBuilding.upperFloor : activeBuilding.groundFloor;
	activeHouseFloor.group.visible = true;
	floorElevation = activeHouseFloor.height * activeBuilding.group.scale.y;
	const arrival = activeHouseFloor.stairPosition.clone();
	arrival.z += 0.67;
	slime.position.copy(activeHouseFloor.group.localToWorld(arrival));
	slime.position.y = floorElevation;
	movementVelocity.set(0, 0, 0);
	updateEnemyVisibility();
	if (!inventoryPanel.hidden) updateNearbyGround();
}

function interact() {
	if (gameOver || zombieGrab || gameTime < stunnedUntil) return;
	if (activeBuilding) {
		if (activeHouseFloor) {
			const stair = activeHouseFloor.group.localToWorld(activeHouseFloor.stairPosition.clone());
			if (Math.hypot(stair.x - slime.position.x, stair.z - slime.position.z) <= 1.65) {
				changeHouseFloor();
				return;
			}
		}
		const doorPosition = activeBuilding.group.localToWorld(activeBuilding.interiorDoorPosition.clone());
		const doorDistance = Math.hypot(
			doorPosition.x - slime.position.x,
			doorPosition.z - slime.position.z,
		);
		if (floorElevation === 0 && doorDistance <= 1.65) {
			exitBuilding();
			return;
		}
		let nearbyContainer = null;
		let nearbyContainerDistance = Infinity;
		for (const container of activeHouseFloor?.containers ?? activeBuilding.containers) {
			if (container.searched) continue;
			const position = container.mesh.getWorldPosition(new THREE.Vector3());
			const distance = Math.hypot(position.x - slime.position.x, position.z - slime.position.z);
			if (distance < nearbyContainerDistance) {
				nearbyContainer = container;
				nearbyContainerDistance = distance;
			}
		}

		if (nearbyContainer && nearbyContainerDistance <= 2.2) {
			const item = createInventoryItem(nearbyContainer.loot);
			if (!inventory.add(item)) return;
			nearbyContainer.searched = true;
			nearbyContainer.mesh.material = new THREE.MeshStandardMaterial({ color: 0x77766b, roughness: 0.95 });
			lootFound.textContent = `Objet trouvé : ${item.name}.`;
			lootFoundUntil = gameTime + 2800;
			inventoryView.render();
		}
		return;
	}

	let nearbyBuilding = null;
	let closestDistance = Infinity;
	for (const building of interactiveBuildings) {
		const doorPosition = building.group.localToWorld(building.doorPosition.clone());
		const distance = Math.hypot(doorPosition.x - slime.position.x, doorPosition.z - slime.position.z);
		if (distance < closestDistance) {
			nearbyBuilding = building;
			closestDistance = distance;
		}
	}
	if (nearbyBuilding && closestDistance <= 2.35) enterBuilding(nearbyBuilding);
}

function updateSurvival(delta) {
	if (gameOver) return;
	const bloodLoss = tickBleeding(wounds, delta);
	if (bloodLoss) damagePlayer(bloodLoss);
	if (gameOver) return;
	survivalRemainder += delta;
	if (survivalRemainder < 1) return;
	survivalRemainder -= 1;
	survivalSeconds++;

	let damage = 0;
	for (const need of Object.values(playerNeeds)) {
		if (survivalSeconds % need.interval === 0) {
			need.current = Math.max(0, need.current - 1);
		}
		if (need.current === 0) damage += need.damage;
	}
	if (damage) {
		damagePlayer(damage);
	} else {
		updateStatusIcons(gameOver);
		inventoryView.updateActions();
	}
}

function damagePlayer(amount) {
	if (gameOver) return;
	playerHealth.current = Math.max(0, playerHealth.current - amount);
	if (playerHealth.current === 0) {
		gameOver = true;
		firearmMount.visible = false;
		clearAim();
		deathAnimation.start();
		movementVelocity.set(0, 0, 0);
		inventoryView.render();
	}
	updateStatusIcons(gameOver);
	inventoryView.updateActions();
}

const zombieAttackDamage = { scratch: 5, laceration: 8, bite: 11 };

function receiveZombieAttack(enemyPosition, wound, now) {
	const damage = zombieAttackDamage[wound];
	if (outfitBlocksWound(inventory.equipment.outfit, wound)) {
		damagePlayer(Math.ceil(damage / 2));
		return;
	}
	if (wound === "bite") {
		stunnedUntil = now + THREE.MathUtils.randFloat(500, 1000);
		const bite = wounds.get("bite") ?? { locations: new Set(), bleedingElapsed: 0 };
		bite.locations.add(pickBiteLocation());
		wounds.set("bite", bite);
		damagePlayer(damage);
		return;
	}
	const direction = slime.worldToLocal(enemyPosition.clone());
	const angle = Math.atan2(direction.x, direction.z);
	wounds.set(wound, {
		position: new THREE.Vector3(slimeTorso.radiusX * Math.sin(angle), slimeTorso.centerY, slimeTorso.radiusZ * Math.cos(angle)),
		bleedingElapsed: wounds.get(wound)?.bleedingElapsed ?? 0,
	});
	damagePlayer(damage);
}

function startZombieGrab(enemy, wound) {
	const origin = enemy.group.position.clone();
	const direction = slime.position.clone().sub(origin);
	direction.y = 0;
	const distance = direction.length();
	if (distance === 0) direction.set(Math.sin(enemy.group.rotation.y), 0, Math.cos(enemy.group.rotation.y));
	else direction.divideScalar(distance);
	const reach = Math.max(0, distance - 0.85);
	const contact = origin.clone().addScaledVector(direction, reach);
	zombieGrab = { enemy, origin, direction, contact, wound, elapsed: 0, hit: false };
	poseZombieBite(enemy, 0);
	enemy.group.rotation.y = Math.atan2(direction.x, direction.z);
}

function constrainZombiePosition(enemy, previous) {
	const position = enemy.group.position;
	if (enemy.building) {
		const { group, roomBounds } = enemy.building;
		const local = group.worldToLocal(position.clone());
		local.x = THREE.MathUtils.clamp(local.x, -roomBounds.x, roomBounds.x);
		local.z = THREE.MathUtils.clamp(local.z, -roomBounds.z, roomBounds.z);
		position.copy(group.localToWorld(local));
		if (enemy.floor) {
			resolveHouseCollision(enemy.floor.collisionSolids, position, previous, 0.42);
		}
	} else {
		resolveHouseCollision(collisionSolids, position, previous, 0.42);
	}
}

function updateZombiePush(enemy, now) {
	const push = enemy.push;
	const elapsed = now - push.startedAt;
	if (elapsed < pushImpactTime) return;

	const progress = THREE.MathUtils.smoothstep(elapsed, pushImpactTime, pushDuration);
	const position = enemy.group.position;
	const previous = position.clone();
	position.addScaledVector(push.offset, progress - push.progress);
	position.y = THREE.MathUtils.lerp(push.startHeight, enemy.spawnPosition.y, progress);
	constrainZombiePosition(enemy, previous);
	push.progress = progress;
	if (progress === 1) enemy.push = null;
}

function updateZombieGrab(delta, time, now) {
	if (!zombieGrab) return;
	if (!zombieGrab.enemy.alive) {
		zombieGrab = null;
		return;
	}
	zombieGrab.elapsed = Math.min(zombieGrab.elapsed + delta * 1000, biteAnimationDuration);
	const { enemy, origin, direction, contact, wound, elapsed } = zombieGrab;
	const position = enemy.group.position;
	const previous = position.clone();
	const reach = THREE.MathUtils.smoothstep(elapsed, 0, 205);
	const push = THREE.MathUtils.smoothstep(elapsed, bitePushTime, biteAnimationDuration);
	position.lerpVectors(origin, contact, reach).addScaledVector(direction, -1.45 * push);
	position.y += Math.sin(Math.PI * push) * 0.32;
	constrainZombiePosition(enemy, previous);
	poseZombieBite(enemy, elapsed);
	if (!zombieGrab.hit && elapsed >= biteImpactTime) {
		if (gameOver || !isInsideZombieGrab(position, direction, slime.position)
			|| zombieDetection.hasCover(enemy, slime.position)) {
			enemy.stunnedUntil = now + missedBiteStunDuration;
			enemy.attackReadyAt = enemy.stunnedUntil;
			poseZombieStun(enemy, missedBiteStunDuration);
			zombieGrab = null;
			return;
		}
		zombieGrab.hit = true;
		slime.rotation.y = Math.atan2(position.x - slime.position.x, position.z - slime.position.z);
		movementVelocity.set(0, 0, 0);
		attackAnimationStartedAt = -Infinity;
		receiveZombieAttack(position, wound, now);
	}
	if (elapsed >= biteAnimationDuration) {
		position.y = enemy.spawnPosition.y + Math.sin(time * 2.4 + enemy.phase) * 0.035;
		enemy.attackReadyAt = now + (wound === "bite" ? 1100 : 1700 - biteAnimationDuration);
		zombieGrab = null;
	}
}

function updateEnemies(delta, time, now) {
	updateZombieGrab(delta, time, now);
	const crouching = crouchEnabled;
	const noiseRadius = footstepRadius(actualMoveSpeed, crouching);

	for (const enemy of enemies) {
		if (enemy.alive && enemy.push) updateZombiePush(enemy, now);
		if (enemy.healthBar?.sprite.visible && now >= enemy.healthBar.until) hideZombieHealth(enemy);
		if (!isEnemyInPlayerArea(enemy)) continue;
		if (enemy.flashUntil && now >= enemy.flashUntil) {
			setZombieHitFlash(enemy, false);
			enemy.flashUntil = 0;
		}
		if (!enemy.alive) {
			updateZombieDeath(enemy, delta);
			continue;
		}
		if (zombieGrab?.enemy === enemy) continue;
		if (enemy.stunnedUntil) {
			if (enemy.push && now < enemy.push.startedAt + pushImpactTime) continue;
			const remaining = enemy.stunnedUntil - now;
			poseZombieStun(enemy, remaining);
			if (remaining > 0) continue;
			enemy.stunnedUntil = 0;
		}
		const position = enemy.group.position;
		const sensed = !gameOver && zombieDetection.sensesPlayer(enemy, slime.position, crouching, noiseRadius);
		if (sensed) rememberPlayer(enemy, slime.position, now);
		let moved = false;
		if (!gameOver && now < enemy.alertUntil) {
			const x = enemy.lastKnownPlayer.x - position.x;
			const z = enemy.lastKnownPlayer.z - position.z;
			const distance = Math.hypot(x, z);
			const stopDistance = sensed ? 1.15 : 0.2;
			if (distance > stopDistance) {
				const previous = position.clone();
				const speed = enemy.speed * (enemy.legInjured ? 0.65 : 1);
				const step = Math.min(speed * delta, distance - stopDistance) / distance;
				position.x += x * step;
				position.z += z * step;
				constrainZombiePosition(enemy, previous);
				enemy.group.rotation.y = Math.atan2(x, z);
				moved = Math.hypot(position.x - previous.x, position.z - previous.z) > 0.0001;
			}
		} else if (!gameOver) {
			enemy.group.rotation.y += Math.sin(time + enemy.phase) * delta * 0.45;
		}
		position.y = enemy.spawnPosition.y + Math.sin(time * 2.4 + enemy.phase) * 0.035;
		poseZombieWalk(enemy, time, moved);

		const playerDistance = Math.hypot(slime.position.x - position.x, slime.position.z - position.z);
		if (sensed && !zombieGrab && now >= stunnedUntil && playerDistance <= 1.25
			&& now >= enemy.attackReadyAt && !zombieDetection.hasCover(enemy, slime.position)) {
			const roll = Math.random();
			const wound = enemy.attackReadyAt === 0 || roll < 0.15
				? "bite"
				: roll < 0.45 ? "laceration" : "scratch";
			startZombieGrab(enemy, wound);
		}
	}
}

function nearestZombie(range) {
	let target = null;
	let targetDistance = range;
	for (const enemy of enemies) {
		if (!enemy.alive || !isEnemyInPlayerArea(enemy)) continue;
		const distance = Math.hypot(slime.position.x - enemy.group.position.x, slime.position.z - enemy.group.position.z);
		if (distance <= targetDistance && !zombieDetection.hasCover(enemy, slime.position)) {
			target = enemy;
			targetDistance = distance;
		}
	}
	return target;
}

function pushZombieSlime() {
	const now = gameTime;
	if (gameOver || now - pushStartedAt < 550 || (now < stunnedUntil && !zombieGrab?.hit)) return;
	const target = zombieGrab?.hit && zombieGrab.enemy.alive ? zombieGrab.enemy : nearestZombie(1.65);
	pushStartedAt = now;
	nextAttackAt = Math.max(nextAttackAt, now + pushDuration);
	attackAnimationStartedAt = -Infinity;
	if (!target) return;

	const position = target.group.position;
	const x = position.x - slime.position.x;
	const z = position.z - slime.position.z;
	const angle = Math.hypot(x, z) > 0.001 ? Math.atan2(x, z) : slime.rotation.y;
	if (!aimHeld) slime.rotation.y = angle;
	if (zombieGrab?.enemy === target) zombieGrab = null;
	target.push = {
		startedAt: now,
		startHeight: position.y,
		offset: new THREE.Vector3(Math.sin(angle) * 1.45, 0, Math.cos(angle) * 1.45),
		progress: 0,
	};
	target.stunnedUntil = Math.max(target.stunnedUntil, now + 550);
	target.attackReadyAt = Math.max(target.attackReadyAt, target.stunnedUntil);
}

function attackZombieSlime() {
	if (gameOver || firearmMount.visible) return;
	const now = gameTime;
	if (zombieGrab?.hit || now < stunnedUntil || now < nextAttackAt) return;
	nextAttackAt = now + 360;
	attackAnimationStartedAt = now;

	const weapon = inventory.equipment.hand;
	const target = nearestZombie(weapon?.reach ?? 3.2);
	if (!target) return;

	if (!aimHeld) {
		slime.rotation.y = Math.atan2(target.group.position.x - slime.position.x, target.group.position.z - slime.position.z);
	}
	hitZombie(target, weapon?.damage ?? 18, now);
}

function hitZombie(target, damage, now, zone = "body") {
	if (!target.alive) return;
	rememberPlayer(target, slime.position, now);
	target.health = Math.max(0, target.health - damage);
	setZombieHitFlash(target, true);
	target.flashUntil = now + 180;
	if (target.health === 0) {
		target.alive = false;
		target.push = null;
		if (zombieGrab?.enemy === target) zombieGrab = null;
		hideZombieHealth(target);
		target.group.position.y = target.spawnPosition.y;
		updateZombieDeath(target, 0);
		return;
	}
	if (zone === "legs") target.legInjured = true;
	if (damage >= 40) {
		target.stunnedUntil = Math.max(target.stunnedUntil, now + 180);
		if (zombieGrab?.enemy === target && !zombieGrab.hit) zombieGrab = null;
	}
	showZombieHealth(target, now);
}

function restartSurvival() {
	if (activeBuilding) exitBuilding();
	lootFound.textContent = "";
	dayNight.reset();
	gameOver = false;
	deathAnimation.reset();
	updateEquipmentAppearance();
	stunnedUntil = 0;
	pressedKeys.clear();
	crouchEnabled = false;
	crouchWeight = 0;
	locomotionTime = 0;
	pushStartedAt = -Infinity;
	zombieGrab = null;
	playerHealth.current = playerHealth.max;
	wounds.clear();
	resetBandages();
	for (const need of Object.values(playerNeeds)) need.current = need.max;
	survivalSeconds = 0;
	survivalRemainder = 0;
	slime.position.copy(playerStartPosition);
	slime.scale.setScalar(slimeWorldScale);
	movementVelocity.set(0, 0, 0);
	cameraView.snapToPlayer();
	for (const enemy of enemies) {
		enemy.alive = true;
		enemy.deathElapsed = 0;
		enemy.health = enemy.maxHealth;
		enemy.legInjured = false;
		hideZombieHealth(enemy);
		enemy.attackReadyAt = 0;
		enemy.stunnedUntil = 0;
		enemy.alertUntil = -Infinity;
		enemy.group.rotation.y = enemy.spawnYaw;
		enemy.push = null;
		poseZombieStun(enemy, 0);
		enemy.group.position.copy(enemy.spawnPosition);
		setZombieHitFlash(enemy, false);
		enemy.flashUntil = 0;
	}
	updateEnemyVisibility();
	updateStatusIcons(gameOver);
	updateNearbyGround();
	inventoryView.render();
}

const timer = new THREE.Timer();
timer.connect(document);
function getAttackSwing(elapsed) {
	if (elapsed < 0 || elapsed >= 430) return 0;
	if (elapsed < 110) return 0.9 * THREE.MathUtils.smoothstep(elapsed, 0, 110);
	if (elapsed < 240) {
		return 0.9 - 2.25 * THREE.MathUtils.smoothstep(elapsed, 110, 240);
	}
	return -1.35 * (1 - THREE.MathUtils.smoothstep(elapsed, 240, 430));
}

function animate(timestamp) {
	timer.update(timestamp);
	if (pauseDialog.open || creditsDialog.open || settingsDialog.open) {
		requestAnimationFrame(animate);
		return;
	}
	const delta = Math.min(timer.getDelta(), 0.05);
	gameTime += delta * 1000;
	const now = gameTime;
	if (lootFound.textContent && now >= lootFoundUntil) lootFound.textContent = "";
	const time = now / 1000;
	if (gameStarted) {
		updateSurvival(delta);
		moveSlime(delta);
		updateEnemies(delta, time, now);
		if (!inventoryPanel.hidden) updateNearbyGround();
	}
	for (const building of interactiveBuildings) {
		const targetDoorAngle = building.interiorDoorOpen ? Math.PI / 2 : 0;
		building.interiorDoor.rotation.y = THREE.MathUtils.damp(
			building.interiorDoor.rotation.y,
			targetDoorAngle,
			10,
			delta,
		);
	}
	cameraView.update(slime.position, activeBuilding, delta, floorElevation);
	const bandagePose = updateBandageAnimation(now, gameOver);
	if (gameOver) deathAnimation.update(delta);
	else updateLivingSlimePose(time, now, bandagePose, delta);
	updateAimReticle();
	occlusionView.update(camera, slime.position, activeBuilding);
	dayNight.update(gameStarted && !gameOver ? delta : 0, slime.position, activeBuilding !== null);
	renderer.render(scene, camera);
	requestAnimationFrame(animate);
}

function updateLivingSlimePose(time, now, bandagePose, delta) {
	const stunned = now < stunnedUntil;
	const grabbed = zombieGrab?.hit;
	const grabElapsed = grabbed ? zombieGrab.elapsed : -Infinity;
	const grabPushWeight = THREE.MathUtils.smoothstep(grabElapsed, bitePushTime - 110, bitePushTime + 45)
		* (1 - THREE.MathUtils.smoothstep(grabElapsed, bitePushTime + 90, biteAnimationDuration));
	const pushProgress = THREE.MathUtils.clamp((now - pushStartedAt) / pushDuration, 0, 1);
	const pushWeight = Math.max(grabPushWeight, Math.sin(Math.PI * pushProgress));
	const attackSwing = getAttackSwing(now - attackAnimationStartedAt);
	const speed = stunned || grabbed ? 0 : movementVelocity.length();
	const crouching = crouchEnabled && !stunned && !grabbed && pushProgress >= 1;
	const crouchRunning = crouching && isRunHeld() && speed > crouchSpeed + 0.2;
	crouchWeight = THREE.MathUtils.damp(crouchWeight, Number(crouching), 13, delta);
	const bodyScale = slimeWorldScale * (activeBuilding ? 0.72 : 1);
	slime.position.y = floorElevation + Math.sin(time * 1.7) * 0.055 * (1 - 0.7 * crouchWeight);
	if (!adventurer) slime.position.y -= 0.21 * bodyScale * crouchWeight;
	if (aimHeld && aimPointer && !stunned && !grabbed) facePointer(aimPointer);
	const running = !crouching && speed > walkSpeed + 0.1;
	locomotionTime += delta * (crouchRunning ? 1.4 : crouching ? 0.72 : 1);
	const strideSpeed = crouching ? (crouchRunning ? crouchRunSpeed : crouchSpeed) : (running ? runSpeed : walkSpeed);
	const stride = Math.min(1, speed / strideSpeed);
	const step = Math.sin(locomotionTime * (running ? 18 : 12)) * (running ? 0.50 : 0.36) * stride;
	slime.scale.y = bodyScale * (1 + Math.sin(time * 1.7 + 0.6) * 0.018);
	slime.rotation.x = 0.22 * pushWeight;
	slime.rotation.z = (stunned || grabbed) ? Math.sin(time * 25) * 0.12 : Math.sin(time * 0.8) * 0.025;
	if (adventurer) {
		if (grabbed) adventurer.pose("HitRecieve", grabElapsed / biteAnimationDuration);
		else if (pushProgress < 1) adventurer.pose("Kick_Right", pushProgress);
		else if (bandagePose) adventurer.pose("Interact", bandagePose.progress);
		else if (now - attackAnimationStartedAt < 430) {
			const action = firearmMount.visible ? "Idle_Gun_Shoot" : knifeModel.visible ? "Sword_Slash" : "Punch_Right";
			adventurer.pose(action, (now - attackAnimationStartedAt) / 430);
		} else if (firearmMount.visible) {
			adventurer.pose(speed > 0.14 ? "Run_Shoot" : "Idle_Gun_Pointing", locomotionTime, true);
		} else {
			const locomotion = running ? "Run" : speed > 0.14 ? "Walk" : "Idle";
			adventurer.pose(locomotion, locomotionTime, true);
		}
		if (!grabbed && pushProgress >= 1) adventurer.crouch(crouchWeight, crouchRunning);
		return;
	}
	for (const { group, knee, side } of legPivots) {
		group.rotation.x = side * step - 0.58 * crouchWeight;
		knee.rotation.x = Math.max(0, side * step) * 0.8 + 1.10 * crouchWeight;
	}
	for (const arm of armPivots) {
		const idleRotation = arm.side * (0.08 + Math.sin(time * 2 + arm.side) * 0.07);
		arm.group.rotation.set(-arm.side * step * 0.65, 0, idleRotation + (arm.side === 1 ? attackSwing : 0));
		if (pushWeight > 0) {
			pushReach.set(-arm.side * 0.35, 0.12, 1).normalize();
			pushArmRotation.setFromUnitVectors(arm.reachDirection, pushReach);
			arm.group.quaternion.slerp(pushArmRotation, pushWeight);
		} else if (bandagePatch.visible && arm.side === bandagePose.armSide) {
			bandageReach.copy(bandagePatch.position).sub(arm.group.position).normalize();
			bandageArmRotation.setFromUnitVectors(arm.reachDirection, bandageReach);
			arm.group.quaternion.slerp(bandageArmRotation, bandagePose.weight);
		}
	}
}

animate();
