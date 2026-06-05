/**
 * Vector2D Class
 * Provides utility methods for 2D vector mathematics.
 */
class Vector2D {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    set(x, y) {
        this.x = x;
        this.y = y;
        return this;
    }

    clone() {
        return new Vector2D(this.x, this.y);
    }

    add(v) {
        this.x += v.x;
        this.y += v.y;
        return this;
    }

    sub(v) {
        this.x -= v.x;
        this.y -= v.y;
        return this;
    }

    mult(n) {
        this.x *= n;
        this.y *= n;
        return this;
    }

    div(n) {
        if (n !== 0) {
            this.x /= n;
            this.y /= n;
        }
        return this;
    }

    magSq() {
        return this.x * this.x + this.y * this.y;
    }

    mag() {
        return Math.sqrt(this.magSq());
    }

    dot(v) {
        return this.x * v.x + this.y * v.y;
    }

    dist(v) {
        const dx = this.x - v.x;
        const dy = this.y - v.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    normalize() {
        const m = this.mag();
        if (m !== 0) {
            this.div(m);
        }
        return this;
    }

    limit(max) {
        const mSq = this.magSq();
        if (mSq > max * max) {
            this.divide(Math.sqrt(mSq)).mult(max);
        }
        return this;
    }

    heading() {
        return Math.atan2(this.y, this.x);
    }
}

/**
 * Circle Class
 * Represents a physical circular body in the simulation.
 */
class Circle {
    constructor(id, x, y, vx, vy, mass, color) {
        this.id = id;
        this.pos = new Vector2D(x, y);
        this.vel = new Vector2D(vx, vy);
        this.mass = mass;
        this.color = color;
        
        // Calculate radius based on mass (denser objects look larger)
        this.updateRadius();
        
        // Save initial state for resets
        this.initialPos = this.pos.clone();
        this.initialVel = this.vel.clone();
        this.initialMass = mass;
        
        // Trail effect for visual feedback
        this.trail = [];
        this.maxTrailLength = 25;
        this.isBeingDragged = false;
    }

    updateRadius() {
        // Radius increases with square root of mass so that area is proportional to mass
        this.radius = 16 + Math.sqrt(this.mass) * 10;
    }

    reset() {
        this.pos = this.initialPos.clone();
        this.vel = this.initialVel.clone();
        this.mass = this.initialMass;
        this.updateRadius();
        this.trail = [];
        this.isBeingDragged = false;
    }

    saveAsInitialState() {
        this.initialPos = this.pos.clone();
        this.initialVel = this.vel.clone();
        this.initialMass = this.mass;
    }

    update(dt) {
        if (this.isBeingDragged) return;

        // Store past positions for trail rendering
        this.trail.push(this.pos.clone());
        if (this.trail.length > this.maxTrailLength) {
            this.trail.shift();
        }

        // Apply velocity to position
        this.pos.x += this.vel.x * dt;
        this.pos.y += this.vel.y * dt;
    }

    getMomentum() {
        return this.vel.clone().mult(this.mass);
    }

    getKineticEnergy() {
        return 0.5 * this.mass * this.vel.magSq();
    }
}

/**
 * PhysicsEngine Class
 * Handles vector calculations, collision detection, and math formulas display updates.
 */
class PhysicsEngine {
    constructor() {
        this.restitution = 1.0; // e = 1 for fully elastic
    }

    /**
     * Resolves collisions between two circles.
     * @returns {Object|null} Collision metadata if a collision occurred.
     */
    resolveCollision(c1, c2) {
        const dist = c1.pos.dist(c2.pos);
        const minRadiusSum = c1.radius + c2.radius;

        // 1. Check if they are overlapping
        if (dist >= minRadiusSum) return null;

        // 2. Compute Normal and Tangential unit vectors
        // Normal points from c1 to c2
        const normal = new Vector2D(
            (c2.pos.x - c1.pos.x) / dist,
            (c2.pos.y - c1.pos.y) / dist
        );
        // Tangent is perpendicular to the normal
        const tangent = new Vector2D(-normal.y, normal.x);

        // 3. Project current velocities onto the normal and tangent vectors
        const v1n = c1.vel.dot(normal);
        const v1t = c1.vel.dot(tangent);
        const v2n = c2.vel.dot(normal);
        const v2t = c2.vel.dot(tangent);

        // 4. Verify if they are actually moving toward each other
        // If relative velocity along normal is positive, they are already moving apart
        if (v1n - v2n <= 0) return null;

        // 5. Calculate new normal velocities using 1D conservation laws
        // with the coefficient of restitution (e)
        const m1 = c1.mass;
        const m2 = c2.mass;
        const e = this.restitution;

        const v1nPrime = (m1 * v1n + m2 * v2n + e * m2 * (v2n - v1n)) / (m1 + m2);
        const v2nPrime = (m1 * v1n + m2 * v2n + e * m1 * (v1n - v2n)) / (m1 + m2);

        // 6. Convert scalar normal/tangential velocities back to 2D vectors
        const v1Prime = normal.clone().mult(v1nPrime).add(tangent.clone().mult(v1t));
        const v2Prime = normal.clone().mult(v2nPrime).add(tangent.clone().mult(v2t));

        // Save pre-collision state for narration commentary
        const c1VelBefore = c1.vel.clone();
        const c2VelBefore = c2.vel.clone();
        const keBefore = c1.getKineticEnergy() + c2.getKineticEnergy();

        // 7. Update object velocities
        c1.vel = v1Prime;
        c2.vel = v2Prime;

        // 8. Positional Correction (prevent interpenetration / sticking)
        const overlap = minRadiusSum - dist;
        const correctionScale = overlap / (m1 + m2);
        
        c1.pos.sub(normal.clone().mult(correctionScale * m2));
        c2.pos.add(normal.clone().mult(correctionScale * m1));

        // Return collision analytics data for narration and graphs
        const keAfter = c1.getKineticEnergy() + c2.getKineticEnergy();
        return {
            normal: normal,
            tangent: tangent,
            impactPos: c1.pos.clone().add(normal.clone().mult(c1.radius)),
            obj1: {
                mass: m1,
                velBefore: c1VelBefore,
                velAfter: c1.vel.clone()
            },
            obj2: {
                mass: m2,
                velBefore: c2VelBefore,
                velAfter: c2.vel.clone()
            },
            keBefore: keBefore,
            keAfter: keAfter,
            keLoss: Math.max(0, keBefore - keAfter)
        };
    }

    /**
     * Handles circle boundaries against canvas walls.
     */
    resolveWallCollisions(c, width, height) {
        let hitWall = false;

        // Left boundary
        if (c.pos.x - c.radius < 0) {
            c.pos.x = c.radius;
            c.vel.x = -c.vel.x;
            hitWall = true;
        }
        // Right boundary
        else if (c.pos.x + c.radius > width) {
            c.pos.x = width - c.radius;
            c.vel.x = -c.vel.x;
            hitWall = true;
        }

        // Top boundary
        if (c.pos.y - c.radius < 0) {
            c.pos.y = c.radius;
            c.vel.y = -c.vel.y;
            hitWall = true;
        }
        // Bottom boundary
        else if (c.pos.y + c.radius > height) {
            c.pos.y = height - c.radius;
            c.vel.y = -c.vel.y;
            hitWall = true;
        }

        return hitWall;
    }
}
