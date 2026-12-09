document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // CAMPUSWAY ACCESSIBILITY SETTINGS
    // ==========================================

    const STORAGE_PREFIX = "campusway-";

    // ==========================================
    // HTML ELEMENTS
    // ==========================================

    const increaseTextBtn = document.getElementById("increase-text");
    const decreaseTextBtn = document.getElementById("decrease-text");
    const resetTextBtn = document.getElementById("reset-text");
    const textSizeLabel = document.getElementById("text-size-label");

    const contrastToggle = document.getElementById("contrast-toggle");
    const voiceToggle = document.getElementById("voice-toggle");

    const testVoiceBtn = document.getElementById("test-voice");
    const pauseVoiceBtn = document.getElementById("pause-voice");
    const resumeVoiceBtn = document.getElementById("resume-voice");
    const stopVoiceBtn = document.getElementById("stop-voice");

    const dyslexiaToggle = document.getElementById("dyslexia-toggle");
    const readingGuideToggle = document.getElementById("reading-guide-toggle");
    const colorFilterSelect = document.getElementById("color-filter");
    const reduceMotionToggle = document.getElementById("reduce-motion-toggle");
    const keyboardToggle = document.getElementById("keyboard-toggle");

    const readingGuide = document.getElementById("reading-guide");

    const resetAllBtn = document.getElementById("reset-all-accessibility");
    const previewText = document.getElementById("accessibility-preview-text");
    const statusMessage = document.getElementById("accessibility-status");

    const currentYear = document.getElementById("current-year");

    // ==========================================
    // STORAGE FUNCTIONS
    // ==========================================

    function saveSetting(key, value) {
        try {
            localStorage.setItem(STORAGE_PREFIX + key, String(value));
        } catch (error) {
            console.warn("Could not save accessibility setting:", error);
        }
    }

    function getSetting(key, fallback) {
        try {
            const value = localStorage.getItem(STORAGE_PREFIX + key);
            return value !== null ? value : fallback;
        } catch (error) {
            console.warn("Could not retrieve accessibility setting:", error);
            return fallback;
        }
    }

    function showStatus(message) {
        if (statusMessage) {
            statusMessage.textContent = message;
        }
    }

    // ==========================================
    // TEXT SIZE
    // ==========================================

    const minimumTextSize = 12;
    const maximumTextSize = 24;

    let currentTextSize = Number(getSetting("text-size", "16"));

    if (
        !Number.isFinite(currentTextSize) ||
        currentTextSize < minimumTextSize ||
        currentTextSize > maximumTextSize
    ) {
        currentTextSize = 16;
    }

    function updateTextSize() {
        document.documentElement.style.fontSize =
            currentTextSize + "px";

        if (textSizeLabel) {
            textSizeLabel.textContent =
                currentTextSize === 16
                    ? "Normal"
                    : currentTextSize + "px";
        }

        saveSetting("text-size", currentTextSize);
    }

    updateTextSize();

    if (increaseTextBtn) {
        increaseTextBtn.addEventListener("click", function () {
            if (currentTextSize < maximumTextSize) {
                currentTextSize += 2;
                updateTextSize();
                showStatus("Text size increased.");
            }
        });
    }

    if (decreaseTextBtn) {
        decreaseTextBtn.addEventListener("click", function () {
            if (currentTextSize > minimumTextSize) {
                currentTextSize -= 2;
                updateTextSize();
                showStatus("Text size decreased.");
            }
        });
    }

    if (resetTextBtn) {
        resetTextBtn.addEventListener("click", function () {
            currentTextSize = 16;
            updateTextSize();
            showStatus("Text size restored to normal.");
        });
    }

    // ==========================================
    // HIGH CONTRAST
    // ==========================================

    function applyHighContrast(enabled) {
        document.body.classList.toggle("high-contrast", enabled);

        if (contrastToggle) {
            contrastToggle.checked = enabled;
        }

        saveSetting("high-contrast", enabled);
    }

    applyHighContrast(
        getSetting("high-contrast", "false") === "true"
    );

    if (contrastToggle) {
        contrastToggle.addEventListener("change", function () {
            applyHighContrast(contrastToggle.checked);

            showStatus(
                contrastToggle.checked
                    ? "High contrast enabled."
                    : "High contrast disabled."
            );
        });
    }

    // ==========================================
    // DYSLEXIA-FRIENDLY READING
    // ==========================================

    function applyDyslexiaMode(enabled) {
        document.body.classList.toggle("dyslexia-friendly", enabled);

        if (dyslexiaToggle) {
            dyslexiaToggle.checked = enabled;
        }

        saveSetting("dyslexia-friendly", enabled);
    }

    applyDyslexiaMode(
        getSetting("dyslexia-friendly", "false") === "true"
    );

    if (dyslexiaToggle) {
        dyslexiaToggle.addEventListener("change", function () {
            applyDyslexiaMode(dyslexiaToggle.checked);

            showStatus(
                dyslexiaToggle.checked
                    ? "Reading-friendly mode enabled."
                    : "Reading-friendly mode disabled."
            );
        });
    }

    // ==========================================
    // READING GUIDE
    // ==========================================

    function applyReadingGuide(enabled) {
        document.body.classList.toggle("reading-guide-active", enabled);

        if (readingGuideToggle) {
            readingGuideToggle.checked = enabled;
        }

        if (readingGuide) {
            readingGuide.style.display = enabled ? "block" : "none";
        }

        saveSetting("reading-guide", enabled);
    }

    applyReadingGuide(
        getSetting("reading-guide", "false") === "true"
    );

    if (readingGuideToggle) {
        readingGuideToggle.addEventListener("change", function () {
            applyReadingGuide(readingGuideToggle.checked);

            showStatus(
                readingGuideToggle.checked
                    ? "Reading guide enabled. Move your pointer to position it."
                    : "Reading guide disabled."
            );
        });
    }

    if (readingGuide) {
        document.addEventListener("pointermove", function (event) {
            if (
                getSetting("reading-guide", "false") === "true" &&
                event.pointerType !== "touch"
            ) {
                readingGuide.style.top = event.clientY + "px";
            }
        });
    }

    // ==========================================
    // COLOR FILTERS
    // ==========================================

    const allowedFilters = ["none", "grayscale", "sepia"];

    function applyColorFilter(filter) {
        if (!allowedFilters.includes(filter)) {
            filter = "none";
        }

        document.body.classList.remove(
            "filter-grayscale",
            "filter-sepia"
        );

        if (filter === "grayscale") {
            document.body.classList.add("filter-grayscale");
        }

        if (filter === "sepia") {
            document.body.classList.add("filter-sepia");
        }

        if (colorFilterSelect) {
            colorFilterSelect.value = filter;
        }

        saveSetting("color-filter", filter);
    }

    applyColorFilter(
        getSetting("color-filter", "none")
    );

    if (colorFilterSelect) {
        colorFilterSelect.addEventListener("change", function () {
            applyColorFilter(colorFilterSelect.value);

            showStatus("Color filter updated.");
        });
    }

    // ==========================================
    // REDUCE MOTION
    // ==========================================

    function applyReducedMotion(enabled) {
        document.body.classList.toggle("reduce-motion", enabled);

        if (reduceMotionToggle) {
            reduceMotionToggle.checked = enabled;
        }

        saveSetting("reduce-motion", enabled);
    }

    applyReducedMotion(
        getSetting("reduce-motion", "false") === "true"
    );

    if (reduceMotionToggle) {
        reduceMotionToggle.addEventListener("change", function () {
            applyReducedMotion(reduceMotionToggle.checked);

            showStatus(
                reduceMotionToggle.checked
                    ? "Reduced motion enabled."
                    : "Reduced motion disabled."
            );
        });
    }

    // ==========================================
    // KEYBOARD FOCUS HIGHLIGHT
    // ==========================================

    function applyKeyboardMode(enabled) {
        document.body.classList.toggle("enhanced-keyboard", enabled);

        if (keyboardToggle) {
            keyboardToggle.checked = enabled;
        }

        saveSetting("keyboard-accessibility", enabled);
    }

    applyKeyboardMode(
        getSetting("keyboard-accessibility", "false") === "true"
    );

    if (keyboardToggle) {
        keyboardToggle.addEventListener("change", function () {
            applyKeyboardMode(keyboardToggle.checked);

            showStatus(
                keyboardToggle.checked
                    ? "Enhanced keyboard focus enabled."
                    : "Enhanced keyboard focus disabled."
            );
        });
    }

    // ==========================================
    // VOICE ASSISTANCE
    // ==========================================

    let voiceEnabled =
        getSetting("voice-enabled", "false") === "true";

    if (voiceToggle) {
        voiceToggle.checked = voiceEnabled;

        voiceToggle.addEventListener("change", function () {
            voiceEnabled = voiceToggle.checked;

            saveSetting("voice-enabled", voiceEnabled);

            if (!voiceEnabled && "speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }

            showStatus(
                voiceEnabled
                    ? "Voice assistance enabled."
                    : "Voice assistance disabled."
            );
        });
    }

    function speakPreview() {
        if (!voiceEnabled) {
            showStatus("Please enable Voice Assistance first.");
            return;
        }

        if (!("speechSynthesis" in window)) {
            showStatus("Your browser does not support voice assistance.");
            return;
        }

        window.speechSynthesis.cancel();

        const text = previewText
            ? previewText.textContent.trim()
            : "Welcome to CampusWay. Accessible campus navigation.";

        const message = new SpeechSynthesisUtterance(text);

        message.lang = "en-GB";
        message.rate = 0.9;
        message.pitch = 1;

        message.onstart = function () {
            showStatus("Voice assistance is reading.");
        };

        message.onend = function () {
            showStatus("Voice reading completed.");
        };

        message.onerror = function () {
            showStatus("Voice assistance could not complete reading.");
        };

        window.speechSynthesis.speak(message);
    }

    if (testVoiceBtn) {
        testVoiceBtn.addEventListener("click", speakPreview);
    }

    if (pauseVoiceBtn) {
        pauseVoiceBtn.addEventListener("click", function () {
            if ("speechSynthesis" in window &&
                window.speechSynthesis.speaking) {

                window.speechSynthesis.pause();
                showStatus("Voice reading paused.");
            }
        });
    }

    if (resumeVoiceBtn) {
        resumeVoiceBtn.addEventListener("click", function () {
            if ("speechSynthesis" in window &&
                window.speechSynthesis.paused) {

                window.speechSynthesis.resume();
                showStatus("Voice reading resumed.");
            }
        });
    }

    if (stopVoiceBtn) {
        stopVoiceBtn.addEventListener("click", function () {
            if ("speechSynthesis" in window) {
                window.speechSynthesis.cancel();
                showStatus("Voice reading stopped.");
            }
        });
    }

    // ==========================================
    // RESET ALL ACCESSIBILITY SETTINGS
    // ==========================================

    if (resetAllBtn) {
        resetAllBtn.addEventListener("click", function () {

            const settings = [
                "text-size",
                "high-contrast",
                "voice-enabled",
                "dyslexia-friendly",
                "reading-guide",
                "color-filter",
                "reduce-motion",
                "keyboard-accessibility"
            ];

            settings.forEach(function (setting) {
                try {
                    localStorage.removeItem(STORAGE_PREFIX + setting);
                } catch (error) {
                    console.warn("Could not reset setting:", setting);
                }
            });

            currentTextSize = 16;
            updateTextSize();

            applyHighContrast(false);
            applyDyslexiaMode(false);
            applyReadingGuide(false);
            applyColorFilter("none");
            applyReducedMotion(false);
            applyKeyboardMode(false);

            voiceEnabled = false;

            if (voiceToggle) {
                voiceToggle.checked = false;
            }

            if ("speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }

            showStatus("All accessibility settings have been reset.");
        });
    }

    // ==========================================
    // CURRENT YEAR
    // ==========================================

    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    console.log("CampusWay accessibility settings loaded successfully.");

});