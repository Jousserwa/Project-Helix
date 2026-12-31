import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import type { AnimationGroup, AbstractMesh, Skeleton } from "@babylonjs/core";

/**
 * Loads a GLB character only when an approved asset URL is configured.
 * The glTF loader is split into a separate chunk so the greybox startup
 * does not pay its download/parse cost before a model is actually needed.
 */
export interface LoadedCharacter {
  root: TransformNode;
  meshes: AbstractMesh[];
  skeletons: Skeleton[];
  animations: AnimationGroup[];
}

export async function loadCharacterGlb(
  scene: Scene,
  assetUrl: string,
  name = "neon-rush-character"
): Promise<LoadedCharacter> {
  if (!assetUrl.trim()) throw new Error("A character asset URL is required.");

  await import("@babylonjs/loaders/glTF");
  const imported = await SceneLoader.ImportMeshAsync(null, "", assetUrl, scene);
  const root = new TransformNode(name, scene);

  const roots = [
    ...imported.transformNodes,
    ...imported.meshes
  ].filter((node) => node.parent === null);

  for (const node of roots) node.parent = root;

  return {
    root,
    meshes: imported.meshes,
    skeletons: imported.skeletons,
    animations: imported.animationGroups
  };
}

export function playCharacterAnimation(
  character: LoadedCharacter,
  animationName: string,
  loop = true
): boolean {
  const animation = character.animations.find((item) => item.name === animationName);
  if (!animation) return false;

  for (const item of character.animations) item.stop();
  animation.start(loop);
  return true;
}
