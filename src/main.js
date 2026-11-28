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
import { createSlime, slimeTorso } from "./actors/slime.js";
import { createSlimeDeathAnimation } from "./actors/slime-death.js";
import { loadAdventurer, loadPistol } from "./actors/adventurer.js";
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
import { findPistolTarget, pistolSpread, samplePistolAim } from "./gameplay/pistol.js";

const canvas = document.querySelector("#scene");
const scene = new THREE.Scene();
const cameraView = createIsometricCamera();
const { camera } = cameraView;
const interactionHint = document.querySelector("#interaction-hint");
const healthToggle = document.querySelector("#health-toggle");
const healthPanel = document.querySelector("#health-panel");
const healthClose = document.querySelector("#health-close");
const inventoryStatus = document.querySelector("#inventory-status");
const inventoryPanel = document.querySelector("#inventory-panel");
const inventoryClose = document.querySelector("#inventory-close");
const lootNotice = document.querySelector("#loot-notice");
const combatHint = document.querySelector("#combat-hint");
const startScreen = document.querySelector("#start-screen");
const startButton = document.querySelector("#start-button");
const creditsToggle = document.querySelector("#credits-toggle");
const creditsDialog = document.querySelector("#credits-dialog");
const pauseToggle = document.querySelector("#pause-toggle");
const pauseDialog = document.querySelector("#pause-dialog");
const pistolReticle = document.querySelector("#pistol-reticle");
let aimPointer = null;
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
let nearbyBuilding = null;
let nearbyContainer = null;
let nearbyContainerDistance = Infinity;
let lootNoticeUntil = 0;
let combatMessage = "";
let combatMessageUntil = 0;
let nextAttackAt = 0;
let gameOver = false;
let stunnedUntil = 0;
let zombieGrab = null;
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
	clearPistolAim();
	creditsDialog.showModal();
});
pauseToggle.addEventListener("click", () => {
	pressedKeys.clear();
	clearPistolAim();
	pauseDialog.showModal();
});
pauseDialog.addEventListener("close", () => canvas.focus());

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;

const { buildings, interactiveBuildings, collisionSolids, town, ground, streetLighting } = createWorld(scene);
const dayNight = createDayNightCycle(scene, streetLighting, document.querySelector("#world-clock"));
const occlusionView = createOcclusionView(interactiveBuildings);

const playerModel = createSlime(scene);
const { slime, slimeWorldScale, armPivots, legPivots, knifeModel, bandagePatch, appliedBandages,
	bandageReach, bandageArmRotation } = playerModel;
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
const enemies = createZombies(scene, buildings);
const pistolModel = new THREE.Group();
pistolModel.visible = false;
pistolModel.position.copy(knifeModel.position);
knifeModel.parent.add(pistolModel);
loadPistol(pistolModel).catch(error => console.warn("Le modèle Pistol n’a pas pu être chargé.", error));
loadAdventurer(knifeModel, pistolModel).then(model => {
	adventurer = model;
	for (const mesh of originalPlayerMeshes) mesh.visible = false;
	slime.add(model.root);
	updateEquipmentAppearance();
}).catch(error => console.warn("Le modèle Adventurer n’a pas pu être chargé.", error));

