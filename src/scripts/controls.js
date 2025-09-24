import { camera } from './init.js';
import * as THREE from 'three';

// lager variabler
let isRightClicking = false;
let previousMouseX = 0;
let previousMouseY = 0;
const rotationSpeed = 0.002;
const movementSpeed = 50;

const keys = {
    w: false,
    a: false,
    s: false,
    d: false,
    q: false,
    e: false
};

let yaw = 0;
let pitch = 0;

camera.rotation.order = 'YXZ'; // roter kamera: yaw (Y), pitch (X), roll (Z)

export function setupControls(canvas) {
    canvas.addEventListener('mousedown', (e) => {
        if (e.button === 2) {
            isRightClicking = true; // Lar deg se rundt med høyre click
            previousMouseX = e.clientX;
            previousMouseY = e.clientY;
            canvas.style.cursor = 'grabbing';
        }
    });

    canvas.addEventListener('mouseup', (e) => {
        if (e.button === 2) {
            isRightClicking = false; // deaktiver kamerarotasjon
            canvas.style.cursor = 'default';
        }
    });

    canvas.addEventListener('mousemove', (e) => {
        if (isRightClicking) {
            const deltaX = e.clientX - previousMouseX;
            const deltaY = e.clientY - previousMouseY;

            yaw -= deltaX * rotationSpeed; // roter yaw horisontalt
            pitch = THREE.MathUtils.clamp(pitch - deltaY * rotationSpeed, -Math.PI / 2, Math.PI / 2); // roter pitch vertikalt

            camera.rotation.set(pitch, yaw, 0); // sett ny rotasjon på kamera

            previousMouseX = e.clientX;
            previousMouseY = e.clientY;
        }
    });

    canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault(); // stopper høyre click meny
    });

    // Lytter etter tastetrykk for bevegelse
    window.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();
        if (key === 'w') keys.w = true;
        if (key === 'a') keys.a = true;
        if (key === 's') keys.s = true;
        if (key === 'd') keys.d = true;
        if (key === 'q') keys.q = true;
        if (key === 'e') keys.e = true;
    });

    window.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        if (key === 'w') keys.w = false;
        if (key === 'a') keys.a = false;
        if (key === 's') keys.s = false;
        if (key === 'd') keys.d = false;
        if (key === 'q') keys.q = false;
        if (key === 'e') keys.e = false;
    });
}

export function updateCameraMovement(deltaTime) {
    const cameraDirection = new THREE.Vector3();
    camera.getWorldDirection(cameraDirection); // får retningen kameraet peker mot
    cameraDirection.y = 0;
    cameraDirection.normalize();

    // beveger kamera fram/tilbake
    if (keys.w) camera.position.addScaledVector(cameraDirection, movementSpeed * deltaTime);
    if (keys.s) camera.position.addScaledVector(cameraDirection, -movementSpeed * deltaTime);

    const strafeDirection = new THREE.Vector3();
    strafeDirection.crossVectors(cameraDirection, camera.up).normalize(); // Beregner sidebevegelse (strafe)

    // beveg kamera sidelegs
    if (keys.a) camera.position.addScaledVector(strafeDirection, -movementSpeed * deltaTime);
    if (keys.d) camera.position.addScaledVector(strafeDirection, movementSpeed * deltaTime);

    // beveg kamera opp/ned
    if (keys.q) camera.position.y -= movementSpeed * deltaTime;
    if (keys.e) camera.position.y += movementSpeed * deltaTime;
}
