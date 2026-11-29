const GAME_DURATION = 60;
const ANAGRAM_DURATION = 30;
const MAX_LETTERS = 9;
const MAX_VOWELS = 6;

const VOWEL_DISTRIBUTION = "AAAAAAAAEEEEEEEEEEEEIIIIIIIIIOOOOOOOOUUUU";
const CONSONANT_DISTRIBUTION = "BBCCCDDDDDFFGGGHHHHJKLLLLLMMMMNNNNNNNNPPPPQRRRRRRRRRSSSSSSSSTTTTTTTTTTVVVWWXYYZ";

// Familiar, useful English words for the bonus round.
// All are between 7 and 9 letters long.
const ANAGRAM_WORDS = [
    "airport", "already", "another", "apartment",
    "beautiful", "breakfast", "business", "calendar",
    "carefully", "celebrate", "challenge", "chocolate",
    "classroom", "colourful", "community", "complete",
    "computer", "confident", "continue", "country",
    "creative", "customer", "dangerous", "decision",
    "different", "direction", "discover", "discovery",
    "distance", "education", "elephant", "employee",
    "enjoyable", "evening", "exercise", "familiar",
    "favourite", "festival", "football", "furniture",
    "generally", "geography", "happiness", "hospital",
    "however", "important", "internet", "language",
    "learning", "library", "machine", "magazine",
    "manager", "material", "medicine", "message",
    "morning", "mountain", "movement", "national",
    "natural", "necessary", "opposite", "organise",
    "original", "painting", "paragraph", "passenger",
    "personal", "physical", "pollution", "popular",
    "possible", "practice", "prepare", "pressure",
    "probably", "question", "remember", "sandwich",
    "sentence", "shopping", "situation", "something",
    "sometimes", "speaking", "standard", "straight",
    "student", "suddenly", "swimming", "together",
    "tomorrow", "training", "traveller", "umbrella",
    "vacation", "vegetable", "volunteer", "weekend",
    "wonderful"
];

const $ = id => document.getElementById(id);

const ui = {
    score: $("score"),
    ninja: $("ninjaHost"),
    hostMessage: $("hostMessage"),

    selectionPanel: $("selectionPanel"),
    vowelButton: $("vowelButton"),
    consonantButton: $("consonantButton"),
    vowelCount: $("vowelCount"),
    consonantCount: $("consonantCount"),

    letterBoard: $("letterBoard"),
    letterProgress: $("letterProgress"),

    timerDisplay: $("timerDisplay"),
    timerFill: $("timerFill"),
    hourglass: $("hourglass"),
    topSand: $("topSand"),
    bottomSand: $("bottomSand"),

    answerForm: $("answerForm"),
    answerInput: $("answerInput"),
    submitButton: $("submitButton"),
    answerFeedback: $("answerFeedback"),
    acceptedWordList: $("acceptedWordList"),
    wordCount: $("wordCount"),

    resultsPanel: $("resultsPanel"),
    mainResultMessage: $("mainResultMessage"),
    mainWordCount: $("mainWordCount"),
    longestWord: $("longestWord"),
    mainRoundPoints: $("mainRoundPoints"),
    possibleWords: $("possibleWords"),

    anagramPanel: $("anagramPanel"),
    anagramLetters: $("anagramLetters"),
    anagramTimer: $("anagramTimer"),
    anagramForm: $("anagramForm"),
    anagramInput: $("anagramInput"),
    anagramFeedback: $("anagramFeedback"),
    anagramSubmit: $("anagramSubmit"),

    finalPanel: $("finalPanel"),
    finalScore: $("finalScore"),
    finalMessage: $("finalMessage"),
    restartButton: $("restartButton")
};

let dictionaryWords = new Set();
let letters = [];
let acceptedWords = new Set();

let score = 0;
let mainRoundPoints = 0;
let mainTimeLeft = GAME_DURATION;
let anagramTimeLeft = ANAGRAM_DURATION;

let vowelTotal = 0;
let consonantTotal = 0;

let phase = "selection";
let mainTimer = null;
let anagramTimer = null;

let anagramAnswer = "";
let anagramLettersChosen = [];

function randomLetter(distribution) {
    return distribution[Math.floor(Math.random() * distribution.length)];
}

function shuffleArray(array) {
    const shuffled = [...array];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
}

function updateScore() {
    ui.score.textContent = score;
}

function setFeedback(element, message, type = "") {
    element.textContent = message;
    element.className = "feedback";

    if (type) {
        element.classList.add(type);
    }
}

function updateSelectionButtons() {
    ui.vowelCount.textContent = vowelTotal;
    ui.consonantCount.textContent = consonantTotal;

    ui.vowelButton.disabled =
        phase !== "selection" ||
        letters.length >= MAX_LETTERS ||
        vowelTotal >= MAX_VOWELS;

    ui.consonantButton.disabled =
        phase !== "selection" ||
        letters.length >= MAX_LETTERS;
}