function updateEquipmentAppearance() {
	knifeModel.visible = !gameOver && inventory.equipment.hand?.name === "couteau de cuisine";
	pistolModel.visible = !gameOver && Boolean(inventory.equipment.hand?.ranged);
	const outfit = inventory.equipment.outfit?.appearance;
	const pack = inventory.equipment.backpack?.appearance;
	showOutfit(adventurer ? undefined : outfit);
	showBackpack(adventurer ? undefined : pack);
	adventurer?.showEquipment(outfit, pack);
	updatePistolReticle();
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
		groundItems.drop(item, activeBuilding, slime.position);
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
	inventoryView.updateNearby(groundItems.nearby(activeBuilding, slime.position));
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
	const need = playerNeeds[item.kind];
	const stat = need || playerHealth;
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
	combatMessage = restored ? `${need?.recovery ?? "Soins"} +${restored}%` : "Blessure soignée";
	combatMessageUntil = gameTime + 1200;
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

function clearPistolAim() {
	aimPointer = null;
	updatePistolReticle();
}

function updatePistolReticle() {
	const visible = Boolean(aimPointer && pistolModel.visible && gameStarted && !gameOver);
	pistolReticle.hidden = !visible;
	canvas.classList.toggle("is-aiming", visible);
	if (!visible) return;
	pistolReticle.style.left = `${aimPointer.x}px`;
	pistolReticle.style.top = `${aimPointer.y}px`;
	pistolReticle.style.setProperty("--aim-diameter", `${2 * pistolSpread(movementVelocity.length())}px`);
}

function pistolRay({ x, y }) {
	const bounds = canvas.getBoundingClientRect();
	aimNdc.set((x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2);
	aimRaycaster.setFromCamera(aimNdc, camera);
	return aimRaycaster.ray;
}

canvas.addEventListener("pointermove", event => {
	if (event.pointerType === "touch") return;
	aimPointer = { x: event.clientX, y: event.clientY };
	updatePistolReticle();
});
canvas.addEventListener("pointerleave", clearPistolAim);
canvas.addEventListener("click", event => {
	if (!gameStarted || gameOver || !pistolModel.visible || pauseDialog.open || creditsDialog.open) return;
	shootPistol({ x: event.clientX, y: event.clientY });
});

function shootPistol(pointer) {
	const now = gameTime;
	if (zombieGrab?.hit || now < stunnedUntil || now < nextAttackAt) return;
	const gun = inventory.equipment.hand;
	nextAttackAt = now + 430;
	attackAnimationStartedAt = now;
	aimPlane.constant = -slime.position.y;
	if (pistolRay(pointer).intersectPlane(aimPlane, aimPoint)) {
		slime.rotation.y = Math.atan2(aimPoint.x - slime.position.x, aimPoint.z - slime.position.z);
	}
	const origin = slime.position.clone();
	origin.y += 0.22;
	const sample = samplePistolAim(pointer.x, pointer.y, pistolSpread(movementVelocity.length()));
	const hit = findPistolTarget(pistolRay(sample), enemies, activeBuilding, origin);
	if (hit) {
		const direction = hit.point.clone().sub(origin);
		const distance = direction.length();
		const line = new THREE.Raycaster(origin, direction.normalize(), 0.05, distance);
		const obstacles = [];
		town.traverseVisible(object => { if (object.isMesh && !object.material.transparent) obstacles.push(object); });
		if (!line.intersectObjects(obstacles, false).length) {
			hitZombie(hit.enemy, gun.damage, now);
			return;
		}
	}
	combatMessage = "Tir manqué";
	combatMessageUntil = now + 450;
}

const walkSpeed = 2.4;
const runSpeed = 4.0;
const movementKeys = new Set([
	"KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight", "ShiftLeft", "ShiftRight",
]);
window.addEventListener("keydown", (event) => {
	if (pauseDialog.open || creditsDialog.open || event.target === creditsToggle && !gameStarted) return;
	if (!gameStarted) {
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
		if (!event.repeat) attackZombieSlime();
		return;
	}
	if (event.code === "KeyE") {
		event.preventDefault();
		if (!event.repeat) interact();
		return;
	}
	if (!movementKeys.has(event.code)) return;
	event.preventDefault();
	pressedKeys.add(event.code);
});
window.addEventListener("keyup", (event) => { pressedKeys.delete(event.code); });
window.addEventListener("blur", () => pressedKeys.clear());

function moveSlime(delta) {
	if (gameOver || zombieGrab?.hit || gameTime < stunnedUntil) return;
	const forward = Number(pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp")) - Number(pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown"));
	const sideways = Number(pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight")) - Number(pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft"));
	getScreenMovement(forward, sideways, desiredVelocity);

	if (desiredVelocity.lengthSq() > 1) desiredVelocity.normalize();
	const wantsToRun = pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight");
	desiredVelocity.multiplyScalar(wantsToRun ? runSpeed : walkSpeed);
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
	}
	resolveHouseCollision(collisionSolids, slime.position, previousPosition, 0.48, activeBuilding);

	if (movementVelocity.lengthSq() > 0.0025) {
		const targetRotation = Math.atan2(movementVelocity.x, movementVelocity.z);
		const rotationDelta = Math.atan2(
			Math.sin(targetRotation - slime.rotation.y),
			Math.cos(targetRotation - slime.rotation.y),
		);
		slime.rotation.y += rotationDelta * (1 - Math.exp(-12 * delta));
	}
}

