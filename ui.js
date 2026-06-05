/**
 * UI and Simulation Controller
 * Links HTML UI elements, handles canvas rendering, interaction, and coordinates physics and audio.
 */

// Initialize engines
const physics = new PhysicsEngine();
const audio = new AudioEngine();

// Get canvas and context
const canvas = document.getElementById('simulation-canvas');
const ctx = canvas.getContext('2d');

// Simulation State
let isRunning = false;
let circles = [];
let particles = [];
let timeScale = 1.0;
let dragTarget = null; // { circle, type: 'position' | 'velocity' }
const vectorScale = 15; // 15 pixels equals 1 m/s

// Stats history to track initial values
let initialTotalMomentum = new Vector2D(0, 0);
let initialTotalKE = 0;

// Setup initial coordinates on canvas size
function setupCircles() {
    const w = canvas.width;
    const h = canvas.height;
    
    // Create Circle 1 (Teal)
    const c1 = new Circle(
        1, 
        w * 0.25, 
        h * 0.5, 
        parseFloat(document.getElementById('v1x-input').value), 
        parseFloat(document.getElementById('v1y-input').value), 
        parseFloat(document.getElementById('m1-input').value), 
        '#00f2fe'
    );

    // Create Circle 2 (Coral)
    const c2 = new Circle(
        2, 
        w * 0.75, 
        h * 0.5, 
        parseFloat(document.getElementById('v2x-input').value), 
        parseFloat(document.getElementById('v2y-input').value), 
        parseFloat(document.getElementById('m2-input').value), 
        '#ff5e62'
    );

    circles = [c1, c2];
    
    // Save state
    saveSimulationInitialState();
}

function saveSimulationInitialState() {
    circles.forEach(c => c.saveAsInitialState());
    
    // Calculate initial conservation metrics
    const p1 = circles[0].getMomentum();
    const p2 = circles[1].getMomentum();
    initialTotalMomentum = p1.clone().add(p2);
    initialTotalKE = circles[0].getKineticEnergy() + circles[1].getKineticEnergy();
    
    // Reset audio commentary flags
    audio.hasNarratedStart = false;
    audio.hasNarratedFirstCollision = false;
    
    updateDashboard();
}

/**
 * Handle resizing of Canvas to fit container
 */
function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    
    // If circles are not set up or are outside boundaries, re-initialize
    if (circles.length === 0) {
        setupCircles();
    } else {
        // Keep them within bounds during resize
        circles.forEach(c => {
            physics.resolveWallCollisions(c, canvas.width, canvas.height);
        });
    }
    draw();
}

/**
 * Particle Spark System
 */
function spawnSparks(x, y, color) {
    const numSparks = 20;
    for (let i = 0; i < numSparks; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 4;
        particles.push({
            pos: new Vector2D(x, y),
            vel: new Vector2D(Math.cos(angle) * speed, Math.sin(angle) * speed),
            color: color,
            alpha: 1.0,
            size: 1.5 + Math.random() * 3,
            decay: 0.015 + Math.random() * 0.02
        });
    }
}

function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.pos.x += p.vel.x * dt * 60; // scale standard updates
        p.pos.y += p.vel.y * dt * 60;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        }
    }
}

/**
 * Drawing utilities
 */
function drawGrid() {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    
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
}

function drawVector(from, vector, color, label) {
    const startX = from.x;
    const startY = from.y;
    const endX = from.x + vector.x * vectorScale;
    const endY = from.y + vector.y * vectorScale;
    const mag = vector.mag();

    if (mag < 0.1) return;

    // Draw Line
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Draw Arrow Head
    const angle = Math.atan2(endY - startY, endX - startX);
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX - 8 * Math.cos(angle - Math.PI / 6), endY - 8 * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(endX - 8 * Math.cos(angle + Math.PI / 6), endY - 8 * Math.sin(angle + Math.PI / 6));
    ctx.fillStyle = color;
    ctx.fill();

    // Draw drag handle when paused or idle
    if (!isRunning) {
        ctx.beginPath();
        ctx.arc(endX, endY, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
    }

    // Label
    if (label) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.font = '10px JetBrains Mono';
        ctx.fillText(`${label} (${vector.x.toFixed(1)}, ${vector.y.toFixed(1)})`, endX + 10, endY + 4);
    }
}

