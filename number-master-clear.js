/*==================================================
 SEZIONE 1: STATO DEL GIOCO E INIZIALIZZAZIONE
===================================================*/
/* Le figure delle carte stanno in carte\1.png ... carte\61.png (libreria
   `assets\00-fantasy-pixel-hd`). Ogni carta ha la sua, sempre la stessa,
   ricavata dal suo id. */
const FIGURE = 61;
const MAZZO_BASE = Array.from({ length: FIGURE }, (_, i) => i + 1);
const figuraDi = id => ((id - 1) % FIGURE + FIGURE) % FIGURE + 1;

let gameState = {
    points: null,
    cards: [],
    currentTotal: 0,
    targetNumber: 0,
    hand: [],
    deck: [],
    availableCardIds: MAZZO_BASE.slice(),
    movesPlayed: 0,
    isCollectionVisible: false,
    pullCounts: {} // Quante volte ogni ID è stato estratto
};

function isCapacitorNative() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}

document.addEventListener('DOMContentLoaded', () => {
    if (isCapacitorNative()) document.body.classList.add('capacitor');
    loadGameState();
    updateUI();
    setupEventListeners();
});

/*==================================================
 SEZIONE 1b: TOAST
===================================================*/
let toastTimer = null;

function showToast(message, duration = 2400) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), duration);
}

/*==================================================
 SEZIONE 2: GESTIONE DEL SALVATAGGIO
===================================================*/
function loadGameState() {
    const savedState = localStorage.getItem('numberMasterClearState');

    if (savedState) {
        try {
            const loadedState = JSON.parse(savedState);
            const points = loadedState.points ?? 80;

            // Il mazzo resta quello che c'è già in memoria
            const existingIds = gameState.availableCardIds || [];

            gameState = {
                points: points,
                cards: loadedState.cards || [],
                currentTotal: loadedState.currentTotal || 0,
                targetNumber: loadedState.targetNumber || 0,
                hand: loadedState.hand || [],
                deck: loadedState.deck || [],
                availableCardIds: existingIds,
                movesPlayed: loadedState.movesPlayed || 0,
                isCollectionVisible: loadedState.isCollectionVisible || false,
                pullCounts: loadedState.pullCounts || {}
            };
        } catch (error) {
            console.error("Error loading saved state:", error);
            initializeNewGameState();
        }
    } else {
        initializeNewGameState();
    }
}

function saveGameState() {
    const stateToSave = {
        points: gameState.points,
        cards: gameState.cards,
        currentTotal: gameState.currentTotal,
        targetNumber: gameState.targetNumber,
        hand: gameState.hand,
        deck: gameState.deck,
        availableCardIds: gameState.availableCardIds,
        movesPlayed: gameState.movesPlayed,
        isCollectionVisible: gameState.isCollectionVisible,
        pullCounts: gameState.pullCounts
    };

    localStorage.setItem('numberMasterClearState', JSON.stringify(stateToSave));
}

function initializeNewGameState() {
    // Il mazzo resta quello che c'è già in memoria
    const existingIds = gameState.availableCardIds || [];

    gameState = {
        points: 80,
        cards: [],
        currentTotal: 0,
        targetNumber: 0,
        hand: [],
        deck: [],
        availableCardIds: existingIds,
        movesPlayed: 0,
        isCollectionVisible: false,
        pullCounts: {}
    };

    saveGameState();
}

function resetGameState() {
    const confirmReset = confirm('⚠️ Warning: This will reset your game!\n\n' +
                                '- All your cards will be lost\n' +
                                '- Points will be reset to 80\n' +
                                '- All progress will be erased\n\n' +
                                'Are you sure you want to continue?');

    if (confirmReset) {
        localStorage.removeItem('numberMasterClearState');
        initializeNewGameState();
        updateUI();
        switchMode('gacha');
        showToast('Game has been reset');
    }
}

/*==================================================
 SEZIONE 3: GESTIONE DELLA UI
===================================================*/
function updateUI() {
    document.getElementById('pointsBalance').textContent = gameState.points;
    updateCardCollection();
    updateGameModeUI();
}