function updateInteractionState() {
	nearbyBuilding = null;
	nearbyContainer = null;
	nearbyContainerDistance = Infinity;

	if (activeBuilding) {
		const doorPosition = activeBuilding.group.localToWorld(activeBuilding.interiorDoorPosition.clone());
		const doorDistance = Math.hypot(
			doorPosition.x - slime.position.x,
			doorPosition.z - slime.position.z,
		);
		if (doorDistance <= 1.65) {
			interactionHint.textContent = "E · Ouvrir la porte et sortir";
			return;
		}

		for (const container of activeBuilding.containers) {
			if (container.searched) continue;
			const worldPosition = container.mesh.getWorldPosition(new THREE.Vector3());
			const distance = Math.hypot(worldPosition.x - slime.position.x, worldPosition.z - slime.position.z);
			if (distance < nearbyContainerDistance) {
				nearbyContainer = container;
				nearbyContainerDistance = distance;
			}
		}

		interactionHint.textContent = nearbyContainer && nearbyContainerDistance <= 2.2
			? `E · Fouiller : ${nearbyContainer.label}`
			: "Approche-toi de la porte pour sortir";
		return;
	}

	let closestDistance = Infinity;
	for (const building of interactiveBuildings) {
		const doorPosition = building.group.localToWorld(building.doorPosition.clone());
		const distance = Math.hypot(doorPosition.x - slime.position.x, doorPosition.z - slime.position.z);
		if (distance < closestDistance) {
			nearbyBuilding = building;
			closestDistance = distance;
		}
	}
	interactionHint.textContent = nearbyBuilding && closestDistance <= 2.35
		? (nearbyBuilding.isLandmark ? "E · Entrer dans le bâtiment" : "E · Entrer dans la maison")
		: "";
}

function enterBuilding(building) {
	activeBuilding = building;
	building.exterior.visible = false;
	building.interior.visible = true;
	ground.visible = false;
	for (const townObject of town.children) townObject.visible = townObject === building.group;
	for (const enemy of enemies) enemy.group.visible = false;
	building.group.updateWorldMatrix(true, false);
	building.interiorDoorOpen = true;
	if (building.interiorZombie) building.interiorZombie.group.visible = true;
	slime.position.copy(building.group.localToWorld(new THREE.Vector3(0, 0.95, 2.15)));
	slime.rotation.y = building.group.rotation.y;
	slime.scale.setScalar(slimeWorldScale * 0.72);
	movementVelocity.set(0, 0, 0);
	lootNotice.textContent = "";
}

function exitBuilding() {
	if (!activeBuilding) return;
	const building = activeBuilding;
	building.group.updateWorldMatrix(true, false);
	slime.position.copy(building.group.localToWorld(building.exitPosition.clone()));
	building.interiorDoorOpen = false;
	building.exterior.visible = true;
	building.interior.visible = false;
	if (building.interiorZombie) building.interiorZombie.group.visible = false;
	activeBuilding = null;
	ground.visible = true;
	for (const townObject of town.children) townObject.visible = true;
	for (const enemy of enemies) enemy.group.visible = !enemy.building;
	slime.scale.setScalar(slimeWorldScale);
	movementVelocity.set(0, 0, 0);
}

function interact() {
	if (gameOver || zombieGrab || gameTime < stunnedUntil) return;
	updateInteractionState();
	if (activeBuilding) {
		const doorPosition = activeBuilding.group.localToWorld(activeBuilding.interiorDoorPosition.clone());
		const doorDistance = Math.hypot(
			doorPosition.x - slime.position.x,
			doorPosition.z - slime.position.z,
		);
		if (doorDistance <= 1.65) {
			exitBuilding();
			return;
		}
		if (nearbyContainer && nearbyContainerDistance <= 2.2) {
			const item = createInventoryItem(nearbyContainer.loot);
			lootNoticeUntil = gameTime + 2600;
			if (!inventory.add(item)) {
				lootNotice.textContent = `Sac trop lourd · ${item.name} reste dans le meuble`;
				return;
			}
			nearbyContainer.searched = true;
			nearbyContainer.mesh.material = new THREE.MeshStandardMaterial({ color: 0x77766b, roughness: 0.95 });
			lootNotice.textContent = `Trouvé : ${item.name}`;
			inventoryView.render();
		}
		return;
	}

	if (nearbyBuilding) {
		const doorPosition = nearbyBuilding.group.localToWorld(nearbyBuilding.doorPosition.clone());
		if (Math.hypot(doorPosition.x - slime.position.x, doorPosition.z - slime.position.z) <= 2.35) {
			enterBuilding(nearbyBuilding);
		}
	}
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
		pistolModel.visible = false;
		clearPistolAim();
		deathAnimation.start();
		movementVelocity.set(0, 0, 0);
		inventoryView.render();
	}
	updateStatusIcons(gameOver);
	inventoryView.updateActions();
}