function drawCircles() {
    circles.forEach(c => {
        // 1. Draw trail
        if (c.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(c.trail[0].x, c.trail[0].y);
            for (let i = 1; i < c.trail.length; i++) {
                ctx.lineTo(c.trail[i].x, c.trail[i].y);
            }
            ctx.strokeStyle = c.color;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.15;
            ctx.stroke();
            ctx.globalAlpha = 1.0;
        }

        // 2. Draw outer glow
        const glowGrad = ctx.createRadialGradient(c.pos.x, c.pos.y, c.radius - 2, c.pos.x, c.pos.y, c.radius + 10);
        glowGrad.addColorStop(0, 'rgba(0,0,0,0)');
        glowGrad.addColorStop(1, c.color === '#00f2fe' ? 'rgba(0, 242, 254, 0.08)' : 'rgba(255, 94, 98, 0.08)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(c.pos.x, c.pos.y, c.radius + 10, 0, Math.PI * 2);
        ctx.fill();

        // 3. Draw circle body
        ctx.beginPath();
        ctx.arc(c.pos.x, c.pos.y, c.radius, 0, Math.PI * 2);
        const fillGrad = ctx.createRadialGradient(c.pos.x - c.radius * 0.2, c.pos.y - c.radius * 0.2, 2, c.pos.x, c.pos.y, c.radius);
        fillGrad.addColorStop(0, '#ffffff');
        fillGrad.addColorStop(0.3, c.color);
        fillGrad.addColorStop(1, '#0b0f19');
        ctx.fillStyle = fillGrad;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();

        // 4. Draw Center Point
        ctx.beginPath();
        ctx.arc(c.pos.x, c.pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // 5. Draw Velocity Vector arrow
        drawVector(c.pos, c.vel, c.color, `v${c.id}`);

        // 6. Draw details inside circle (mass label)
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px Outfit';
        ctx.textAlign = 'center';
        ctx.fillText(`${c.mass.toFixed(1)} kg`, c.pos.x, c.pos.y + c.radius + 14);
    });
}

function drawParticles() {
    particles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.pos.x, p.pos.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    drawParticles();
    drawCircles();
}

/**
 * Update Dashboard Calculations
 */
function updateDashboard() {
    if (circles.length < 2) return;

    const c1 = circles[0];
    const c2 = circles[1];

    // Current Momentum
    const p1 = c1.getMomentum();
    const p2 = c2.getMomentum();
    const currentTotalMomentum = p1.clone().add(p2);

    // Current KE
    const ke1 = c1.getKineticEnergy();
    const ke2 = c2.getKineticEnergy();
    const currentTotalKE = ke1 + ke2;

    // 1. Update Momentum UI
    document.getElementById('math-p-init').textContent = initialTotalMomentum.mag().toFixed(2);
    document.getElementById('math-p-curr').textContent = currentTotalMomentum.mag().toFixed(2);
    document.getElementById('p1-vector').textContent = `p = (${p1.x.toFixed(1)}, ${p1.y.toFixed(1)}) kg·m/s`;
    document.getElementById('p2-vector').textContent = `p = (${p2.x.toFixed(1)}, ${p2.y.toFixed(1)}) kg·m/s`;

    // Momentum Error check (Numerical drift verification)
    const momError = Math.abs(currentTotalMomentum.mag() - initialTotalMomentum.mag());
    const errBadge = document.getElementById('momentum-error');
    if (momError < 0.05) {
        errBadge.textContent = "100% Conserved";
        errBadge.className = "badge ok";
        document.getElementById('momentum-bar-fill').style.width = "100%";
    } else {
        // Show deviation
        const pct = Math.max(0, 100 - (momError / Math.max(1, initialTotalMomentum.mag())) * 100);
        errBadge.textContent = `${pct.toFixed(1)}% Conserved`;
        errBadge.className = pct > 98 ? "badge ok" : "badge warn";
        document.getElementById('momentum-bar-fill').style.width = `${pct}%`;
    }

    // 2. Update Kinetic Energy UI
    document.getElementById('math-ke-init').textContent = initialTotalKE.toFixed(2);
    document.getElementById('math-ke-curr').textContent = currentTotalKE.toFixed(2);

    // Bar chart percentages
    const maxKE = Math.max(10, initialTotalKE);
    const pctInit = (initialTotalKE / maxKE) * 100;
    const pctCurr = (currentTotalKE / maxKE) * 100;
    document.getElementById('ke-bar-fill-init').style.width = `${pctInit}%`;
    document.getElementById('ke-bar-fill-curr').style.width = `${pctCurr}%`;

    const retainedPct = initialTotalKE > 0 ? (currentTotalKE / initialTotalKE) * 100 : 100;
    document.getElementById('ke-retained-percent').textContent = `${retainedPct.toFixed(0)}%`;

    // 3. Update Formulas Plugged View
    const e = physics.restitution;
    document.getElementById('formula-momentum-plug').textContent = 
        `(${c1.mass.toFixed(1)})·v₁ + (${c2.mass.toFixed(1)})·v₂ = (${currentTotalMomentum.x.toFixed(1)}, ${currentTotalMomentum.y.toFixed(1)})`;
    document.getElementById('formula-restitution-plug').textContent = 
        `v₂n' - v₁n' = -${e.toFixed(2)} · (v₂n - v₁n)`;

    // Math Narrative insights
    const insightText = document.getElementById('narrative-insight');
    if (isRunning) {
        insightText.textContent = "Simulation is running. Observe the positions and check if they collide.";
    } else {
        const dist = c1.pos.dist(c2.pos);
        const radiusSum = c1.radius + c2.radius;
        if (dist <= radiusSum + 2) {
            insightText.innerHTML = `<strong>Collision State:</strong> Impact occurs! Elasticity e = ${e.toFixed(2)}. Normal force resolved along line of centers.`;
        } else {
            insightText.textContent = "Adjust mass/velocity parameters or drag handles in canvas, then click Play.";
        }
    }
}

/**
 * Main simulation loop
 */
let lastTime = 0;
function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    // Cap dt to prevent massive jumps when switching tabs
    if (dt > 0.1) dt = 0.1;

    if (isRunning) {
        const scaledDt = dt * timeScale;
        
        // Update physics
        circles.forEach(c => c.update(scaledDt));
        
        // Handle wall bounces
        circles.forEach(c => {
            const hit = physics.resolveWallCollisions(c, canvas.width, canvas.height);
            if (hit) {
                audio.playWallSound();
            }
        });

        // Handle object to object collision
        const collisionData = physics.resolveCollision(circles[0], circles[1]);
        if (collisionData) {
            // Trigger visual sparkles
            spawnSparks(collisionData.impactPos.x, collisionData.impactPos.y, '#ffffff');
            
            // Audio impact
            audio.playImpactSound(collisionData.keLoss);
            
            // TTS explanation
            audio.narrateCollision(collisionData, physics.restitution);
        }

        updateParticles(scaledDt);
        updateDashboard();
    }

    draw();
    requestAnimationFrame(loop);
}

/**
 * Synchronize inputs back to data objects
 */
function syncInputsToObjects() {
    if (circles.length < 2) return;

    const m1 = parseFloat(document.getElementById('m1-input').value);
    const v1x = parseFloat(document.getElementById('v1x-input').value);
    const v1y = parseFloat(document.getElementById('v1y-input').value);
    
    const m2 = parseFloat(document.getElementById('m2-input').value);
    const v2x = parseFloat(document.getElementById('v2x-input').value);
    const v2y = parseFloat(document.getElementById('v2y-input').value);
    
    const e = parseFloat(document.getElementById('e-input').value);

    // Sync labels
    document.getElementById('m1-val').textContent = m1.toFixed(1);
    document.getElementById('v1x-val').textContent = v1x.toFixed(1);
    document.getElementById('v1y-val').textContent = v1y.toFixed(1);
    
    document.getElementById('m2-val').textContent = m2.toFixed(1);
    document.getElementById('v2x-val').textContent = v2x.toFixed(1);
    document.getElementById('v2y-val').textContent = v2y.toFixed(1);
    
    document.getElementById('e-val').textContent = e.toFixed(2);

    // Update object parameters
    circles[0].mass = m1;
    circles[0].updateRadius();
    
    circles[1].mass = m2;
    circles[1].updateRadius();
    
    physics.restitution = e;

    // Only update velocities if simulation is paused or hasn't started
    if (!isRunning) {
        circles[0].vel.set(v1x, v1y);
        circles[1].vel.set(v2x, v2y);
        saveSimulationInitialState();
    }
    
    updateDashboard();
    draw();
}

/**
 * Handle input value updates on drag/type
 */
function syncObjectsToInputs() {
    if (circles.length < 2) return;
    
    const c1 = circles[0];
    const c2 = circles[1];
    
    document.getElementById('v1x-input').value = c1.vel.x.toFixed(1);
    document.getElementById('v1y-input').value = c1.vel.y.toFixed(1);
    document.getElementById('v1x-val').textContent = c1.vel.x.toFixed(1);
    document.getElementById('v1y-val').textContent = c1.vel.y.toFixed(1);
    
    document.getElementById('v2x-input').value = c2.vel.x.toFixed(1);
    document.getElementById('v2y-input').value = c2.vel.y.toFixed(1);
    document.getElementById('v2x-val').textContent = c2.vel.x.toFixed(1);
    document.getElementById('v2y-val').textContent = c2.vel.y.toFixed(1);

    updateDashboard();
}

/**
 * Canvas Interactive Mouse/Touch Handlers
 * Allows moving circles and dragging vector lines
 */
function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return new Vector2D(clientX - rect.left, clientY - rect.top);
}

