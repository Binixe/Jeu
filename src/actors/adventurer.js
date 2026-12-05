import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { getOutfitColors } from "./outfits.js";
import { createCrouchPose } from "./adventurer-crouch.js";

const assetUrl = "/internet_assets/Adventurer%20by%20Quaternius%20-%205EGWBMpuXq.glb";
const pistolUrl = "/internet_assets/Pistol%20by%20Quaternius%20-%20J3i9KDQ3kt.glb";
const packColors = { daypack: 0x4c688a, hiking: 0x6a7950, expedition: 0x875345 };

export async function loadPistol(firearmModel) {
	const { scene } = await new GLTFLoader().loadAsync(pistolUrl);
	scene.rotation.y = -Math.PI / 2;
	scene.scale.setScalar(0.19);
	scene.position.y = -0.055;
	scene.traverse(node => { if (node.isMesh) node.castShadow = true; });
	firearmModel.add(scene);
}

export async function loadAdventurer(knifeModel, firearmModel) {
	const { scene: root, animations } = await new GLTFLoader().loadAsync(assetUrl);
	root.position.y = -1.51;
	root.scale.setScalar(1.53);
	const backpack = root.getObjectByName("Backpack");
	const wrist = root.getObjectByName("WristR");
	const shirt = root.getObjectByName("Adventurer_Body");
	const shirtColors = [];
	const cargoColors = [];
	const skinColors = [];
	root.traverse(node => {
		if (!node.isMesh) return;
		node.castShadow = true;
		if (node.isSkinnedMesh) node.frustumCulled = false;
		node.material = node.material.clone();
		const color = node.material.color;
		const name = node.material.name;
		if (node.parent === shirt && (name === "Green" || name === "LightGreen")) {
			shirtColors.push({ color, original: color.clone(), tone: name === "Green" ? "primary" : "trim" });
		}
		if (node.parent === backpack && name !== "Gold") cargoColors.push(color);
		if (name === "Skin" || name === "Eye") {
			skinColors.push({ color, original: color.clone(), zombie: new THREE.Color(name === "Eye" ? 0xba3828 : 0x717d58) });
		}
	});
	backpack.visible = false;

	const mixer = new THREE.AnimationMixer(root);
	const crouchPose = createCrouchPose(root);
	const actions = Object.fromEntries([
		"Idle", "Walk", "Run", "Punch_Right", "Kick_Right", "Sword_Slash", "Interact", "HitRecieve",
		"Idle_Gun_Pointing", "Idle_Gun_Shoot", "Run_Shoot",
	].map(name => {
		const clip = animations.find(animation => animation.name === "CharacterArmature|" + name).clone();
		if (name === "Walk" || name === "Run" || name === "Run_Shoot") {
			const motion = clip.tracks.find(track => track.name === "Body.position");
			for (let index = 0; index < motion.values.length; index += 3) {
				motion.values[index] = motion.values[0];
				motion.values[index + 2] = motion.values[2];
			}
		}
		return [name, mixer.clipAction(clip)];
	}));
	let active;
	function pose(name, progress, loop = false) {
		crouchPose.restore();
		const action = actions[name];
		if (action !== active) {
			active?.stop();
			action.reset().play();
			active = action;
		}
		const duration = action.getClip().duration;
		action.time = loop ? THREE.MathUtils.euclideanModulo(progress, duration) : THREE.MathUtils.clamp(progress, 0, 1) * duration;
		mixer.update(0);
	}
	pose("Idle", 0, true);
	root.updateMatrixWorld(true);

	const handMount = new THREE.Group();
	wrist.add(handMount);
	handMount.scale.setScalar(1 / wrist.getWorldScale(new THREE.Vector3()).x);
	handMount.add(knifeModel);
	knifeModel.position.set(0, 0.10, 0.035);
	knifeModel.rotation.set(Math.PI / 2, 0, 0);
	if (firearmModel) {
		pose("Idle_Gun_Pointing", 0, true);
		root.updateMatrixWorld(true);
		const gunMount = new THREE.Group();
		wrist.add(gunMount);
		const scale = wrist.getWorldScale(new THREE.Vector3()).x;
		const orientation = wrist.getWorldQuaternion(new THREE.Quaternion()).invert();
		gunMount.scale.setScalar(1 / scale);
		gunMount.quaternion.copy(orientation);
		gunMount.position.copy(new THREE.Vector3(0, 0.02, 0.08).applyQuaternion(orientation).divideScalar(scale));
		gunMount.add(firearmModel);
		firearmModel.position.set(0, 0, 0);
		firearmModel.rotation.set(0, 0, 0);
		pose("Idle", 0, true);
	}

	const anchors = {};
	function makeAnchor(name, boneName, offset) {
		const bone = root.getObjectByName(boneName);
		const mount = new THREE.Group();
		bone.add(mount);
		const scale = bone.getWorldScale(new THREE.Vector3()).x;
		const orientation = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
		mount.scale.setScalar(1 / scale);
		mount.quaternion.copy(orientation);
		mount.position.copy(new THREE.Vector3(...offset).applyQuaternion(orientation).divideScalar(scale));
		anchors[name] = mount;
	}
	makeAnchor("leftArm", "LowerArmL", [0, -0.075, 0.105]);
	makeAnchor("rightArm", "LowerArmR", [0, -0.075, 0.105]);
	makeAnchor("leftHand", "WristL", [0, -0.035, 0.075]);
	makeAnchor("rightHand", "WristR", [0, -0.035, 0.075]);
	makeAnchor("neck", "Neck", [0, 0, 0.12]);
	makeAnchor("head", "Head", [0, 0.25, 0.28]);
	makeAnchor("belly", "Abdomen", [0, 0, 0.20]);

	return {
		root,
		pose,
		crouch: crouchPose.apply,
		anchors,
		showEquipment(outfit, pack) {
			const colors = getOutfitColors(outfit);
			for (const { color, original, tone } of shirtColors) {
				if (colors) color.setHex(colors[tone]);
				else color.copy(original);
			}
			backpack.visible = Object.hasOwn(packColors, pack);
			if (backpack.visible) for (const color of cargoColors) color.setHex(packColors[pack]);
		},
		setZombieAppearance(weight) {
			for (const { color, original, zombie } of skinColors) color.copy(original).lerp(zombie, weight);
		},
	};
}