function receiveZombieAttack(enemyPosition, wound, now) {
	if (outfitBlocksWound(inventory.equipment.outfit, wound)) {
		combatMessage = "Ta tenue a bloqué la blessure";
		combatMessageUntil = now + 950;
		damagePlayer(7);
		return;
	}
	if (wound === "bite") {
		stunnedUntil = now + THREE.MathUtils.randFloat(500, 1000);
		const bite = wounds.get("bite") ?? { locations: new Set(), bleedingElapsed: 0 };
		bite.locations.add(pickBiteLocation());
		wounds.set("bite", bite);
		damagePlayer(7);
		return;
	}
	const direction = slime.worldToLocal(enemyPosition.clone());
	const angle = Math.atan2(direction.x, direction.z);
	wounds.set(wound, {
		position: new THREE.Vector3(slimeTorso.radiusX * Math.sin(angle), slimeTorso.centerY, slimeTorso.radiusZ * Math.cos(angle)),
		bleedingElapsed: wounds.get(wound)?.bleedingElapsed ?? 0,
	});
	damagePlayer(7);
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
	if (enemy.building) {
		const { group, roomBounds } = enemy.building;
		const local = group.worldToLocal(position.clone());
		local.x = THREE.MathUtils.clamp(local.x, -roomBounds.x, roomBounds.x);
		local.z = THREE.MathUtils.clamp(local.z, -roomBounds.z, roomBounds.z);
		position.copy(group.localToWorld(local));
	} else {
		resolveHouseCollision(collisionSolids, position, previous, 0.42);
	}
	poseZombieBite(enemy, elapsed);
	if (!zombieGrab.hit && elapsed >= biteImpactTime) {
		if (gameOver || !isInsideZombieGrab(position, direction, slime.position)) {
			enemy.stunnedUntil = now + missedBiteStunDuration;
			enemy.attackReadyAt = enemy.stunnedUntil;
			poseZombieStun(enemy, missedBiteStunDuration);
			zombieGrab = null;
			combatMessage = "Saisie esquivée · Zombie étourdi";
			combatMessageUntil = enemy.stunnedUntil;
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
	let nearestDistance = Infinity;

	for (const enemy of enemies) {
		if (enemy.building !== activeBuilding) continue;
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
			const remaining = enemy.stunnedUntil - now;
			poseZombieStun(enemy, remaining);
			if (remaining > 0) continue;
			enemy.stunnedUntil = 0;
		}
		const previousX = enemy.group.position.x;
		const previousZ = enemy.group.position.z;
		let offsetX;
		let offsetZ;
		let distance;
		if (enemy.building) {
			const localPlayer = enemy.building.group.worldToLocal(slime.position.clone());
			const localEnemy = enemy.building.group.worldToLocal(enemy.group.position.clone());
			offsetX = localPlayer.x - localEnemy.x;
			offsetZ = localPlayer.z - localEnemy.z;
			const localDistance = Math.hypot(offsetX, offsetZ);
			distance = localDistance * enemy.building.group.scale.x;
			if (!gameOver && distance < 24 && distance > 1.15) {
				localEnemy.x += (offsetX / localDistance) * enemy.speed * delta / enemy.building.group.scale.x;
				localEnemy.z += (offsetZ / localDistance) * enemy.speed * delta / enemy.building.group.scale.x;
				localEnemy.x = THREE.MathUtils.clamp(localEnemy.x, -enemy.building.roomBounds.x, enemy.building.roomBounds.x);
				localEnemy.z = THREE.MathUtils.clamp(localEnemy.z, -enemy.building.roomBounds.z, enemy.building.roomBounds.z);
				enemy.group.position.copy(enemy.building.group.localToWorld(localEnemy));
				enemy.group.rotation.y = Math.atan2(offsetX, offsetZ) + enemy.building.group.rotation.y;
				distance = Math.hypot(slime.position.x - enemy.group.position.x, slime.position.z - enemy.group.position.z);
			}
		} else {
			offsetX = slime.position.x - enemy.group.position.x;
			offsetZ = slime.position.z - enemy.group.position.z;
			distance = Math.hypot(offsetX, offsetZ);
			if (!gameOver && distance < 24 && distance > 1.15) {
				const previousPosition = enemy.group.position.clone();
				enemy.group.position.x += (offsetX / distance) * enemy.speed * delta;
				enemy.group.position.z += (offsetZ / distance) * enemy.speed * delta;
				resolveHouseCollision(collisionSolids, enemy.group.position, previousPosition, 0.42);
				enemy.group.rotation.y = Math.atan2(offsetX, offsetZ);
				distance = Math.hypot(slime.position.x - enemy.group.position.x, slime.position.z - enemy.group.position.z);
			}
		}

		enemy.group.position.y = enemy.spawnPosition.y + Math.sin(time * 2.4 + enemy.phase) * 0.035;
		const moved = Math.hypot(enemy.group.position.x - previousX, enemy.group.position.z - previousZ) > 0.0001;
		poseZombieWalk(enemy, time, moved);
		nearestDistance = Math.min(nearestDistance, distance);

		if (!gameOver && !zombieGrab && now >= stunnedUntil && distance <= 1.25 && now >= enemy.attackReadyAt) {
			const roll = Math.random();
			const wound = enemy.attackReadyAt === 0 || roll < 0.15
				? "bite"
				: roll < 0.45 ? "laceration" : "scratch";
			startZombieGrab(enemy, wound);
		}
	}

	if (gameOver) {
		combatHint.textContent = deathAnimation.finished ? "Zombifié · R pour recommencer" : "Transformation en cours…";
	} else if (zombieGrab && !zombieGrab.hit) {
		combatHint.textContent = "Le zombie tente de te saisir · Esquive";
	} else if (now < stunnedUntil) {
		combatHint.textContent = "Mordu · Étourdi";
	} else if (now < combatMessageUntil) {
		combatHint.textContent = combatMessage;
	} else if (zombieGrab?.hit) {
		combatHint.textContent = "Agrippé";
	} else {
		combatHint.textContent = pistolModel.visible
			? "Clic gauche · Tirer"
			: nearestDistance <= 3.4 ? "ESPACE · Attaquer le slime zombie" : "";
	}
}

function attackZombieSlime() {
	if (gameOver || pistolModel.visible) return;
	const now = gameTime;
	if (zombieGrab?.hit || now < stunnedUntil || now < nextAttackAt) return;
	nextAttackAt = now + 360;
	attackAnimationStartedAt = now;

	let target = null;
	let targetDistance = Infinity;
	for (const enemy of enemies) {
		if (!enemy.alive || enemy.building !== activeBuilding) continue;
		const distance = Math.hypot(slime.position.x - enemy.group.position.x, slime.position.z - enemy.group.position.z);
		if (distance < targetDistance) {
			target = enemy;
			targetDistance = distance;
		}
	}

	if (!target || targetDistance > 3.2) {
		combatMessage = "Aucun ennemi à portée";
		combatMessageUntil = now + 650;
		return;
	}

	slime.rotation.y = Math.atan2(target.group.position.x - slime.position.x, target.group.position.z - slime.position.z);
	hitZombie(target, inventory.equipment.hand?.damage ?? 1, now);
}

function hitZombie(target, damage, now) {
	target.health -= damage;
	setZombieHitFlash(target, true);
	target.flashUntil = now + 180;
	if (target.health <= 0) {
		target.alive = false;
		target.group.position.y = target.spawnPosition.y;
		updateZombieDeath(target, 0);
		combatMessage = "Slime zombie neutralisé";
	} else {
		combatMessage = "Touché · encore un coup";
	}
	combatMessageUntil = now + 900;
}

function restartSurvival() {
	if (activeBuilding) exitBuilding();
	dayNight.reset();
	gameOver = false;
	deathAnimation.reset();
	updateEquipmentAppearance();
	stunnedUntil = 0;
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
		enemy.health = 2;
		enemy.attackReadyAt = 0;
		enemy.stunnedUntil = 0;
		poseZombieStun(enemy, 0);
		enemy.group.position.copy(enemy.spawnPosition);
		setZombieHitFlash(enemy, false);
		enemy.flashUntil = 0;
		enemy.group.visible = !enemy.building;
	}
	combatMessage = "";
	combatMessageUntil = 0;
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
	if (pauseDialog.open || creditsDialog.open) {
		requestAnimationFrame(animate);
		return;
	}
	const delta = Math.min(timer.getDelta(), 0.05);
	gameTime += delta * 1000;
	const now = gameTime;
	const time = now / 1000;
	if (gameStarted) {
		updateSurvival(delta);
		moveSlime(delta);
		updateEnemies(delta, time, now);
		updateInteractionState();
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
	const bandagePose = updateBandageAnimation(now, gameOver);
	if (gameOver) deathAnimation.update(delta);
	else updateLivingSlimePose(time, now, bandagePose);
	updatePistolReticle();
	if (now > lootNoticeUntil) lootNotice.textContent = "";
	cameraView.update(slime.position, activeBuilding, delta);
	occlusionView.update(camera, slime.position, activeBuilding);
	dayNight.update(gameStarted && !gameOver ? delta : 0, slime.position, activeBuilding !== null);
	renderer.render(scene, camera);
	requestAnimationFrame(animate);
}

function updateLivingSlimePose(time, now, bandagePose) {
	slime.position.y = Math.sin(time * 1.7) * 0.055;
	const stunned = now < stunnedUntil;
	const grabbed = zombieGrab?.hit;
	const grabElapsed = grabbed ? zombieGrab.elapsed : -Infinity;
	const pushWeight = THREE.MathUtils.smoothstep(grabElapsed, bitePushTime - 110, bitePushTime + 45)
		* (1 - THREE.MathUtils.smoothstep(grabElapsed, bitePushTime + 90, biteAnimationDuration));
	const attackSwing = getAttackSwing(now - attackAnimationStartedAt);
	const speed = stunned || grabbed ? 0 : movementVelocity.length();
	if (pistolModel.visible && aimPointer && !stunned && !grabbed) {
		aimPlane.constant = -slime.position.y;
		if (pistolRay(aimPointer).intersectPlane(aimPlane, aimPoint)) {
			slime.rotation.y = Math.atan2(aimPoint.x - slime.position.x, aimPoint.z - slime.position.z);
		}
	}
	const running = speed > walkSpeed + 0.1;
	const stride = speed / (running ? runSpeed : walkSpeed);
	const step = Math.sin(time * (running ? 18 : 12)) * (running ? 0.50 : 0.36) * stride;
	slime.scale.y = slimeWorldScale * (activeBuilding ? 0.72 : 1) * (1 + Math.sin(time * 1.7 + 0.6) * 0.018);
	slime.rotation.x = 0.22 * pushWeight;
	slime.rotation.z = (stunned || grabbed) ? Math.sin(time * 25) * 0.12 : Math.sin(time * 0.8) * 0.025;
	if (adventurer) {
		if (grabbed) adventurer.pose("HitRecieve", grabElapsed / biteAnimationDuration);
		else if (bandagePose) adventurer.pose("Interact", bandagePose.progress);
		else if (now - attackAnimationStartedAt < 430) {
			const action = pistolModel.visible ? "Idle_Gun_Shoot" : knifeModel.visible ? "Sword_Slash" : "Punch_Right";
			adventurer.pose(action, (now - attackAnimationStartedAt) / 430);
		} else if (pistolModel.visible) {
			adventurer.pose(speed > 0.14 ? "Run_Shoot" : "Idle_Gun_Pointing", time, true);
		} else {
			const locomotion = running ? "Run" : speed > 0.14 ? "Walk" : "Idle";
			adventurer.pose(locomotion, time, true);
		}
		return;
	}
	for (const { group, knee, side } of legPivots) {
		group.rotation.x = side * step;
		knee.rotation.x = Math.max(0, side * step) * 0.8;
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
