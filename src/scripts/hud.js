// hud.js
import { clearHologram, deselectTowerPreview } from './building.js';

const styles = {
    goldCounter: {
        position: 'fixed',
        top: '10px',
        right: '10px',
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        padding: '8px 12px',
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        color: 'gold',
        fontFamily: 'Arial, sans-serif',
        fontSize: '18px',
        borderRadius: '8px',
        zIndex: 100
    },
    goldIcon: {
        width: '32px',
        height: '24px',
        objectFit: 'contain'
    },
    towerMenu: {
        position: 'fixed',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: '12px',
        padding: '12px',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        borderRadius: '12px',
        zIndex: 100
    },
    towerButton: {
        position: 'relative',
        width: '64px',
        height: '64px',
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        border: '2px solid rgba(255, 255, 255, 0.2)',
        borderRadius: '8px',
        cursor: 'pointer',
        overflow: 'hidden',
        transition: 'transform 0.2s, background-color 0.2s'
    },
    towerButtonDisabled: {
        opacity: '0.5',
        pointerEvents: 'none'
    },
    towerImage: {
        width: '100%',
        height: '100%',
        objectFit: 'contain'
    },
    costBadge: {
        position: 'absolute',
        bottom: '4px',
        right: '4px',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        color: 'gold',
        padding: '2px 6px',
        fontSize: '12px',
        borderRadius: '4px',
        pointerEvents: 'none'
    },
    startRoundButton: {
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        padding: '12px 24px',
        backgroundColor: '#28a745',
        color: 'white',
        fontSize: '18px',
        fontFamily: 'Arial, sans-serif',
        border: 'none',
        borderRadius: '8px',
        cursor: 'pointer',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
        zIndex: 100
    },
    startRoundButtonDisabled: {
        backgroundColor: '#555',
        cursor: 'default',
        opacity: '0.6'
    },
    loseOverlay: {
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.8)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        fontFamily: 'Arial, sans-serif',
        fontSize: '48px',
        zIndex: 1000
    },
    winOverlay: {
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0, 50, 0, 0.9)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#00ff00',
        fontFamily: 'Arial, sans-serif',
        zIndex: 1000
    },
    reminderOverlay: {
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.8)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        fontFamily: 'Arial, sans-serif',
        fontSize: '36px',
        zIndex: 1000
    }
};

// tårn info (må være det samme som i building.js)
export const towers = [
    { name: 'Basic Tower',    cost: 50,  image: '/images/cannon.png' },
    { name: 'Advanced Tower', cost: 200, image: '/images/balista.png' },
    { name: 'Super Tower',    cost: 500, image: '/images/turret.png' }
];

// lager variabler
let speedMultiplier = 1;
const speedSteps = [1, 2, 5, 10];
let currentSpeedIndex = 0;
let selectedTower = null;
let roundActive = false;
let towerButtons = [];
let currentGold = 100;

function createElement(type, styleObj = {}) {
    const el = document.createElement(type);
    Object.assign(el.style, styleObj);
    return el;
}

function createTowerButton(tower, index) {
    const btn = createElement('div', styles.towerButton);

    const img = createElement('img', styles.towerImage);
    img.src = tower.image;
    btn.appendChild(img);

    const badge = createElement('div', styles.costBadge);
    badge.textContent = tower.cost;
    btn.appendChild(badge);

    btn.addEventListener('mouseenter', () => {
        if (!roundActive && currentGold >= tower.cost) {
            btn.style.transform = 'scale(1.1)';
            btn.style.backgroundColor = 'rgba(255, 255, 255, 0.15)';
        }
    });
    btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
        btn.style.backgroundColor = '';
    });
    btn.addEventListener('click', () => {
        if (!roundActive && currentGold >= tower.cost) {
            selectedTower = tower;
            console.log(`valgt ${tower.name}`);
        }
    });

    towerButtons[index] = btn;
    return btn;
}

export function getSelectedTower() {
    return roundActive ? null : selectedTower;
}

export function getGold() {
    return currentGold;
}

export function canAfford(cost) {
    return currentGold >= cost;
}

function updateTowerButtonStates() {
    towerButtons.forEach((btn, idx) => {
        const tower = towers[idx];
        if (roundActive || currentGold < tower.cost) {
            Object.assign(btn.style, styles.towerButtonDisabled);
        } else {
            btn.style.opacity = '';
            btn.style.pointerEvents = '';
        }
    });
}

export function updateGold(amount) {
    currentGold = amount;
    const counter = document.getElementById('goldCounter');
    if (counter) {
        counter.querySelector('.gold-amount').textContent = currentGold;
    }
    updateTowerButtonStates();
}

