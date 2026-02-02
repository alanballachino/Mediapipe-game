/**
 * NEON BLADE - A Cyberpunk Hand Tracking Slicing Game
 * Built with MediaPipe Hands
 */

// ============================================
// CONFIGURATION
// ============================================
const CONFIG = {
    // Game settings
    initialHealth: 100,
    spawnRate: 1500, // ms between spawns
    minSpawnRate: 500,
    spawnRateDecrease: 50,
    orbSpeed: 2,
    maxOrbSpeed: 6,

    // Scoring
    basePoints: 10,
    comboMultiplier: 1.5,
    maxCombo: 20,
    comboTimeout: 2000, // ms to maintain combo

    // Power-up settings
    powerUpChance: 0.1,
    powerUpDuration: 5000,

    // Trail settings
    trailLength: 20,
    trailFadeSpeed: 0.05,

    // Colors
    colors: {
        cyan: '#00ffff',
        magenta: '#ff00ff',
        yellow: '#ffff00',
        green: '#00ff00',
        red: '#ff0000',
        orange: '#ff8800',
        white: '#ffffff'
    }
};

// ============================================
// GAME STATE
// ============================================
const gameState = {
    isRunning: false,
    isPaused: false,
    score: 0,
    health: CONFIG.initialHealth,
    combo: 1,
    maxCombo: 1,
    orbsSliced: 0,
    lastSliceTime: 0,
    currentGesture: 'slice',
    shieldActive: false,
    chainLightningActive: false,
    doublePointsActive: false,
    slowMotionActive: false,
    spawnRate: CONFIG.spawnRate,
    orbSpeed: CONFIG.orbSpeed
};

// ============================================
// GAME OBJECTS
// ============================================
let orbs = [];
let particles = [];
let trails = [];
let chainLightnings = [];

// Hand tracking data
let handLandmarks = null;
let previousHandPosition = null;
let handVelocity = { x: 0, y: 0 };

// DOM Elements
let canvas, ctx, video;
let startScreen, loadingScreen, gameScreen, gameoverScreen;
let scoreDisplay, comboDisplay, healthFill, abilityDisplay, gestureIndicator;

// MediaPipe
let hands, camera;

// Timers
let spawnTimer = null;
let comboTimer = null;
let gameLoop = null;

// ============================================
// ORB CLASS
// ============================================
class Orb {
    constructor(type = 'normal') {
        this.type = type;
        this.radius = 30 + Math.random() * 20;
        this.x = Math.random() * (canvas.width - this.radius * 2) + this.radius;
        this.y = canvas.height + this.radius;
        this.speedY = -(gameState.orbSpeed + Math.random() * 2);
        this.speedX = (Math.random() - 0.5) * 3;
        this.rotation = 0;
        this.rotationSpeed = (Math.random() - 0.5) * 0.1;
        this.glowIntensity = 0;
        this.glowDirection = 1;
        this.sliced = false;
        this.points = CONFIG.basePoints;

        this.setTypeProperties();
    }

    setTypeProperties() {
        switch(this.type) {
            case 'virus':
                this.color = CONFIG.colors.red;
                this.innerColor = '#880000';
                this.points = -20;
                this.symbol = '!';
                break;
            case 'firewall':
                this.color = CONFIG.colors.orange;
                this.innerColor = '#884400';
                this.points = 30;
                this.radius = 50;
                this.symbol = '||';
                this.requiresTwoHands = true;
                break;
            case 'powerup_double':
                this.color = CONFIG.colors.yellow;
                this.innerColor = '#888800';
                this.points = 0;
                this.symbol = 'x2';
                this.isPowerUp = true;
                break;
            case 'powerup_slow':
                this.color = CONFIG.colors.cyan;
                this.innerColor = '#008888';
                this.points = 0;
                this.symbol = '<<';
                this.isPowerUp = true;
                break;
            case 'powerup_health':
                this.color = CONFIG.colors.green;
                this.innerColor = '#008800';
                this.points = 0;
                this.symbol = '+';
                this.isPowerUp = true;
                break;
            case 'chain':
                this.color = CONFIG.colors.magenta;
                this.innerColor = '#880088';
                this.points = 15;
                this.symbol = '~';
                break;
            default: // normal
                const normalColors = [CONFIG.colors.cyan, CONFIG.colors.magenta, CONFIG.colors.green];
                this.color = normalColors[Math.floor(Math.random() * normalColors.length)];
                this.innerColor = this.darkenColor(this.color);
                this.symbol = '';
        }
    }

