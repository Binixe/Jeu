import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const assetUrl = "/internet_assets/Zombie%20by%20bachosoftdesign%20-%20xqEzosAVYX.glb";
let modelPromise;

export function loadZombieModel() {
	modelPromise ??= new GLTFLoader().loadAsync(assetUrl).then(({ scene, animations }) => {
		const clips = Object.fromEntries(["Idle", "Walk", "Attack", "Hit_reaction", "Die"].map(name => {
			const clip = animations.find(animation => animation.name === "Armature|" + name).clone();
			const hips = clip.tracks.find(track => track.name === "mixamorigHips.position");
			// The game moves the zombie and resolves collisions. Keep the clip's vertical motion.
			for (let index = 0; index < hips.values.length; index += 3) {
				hips.values[index] = 0;
				hips.values[index + 2] = 0;
			}
			return [name, clip];
		}));
		return { scene, clips };
	});
	return modelPromise;
}

export function createZombieModel({ scene, clips }, indoors) {
	const root = clone(scene);
	root.scale.setScalar(indoors ? 0.43 : 0.50);
	root.position.y = indoors ? -0.62 : -1.12;
	const materials = new Set();
	root.traverse(node => {
		if (!node.isSkinnedMesh) return;
		node.castShadow = true;
		node.frustumCulled = false;
		node.material = node.material.clone();
		materials.add(node.material);
	});

	const mixer = new THREE.AnimationMixer(root);
	const actions = Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, mixer.clipAction(clip)]));
	let current;
	function pose(name, time, loop = false) {
		const action = actions[name];
		if (action !== current) {
			current?.stop();
			action.reset().play();
			current = action;
		}
		const duration = clips[name].duration;
		action.time = loop ? THREE.MathUtils.euclideanModulo(time, duration) : Math.min(duration, time);
		mixer.update(0);
	}

	return {
		root,
		pose,
		poseDeath(progress) {
			pose("Die", clips.Die.duration * progress);
		},
		flash(active) {
			for (const material of materials) material.emissive.setHex(active ? 0x75231d : 0x000000);
		},
	};
}