function updateCardCollection() {
    const collection = document.getElementById('cardCollection');
    collection.innerHTML = '';

    // Ordina le carte per livello decrescente
    const sortedCards = [...gameState.cards].sort((a, b) => b.level - a.level);

    sortedCards.forEach(card => {
        const cardElement = createCardElement(card);
        collection.appendChild(cardElement);
    });
    updateCardVisibility();
}

// Gestisce TUTTA la visibilità della collezione in un unico punto
function updateCardVisibility() {
    const collection = document.getElementById('cardCollection');
    const showButton = document.getElementById('showCardsButton');
    const bottomHideButton = document.getElementById('bottomHideCardsButton');
    const hasCards = gameState.cards.length > 0;

    if (!hasCards) {
        collection.classList.add('hidden');
        showButton.classList.add('hidden');
        bottomHideButton.style.display = 'none';
        return;
    }

    if (gameState.isCollectionVisible) {
        collection.classList.remove('hidden');
        bottomHideButton.style.display = 'block';
        showButton.textContent = 'Hide Cards';
    } else {
        collection.classList.add('hidden');
        bottomHideButton.style.display = 'none';
        showButton.textContent = 'Show Cards';
    }

    showButton.classList.remove('hidden');
}

function updateGameModeUI() {
    document.getElementById('targetNumber').textContent = gameState.targetNumber;
    document.getElementById('currentTotal').textContent = gameState.currentTotal;

    // Formato: (mazzo + mano)/totale carte
    const cardsInPlay = gameState.deck.length + gameState.hand.length;
    const totalCards = gameState.cards.length;

    document.getElementById('deckCount').textContent = `${cardsInPlay}/${totalCards}`;

    updateHandCards();
}

function toggleCardCollection() {
    gameState.isCollectionVisible = !gameState.isCollectionVisible;
    updateCardVisibility();
    saveGameState();
}

/*==================================================
 SEZIONE 4: GESTIONE DELLE CARTE
===================================================*/
function createCardElement(card) {
    const div = document.createElement('div');
    div.className = 'card';
    // la figura della carta e la sua tinta: due carte diverse non si
    // somigliano nemmeno da lontano
    div.style.setProperty('--figura', `url("carte/${figuraDi(card.id)}.png")`);
    div.style.setProperty('--tinta', (card.id * 47) % 360);
    div.innerHTML = `
        <div class="card-level">${card.level}</div>
        <div class="card-id">#${card.id}</div>
    `;

    return div;
}

function updateHandCards() {
    const handContainer = document.getElementById('handCards');
    handContainer.innerHTML = '';

    gameState.hand.forEach(card => {
        const cardElement = createCardElement(card);

        cardElement.addEventListener('click', () => handleCardPlay(card));
        cardElement.addEventListener('touchend', (e) => {
            e.preventDefault();
            handleCardPlay(card);
        });

        handContainer.appendChild(cardElement);
    });
}

/*==================================================
 SEZIONE 5: LOGICA DEL GACHA
===================================================*/
async function pullCard() {
    if (gameState.points < 10) {
        alert('Not enough points!');
        return;
    }

    gameState.points -= 10;

    const newCard = generateCard();

    if (!gameState.pullCounts[newCard.id]) {
        gameState.pullCounts[newCard.id] = 1;
    } else {
        gameState.pullCounts[newCard.id]++;
    }

    const currentPullCount = gameState.pullCounts[newCard.id];

    await addCardToCollection(newCard, currentPullCount);

    saveGameState();
    updateUI();

    return newCard;
}

async function autoPullCards() {
    const pullCount = Math.floor(gameState.points / 10);

    for (let i = 0; i < pullCount; i++) {
        await pullCard();
    }
}

function generateCard() {
    const randomIndex = Math.floor(Math.random() * gameState.availableCardIds.length);
    const id = gameState.availableCardIds[randomIndex];

    return {
        id: id,
        level: determineCardLevel()
    };
}