function handleMouseDown(e) {
    const mousePos = getMousePos(e);
    audio.initAudioContext(); // browser approval activation

    // Check interaction handles
    for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        
        // 1. Check if clicking vector arrow drag handle
        const arrowTip = c.pos.clone().add(c.vel.clone().mult(vectorScale));
        if (mousePos.dist(arrowTip) < 12) {
            dragTarget = { circle: c, type: 'velocity' };
            c.isBeingDragged = true;
            return;
        }

        // 2. Check if clicking circle body to reposition it
        if (mousePos.dist(c.pos) < c.radius) {
            dragTarget = { circle: c, type: 'position' };
            c.isBeingDragged = true;
            return;
        }
    }
}

function handleMouseMove(e) {
    if (!dragTarget) return;

    const mousePos = getMousePos(e);
    const target = dragTarget.circle;

    if (dragTarget.type === 'position') {
        // Clamp inside canvas
        target.pos.x = Math.max(target.radius, Math.min(canvas.width - target.radius, mousePos.x));
        target.pos.y = Math.max(target.radius, Math.min(canvas.height - target.radius, mousePos.y));
        target.trail = [];
    } 
    else if (dragTarget.type === 'velocity') {
        // Calculate new velocity vector
        const diff = mousePos.clone().sub(target.pos);
        const newVel = diff.div(vectorScale);
        
        // Limit velocity to +/- 15 m/s
        newVel.limit(15);
        
        // Round to nearest 0.5 for clean user controls
        newVel.x = Math.round(newVel.x * 2) / 2;
        newVel.y = Math.round(newVel.y * 2) / 2;
        
        target.vel.set(newVel.x, newVel.y);
        syncObjectsToInputs();
    }

    if (!isRunning) {
        saveSimulationInitialState();
    }
    
    draw();
}