function renderLetterBoard() {
    ui.letterBoard.innerHTML = "";

    for (let i = 0; i < MAX_LETTERS; i++) {
        const tile = document.createElement("div");

        if (letters[i]) {
            tile.className = "letter-tile";
            tile.textContent = letters[i];
        } else {
            tile.className = "empty-tile";
        }

        ui.letterBoard.appendChild(tile);
    }

    ui.letterProgress.textContent = `${letters.length} / ${MAX_LETTERS}`;
}

function revealLetter(type) {
    if (phase !== "selection" || letters.length >= MAX_LETTERS) {
        return;
    }

    if (type === "vowel" && vowelTotal >= MAX_VOWELS) {
        return;
    }

    const letter = type === "vowel"
        ? randomLetter(VOWEL_DISTRIBUTION)
        : randomLetter(CONSONANT_DISTRIBUTION);

    letters.push(letter);

    if (type === "vowel") {
        vowelTotal++;
    } else {
        consonantTotal++;
    }

    renderLetterBoard();
    updateSelectionButtons();

    ui.hostMessage.textContent = `${letter}! Choose your next letter.`;

    ui.ninja.classList.remove("slash");
    void ui.ninja.offsetWidth;
    ui.ninja.classList.add("slash");

    if (letters.length === MAX_LETTERS) {
        ui.hostMessage.textContent =
            "Your letters are ready! The ninja is opening the hourglass.";

        ui.selectionPanel.classList.add("hidden");

        setTimeout(startMainRound, 1100);
    }
}

function startMainRound() {
    if (phase !== "selection") return;

    phase = "main";
    mainTimeLeft = GAME_DURATION;

    ui.hostMessage.textContent = "GO! Find as many words as you can!";
    ui.answerInput.disabled = false;
    ui.submitButton.disabled = false;
    ui.answerInput.focus();

    ui.hourglass.classList.add("running");
    updateMainTimerDisplay();

    mainTimer = setInterval(() => {
        mainTimeLeft--;
        updateMainTimerDisplay();

        if (mainTimeLeft <= 0) {
            finishMainRound();
        }
    }, 1000);
}

function updateMainTimerDisplay() {
    const remaining = Math.max(0, mainTimeLeft);
    const percentage = (remaining / GAME_DURATION) * 100;
    const elapsed = 1 - remaining / GAME_DURATION;

    ui.timerDisplay.textContent = remaining;
    ui.timerFill.style.width = `${percentage}%`;

    ui.topSand.style.height = `${percentage}%`;
    ui.bottomSand.style.height = `${elapsed * 100}%`;

    ui.timerFill.classList.toggle("low-time", remaining <= 15);
}

function canMakeWord(word, availableLetters) {
    const counts = {};

    for (const letter of availableLetters) {
        counts[letter] = (counts[letter] || 0) + 1;
    }

    for (const letter of word) {
        if (!counts[letter]) {
            return false;
        }

        counts[letter]--;
    }

    return true;
}

function submitMainWord(event) {
    event.preventDefault();

    if (phase !== "main") return;

    const word = ui.answerInput.value.trim().toLowerCase();
    ui.answerInput.value = "";

    if (!word) {
        setFeedback(ui.answerFeedback, "Enter a word first.", "error");
        return;
    }

    if (word.length < 3) {
        setFeedback(ui.answerFeedback, "Words must contain at least 3 letters.", "error");
        return;
    }

    if (!/^[a-z]+$/.test(word)) {
        setFeedback(ui.answerFeedback, "Please use letters only.", "error");
        return;
    }

    if (acceptedWords.has(word)) {
        setFeedback(ui.answerFeedback, "You've already scored that word!", "error");
        ui.answerInput.focus();
        return;
    }

    if (!dictionaryWords.has(word)) {
        setFeedback(ui.answerFeedback, "Not recognised as an English word. Try another!", "error");
        ui.answerInput.focus();
        return;
    }

    if (!canMakeWord(word, letters.map(letter => letter.toLowerCase()))) {
        setFeedback(ui.answerFeedback, "You can't make that word from your letters.", "error");
        ui.answerInput.focus();
        return;
    }

    acceptedWords.add(word);

    const points = word.length * 10;

    score += points;
    mainRoundPoints += points;

    updateScore();
    renderAcceptedWords();

    setFeedback(
        ui.answerFeedback,
        `NICE! ${word.toUpperCase()} accepted. +${points} points!`,
        "success"
    );

    ui.hostMessage.textContent =
        `${word.toUpperCase()}! Keep going, word warrior!`;

    ui.answerInput.focus();
}