function determineCardLevel() {
    const rand = Math.random() * 100;
    if (rand < 5) return 1;  // 5% chance
    if (rand < 30) return 2; // 25% chance
    if (rand < 70) return 3; // 40% chance
    if (rand < 95) return 4; // 25% chance
    return 5;                // 5% chance
}

async function addCardToCollection(newCard, pullCount) {
    const existingCard = gameState.cards.find(card => card.id === newCard.id);

    let finalLevel;
    if (existingCard) {
        const levelIncrease = Math.min(determineCardLevel(), 5);
        existingCard.level = Math.min(existingCard.level + levelIncrease, 99);
        finalLevel = existingCard.level;
    } else {
        gameState.cards.push(newCard);
        finalLevel = newCard.level;
    }
}

/*==================================================
 SEZIONE 6: LOGICA DEL GIOCO
===================================================*/
function startNewGame() {
    if (gameState.cards.length < 2) {
        alert('You need at least 2 cards to play!');
        return;
    }

    resetGameRound();
    dealInitialHand();
    generateTargetNumber();
    updateUI();
}

function resetGameRound() {
    gameState.currentTotal = 0;
    gameState.hand = [];
    gameState.deck = [...gameState.cards];
    gameState.movesPlayed = 0;
}

function generateTargetNumber() {
    const totalLevels = gameState.cards.reduce((sum, card) => sum + card.level, 0);
    gameState.targetNumber = Math.floor(Math.random() * totalLevels) + 1;
}

function dealInitialHand() {
    for (let i = 0; i < 2; i++) {
        if (gameState.deck.length > 0) {
            drawCard();
        }
    }
}

function drawCard() {
    if (gameState.deck.length === 0) {
        return;
    }

    const randomIndex = Math.floor(Math.random() * gameState.deck.length);
    const card = gameState.deck.splice(randomIndex, 1)[0];
    gameState.hand.push(card);
}

async function checkWinCondition() {
    if (gameState.currentTotal === gameState.targetNumber) {
        const totalCards = gameState.cards.length;
        if (gameState.movesPlayed === totalCards) {
            // Bonus per vittoria perfetta
            const perfectWinBonus = gameState.cards.length;
            gameState.points += perfectWinBonus;
            alert(`Perfect finish! You won using exactly all your cards! Bonus: ${perfectWinBonus} points!`);
        } else {
            const pointsEarned = gameState.deck.length + gameState.hand.length;
            gameState.points += pointsEarned;
            alert(`You won! Earned ${pointsEarned} points!`);
        }

        // Effettua automaticamente le estrazioni possibili
        await autoPullCards();

        startNewGame();
        return true;
    } else {
        // Tutte le carte usate senza raggiungere il target
        if (gameState.movesPlayed === gameState.cards.length) {
            const oldPoints = gameState.points;
            gameState.points = Math.floor(gameState.points / 2);
            const lostPoints = oldPoints - gameState.points;
            alert(`Game Over! You lost ${lostPoints} points!`);
            startNewGame();
            return false;
        }
    }
    return false;
}

/*==================================================
 SEZIONE 7: GESTIONE DEL GIOCO
===================================================*/
let selectedOperation = null;

function handleCardPlay(card) {
    if (selectedOperation) {
        performOperation(selectedOperation, card);
    }
}

function selectOperation(operation) {
    if (selectedOperation === operation) {
        deselectOperation();
        return;
    }

    deselectOperation();

    selectedOperation = operation;
    const button = document.querySelector(`#${operation}Button`);
    button.classList.add('selected');
}

function deselectOperation() {
    if (selectedOperation) {
        const button = document.querySelector(`#${selectedOperation}Button`);
        button.classList.remove('selected');
        selectedOperation = null;
    }
}

function switchMode(mode) {
    document.querySelectorAll('.mode').forEach(el => {
        el.classList.remove('active');
    });

    if (mode === 'gacha') {
        document.getElementById('gachaMode').classList.add('active');
        document.getElementById('gachaModeSwitch').classList.add('active');
        document.getElementById('gameModeSwitch').classList.remove('active');
        updateUI();
    } else if (mode === 'game') {
        document.getElementById('gameMode').classList.add('active');
        document.getElementById('gachaModeSwitch').classList.remove('active');
        document.getElementById('gameModeSwitch').classList.add('active');
        startNewGame();
    }
}