    darkenColor(color) {
        // Simple color darkening
        return color.replace(/[0-9a-f]{2}/gi, match => {
            const value = Math.max(0, parseInt(match, 16) - 100);
            return value.toString(16).padStart(2, '0');
        });
    }

    update(deltaTime) {
        const speedMultiplier = gameState.slowMotionActive ? 0.3 : 1;
        this.y += this.speedY * speedMultiplier;
        this.x += this.speedX * speedMultiplier;
        this.rotation += this.rotationSpeed;

        // Glow animation
        this.glowIntensity += 0.05 * this.glowDirection;
        if (this.glowIntensity >= 1 || this.glowIntensity <= 0) {
            this.glowDirection *= -1;
        }

        // Bounce off walls
        if (this.x <= this.radius || this.x >= canvas.width - this.radius) {
            this.speedX *= -1;
        }

        // Return true if orb should be removed
        return this.y < -this.radius * 2;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        // Outer glow
        const glowSize = 10 + this.glowIntensity * 10;
        const gradient = ctx.createRadialGradient(0, 0, this.radius * 0.5, 0, 0, this.radius + glowSize);
        gradient.addColorStop(0, this.innerColor);
        gradient.addColorStop(0.5, this.color);
        gradient.addColorStop(1, 'transparent');

        ctx.beginPath();
        ctx.arc(0, 0, this.radius + glowSize, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Main orb
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.innerColor;
        ctx.fill();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.stroke();

        // Inner pattern (hexagonal grid effect)
        ctx.strokeStyle = this.color + '40';
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(angle) * this.radius * 0.8, Math.sin(angle) * this.radius * 0.8);
            ctx.stroke();
        }

