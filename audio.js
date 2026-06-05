/**
 * AudioEngine Class
 * Manages sound effects (Web Audio API) and voice narration (Web Speech API).
 */
class AudioEngine {
    constructor() {
        this.synthDelay = 0;
        this.isMuted = false;
        this.voice = null;
        this.rate = 1.0;
        this.volume = 1.0;
        
        // Initialize Speech Synthesis
        this.speechSynth = window.speechSynthesis;
        this.currentUtterance = null;
        
        // Keep track of what has been explained to avoid repetitive narration
        this.hasNarratedStart = false;
        this.hasNarratedFirstCollision = false;

        // Initialize Web Audio Context on first user interaction (due to browser security)
        this.audioCtx = null;
        
        // Bind voice loading
        if (this.speechSynth) {
            // Chrome loads voices asynchronously
            if (this.speechSynth.onvoiceschanged !== undefined) {
                this.speechSynth.onvoiceschanged = () => this.loadVoices();
            }
            this.loadVoices();
        }
    }

    /**
     * Initializes the audio context for synthesizer sound effects
     */
    initAudioContext() {
        if (!this.audioCtx) {
            this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    /**
     * Loads browser speech voices and populates the dropdown list
     */
    loadVoices() {
        if (!this.speechSynth) return;
        
        const voiceSelect = document.getElementById('voice-select');
        const badge = document.getElementById('speech-state-badge');
        
        const voices = this.speechSynth.getVoices();
        
        if (voices.length === 0) {
            badge.textContent = "Unavailable";
            badge.className = "badge offline";
            return;
        }

        badge.textContent = "Ready";
        badge.className = "badge online";

        // Save current selection if any
        const currentSelection = voiceSelect.value;
        
        // Clear list except first
        voiceSelect.innerHTML = '<option value="" disabled>Select Speech Voice...</option>';
        
        // Filter for English voices or select all
        const englishVoices = voices.filter(v => v.lang.startsWith('en'));
        const voicesToUse = englishVoices.length > 0 ? englishVoices : voices;
        
        voicesToUse.forEach((v, index) => {
            const option = document.createElement('option');
            option.value = v.name;
            option.textContent = `${v.name} (${v.lang})`;
            
            // Set default voice (prefer Google US English or Microsoft David or similar if available)
            if (v.name.includes('Google US English') || v.name.includes('Natural') || v.name.includes('David') || index === 0) {
                option.selected = true;
                this.voice = v;
            }
            
            voiceSelect.appendChild(option);
        });

        if (currentSelection) {
            voiceSelect.value = currentSelection;
            this.voice = voices.find(v => v.name === currentSelection);
        }
    }

    /**
     * Synthesizes a wall bounce sound effect (Short, high-pitched beep)
     */
    playWallSound() {
        if (this.isMuted) return;
        this.initAudioContext();
        if (!this.audioCtx) return;

        const osc = this.audioCtx.createOscillator();
        const gainNode = this.audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(500, this.audioCtx.currentTime); // 500 Hz
        osc.frequency.exponentialRampToValueAtTime(150, this.audioCtx.currentTime + 0.08);

        gainNode.gain.setValueAtTime(0.08 * this.volume, this.audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.08);

        osc.connect(gainNode);
        gainNode.connect(this.audioCtx.destination);

        osc.start();
        osc.stop(this.audioCtx.currentTime + 0.08);
    }

    /**
     * Synthesizes a body impact sound effect (Deep, damp thud)
     */
    playImpactSound(kineticEnergyLoss = 0) {
        if (this.isMuted) return;
        this.initAudioContext();
        if (!this.audioCtx) return;

        const osc = this.audioCtx.createOscillator();
        const noiseNode = this.audioCtx.createOscillator(); // Or simple low frequency
        const gainNode = this.audioCtx.createGain();

        // Deep pitch
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(130, this.audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, this.audioCtx.currentTime + 0.25);

        // Map sound volume slightly to collision energy loss or speed
        const volumeScale = Math.min(0.25, 0.08 + (kineticEnergyLoss * 0.005)) * this.volume;

        gainNode.gain.setValueAtTime(volumeScale, this.audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.3);

        osc.connect(gainNode);
        gainNode.connect(this.audioCtx.destination);

        osc.start();
        osc.stop(this.audioCtx.currentTime + 0.3);
    }

    /**
     * Speak a text string using TTS, updating transcripts and visual waveforms
     */
    speak(text, cancelCurrent = true) {
        if (this.isMuted || !this.speechSynth) {
            this.updateTranscriptUI(text);
            return;
        }

        if (cancelCurrent) {
            this.speechSynth.cancel();
        }

        const utterance = new SpeechSynthesisUtterance(text);
        
        // Configure voice parameters
        if (this.voice) {
            utterance.voice = this.voice;
        }
        utterance.rate = this.rate;
        utterance.volume = this.volume;
        this.currentUtterance = utterance;

        // Visual feedback handlers
        utterance.onstart = () => {
            document.body.classList.add('speaking-active');
            const badge = document.getElementById('speech-state-badge');
            if (badge) {
                badge.textContent = "Speaking";
                badge.className = "badge speaking";
            }
            this.updateTranscriptUI(text);
        };

        utterance.onend = () => {
            document.body.classList.remove('speaking-active');
            const badge = document.getElementById('speech-state-badge');
            if (badge) {
                badge.textContent = "Ready";
                badge.className = "badge online";
            }
        };

        utterance.onerror = () => {
            document.body.classList.remove('speaking-active');
            const badge = document.getElementById('speech-state-badge');
            if (badge) {
                badge.textContent = "Ready";
                badge.className = "badge online";
            }
        };

        this.speechSynth.speak(utterance);
    }

    /**
     * Updates the text box transcript panel
     */
    updateTranscriptUI(text) {
        const transcriptText = document.getElementById('transcript-text');
        if (transcriptText) {
            // Apply formatting: replace keywords with glowing styles
            let formattedText = text
                .replace(/elastic collision/gi, "<strong>elastic collision</strong>")
                .replace(/inelastic collision/gi, "<strong>inelastic collision</strong>")
                .replace(/momentum/gi, "<strong>momentum</strong>")
                .replace(/kinetic energy/gi, "<strong>kinetic energy</strong>")
                .replace(/conserved/gi, "<span style='color: #2ecc71; font-weight: 600;'>conserved</span>")
                .replace(/lost/gi, "<span style='color: #ff5e62; font-weight: 600;'>lost</span>");

            transcriptText.innerHTML = formattedText;
            // Scroll to bottom
            transcriptText.scrollTop = transcriptText.scrollHeight;
        }
    }

    /**
     * Narrates the initial configuration set by the user when simulation starts
     */
    narrateSimulationStart(c1, c2, restitution) {
        if (this.hasNarratedStart) return;

        const m1 = c1.mass.toFixed(1);
        const m2 = c2.mass.toFixed(1);
        const v1 = c1.vel.mag().toFixed(1);
        const v2 = c2.vel.mag().toFixed(1);

        let elasticStr = "an elastic";
        if (restitution === 0) elasticStr = "a perfectly inelastic";
        else if (restitution < 1) elasticStr = `a partially inelastic collision with coefficient ${restitution.toFixed(2)}`;

        const narrative = `Starting simulation of ${elasticStr} collision. Teal object has a mass of ${m1} kilograms, moving at ${v1} meters per second. Coral object has a mass of ${m2} kilograms, moving at ${v2} meters per second. Let's run it!`;
        
        this.speak(narrative);
        this.hasNarratedStart = true;
    }

    /**
     * Narrates the physical analysis immediately following an object collision
     */
    narrateCollision(stats, eVal) {
        // Only narrate the main collision event once per run to avoid talking loops
        if (this.hasNarratedFirstCollision) return;

        const m1 = stats.obj1.mass.toFixed(1);
        const m2 = stats.obj2.mass.toFixed(1);
        const keInit = stats.keBefore.toFixed(1);
        const keFinal = stats.keAfter.toFixed(1);
        
        let elasticityCommentary = "";
        
        if (eVal === 1.0) {
            elasticityCommentary = `Boom! A perfectly elastic collision has occurred. In this scenario, both the total momentum and the total kinetic energy are conserved. The total kinetic energy remains constant at ${keInit} Joules before and after impact. The objects bounce off each other with no thermal energy loss.`;
        } else if (eVal === 0.0) {
            const lossPercent = (((stats.keBefore - stats.keAfter) / stats.keBefore) * 100).toFixed(0);
            elasticityCommentary = `Boom! A perfectly inelastic collision occurred. The objects have stuck together, moving as a combined mass of ${(stats.obj1.mass + stats.obj2.mass).toFixed(1)} kilograms. Although the momentum is conserved, kinetic energy is not. Over ${lossPercent}% of the kinetic energy, specifically ${stats.keLoss.toFixed(1)} Joules, was lost, converting into heat and internal structural deformation.`;
        } else {
            const lossPercent = (((stats.keBefore - stats.keAfter) / stats.keBefore) * 100).toFixed(0);
            elasticityCommentary = `Boom! A partially inelastic collision occurred with coefficient of restitution ${eVal.toFixed(2)}. The objects bounce apart, but kinetic energy was not conserved. We lost ${stats.keLoss.toFixed(1)} Joules, which is about ${lossPercent}% of the initial energy. However, the total momentum remains perfectly conserved.`;
        }

        // Add commentary about mass disparity
        let massCommentary = "";
        const ratio = stats.obj1.mass / stats.obj2.mass;
        if (ratio > 3) {
            massCommentary = " Notice how the massive teal object barely slowed down, while easily throwing the lighter coral object away.";
        } else if (ratio < 0.3) {
            massCommentary = " Observe how the lighter teal object bounced backwards, transferring only a fraction of its momentum to the heavier coral object.";
        } else {
            massCommentary = " Since both objects are of comparable mass, they exchanged a significant portion of their velocities and momentum.";
        }

        const finalNarrative = elasticityCommentary + massCommentary;
        this.speak(finalNarrative);
        this.hasNarratedFirstCollision = true;
    }

    /**
     * Stop any running speech synthesis
     */
    stop() {
        if (this.speechSynth) {
            this.speechSynth.cancel();
            document.body.classList.remove('speaking-active');
        }
    }
}
