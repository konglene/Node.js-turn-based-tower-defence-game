// main.js
import * as THREE from 'three';
import { renderer, scene, camera, canvas } from './init.js';
import { setupControls, updateCameraMovement } from './controls.js';
import { loadTileModels, generateMapLineByLine } from './map.js';
import {
    setupTileIntersection,
    updateCursor,
    loadCursorModel,
    loadTowerModels,
    updateTowers,
    updateAmmo,
    clearHologram
} from './building.js';
import { initHUD, setRoundActive, win } from './hud.js';
import {
    loadEnemyModels,
    pickSpawnEdge,
    drawSpawnEdge,
    spawnEnemies,
    updateEnemies,
    resetRoundCounts,
    ENEMY_TYPES
} from './enemy.js';
import { rounds } from './roundList.js';
//import { setupSpeedButton, getSpeedMultiplier } from './speedControl.js'; // korrekt modul

// lager variabler for klokke og runde-status
const clock = new THREE.Clock();
let roundActive = false;
let currentRound = 0;
let currentEdge = null;

// pause spill ved tap av fokus eller synlighet
let pagePaused = false;
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        pagePaused = true;
        console.log('siden er skjult — pauser spillet');
    } else {
        pagePaused = false;
        console.log('siden er synlig — fortsetter spillet');
        clock.getDelta(); // nullstill klokke for å unngå store deltaer
    }
});
window.addEventListener('blur', () => {
    pagePaused = true;
    console.log('vinduet mistet fokus — pauser spillet');
});
window.addEventListener('focus', () => {
    pagePaused = false;
    console.log('vinduet fikk fokus — fortsetter spillet');
    clock.getDelta();
});

// viser fps i hjørnet
const fpsDiv = document.createElement('div');
Object.assign(fpsDiv.style, {
    position: 'fixed',
    top: '10px',
    left: '10px',
    color: 'black',
    fontFamily: 'monospace',
    fontSize: '16px'
});
document.body.appendChild(fpsDiv);
let frameCount = 0;
let lastTime = performance.now();
function updateFPS() {
    frameCount++;
    const now = performance.now();
    const dt = now - lastTime;
    if (dt >= 1000) {
        fpsDiv.textContent = `fps: ${Math.round((frameCount * 1000) / dt)}`;
        frameCount = 0;
        lastTime = now;
    }
}

// hovedrender-loop
function draw() {
    // hent rå delta og begrens maksimum
    const rawDelta = clock.getDelta();
    const baseDelta = Math.min(rawDelta, 0.1);
    // hent hastighetsmultiplikator
    const mult = 1//getSpeedMultiplier();
    const deltaTime = baseDelta * mult;

    updateCameraMovement(deltaTime);
    updateCursor();

    // oppdater ammunisjon uansett
    updateAmmo(deltaTime);

    // oppdater fiender og tårn kun når ikke pauset og runden aktiv
    if (!pagePaused && roundActive) {
        updateEnemies(deltaTime);
        updateTowers(deltaTime);
    }

    updateFPS();
    renderer.render(scene, camera);
}

// tilpass renderer ved vindusendring
function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// initialiser kontroller og hastighetsknapp
setupControls(canvas);
//setupSpeedButton();

// funksjon for å hente rundeprogresjon (brukes av UI)
export function getRoundProgress() {
    return {
        current: currentRound + 1, // +1 for menneskelig nummer
        total: rounds.length,
        completed: currentRound >= rounds.length
    };
}

// last inn modeller og start spillsekvens
Promise.all([
    loadTileModels(),
    loadCursorModel(),
    loadTowerModels(),
    loadEnemyModels()
])
    .then(() => {
        generateMapLineByLine();
        setupTileIntersection();
        initHUD();

        // vis startkant for fiender før første runde
        currentEdge = pickSpawnEdge();
        drawSpawnEdge(currentEdge);

        // sett opp startrundeknapp
        const startBtn = document.getElementById('start-round');
        function beginRound() {
            // hvis alle runder ferdige → vinn
            if (currentRound >= rounds.length) {
                win();
                return;
            }

            const rd = rounds[currentRound] || { BASIC: 0, ADVANCED: 0, SUPER: 0 };
            setRoundActive(true);
            resetRoundCounts();
            clearHologram();
            spawnEnemies(currentEdge, rd.BASIC,    ENEMY_TYPES.BASIC);
            spawnEnemies(currentEdge, rd.ADVANCED, ENEMY_TYPES.ADVANCED);
            spawnEnemies(currentEdge, rd.SUPER,    ENEMY_TYPES.SUPER);
            roundActive = true;
            currentRound++;
        }
        if (startBtn) {
            startBtn.addEventListener('click', () => {
                if (!roundActive && !pagePaused) beginRound();
            });
        }

        // når runden ender, klargjør neste
        window.addEventListener('roundEnded', () => {
            roundActive = false;
            setRoundActive(false);
            resetRoundCounts();

            if (currentRound >= rounds.length) {
                win();
                return;
            }

            currentEdge = pickSpawnEdge();
            drawSpawnEdge(currentEdge);
        });

        // start animasjonsløkken
        renderer.setAnimationLoop(draw);
    })
    .catch(err => console.error('feil ved lasting av modeller:', err));