        // Symbol
        if (this.symbol) {
            ctx.fillStyle = this.color;
            ctx.font = `bold ${this.radius * 0.6}px Orbitron, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 10;
            ctx.fillText(this.symbol, 0, 0);
        }

        ctx.restore();
    }

    checkCollision(x, y, sliceRadius = 30) {
        const distance = Math.sqrt((this.x - x) ** 2 + (this.y - y) ** 2);
        return distance < this.radius + sliceRadius;
    }
}

// ============================================
// PARTICLE CLASS
// ============================================
class Particle {
    constructor(x, y, color, velocity = null) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = 3 + Math.random() * 5;
        this.velocity = velocity || {
            x: (Math.random() - 0.5) * 10,
            y: (Math.random() - 0.5) * 10
        };
        this.life = 1;
        this.decay = 0.02 + Math.random() * 0.02;
        this.gravity = 0.1;
    }

    update() {
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.velocity.y += this.gravity;
        this.life -= this.decay;
        return this.life <= 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ============================================
// TRAIL CLASS
// ============================================
class Trail {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.life = 1;
        this.size = 15;
    }

    update() {
        this.life -= CONFIG.trailFadeSpeed;
        return this.life <= 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life * 0.7;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ============================================
// CHAIN LIGHTNING CLASS
// ============================================
class ChainLightning {
    constructor(startX, startY, endX, endY, color) {
        this.startX = startX;
        this.startY = startY;
        this.endX = endX;
        this.endY = endY;
        this.color = color;
        this.life = 1;
        this.segments = this.generateSegments();
    }

    generateSegments() {
        const segments = [];
        const numSegments = 10;
        const dx = (this.endX - this.startX) / numSegments;
        const dy = (this.endY - this.startY) / numSegments;

        let x = this.startX;
        let y = this.startY;

        for (let i = 0; i <= numSegments; i++) {
            const offsetX = i === 0 || i === numSegments ? 0 : (Math.random() - 0.5) * 30;
            const offsetY = i === 0 || i === numSegments ? 0 : (Math.random() - 0.5) * 30;
            segments.push({ x: x + offsetX, y: y + offsetY });
            x += dx;
            y += dy;
        }

        return segments;
    }

    update() {
        this.life -= 0.1;
        if (this.life > 0) {
            this.segments = this.generateSegments();
        }
        return this.life <= 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 20;

        ctx.beginPath();
        ctx.moveTo(this.segments[0].x, this.segments[0].y);
        for (let i = 1; i < this.segments.length; i++) {
            ctx.lineTo(this.segments[i].x, this.segments[i].y);
        }
        ctx.stroke();

        ctx.restore();
    }
}

// ============================================
// GESTURE RECOGNITION
// ============================================
function detectGesture(landmarks) {
    if (!landmarks || landmarks.length === 0) return 'none';

    const hand = landmarks[0];

    // Key landmark indices
    const WRIST = 0;
    const THUMB_TIP = 4;
    const INDEX_TIP = 8;
    const INDEX_MCP = 5;
    const MIDDLE_TIP = 12;
    const MIDDLE_MCP = 9;
    const RING_TIP = 16;
    const RING_MCP = 13;
    const PINKY_TIP = 20;
    const PINKY_MCP = 17;

    // Calculate finger states (extended or not)
    const indexExtended = hand[INDEX_TIP].y < hand[INDEX_MCP].y;
    const middleExtended = hand[MIDDLE_TIP].y < hand[MIDDLE_MCP].y;
    const ringExtended = hand[RING_TIP].y < hand[RING_MCP].y;
    const pinkyExtended = hand[PINKY_TIP].y < hand[PINKY_MCP].y;
    const thumbExtended = hand[THUMB_TIP].x < hand[INDEX_MCP].x; // Simplified

    // Count extended fingers
    const extendedCount = [indexExtended, middleExtended, ringExtended, pinkyExtended].filter(Boolean).length;

    // Closed Fist - Shield Mode (no fingers extended)
    if (extendedCount === 0 && !thumbExtended) {
        return 'shield';
    }

    // Peace Sign - Chain Lightning (index and middle extended)
    if (indexExtended && middleExtended && !ringExtended && !pinkyExtended) {
        return 'chain';
    }

    // Index Finger Only - Precision Slice
    if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
        return 'precision';
    }

    // Open Palm - Wide Slash (all fingers extended)
    if (extendedCount >= 3) {
        return 'wide';
    }

    // Default to normal slice
    return 'slice';
}

function getGestureColor(gesture) {
    switch(gesture) {
        case 'shield': return CONFIG.colors.red;
        case 'chain': return CONFIG.colors.magenta;
        case 'precision': return CONFIG.colors.cyan;
        case 'wide': return CONFIG.colors.yellow;
        default: return CONFIG.colors.green;
    }
}

function getGestureDisplayName(gesture) {
    switch(gesture) {
        case 'shield': return 'SHIELD';
        case 'chain': return 'CHAIN LIGHTNING';
        case 'precision': return 'PRECISION';
        case 'wide': return 'WIDE SLASH';
        default: return 'SLICE';
    }
}

// ============================================
// HAND TRACKING SETUP
// ============================================
async function initHandTracking() {
    hands = new Hands({
        locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        }
    });

    hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5
    });

    hands.onResults(onHandResults);

    camera = new Camera(video, {
        onFrame: async () => {
            await hands.send({ image: video });
        },
        width: 1280,
        height: 720
    });

    await camera.start();
}

function onHandResults(results) {
    if (!gameState.isRunning) return;

    handLandmarks = results.multiHandLandmarks;

    if (handLandmarks && handLandmarks.length > 0) {
        // Get primary hand position (index finger tip)
        const primaryHand = handLandmarks[0];
        const indexTip = primaryHand[8];

        // Convert normalized coordinates to canvas coordinates
        const handX = indexTip.x * canvas.width;
        const handY = indexTip.y * canvas.height;

        // Calculate velocity
        if (previousHandPosition) {
            handVelocity = {
                x: handX - previousHandPosition.x,
                y: handY - previousHandPosition.y
            };
        }
        previousHandPosition = { x: handX, y: handY };

        // Detect gesture
        const gesture = detectGesture(handLandmarks);
        if (gesture !== gameState.currentGesture) {
            gameState.currentGesture = gesture;
            updateGestureDisplay(gesture);
        }

        // Add trail
        const trailColor = getGestureColor(gesture);
        trails.push(new Trail(handX, handY, trailColor));

        // Keep trail length limited
        while (trails.length > CONFIG.trailLength) {
            trails.shift();
        }

        // Process slicing based on gesture
        processSlicing(handX, handY, gesture);

        // Check for second hand (for firewall orbs)
        if (handLandmarks.length > 1) {
            const secondHand = handLandmarks[1];
            const secondIndexTip = secondHand[8];
            const secondHandX = secondIndexTip.x * canvas.width;
            const secondHandY = secondIndexTip.y * canvas.height;

            // Check firewall orbs with two hands
            checkTwoHandSlice(handX, handY, secondHandX, secondHandY);
        }
    }
}

// ============================================
// SLICING LOGIC
// ============================================
function processSlicing(x, y, gesture) {
    const velocityMagnitude = Math.sqrt(handVelocity.x ** 2 + handVelocity.y ** 2);

    // Need some movement to slice
    if (velocityMagnitude < 5) return;

    // Shield mode doesn't slice, but blocks viruses
    if (gesture === 'shield') {
        gameState.shieldActive = true;
        setTimeout(() => { gameState.shieldActive = false; }, 100);

        orbs.forEach(orb => {
            if (orb.type === 'virus' && orb.checkCollision(x, y, 50) && !orb.sliced) {
                orb.sliced = true;
                createSliceEffect(orb.x, orb.y, CONFIG.colors.red);
                showFloatingText(orb.x, orb.y, 'BLOCKED!', CONFIG.colors.red);
            }
        });
        return;
    }

    let sliceRadius = 30;
    let bonusMultiplier = 1;

    // Adjust based on gesture
    if (gesture === 'precision') {
        sliceRadius = 20;
        bonusMultiplier = 2; // Double points for precision
    } else if (gesture === 'wide') {
        sliceRadius = 60;
        bonusMultiplier = 0.5; // Half points for wide slash
    }

    // Chain lightning - connects same-colored orbs
    if (gesture === 'chain') {
        activateChainLightning(x, y);
        return;
    }

    // Check collisions with orbs
    orbs.forEach(orb => {
        if (orb.sliced || orb.requiresTwoHands) return;

        if (orb.checkCollision(x, y, sliceRadius)) {
            sliceOrb(orb, bonusMultiplier);
        }
    });
}

function checkTwoHandSlice(x1, y1, x2, y2) {
    orbs.forEach(orb => {
        if (orb.sliced || !orb.requiresTwoHands) return;

        const dist1 = Math.sqrt((orb.x - x1) ** 2 + (orb.y - y1) ** 2);
        const dist2 = Math.sqrt((orb.x - x2) ** 2 + (orb.y - y2) ** 2);

        if (dist1 < orb.radius + 40 && dist2 < orb.radius + 40) {
            sliceOrb(orb, 1.5); // Bonus for firewall
            showFloatingText(orb.x, orb.y, 'FIREWALL BREACHED!', CONFIG.colors.orange);
        }
    });
}

function activateChainLightning(x, y) {
    // Find first orb hit
    let firstOrb = null;
    for (const orb of orbs) {
        if (!orb.sliced && orb.type !== 'virus' && orb.checkCollision(x, y, 40)) {
            firstOrb = orb;
            break;
        }
    }

    if (!firstOrb) return;

    // Find all same-colored orbs
    const chainedOrbs = orbs.filter(orb =>
        !orb.sliced &&
        orb.color === firstOrb.color &&
        orb.type !== 'virus'
    );

    if (chainedOrbs.length > 1) {
        // Create lightning between orbs
        for (let i = 0; i < chainedOrbs.length - 1; i++) {
            chainLightnings.push(new ChainLightning(
                chainedOrbs[i].x, chainedOrbs[i].y,
                chainedOrbs[i + 1].x, chainedOrbs[i + 1].y,
                CONFIG.colors.magenta
            ));
        }

        // Slice all chained orbs
        chainedOrbs.forEach(orb => sliceOrb(orb, 1.2));
        showFloatingText(firstOrb.x, firstOrb.y, `CHAIN x${chainedOrbs.length}!`, CONFIG.colors.magenta);
    }
}

function sliceOrb(orb, multiplier = 1) {
    orb.sliced = true;

    if (orb.type === 'virus' && !gameState.shieldActive) {
        // Hit a virus - take damage
        gameState.health -= 20;
        updateHealthDisplay();
        createSliceEffect(orb.x, orb.y, CONFIG.colors.red);
        showFloatingText(orb.x, orb.y, 'SYSTEM DAMAGE!', CONFIG.colors.red);
        gameState.combo = 1;

        if (gameState.health <= 0) {
            endGame();
        }
        return;
    }

    if (orb.isPowerUp) {
        activatePowerUp(orb);
        createSliceEffect(orb.x, orb.y, orb.color);
        return;
    }

    // Calculate points
    let points = orb.points * multiplier * gameState.combo;
    if (gameState.doublePointsActive) points *= 2;

    gameState.score += Math.round(points);
    gameState.orbsSliced++;

    // Update combo
    gameState.combo = Math.min(gameState.combo + 1, CONFIG.maxCombo);
    gameState.maxCombo = Math.max(gameState.maxCombo, gameState.combo);
    gameState.lastSliceTime = Date.now();

    // Reset combo timer
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => {
        if (gameState.isRunning) {
            gameState.combo = 1;
            updateComboDisplay();
        }
    }, CONFIG.comboTimeout);

    // Visual effects
    createSliceEffect(orb.x, orb.y, orb.color);
    showFloatingText(orb.x, orb.y, `+${Math.round(points)}`, orb.color);

    // Update displays
    updateScoreDisplay();
    updateComboDisplay();
}

function activatePowerUp(orb) {
    switch(orb.type) {
        case 'powerup_double':
            gameState.doublePointsActive = true;
            showPowerUpNotification('DOUBLE POINTS!');
            setTimeout(() => { gameState.doublePointsActive = false; }, CONFIG.powerUpDuration);
            break;
        case 'powerup_slow':
            gameState.slowMotionActive = true;
            showPowerUpNotification('SLOW MOTION!');
            setTimeout(() => { gameState.slowMotionActive = false; }, CONFIG.powerUpDuration);
            break;
        case 'powerup_health':
            gameState.health = Math.min(gameState.health + 30, CONFIG.initialHealth);
            updateHealthDisplay();
            showPowerUpNotification('SYSTEM REPAIRED!');
            break;
    }
}

// ============================================
// VISUAL EFFECTS
// ============================================
function createSliceEffect(x, y, color) {
    // Create explosion of particles
    for (let i = 0; i < 20; i++) {
        const angle = (i / 20) * Math.PI * 2;
        const speed = 5 + Math.random() * 10;
        particles.push(new Particle(x, y, color, {
            x: Math.cos(angle) * speed,
            y: Math.sin(angle) * speed
        }));
    }
}

let floatingTexts = [];

function showFloatingText(x, y, text, color) {
    floatingTexts.push({
        x, y, text, color,
        life: 1,
        velocity: -3
    });
}

function showPowerUpNotification(text) {
    const notification = document.getElementById('powerup-notification');
    notification.textContent = text;
    notification.classList.remove('hidden');
    setTimeout(() => {
        notification.classList.add('hidden');
    }, 1500);
}

// ============================================
// SPAWNING
// ============================================
function spawnOrb() {
    if (!gameState.isRunning) return;

    // Determine orb type
    let type = 'normal';
    const rand = Math.random();

    if (rand < 0.1) {
        type = 'virus';
    } else if (rand < 0.15) {
        type = 'firewall';
    } else if (rand < 0.2) {
        type = 'chain';
    } else if (rand < 0.25) {
        // Power-up
        const powerUps = ['powerup_double', 'powerup_slow', 'powerup_health'];
        type = powerUps[Math.floor(Math.random() * powerUps.length)];
    }

    orbs.push(new Orb(type));

    // Gradually increase difficulty
    gameState.spawnRate = Math.max(CONFIG.minSpawnRate, gameState.spawnRate - CONFIG.spawnRateDecrease);
    gameState.orbSpeed = Math.min(CONFIG.maxOrbSpeed, gameState.orbSpeed + 0.05);

    // Schedule next spawn
    spawnTimer = setTimeout(spawnOrb, gameState.spawnRate);
}

// ============================================
// GAME LOOP
// ============================================
function update(deltaTime) {
    // Update orbs
    orbs = orbs.filter(orb => {
        const offScreen = orb.update(deltaTime);
        if (offScreen && !orb.sliced && orb.type !== 'virus') {
            // Missed an orb - lose health
            gameState.health -= 5;
            updateHealthDisplay();
            if (gameState.health <= 0) {
                endGame();
            }
        }
        return !offScreen && !orb.sliced;
    });

    // Update particles
    particles = particles.filter(particle => !particle.update());

    // Update trails
    trails = trails.filter(trail => !trail.update());

    // Update chain lightnings
    chainLightnings = chainLightnings.filter(lightning => !lightning.update());

    // Update floating texts
    floatingTexts = floatingTexts.filter(ft => {
        ft.y += ft.velocity;
        ft.life -= 0.02;
        return ft.life > 0;
    });
}

function render() {
    // Clear canvas
    ctx.fillStyle = 'rgba(10, 10, 15, 0.3)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid background
    drawGrid();

    // Draw trails
    trails.forEach(trail => trail.draw(ctx));

    // Draw chain lightnings
    chainLightnings.forEach(lightning => lightning.draw(ctx));

    // Draw orbs
    orbs.forEach(orb => orb.draw(ctx));

    // Draw particles
    particles.forEach(particle => particle.draw(ctx));

    // Draw floating texts
    floatingTexts.forEach(ft => {
        ctx.save();
        ctx.globalAlpha = ft.life;
        ctx.fillStyle = ft.color;
        ctx.font = 'bold 24px Orbitron, monospace';
        ctx.textAlign = 'center';
        ctx.shadowColor = ft.color;
        ctx.shadowBlur = 10;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    });

    // Draw hand landmarks for debugging (optional)
    if (handLandmarks && handLandmarks.length > 0) {
        drawHandIndicator();
    }

    // Draw shield indicator
    if (gameState.shieldActive && previousHandPosition) {
        ctx.save();
        ctx.strokeStyle = CONFIG.colors.red;
        ctx.lineWidth = 4;
        ctx.shadowColor = CONFIG.colors.red;
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.arc(previousHandPosition.x, previousHandPosition.y, 50, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

function drawGrid() {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.05)';
    ctx.lineWidth = 1;

    const gridSize = 50;

    for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    ctx.restore();
}

function drawHandIndicator() {
    if (!previousHandPosition) return;

    const color = getGestureColor(gameState.currentGesture);

    ctx.save();

    // Draw cursor
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(previousHandPosition.x, previousHandPosition.y, 10, 0, Math.PI * 2);
    ctx.fill();

    // Draw gesture-specific indicator
    if (gameState.currentGesture === 'wide') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(previousHandPosition.x, previousHandPosition.y, 60, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

let lastTime = 0;
function gameLoopFrame(timestamp) {
    if (!gameState.isRunning) return;

    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;

    update(deltaTime);
    render();

    gameLoop = requestAnimationFrame(gameLoopFrame);
}

// ============================================
// UI UPDATES
// ============================================
function updateScoreDisplay() {
    scoreDisplay.textContent = gameState.score.toLocaleString();
}

function updateComboDisplay() {
    comboDisplay.textContent = `x${gameState.combo}`;
    if (gameState.combo > 1) {
        comboDisplay.classList.add('active');
        setTimeout(() => comboDisplay.classList.remove('active'), 200);
    }
}

function updateHealthDisplay() {
    healthFill.style.width = `${gameState.health}%`;
}

function updateGestureDisplay(gesture) {
    abilityDisplay.textContent = getGestureDisplayName(gesture);
    abilityDisplay.style.color = getGestureColor(gesture);
    abilityDisplay.style.textShadow = `0 0 10px ${getGestureColor(gesture)}`;
}

// ============================================
// GAME STATE MANAGEMENT
// ============================================
function startGame() {
    // Reset game state
    gameState.isRunning = true;
    gameState.isPaused = false;
    gameState.score = 0;
    gameState.health = CONFIG.initialHealth;
    gameState.combo = 1;
    gameState.maxCombo = 1;
    gameState.orbsSliced = 0;
    gameState.spawnRate = CONFIG.spawnRate;
    gameState.orbSpeed = CONFIG.orbSpeed;
    gameState.shieldActive = false;
    gameState.doublePointsActive = false;
    gameState.slowMotionActive = false;

    // Clear arrays
    orbs = [];
    particles = [];
    trails = [];
    chainLightnings = [];
    floatingTexts = [];

    // Update UI
    updateScoreDisplay();
    updateComboDisplay();
    updateHealthDisplay();

    // Start spawning
    spawnOrb();

    // Start game loop
    lastTime = performance.now();
    gameLoop = requestAnimationFrame(gameLoopFrame);
}

function endGame() {
    gameState.isRunning = false;

    // Stop spawning and game loop
    clearTimeout(spawnTimer);
    clearTimeout(comboTimer);
    cancelAnimationFrame(gameLoop);

    // Show game over screen
    document.getElementById('final-score').textContent = gameState.score.toLocaleString();
    document.getElementById('max-combo').textContent = `x${gameState.maxCombo}`;
    document.getElementById('orbs-sliced').textContent = gameState.orbsSliced;

    gameScreen.classList.add('hidden');
    gameoverScreen.classList.remove('hidden');
}

// ============================================
// INITIALIZATION
// ============================================
async function init() {
    // Get DOM elements
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    video = document.getElementById('video');

    startScreen = document.getElementById('start-screen');
    loadingScreen = document.getElementById('loading-screen');
    gameScreen = document.getElementById('game-screen');
    gameoverScreen = document.getElementById('gameover-screen');

    scoreDisplay = document.getElementById('score');
    comboDisplay = document.getElementById('combo');
    healthFill = document.getElementById('health-fill');
    abilityDisplay = document.getElementById('current-ability');
    gestureIndicator = document.getElementById('gesture-indicator');

    // Set canvas size
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Button event listeners
    document.getElementById('start-btn').addEventListener('click', async () => {
        startScreen.classList.add('hidden');
        loadingScreen.classList.remove('hidden');

        try {
            await initHandTracking();
            loadingScreen.classList.add('hidden');
            gameScreen.classList.remove('hidden');
            startGame();
        } catch (error) {
            console.error('Failed to initialize hand tracking:', error);
            loadingScreen.querySelector('.loading-text').textContent =
                'CAMERA ACCESS DENIED - Please enable camera and refresh';
        }
    });

    document.getElementById('restart-btn').addEventListener('click', () => {
        gameoverScreen.classList.add('hidden');
        gameScreen.classList.remove('hidden');
        startGame();
    });
}

// Start when DOM is loaded
document.addEventListener('DOMContentLoaded', init);
