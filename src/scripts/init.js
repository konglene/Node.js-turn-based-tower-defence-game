// init.js
import * as THREE from 'three';

// velg canvas elementet fra DOM
export const canvas = document.querySelector('#three-canvas');

// lager renderer med antialiasing
export const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true
});

// sett renderer størrelse og piksel forhold
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio > 1 ? 2 : 1);

// lager scene og sett bakgrunnsfarge
export const scene = new THREE.Scene();
scene.background = new THREE.Color('white');

// lager kamera og legger det til scenen
export const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);
camera.position.y = 30;
camera.position.z = 50;
scene.add(camera);

// lager lys for scenen
const ambientLight = new THREE.AmbientLight('white', 1);
scene.add(ambientLight);

// lager retningslys for scenen
const directionalLight = new THREE.DirectionalLight('white', 0.5);
directionalLight.position.set(1, 1, 2);
scene.add(directionalLight);