function handleMouseUp() {
    if (dragTarget) {
        dragTarget.circle.isBeingDragged = false;
        dragTarget = null;
        if (!isRunning) {
            saveSimulationInitialState();
        }
    }
}

/**
 * Event Listeners Registration
 */
function registerEvents() {
    // 1. Playback Button Controls
    document.getElementById('btn-play').addEventListener('click', () => {
        isRunning = true;
        document.getElementById('btn-play').disabled = true;
        document.getElementById('btn-pause').disabled = false;
        document.getElementById('system-state-badge').textContent = "Running";
        document.getElementById('system-state-badge').className = "badge running";
        
        // Start TTS Intro
        audio.narrateSimulationStart(circles[0], circles[1], physics.restitution);
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
        isRunning = false;
        document.getElementById('btn-play').disabled = false;
        document.getElementById('btn-pause').disabled = true;
        document.getElementById('system-state-badge').textContent = "Paused";
        document.getElementById('system-state-badge').className = "badge paused";
        audio.stop();
    });

    document.getElementById('btn-step').addEventListener('click', () => {
        isRunning = false;
        document.getElementById('btn-play').disabled = false;
        document.getElementById('btn-pause').disabled = true;
        document.getElementById('system-state-badge').textContent = "Paused";
        document.getElementById('system-state-badge').className = "badge paused";
        
        // Force update one frame at normal 60fps delta
        const stepDt = 1 / 60;
        circles.forEach(c => c.update(stepDt));
        circles.forEach(c => {
            const hit = physics.resolveWallCollisions(c, canvas.width, canvas.height);
            if (hit) audio.playWallSound();
        });
        const hit = physics.resolveCollision(circles[0], circles[1]);
        if (hit) {
            spawnSparks(hit.impactPos.x, hit.impactPos.y, '#ffffff');
            audio.playImpactSound(hit.keLoss);
            audio.narrateCollision(hit, physics.restitution);
        }
        updateDashboard();
        draw();
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
        isRunning = false;
        document.getElementById('btn-play').disabled = false;
        document.getElementById('btn-pause').disabled = true;
        document.getElementById('system-state-badge').textContent = "Idle";
        document.getElementById('system-state-badge').className = "badge idle";
        
        audio.stop();
        particles = [];
        circles.forEach(c => c.reset());
        saveSimulationInitialState();
        draw();
    });

    // 2. Form Parameter Changes
    const inputsToBind = ['m1-input', 'v1x-input', 'v1y-input', 'm2-input', 'v2x-input', 'v2y-input', 'e-input'];
    inputsToBind.forEach(id => {
        const el = document.getElementById(id);
        el.addEventListener('input', syncInputsToObjects);
        el.addEventListener('change', syncInputsToObjects);
    });

    // 3. Elasticity Presets
    document.getElementById('preset-elastic').addEventListener('click', () => {
        document.getElementById('e-input').value = 1.0;
        setActivePreset('preset-elastic');
        syncInputsToObjects();
    });
    
    document.getElementById('preset-inelastic').addEventListener('click', () => {
        document.getElementById('e-input').value = 0.5;
        setActivePreset('preset-inelastic');
        syncInputsToObjects();
    });
    
    document.getElementById('preset-perfect-inelastic').addEventListener('click', () => {
        document.getElementById('e-input').value = 0.0;
        setActivePreset('preset-perfect-inelastic');
        syncInputsToObjects();
    });

    function setActivePreset(activeId) {
        ['preset-elastic', 'preset-inelastic', 'preset-perfect-inelastic'].forEach(id => {
            document.getElementById(id).classList.remove('active');
        });
        document.getElementById(activeId).classList.add('active');
    }

    // Update active state class on manual range adjust
    document.getElementById('e-input').addEventListener('input', () => {
        const e = parseFloat(document.getElementById('e-input').value);
        if (e === 1.0) setActivePreset('preset-elastic');
        else if (e === 0.0) setActivePreset('preset-perfect-inelastic');
        else setActivePreset('preset-inelastic');
    });

    // 4. Speed control
    document.getElementById('speed-input').addEventListener('input', (e) => {
        timeScale = parseFloat(e.target.value);
    });

    // 5. Audio and Voice Controls
    const muteBtn = document.getElementById('btn-audio-mute');
    muteBtn.addEventListener('click', () => {
        audio.isMuted = !audio.isMuted;
        if (audio.isMuted) {
            audio.stop();
            muteBtn.classList.add('btn-secondary');
            muteBtn.innerHTML = '<svg id="mute-icon" class="icon" viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.21.05-.42.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>';
            document.getElementById('speech-state-badge').textContent = "Muted";
            document.getElementById('speech-state-badge').className = "badge offline";
        } else {
            muteBtn.classList.remove('btn-secondary');
            muteBtn.innerHTML = '<svg id="mute-icon" class="icon" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
            document.getElementById('speech-state-badge').textContent = "Ready";
            document.getElementById('speech-state-badge').className = "badge online";
        }
    });

    document.getElementById('voice-select').addEventListener('change', (e) => {
        const voices = audio.speechSynth.getVoices();
        audio.voice = voices.find(v => v.name === e.target.value);
    });

    document.getElementById('rate-input').addEventListener('input', (e) => {
        audio.rate = parseFloat(e.target.value);
        document.getElementById('rate-val').textContent = audio.rate.toFixed(1);
    });

    document.getElementById('vol-input').addEventListener('input', (e) => {
        audio.volume = parseFloat(e.target.value);
        document.getElementById('vol-val').textContent = (audio.volume * 100).toFixed(0);
    });

    // 6. Interactive Canvas Repositioning and Velocity Vectors
    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    // Touch support
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleMouseDown(e);
    });
    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        handleMouseMove(e);
    });
    canvas.addEventListener('touchend', handleMouseUp);

    // 7. Window resize binding
    window.addEventListener('resize', resizeCanvas);
}

// Initial application entry point
window.addEventListener('DOMContentLoaded', () => {
    resizeCanvas();
    registerEvents();
    
    // Begin canvas animation loop
    requestAnimationFrame((timestamp) => loop(timestamp));
});