function performOperation(operation, card) {
    let newTotal;
    let isValid = true;

    switch(operation) {
        case 'add':
            newTotal = gameState.currentTotal + card.level;
            break;
        case 'subtract':
            newTotal = gameState.currentTotal - card.level;
            break;
        case 'multiply':
            newTotal = gameState.currentTotal * card.level;
            break;
        case 'divide':
            if (gameState.currentTotal % card.level !== 0) {
                alert('Division must result in a whole number!');
                isValid = false;
            } else {
                newTotal = gameState.currentTotal / card.level;
            }
            break;
    }

    if (isValid && newTotal >= 0) {
        const cardIndex = gameState.hand.indexOf(card);

        gameState.hand.splice(cardIndex, 1);

        // Pesca una nuova carta nella stessa posizione se disponibile
        if (gameState.deck.length > 0) {
            const randomIndex = Math.floor(Math.random() * gameState.deck.length);
            const newCard = gameState.deck.splice(randomIndex, 1)[0];
            gameState.hand.splice(cardIndex, 0, newCard);
        }

        gameState.currentTotal = newTotal;
        gameState.movesPlayed++;

        deselectOperation();
        updateUI();
        saveGameState();

        if (gameState.deck.length === 0 && gameState.hand.length === 0) {
            checkWinCondition();
        }
    } else if (newTotal < 0) {
        alert('Total cannot be negative!');
    }
}

/*==================================================
 SEZIONE 8: GESTIONE EVENTI
===================================================*/
function setupEventListeners() {
    // Pull card
    const pullButton = document.getElementById('pullButton');
    pullButton.addEventListener('click', pullCard);
    pullButton.addEventListener('touchend', (e) => {
        e.preventDefault();
        pullCard();
    });

    // Show/Hide Cards (superiore)
    const showCardsButton = document.getElementById('showCardsButton');
    showCardsButton.addEventListener('click', toggleCardCollection);
    showCardsButton.addEventListener('touchend', (e) => {
        e.preventDefault();
        toggleCardCollection();
    });

    // Hide Cards (inferiore)
    const bottomHideButton = document.getElementById('bottomHideCardsButton');
    bottomHideButton.addEventListener('click', toggleCardCollection);
    bottomHideButton.addEventListener('touchend', (e) => {
        e.preventDefault();
        toggleCardCollection();
    });

    // Check Win
    const checkWinButton = document.getElementById('checkWinButton');
    checkWinButton.addEventListener('click', checkWinCondition);
    checkWinButton.addEventListener('touchend', (e) => {
        e.preventDefault();
        checkWinCondition();
    });

    // Reset
    const resetButton = document.getElementById('resetButton');
    resetButton.addEventListener('click', resetGameState);
    resetButton.addEventListener('touchend', (e) => {
        e.preventDefault();
        resetGameState();
    });

    // Switch modalità (il touch del gacha switch è gestito dal press-and-hold)
    const gachaModeSwitch = document.getElementById('gachaModeSwitch');
    const gameModeSwitch = document.getElementById('gameModeSwitch');

    gachaModeSwitch.addEventListener('click', () => switchMode('gacha'));

    gameModeSwitch.addEventListener('click', () => switchMode('game'));
    gameModeSwitch.addEventListener('touchend', (e) => {
        e.preventDefault();
        switchMode('game');
    });

    // Operatori
    const operations = {
        'addButton': 'add',
        'subtractButton': 'subtract',
        'multiplyButton': 'multiply',
        'divideButton': 'divide'
    };

    Object.entries(operations).forEach(([buttonId, operation]) => {
        const button = document.getElementById(buttonId);

        button.addEventListener('click', (e) => {
            e.stopPropagation();
            selectOperation(operation);
        });
        button.addEventListener('touchend', (e) => {
            e.preventDefault();
            e.stopPropagation();
            selectOperation(operation);
        });
    });
}
