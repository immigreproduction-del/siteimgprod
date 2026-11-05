/* Armadillo en 3D — ce qu'il y a autour de la ville. */
import * as THREE from "./vendor/three.module.min.js";

export function environs() {
  const groupe = new THREE.Group();
  const rotor = new THREE.Group();
  groupe.add(rotor);
  return { groupe, rotor };
}
