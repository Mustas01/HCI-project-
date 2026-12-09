document.addEventListener("DOMContentLoaded", function () {

    // Accessibility controls
    const increaseTextBtn = document.getElementById("increase-text");
    const decreaseTextBtn = document.getElementById("decrease-text");
    const resetTextBtn = document.getElementById("reset-text");
    const textSizeLabel = document.getElementById("text-size-label");

    const contrastToggle = document.getElementById("contrast-toggle");
    const voiceToggle = document.getElementById("voice-toggle");

    const testVoiceBtn = document.getElementById("test-voice");
    const stopVoiceBtn = document.getElementById("stop-voice");

    const previewText = document.getElementById("accessibility-preview-text");

    // Text size settings
    let currentTextSize = 16;
    const minimumTextSize = 12;
    const maximumTextSize = 24;

    function updateTextSize() {
        document.documentElement.style.fontSize = currentTextSize + "px";

        if (textSizeLabel) {
            if (currentTextSize === 16) {
                textSizeLabel.textContent = "Normal";
            } else {
                textSizeLabel.textContent = currentTextSize + "px";
            }
        }
    }

    if (increaseTextBtn) {
        increaseTextBtn.addEventListener("click", function () {
            if (currentTextSize < maximumTextSize) {
                currentTextSize += 2;
                updateTextSize();
            }
        });
    }

    if (decreaseTextBtn) {
        decreaseTextBtn.addEventListener("click", function () {
            if (currentTextSize > minimumTextSize) {
                currentTextSize -= 2;
                updateTextSize();
            }
        });
    }

    if (resetTextBtn) {
        resetTextBtn.addEventListener("click", function () {
            currentTextSize = 16;
            updateTextSize();
        });
    }

    // High contrast settings
    if (contrastToggle) {
        contrastToggle.addEventListener("change", function () {
            document.body.classList.toggle(
                "high-contrast",
                contrastToggle.checked
            );
        });
    }

    // Voice assistance settings
    let voiceEnabled = false;

    if (voiceToggle) {
        voiceToggle.addEventListener("change", function () {
            voiceEnabled = voiceToggle.checked;

            if (!voiceEnabled && "speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }
        });
    }

    // Test voice assistance
    if (testVoiceBtn) {
        testVoiceBtn.addEventListener("click", function () {

            if (!voiceEnabled) {
                alert("Please enable Voice Assistance first.");
                return;
            }

            if (!("speechSynthesis" in window)) {
                alert("Sorry, your browser does not support voice assistance.");
                return;
            }

            window.speechSynthesis.cancel();

            const message = new SpeechSynthesisUtterance(
                previewText
                    ? previewText.textContent
                    : "Welcome to CampusWay. Accessible campus navigation."
            );

            message.lang = "en-GB";
            message.rate = 0.9;
            message.pitch = 1;

            window.speechSynthesis.speak(message);
        });
    }

    // Stop voice assistance
    if (stopVoiceBtn) {
        stopVoiceBtn.addEventListener("click", function () {
            if ("speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }
        });
    }

    // Current year
    const currentYear = document.getElementById("current-year");

    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    console.log("CampusWay accessibility settings loaded successfully.");

});

document.addEventListener("DOMContentLoaded", function () {

    // Accessibility controls
    const increaseTextBtn = document.getElementById("increase-text");
    const decreaseTextBtn = document.getElementById("decrease-text");
    const resetTextBtn = document.getElementById("reset-text");
    const textSizeLabel = document.getElementById("text-size-label");

    const contrastToggle = document.getElementById("contrast-toggle");
    const voiceToggle = document.getElementById("voice-toggle");

    const testVoiceBtn = document.getElementById("test-voice");
    const stopVoiceBtn = document.getElementById("stop-voice");

    const previewText = document.getElementById("accessibility-preview-text");

    // Save and retrieve settings safely
    function saveSetting(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (error) {
            console.warn("Could not save accessibility setting.");
        }
    }

    function getSetting(key, fallback) {
        try {
            return localStorage.getItem(key) ?? fallback;
        } catch (error) {
            return fallback;
        }
    }

    // TEXT SIZE
    let currentTextSize = Number(getSetting("campusway-text-size", "16"));

    const minimumTextSize = 12;
    const maximumTextSize = 24;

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

        saveSetting("campusway-text-size", currentTextSize);
    }

    updateTextSize();

    if (increaseTextBtn) {
        increaseTextBtn.addEventListener("click", function () {
            if (currentTextSize < maximumTextSize) {
                currentTextSize += 2;
                updateTextSize();
            }
        });
    }

    if (decreaseTextBtn) {
        decreaseTextBtn.addEventListener("click", function () {
            if (currentTextSize > minimumTextSize) {
                currentTextSize -= 2;
                updateTextSize();
            }
        });
    }

    if (resetTextBtn) {
        resetTextBtn.addEventListener("click", function () {
            currentTextSize = 16;
            updateTextSize();
        });
    }

    // HIGH CONTRAST
    const contrastEnabled =
        getSetting("campusway-high-contrast", "false") === "true";

    document.body.classList.toggle(
        "high-contrast",
        contrastEnabled
    );

    if (contrastToggle) {
        contrastToggle.checked = contrastEnabled;

        contrastToggle.addEventListener("change", function () {
            document.body.classList.toggle(
                "high-contrast",
                contrastToggle.checked
            );

            saveSetting(
                "campusway-high-contrast",
                contrastToggle.checked
            );
        });
    }

    // VOICE ASSISTANCE
    let voiceEnabled =
        getSetting("campusway-voice-enabled", "false") === "true";

    if (voiceToggle) {
        voiceToggle.checked = voiceEnabled;

        voiceToggle.addEventListener("change", function () {
            voiceEnabled = voiceToggle.checked;

            saveSetting("campusway-voice-enabled", voiceEnabled);

            if (!voiceEnabled && "speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }
        });
    }

    // TEST VOICE
    if (testVoiceBtn) {
        testVoiceBtn.addEventListener("click", function () {

            if (!voiceEnabled) {
                alert("Please enable Voice Assistance first.");
                return;
            }

            if (!("speechSynthesis" in window)) {
                alert("Your browser does not support voice assistance.");
                return;
            }

            window.speechSynthesis.cancel();

            const message = new SpeechSynthesisUtterance(
                previewText
                    ? previewText.textContent
                    : "Welcome to CampusWay. Accessible campus navigation."
            );

            message.lang = "en-GB";
            message.rate = 0.9;
            message.pitch = 1;

            window.speechSynthesis.speak(message);
        });
    }

    // STOP VOICE
    if (stopVoiceBtn) {
        stopVoiceBtn.addEventListener("click", function () {
            if ("speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }
        });
    }

    // CURRENT YEAR
    const currentYear = document.getElementById("current-year");

    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    console.log("CampusWay accessibility settings loaded.");

});