function renderAcceptedWords() {
    ui.acceptedWordList.innerHTML = "";

    const words = [...acceptedWords].sort((a, b) => b.length - a.length);

    ui.wordCount.textContent =
        `${words.length} WORD${words.length === 1 ? "" : "S"}`;

    if (words.length === 0) {
        ui.acceptedWordList.innerHTML =
            '<span class="empty-words">Your words will appear here.</span>';
        return;
    }

    words.forEach(word => {
        const chip = document.createElement("span");
        chip.className = "word-chip";
        chip.textContent = word.toUpperCase();
        ui.acceptedWordList.appendChild(chip);
    });
}

function findLongestWords() {
    const solutions = [];

    for (const word of dictionaryWords) {
        if (
            word.length >= 3 &&
            word.length <= MAX_LETTERS &&
            /^[a-z]+$/.test(word) &&
            canMakeWord(word, letters.map(letter => letter.toLowerCase()))
        ) {
            solutions.push(word);
        }
    }

    return solutions.sort((a, b) =>
        b.length - a.length || a.localeCompare(b)
    );
}

function finishMainRound() {
    if (phase !== "main") return;

    phase = "main-finished";
    clearInterval(mainTimer);

    ui.hourglass.classList.remove("running");
    ui.topSand.style.height = "0%";
    ui.bottomSand.style.height = "100%";
    ui.timerDisplay.textContent = "0";
    ui.timerFill.style.width = "0%";

    ui.answerInput.disabled = true;
    ui.submitButton.disabled = true;

    ui.hostMessage.textContent = "Time's up! Let's see how you did.";

    const words = [...acceptedWords];
    const longest = words.sort((a, b) => b.length - a.length)[0] || "—";

    ui.mainWordCount.textContent = acceptedWords.size;
    ui.longestWord.textContent =
        longest === "—" ? "—" : longest.toUpperCase();

    ui.mainRoundPoints.textContent = mainRoundPoints;

    ui.mainResultMessage.textContent = acceptedWords.size
        ? `You found ${acceptedWords.size} valid word${acceptedWords.size === 1 ? "" : "s"}.`
        : "No words scored this time. The next round is your chance!";

    ui.resultsPanel.classList.remove("hidden");

    const possible = findLongestWords().slice(0, 15);

    ui.possibleWords.textContent = possible.length
        ? possible.map(word => word.toUpperCase()).join(" · ")
        : "No possible words found.";

    setTimeout(startAnagramRound, 2500);
}

// ANAGRAM BONUS ROUND

function getLetterSignature(word) {
    return word.toLowerCase().split("").sort().join("");
}

function chooseAnagram() {
    // Only use familiar words from our curated list.
    const candidates = ANAGRAM_WORDS.filter(word =>
        dictionaryWords.has(word)
    );

    if (!candidates.length) {
        return null;
    }

    const answer = candidates[
        Math.floor(Math.random() * candidates.length)
    ];

    let scrambled = shuffleArray(answer.toUpperCase().split(""));

    // Make sure the displayed letters are actually rearranged.
    let attempts = 0;

    while (
        scrambled.join("").toLowerCase() === answer &&
        attempts < 20
    ) {
        scrambled = shuffleArray(answer.toUpperCase().split(""));
        attempts++;
    }

    return {
        answer,
        letters: scrambled
    };
}

function startAnagramRound() {
    if (phase !== "main-finished") return;

    const puzzle = chooseAnagram();

    if (!puzzle) {
        finishGame("Your main round is complete!");
        return;
    }

    anagramAnswer = puzzle.answer;
    anagramLettersChosen = puzzle.letters.map(letter => letter.toLowerCase());

    phase = "anagram";
    anagramTimeLeft = ANAGRAM_DURATION;

    ui.anagramPanel.classList.remove("hidden");
    ui.anagramLetters.innerHTML = "";

    puzzle.letters.forEach(letter => {
        const tile = document.createElement("span");
        tile.className = "anagram-letter";
        tile.textContent = letter;
        ui.anagramLetters.appendChild(tile);
    });

    ui.anagramInput.disabled = false;
    ui.anagramSubmit.disabled = false;
    ui.anagramInput.focus();

    ui.hostMessage.textContent =
        "Bonus round! Rearrange the letters to find a word.";

    updateAnagramTimer();

    anagramTimer = setInterval(() => {
        anagramTimeLeft--;
        updateAnagramTimer();

        if (anagramTimeLeft <= 0) {
            finishAnagram(false);
        }
    }, 1000);
}

function updateAnagramTimer() {
    ui.anagramTimer.textContent = anagramTimeLeft;
}

