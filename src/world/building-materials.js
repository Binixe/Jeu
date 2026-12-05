import * as THREE from "/node_modules/three/build/three.module.js";
import { createInteriorTexture, createReliefTexture } from "./interior-textures.js";
import { createSurfaceTexture } from "./surface-textures.js";

export function createBuildingMaterials() {
	const plaster = createSurfaceTexture([244, 241, 235]);
	const roofTiles = createSurfaceTexture([232, 224, 217], "roof");
	const plasterRelief = createReliefTexture(plaster);
	const roofRelief = createReliefTexture(roofTiles);
	const facadeMaterials = [0xf0b69d, 0x9bc7bd, 0xe7d28f, 0xb8b0d1].map((color) =>
		new THREE.MeshStandardMaterial({ color, map: plaster, bumpMap: plasterRelief, bumpScale: 0.02, roughness: 0.82 }),
	);
	const roofMaterials = [0x9c6555, 0x547b76, 0xa77b4f, 0x756b83].map((color) =>
		new THREE.MeshStandardMaterial({ color, map: roofTiles, bumpMap: roofRelief, bumpScale: 0.032, roughness: 0.88 }),
	);
	const trimMaterial = new THREE.MeshStandardMaterial({ color: 0xf6e6c6, roughness: 0.72 });
	const doorMaterials = [0x785a49, 0x4d6c68, 0x805b49].map((color) =>
		new THREE.MeshStandardMaterial({ color, roughness: 0.68 }),
	);
	const glassMaterial = new THREE.MeshStandardMaterial({
		color: 0xa8d7dc,
		metalness: 0.08,
		roughness: 0.22,
		emissive: 0x315960,
		emissiveIntensity: 0.12,
	});
	const wood = createInteriorTexture("wood");
	const tile = createInteriorTexture("tile");
	const concrete = createInteriorTexture("concrete");
	const masonry = createInteriorTexture("masonry");
	const interiorFloorMaterial = new THREE.MeshStandardMaterial({
		map: wood, bumpMap: createReliefTexture(wood), bumpScale: 0.017, roughness: 0.79,
	});
	const tileFloorMaterial = new THREE.MeshStandardMaterial({
		map: tile, bumpMap: createReliefTexture(tile), bumpScale: 0.013, roughness: 0.72,
	});
	const concreteFloorMaterial = new THREE.MeshStandardMaterial({
		map: concrete, bumpMap: createReliefTexture(concrete), bumpScale: 0.022, roughness: 0.93,
	});
	const interiorWallTexture = createInteriorTexture("plaster");
	const interiorWallRelief = createReliefTexture(interiorWallTexture);
	const wallpaper = createInteriorTexture("wallpaper");
	const masonryRelief = createReliefTexture(masonry);
	const interiorRugTexture = createInteriorTexture("rug");
	const interiorPictureTexture = createInteriorTexture("art");
	const furnitureWoodTexture = createInteriorTexture("furnitureWood");
	const furnitureFabricTexture = createInteriorTexture("fabric");
	const paintedFurnitureTexture = createInteriorTexture("paintedWood");
	const interiorTrimMaterial = new THREE.MeshStandardMaterial({ color: 0xc3a77f, roughness: 0.78 });
	const furnitureMaterial = new THREE.MeshStandardMaterial({
		map: furnitureWoodTexture,
		roughness: 0.82,
	});
	const fabricMaterial = new THREE.MeshStandardMaterial({
		map: furnitureFabricTexture,
		roughness: 0.94,
	});
	const searchMaterials = [0x647b71, 0x84715c, 0x596c74].map((color) =>
		new THREE.MeshStandardMaterial({ color, map: paintedFurnitureTexture, roughness: 0.78 }),
	);

	return {
		facadeMaterials, roofMaterials, trimMaterial, doorMaterials, glassMaterial,
		interiorFloorMaterial, interiorWallTexture, interiorRugTexture, interiorPictureTexture,
		interiorWallRelief, tileFloorMaterial, concreteFloorMaterial, masonry, masonryRelief, wallpaper,
		interiorTrimMaterial, furnitureMaterial, fabricMaterial, searchMaterials,
	};
}