export function addGold(amount) {
    updateGold(currentGold + amount);
}

export function setRoundActive(state) {
    roundActive = state;

    clearHologram();
    deselectTowerPreview();
    updateTowerButtonStates();

    const startBtn = document.getElementById('start-round');
    if (state) {
        Object.assign(startBtn.style, styles.startRoundButtonDisabled);
        startBtn.disabled = true;
    } else {
        Object.assign(startBtn.style, styles.startRoundButton);
        startBtn.disabled = false;
    }
}

export function initHUD() {
    // gullteller
    const gc = createElement('div', styles.goldCounter);
    gc.id = 'goldCounter';
    const icon = createElement('img', styles.goldIcon);
    icon.src = '/images/coins.png';
    gc.appendChild(icon);
    const span = createElement('span');
    span.className = 'gold-amount';
    span.textContent = currentGold;
    gc.appendChild(span);
    document.body.appendChild(gc);

    // tårnmeny
    const menu = createElement('div', styles.towerMenu);
    towers.forEach((tower, idx) => {
        menu.appendChild(createTowerButton(tower, idx));
    });
    document.body.appendChild(menu);

    // start runde knapp
    const startBtn = createElement('button', styles.startRoundButton);
    startBtn.id = 'start-round';
    startBtn.textContent = 'Start Round';
    document.body.appendChild(startBtn);
}

export function lose() {
    if (document.getElementById('lose-overlay')) return;
    const overlay = document.createElement('div');
    Object.assign(overlay.style, styles.loseOverlay);
    overlay.id = 'lose-overlay';
    overlay.textContent = 'Du taper!';
    document.body.appendChild(overlay);
}

export function win() {
    // stoppper når spillet allerede er vunnet
    if (document.getElementById('win-overlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'win-overlay';
    Object.assign(overlay.style, styles.winOverlay);

    // vinne melding
    const winMessage = document.createElement('div');
    winMessage.style.fontSize = '48px';
    winMessage.style.fontWeight = 'bold';
    winMessage.style.marginBottom = '20px';
    winMessage.style.textShadow = '0 0 20px #00ff00';
    winMessage.textContent = 'DU VANT!';

    // gratulerer melding
    const congrats = document.createElement('div');
    congrats.style.fontSize = '24px';
    congrats.style.marginBottom = '30px';
    congrats.style.textAlign = 'center';
    congrats.innerHTML = 'Gratulerer!<br>Du har fullført alle rundene!';

    // vis penger
    const finalGold = document.createElement('div');
    finalGold.style.fontSize = '20px';
    finalGold.style.color = 'gold';
    finalGold.textContent = `Sluttgull: ${currentGold}`;

    overlay.appendChild(winMessage);
    overlay.appendChild(congrats);
    overlay.appendChild(finalGold);

    document.body.appendChild(overlay);

    // legg til vinn animasjon
    setTimeout(() => {
        winMessage.style.animation = 'pulse 2s infinite';
        // legg til css-animasjon hvis ikke allerede definert
        if (!document.getElementById('win-animations')) {
            const style = document.createElement('style');
            style.id = 'win-animations';
            style.textContent = `
                @keyframes pulse {
                    0% { transform: scale(1); }
                    50% { transform: scale(1.1); }
                    100% { transform: scale(1); }
                }
            `;
            document.head.appendChild(style);
        }
    }, 100);

    console.log('spilleren har vunnet spillet!');
}

export function showReminder(message) {
    if (document.getElementById('reminder-overlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'reminder-overlay';
    Object.assign(overlay.style, styles.reminderOverlay);
    overlay.textContent = message;
    document.body.appendChild(overlay);
    setTimeout(() => overlay.remove(), 1000);
}

export function getSpeedMultiplier() {
    return speedMultiplier;
}

export function toggleSpeed() {
    currentSpeedIndex = (currentSpeedIndex + 1) % speedSteps.length;
    speedMultiplier = speedSteps[currentSpeedIndex];

    const btn = document.getElementById('speed-btn');
    if (btn) {
        btn.textContent = `${speedMultiplier}x`;
    }
}

export function setupSpeedButton() {
    const btn = document.createElement('button');
    btn.id = 'speed-btn';
    btn.textContent = `${speedMultiplier}x`;
    Object.assign(btn.style, {
        position: 'fixed',
        top: '40px',
        left: '10px',
        zIndex: 1000,
        padding: '8px 12px',
        fontSize: '16px',
        fontFamily: 'monospace',
        cursor: 'pointer'
    });

    btn.addEventListener('click', toggleSpeed);
    document.body.appendChild(btn);
}