function submitAnagram(event) {
    event.preventDefault();

    if (phase !== "anagram") return;

    const guess = ui.anagramInput.value.trim().toLowerCase();
    ui.anagramInput.value = "";

    if (!guess) {
        setFeedback(ui.anagramFeedback, "Enter your answer first.", "error");
        return;
    }

    if (!/^[a-z]+$/.test(guess)) {
        setFeedback(ui.anagramFeedback, "Please use letters only.", "error");
        return;
    }

    const displayedSignature =
        getLetterSignature(anagramLettersChosen.join(""));

    const guessSignature = getLetterSignature(guess);

    // Accept any dictionary word using exactly the displayed letters.
    if (
        guess.length === anagramLettersChosen.length &&
        guessSignature === displayedSignature &&
        dictionaryWords.has(guess)
    ) {
        finishAnagram(true, guess);
        return;
    }

    setFeedback(
        ui.anagramFeedback,
        "Not quite! Try another arrangement of the letters.",
        "error"
    );

    ui.anagramInput.focus();
}

function finishAnagram(won, answer = "") {
    if (phase !== "anagram") return;

    phase = "finished";
    clearInterval(anagramTimer);

    ui.anagramInput.disabled = true;
    ui.anagramSubmit.disabled = true;

    if (won) {
        score += 50;
        updateScore();

        setFeedback(
            ui.anagramFeedback,
            `${answer.toUpperCase()} — CORRECT! +50 BONUS POINTS!`,
            "success"
        );

        ui.hostMessage.textContent = "Brilliant! You solved the anagram!";
    } else {
        setFeedback(
            ui.anagramFeedback,
            `Time's up! One possible answer was ${anagramAnswer.toUpperCase()}.`,
            "error"
        );

        ui.hostMessage.textContent = "The bonus round is over. Well played!";
    }

    setTimeout(() => {
        finishGame(
            won
                ? "You solved the bonus anagram. Excellent work!"
                : "The bonus round is complete. Keep practising!"
        );
    }, 1800);
}

function finishGame(message) {
    phase = "finished";

    clearInterval(mainTimer);
    clearInterval(anagramTimer);

    ui.finalScore.textContent = score;
    ui.finalMessage.textContent = message;
    ui.finalPanel.classList.remove("hidden");

    ui.hostMessage.textContent =
        "That's the end of the game. Great effort!";
}

function restartGame() {
    clearInterval(mainTimer);
    clearInterval(anagramTimer);

    letters = [];
    acceptedWords = new Set();

    score = 0;
    mainRoundPoints = 0;
    mainTimeLeft = GAME_DURATION;
    anagramTimeLeft = ANAGRAM_DURATION;

    vowelTotal = 0;
    consonantTotal = 0;

    phase = "selection";
    anagramAnswer = "";
    anagramLettersChosen = [];

    updateScore();

    ui.selectionPanel.classList.remove("hidden");
    ui.resultsPanel.classList.add("hidden");
    ui.anagramPanel.classList.add("hidden");
    ui.finalPanel.classList.add("hidden");

    ui.answerInput.value = "";
    ui.answerInput.disabled = true;
    ui.submitButton.disabled = true;

    ui.anagramInput.value = "";
    ui.anagramInput.disabled = false;
    ui.anagramSubmit.disabled = false;

    ui.timerDisplay.textContent = GAME_DURATION;
    ui.timerFill.style.width = "100%";
    ui.timerFill.classList.remove("low-time");

    ui.topSand.style.height = "100%";
    ui.bottomSand.style.height = "0%";
    ui.hourglass.classList.remove("running");

    ui.vowelCount.textContent = "0";
    ui.consonantCount.textContent = "0";

    ui.answerFeedback.textContent =
        "Your accepted words will appear below.";
    ui.answerFeedback.className = "feedback";

    ui.wordCount.textContent = "0 WORDS";
    ui.acceptedWordList.innerHTML =
        '<span class="empty-words">Your words will appear here.</span>';

    ui.hostMessage.textContent = "Welcome back! Choose your nine letters.";

    renderLetterBoard();
    updateSelectionButtons();
}

async function initialiseGame() {
    try {
        ui.hostMessage.textContent = "Loading the English dictionary...";

        await window.GameDictionary.load();
        dictionaryWords = window.GameDictionary.getWords();

        if (!dictionaryWords || dictionaryWords.size === 0) {
            throw new Error("The dictionary did not contain any words.");
        }

        ui.hostMessage.textContent =
            "Dictionary ready! Choose your nine letters.";

        updateSelectionButtons();

    } catch (error) {
        console.error(error);

        ui.hostMessage.textContent =
            "The dictionary could not load. Please open the game using Live Server.";

        ui.vowelButton.disabled = true;
        ui.consonantButton.disabled = true;
    }
}

ui.vowelButton.addEventListener("click", () => revealLetter("vowel"));
ui.consonantButton.addEventListener("click", () => revealLetter("consonant"));

ui.answerForm.addEventListener("submit", submitMainWord);
ui.anagramForm.addEventListener("submit", submitAnagram);
ui.restartButton.addEventListener("click", restartGame);

initialiseGame();
