
/* Main JavaScript for Random Leader Squadron Generator 

Quite hacky but its a simple low risk project. Enough that it works.
*/


document.addEventListener("DOMContentLoaded",init);

let selectedGame = "";
let gameData = {};
let selectedExpansions = [];
let selectedYear = 0;
let selectedLength = "s";
let selectedForces = [];
let selectedAircraft = [];
let aircraftPool = [];
let genericPilotPool = [];
let pilotPool = [];
let acesPool = [];
let acesPilotPool = [];
let acesPilotsPool = [];
let ranks = {};
let rulesSOs = 0;
let squadronSize = 0;
let randomSquadronName = "Random Squadron";
let selectAll = true;

const acesByLength = {s: 1, m: 2, l: 3};

/** Returns the short rank key used by the game data. */
function getLengthKey() {
    return selectedLength.charAt(0);
}

/** Counts the individual pilot entries in an aircraft pool. */
function countAircraftPilots(pool) {
    return pool.reduce((total, aircraft) => total + aircraft.pilots.length, 0);
}

/** Counts the total number of pilots in a rank map. */
function countRanks(rankData) {
    return Object.values(rankData).reduce((total, count) => total + count, 0);
}

/** Reads the names of checked boxes in a fieldset. */
function getCheckedNames(selector) {
    return Array.from(document.querySelectorAll(`${selector} input[type="checkbox"]:checked`))
        .map(box => box.name);
}

/** Adds aircraft to a pool, merging pilots for matching aircraft variants. */
function mergeAircraftIntoPool(pool, aircraft) {
    const existing = pool.find(candidate =>
        candidate.name === aircraft.name &&
        candidate.force === aircraft.force &&
        candidate.year_start === aircraft.year_start
    );
    if (existing) {
        existing.pilots.push(...aircraft.pilots);
    } else {
        pool.push(aircraft);
    }
}

/** Removes pool entries that fail a campaign or force restriction. */
function filterAircraftPool(pool, predicate) {
    return pool.filter(predicate);
}

/** Builds a checkbox and label for a selection fieldset. */
function createCheckboxOption(fieldset, name, labelText) {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.name = name;
    box.checked = selectAll;

    const label = document.createElement("label");
    label.htmlFor = name;
    label.appendChild(box);
    label.appendChild(document.createTextNode(` ${labelText}`));
    fieldset.appendChild(label);
}

/** Removes and returns a random entry from a pool. */
function takeRandomEntry(pool) {
    if (pool.length === 0) return null;
    const index = Math.floor(Math.random() * pool.length);
    return pool.splice(index, 1)[0];
}

// ****************************
/** Connects UI controls to their event handlers. */
function init() {
    document.querySelector('button#selected_game').addEventListener('click',gameSelected);
    document.querySelector('button#selected_expansions').addEventListener('click',expansionSelected);
    document.querySelector('button#selected_year').addEventListener('click',yearSelected);
    document.querySelector('button#selected_length').addEventListener('click',lengthSelected);
    document.querySelector('button#selected_forces').addEventListener('click',forcesSelected);
    document.querySelector('button#selected_aircraft').addEventListener('click',aircraftSelected);
    document.querySelector('button#restart').addEventListener('click',restart);
    document.querySelector('button#restart_results').addEventListener('click',restart);
    document.querySelector('button#toggle_select_forces').addEventListener('click',toggleSelect);
    document.querySelector('button#toggle_select_aircraft').addEventListener('click',toggleSelect);
    document.querySelector('button#toggle_select_expansions').addEventListener('click',toggleSelect);
}

// ****************************
/** Loads the selected game and opens expansion selection. */
async function gameSelected() {
    const gameSelect = document.getElementById("game_select");
    const gameButton = document.getElementById("selected_game");
    const game = gameSelect.value;
    selectAll = true;
    gameSelect.disabled = true;
    gameButton.disabled = true;

    try {
        const response = await fetch('data/' + game + '.json');
        if (!response.ok) {
            throw new Error('Failed to load ' + game + '.json: ' + response.status);
        }
        const data = await response.json();

        selectedGame = game;
        gameData = data;

        //populate expansion options
        const fieldset = document.querySelector('fieldset#expansion_options');
        fieldset.innerHTML = "";

        data.sets.forEach(set => {
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.name = set.name;
            box.checked = selectAll;
            const label = document.createElement('label');
            label.htmlFor = set.name;
            
            label.appendChild(box);
            label.appendChild(document.createTextNode(" "+set.name));
            fieldset.appendChild(label);
        });

        document.getElementById("mustang_note").style.display = selectedGame === "mustang_leader" ? "block" : "none";
        document.getElementById("game").style.display = "none";
        document.getElementById("info").style.display = "none";
        document.getElementById("expansions").style.display = "block";
    } catch (error) {
        console.error("Error loading data:", error);
    } finally {
        gameSelect.disabled = false;
        gameButton.disabled = false;
    }
}

// ****************************
/** Builds pools from selected expansions and opens year selection. */
function expansionSelected() {
    selectedExpansions = getCheckedNames("fieldset#expansion_options");
    genericPilotPool = [];
    selectedExpansions.forEach(expansion => {
        const set = gameData.sets.find(s => s.name === expansion);
        if (set) {
            if (Array.isArray(set.generic_pilots)) {
                genericPilotPool.push(...set.generic_pilots);
            }
            set.aircraft.forEach(aircraft => {
                mergeAircraftIntoPool(aircraftPool, aircraft);
            });
            if (Array.isArray(set.aces)) {
                set.aces.forEach(aircraft => {
                    mergeAircraftIntoPool(acesPool, aircraft);
                });
            }
            if (Array.isArray(set.aces_pilots)) {
                acesPilotsPool.push(...set.aces_pilots);
            }
        }
    });

    squadronSize = countRanks(gameData.squadron_ranks.s);
    const currentPoolSize = countAircraftPilots(aircraftPool);
    document.getElementById("year_pool").textContent = currentPoolSize;
    if (currentPoolSize < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("expansions").style.display = "none";
        return;
    }
    generateRandomSquadronName();
    document.getElementById("expansions").style.display = "none";
    document.getElementById("year").style.display = "block";
    const earliest = Math.min(...aircraftPool.map(aircraft => aircraft.year_start));
    const latest = Math.max(...aircraftPool.map(aircraft => aircraft.year_end));
    document.getElementById("year_input").value = earliest;
    document.getElementById("year_min").textContent = earliest;
    document.getElementById("year_max").textContent = latest;

}

// ****************************
/** Filters aircraft by campaign year and opens length selection. */
function yearSelected() {
    const yearSelect = document.getElementById("year_input");
    selectedYear = parseInt(yearSelect.value, 10);
    const isAvailable = aircraft =>
        aircraft.year_start <= selectedYear && aircraft.year_end >= selectedYear;
    aircraftPool = filterAircraftPool(aircraftPool, isAvailable);
    acesPool = filterAircraftPool(acesPool, isAvailable);

    const currentPoolSize = countAircraftPilots(aircraftPool);
    if (currentPoolSize < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("year").style.display = "none";
        return;
    }

    document.getElementById("length_pool").textContent = countAircraftPilots(aircraftPool);
    document.getElementById("year").style.display = "none";
    document.getElementById("length").style.display = "block";
}

// ****************************
/** Applies campaign length and prepares force selection. */
function lengthSelected() {
    const lengthSelect = document.getElementById("length_select");
    selectedLength = lengthSelect.value;
    selectAll = true;
    const lengthKey = getLengthKey();

    // Some titles (Zero Leader) vary squadron setup by year.
    const yearlyRanks = gameData.squadron_ranks_years?.[selectedYear];
    ranks = yearlyRanks?.[lengthKey] ?? gameData.squadron_ranks[lengthKey];
    squadronSize = countRanks(ranks);

    const forcesList = [...new Set(aircraftPool.map(aircraft => aircraft.force))];
    rulesSOs = gameData.random_squadron_so[lengthKey];

    const fieldset = document.querySelector('fieldset#force_options');
    fieldset.innerHTML = "";
    forcesList.forEach(force => {
        const forceAircraft = aircraftPool.filter(aircraft => aircraft.force === force);
        createCheckboxOption(
            fieldset,
            force,
            `${force} (${countAircraftPilots(forceAircraft)} aircraft)`
        );
    });
    const currentPoolSize = countAircraftPilots(aircraftPool);
    if (currentPoolSize < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("length").style.display = "none";
        return;
    }

    document.getElementById("forces_pool").textContent = currentPoolSize;
    
    document.getElementById("length").style.display = "none";
    document.getElementById("forces").style.display = "block";
}

// ****************************
/** Filters aircraft by selected forces and opens aircraft selection. */
function forcesSelected() {
    selectAll = true;
    selectedForces = getCheckedNames("fieldset#force_options");
    aircraftPool = filterAircraftPool(
        aircraftPool,
        aircraft => selectedForces.includes(aircraft.force)
    );
    acesPool = filterAircraftPool(
        acesPool,
        aircraft => selectedForces.includes(aircraft.force)
    );

    const fieldset = document.querySelector('fieldset#aircraft_options');
    fieldset.innerHTML = "";
    aircraftPool.forEach(aircraft => {
        const name = `${aircraft.name}$${aircraft.force}`;
        createCheckboxOption(
            fieldset,
            name,
            `${aircraft.name} (${aircraft.force}, ${aircraft.pilots.length} aircraft)`
        );
    });

    const currentPoolSize = countAircraftPilots(aircraftPool);
    if (currentPoolSize < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("forces").style.display = "none";
        return;
    }

    document.getElementById("aircraft_pool").textContent = currentPoolSize;
    document.getElementById("forces").style.display = "none";
    document.getElementById("aircraft").style.display = "block";
}

// ****************************
/** Builds pilot pools and generates the squadron results. */
function aircraftSelected() {
    selectedAircraft = getCheckedNames("fieldset#aircraft_options");

    pilotPool = [];
    acesPilotPool = [];
    selectedAircraft.forEach(boxName => {
        const [name, force] = boxName.split("$");
        let aircraft = aircraftPool.find(candidate =>
            candidate.name === name && candidate.force === force
        );
        if (aircraft) {
            aircraft.pilots.forEach(pilot => {
                const pilotEntry = {
                    pilot,
                    aircraft: aircraft.name,
                    force: aircraft.force,
                    so: aircraft.so[getLengthKey()],
                    generic: aircraft.generic === true
                };
                if (typeof pilotEntry.pilot === "object") {
                    pilotEntry.so = pilotEntry.pilot.so[getLengthKey()];
                    pilotEntry.pilot = pilotEntry.pilot.name;
                }
                pilotPool.push(pilotEntry);
            });
        }
        aircraft = acesPool.find(candidate =>
            candidate.name === name && candidate.force === force
        );
        if (aircraft) {
            aircraft.pilots.forEach(pilot => {
                const pilotEntry = {
                    pilot,
                    aircraft: aircraft.name,
                    force: aircraft.force,
                    so: aircraft.so[getLengthKey()],
                    generic: aircraft.generic === true
                };
                if (typeof pilotEntry.pilot === "object") {
                    pilotEntry.so = pilotEntry.pilot.so[getLengthKey()];
                    pilotEntry.pilot = pilotEntry.pilot.name;
                }
                acesPilotPool.push(pilotEntry);
            });
        }
    });

    if (pilotPool.length < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("aircraft").style.display = "none";
        return;
    }

    // Reserve ace slots before drawing regular pilots from the shared pool.
    const aceCount = acesByLength[getLengthKey()];
    const selectedAces = [];
    if (acesPilotPool.length >= aceCount) {
        for (let i = 0; i < aceCount; i++) {
            selectedAces.push(createAceResult(takeRandomEntry(acesPilotPool)));
        }
    } else {
        for (let i = 0; i < aceCount; i++) {
            const ace = selectRandomAcePilot();
            if (!ace) break;
            selectedAces.push(ace);
        }
    }
    const resultRanks = {...ranks, Average: ranks.Average - selectedAces.length};

    //add a table row in results_table for each entry in data.squadron_ranks
    const resultsTableBody = document.querySelector('table#results_table tbody');
    resultsTableBody.innerHTML = ""; //clear existing rows
    for (const rankKey in resultRanks) {
        for (let i = 0; i < resultRanks[rankKey]; i++) {
            const pilotEntry = takeRandomEntry(pilotPool);
            const rerollActions = [{label: "🎲", tooltip: "Reroll", pool: pilotPool, reroll: regenerateRow}];
            const row = createResultRow(rankKey, createPilotResult(pilotEntry), rerollActions);

            resultsTableBody.appendChild(row);
        }
    }
    //add aces
    selectedAces.forEach(result => {
        const row = createResultRow("Ace", result, getAceRerollActions(result.type));
        resultsTableBody.appendChild(row);
    });


    generateTotalSO();

    document.getElementById("squadron_name").textContent = randomSquadronName;
    document.getElementById("aircraft").style.display = "none";
    document.getElementById("results").style.display = "block";
    
}

// ****************************
/** Creates a regular pilot result and keeps any ace reroll option. */
function createPilotResult(pilotEntry, aceReroll = null) {
    return {type: "pilot", pilotEntry, genericPilot: null, aceReroll};
}

/** Creates a result for an ace aircraft. */
function createAceResult(pilotEntry) {
    return {type: "aircraftAce", pilotEntry, genericPilot: null};
}

/** Creates a result for a special ace and its reserved aircraft slot. */
function createSpecialAceResult(pilotEntry) {
    return {type: "specialAce", pilotEntry, genericPilot: null};
}

/** Gets the ace reroll details for an ace or an ace-derived pilot result. */
function getAceRerollContext(result) {
    if (result.type === "pilot") return result.aceReroll;
    return {
        type: result.type,
        excluded: {pilot: result.pilotEntry.pilot, aircraft: result.pilotEntry.aircraft}
    };
}

/** Selects the available pool for the chosen ace type. */
function getAcePool(type) {
    return type === "specialAce" ? acesPilotsPool : acesPilotPool;
}

/** Builds ace and average-pilot reroll actions. */
function getAceRerollActions(type, averageReroll = regenerateAverageRow) {
    return [
        {label: "♠️", tooltip: "Reroll an Ace", pool: getAcePool(type), reroll: regenerateAceRow},
        {label: "🧢", tooltip: "Reroll an Average pilot", pool: pilotPool, reroll: averageReroll}
    ];
}

/** Replaces a row's reroll controls with the supplied actions. */
function setRerollActions(row, actions) {
    const actionCell = row.cells[5];
    actionCell.innerHTML = "";
    actions.forEach(action => {
        const button = document.createElement('span');
        button.textContent = action.label;
        button.classList.add("reroll_button");
        button.title = action.tooltip;
        button.setAttribute("aria-label", action.tooltip);
        button.addEventListener('click', () => {
            if (action.pool.length === 0) {
                alert("No more pilots available to select from!");
                return;
            }
            action.reroll(row);
        });
        actionCell.appendChild(button);
    });
}

/** Builds a results row with its pilot, aircraft, and reroll controls. */
function createResultRow(rank, result, rerollActions) {
    const row = document.createElement('tr');

    const cells = [
        {text: rank, className: rank.toLowerCase() + "_cell"},
        {text: "", className: "pilot_name_cell"},
        {text: "", className: "aircraft_cell"},
        {text: "", className: "force_cell"},
        {text: "", className: "so_cell"}
    ];
    cells.forEach(cell => {
        const tableCell = document.createElement('td');
        tableCell.textContent = cell.text;
        tableCell.className = cell.className;
        row.appendChild(tableCell);
    });

    const actionCell = document.createElement('td');
    actionCell.className = "action_cell";
    row.appendChild(actionCell);

    setRowResult(row, result);
    setRerollActions(row, rerollActions);
    return row;
}

/** Displays a result and stores its state on the table row. */
function setRowResult(row, result) {
    const displayEntry = getPilotDisplay(result);
    result.genericPilot = displayEntry.genericPilot;
    row.result = result;
    row.cells[1].textContent = displayEntry.pilot;
    row.cells[2].textContent = displayEntry.aircraft;
    row.cells[3].textContent = result.pilotEntry.force;
    row.cells[4].textContent = result.pilotEntry.so;
}

// ****************************
/** Replaces a regular pilot using the available pilot pool. */
function regenerateRow(row, aceReroll = row.result.type === "pilot" ? row.result.aceReroll : null) {
    const pilotEntry = takeRandomEntry(pilotPool);
    if (!pilotEntry) {
        alert("No more pilots available to select from!");
        return;
    }
    returnRowEntry(row.result);
    setRowResult(row, createPilotResult(pilotEntry, aceReroll));

    generateTotalSO();
}
// ****************************
/** Selects an eligible ace and reserves one available aircraft slot for them. */
function selectRandomAcePilot(excludedEntry) {
    if (pilotPool.length === 0 || acesPilotsPool.length === 0) return null;

    const combinations = [];
    acesPilotsPool.forEach((ace, aceIndex) => {
        if (excludedEntry && ace.name === excludedEntry.pilot) return;
        if (!Array.isArray(ace.aircraft)) return;

        pilotPool.forEach(aircraftSlot => {
            if (excludedEntry && aircraftSlot.aircraft === excludedEntry.aircraft) return;
            if (!ace.aircraft.includes(aircraftSlot.aircraft)) return;
            combinations.push({ace, aceIndex, aircraftSlot});
        });
    });

    if (combinations.length === 0) return null;

    const combinationIndex = Math.floor(Math.random() * combinations.length);
    const combination = combinations[combinationIndex];
    acesPilotsPool.splice(combination.aceIndex, 1);
    pilotPool.splice(pilotPool.indexOf(combination.aircraftSlot), 1);

    return createSpecialAceResult({
        pilot: combination.ace.name,
        aircraft: combination.aircraftSlot.aircraft,
        aircraftId: combination.aircraftSlot.pilot,
        aircraftSlot: combination.aircraftSlot,
        force: combination.aircraftSlot.force,
        so: combination.ace.so[getLengthKey()],
        generic: false,
        aceEntry: combination.ace
    });
}

// ****************************
/** Replaces an ace using the available ace pool. */
function regenerateAceRow(row) {
    const aceReroll = getAceRerollContext(row.result);
    if (!aceReroll) {
        alert("This result cannot be rerolled as an ace.");
        return;
    }
    let result;
    if (aceReroll.type === "specialAce") {
        result = selectRandomAcePilot(aceReroll.excluded);
        if (!result) {
            alert("No other valid ace aircraft combinations available!");
            return;
        }
    } else {
        if (acesPilotPool.length === 0) {
            alert("No more pilots available to select from!");
            return;
        }
        const excludedName = aceReroll.excluded.pilot;
        const candidates = acesPilotPool
            .map((ace, poolIndex) => ({ace, poolIndex}))
            .filter(({ace}) => ace.pilot !== excludedName);
        const candidate = candidates.length > 0
            ? candidates[Math.floor(Math.random() * candidates.length)]
            : acesPilotPool.map((ace, poolIndex) => ({ace, poolIndex}))[Math.floor(Math.random() * acesPilotPool.length)];
        if (!candidate) {
            alert("No more pilots available to select from!");
            return;
        }
        result = createAceResult(candidate.ace);
        acesPilotPool.splice(candidate.poolIndex, 1);
    }

    returnRowEntry(row.result);
    row.cells[0].textContent = "Ace";
    row.cells[0].className = "ace_cell";
    setRowResult(row, result);
    setAceActions(row);

    generateTotalSO();
}

// ****************************
/** Replaces an ace with a regular pilot. */
function regenerateAverageRow(row) {
    const aceReroll = getAceRerollContext(row.result);
    if (!aceReroll) throw new Error("Cannot replace a result with an average pilot without ace context.");
    row.cells[0].textContent = "Average";
    row.cells[0].className = "average_cell";

    regenerateRow(row, aceReroll);
    setAverageActions(row);
}

// ****************************
/** Builds the actions for a row that is currently an Ace. */
function setAceActions(row) {
    const aceReroll = getAceRerollContext(row.result);
    if (!aceReroll) throw new Error("Cannot build ace actions for a regular pilot.");
    setRerollActions(row, getAceRerollActions(aceReroll.type));
}

// ****************************
/** Builds the actions for a row that is currently Average. */
function setAverageActions(row) {
    if (row.result.type !== "pilot") throw new Error("Average actions require a regular pilot result.");
    if (row.result.aceReroll) {
        setRerollActions(row, getAceRerollActions(row.result.aceReroll.type, regenerateRow));
    } else {
        setRerollActions(row, [
            {label: "🎲", tooltip: "Reroll", pool: pilotPool, reroll: regenerateRow}
        ]);
    }
}

// ****************************
/** Formats pilot and aircraft labels, assigning generic names when needed. */
function getPilotDisplay(result) {
    const pilotEntry = result.pilotEntry;
    if (result.type === "specialAce") {
        return {
            pilot: pilotEntry.pilot,
            aircraft: pilotEntry.aircraft + " (" + pilotEntry.aircraftId + ")",
            genericPilot: null
        };
    }
    if (!pilotEntry.generic || genericPilotPool.length === 0) {
        return {pilot: pilotEntry.pilot, aircraft: pilotEntry.aircraft, genericPilot: null};
    }
    // Mustang Leader generic pilots use random names from the remaining pool.
    const genericPilot = takeRandomEntry(genericPilotPool);
    return {pilot: genericPilot, aircraft: pilotEntry.aircraft + " (" + pilotEntry.pilot + ")", genericPilot: genericPilot};
}

// ****************************
/** Returns a row's pilot and generic name to their pools. */
function returnRowEntry(result) {
    switch (result.type) {
        case "pilot":
            pilotPool.push(result.pilotEntry);
            break;
        case "aircraftAce":
            acesPilotPool.push(result.pilotEntry);
            break;
        case "specialAce":
            acesPilotsPool.push(result.pilotEntry.aceEntry);
            pilotPool.push(result.pilotEntry.aircraftSlot);
            break;
        default:
            throw new Error("Unknown result type: " + result.type);
    }
    if (result.genericPilot) {
        genericPilotPool.push(result.genericPilot);
    }
}

// ****************************
/** Recalculates total squadron special-operation points. */
function generateTotalSO() {
    const resultsTableBody = document.querySelector('table#results_table tbody');
    const totalSO = Array.from(resultsTableBody.rows)
        .reduce((total, row) => total + parseInt(row.cells[4].textContent, 10), 0);
    document.getElementById("rules_sos").textContent = rulesSOs;
    document.getElementById("pilot_sos").textContent = totalSO;
    const overall = rulesSOs + totalSO;
    const final = document.getElementById("total_sos");
    if (overall >= 0) {
        final.textContent = "Gain " + overall + " SOs";
    } else {
        final.textContent = "Pay " + Math.abs(overall) + " SOs";
    }
}

// ****************************
/** Resets generator state and returns to game selection. */
function restart() {
    selectedGame = "";
    gameData = {};
    selectedExpansions = [];
    selectedYear = 0;
    selectedLength = "s";
    selectedForces = [];
    selectedAircraft = [];
    aircraftPool = [];
    genericPilotPool = [];
    pilotPool = [];
    acesPool = [];
    acesPilotsPool = [];
    acesPilotPool = [];
    ranks = {};
    rulesSOs = 0;
    squadronSize = 0;
    randomSquadronName = "Random Squadron";
    selectAll = true;

    document.getElementById("results").style.display = "none";
    document.getElementById("length").style.display = "none";
    document.getElementById("year").style.display = "none";
    document.getElementById("forces").style.display = "none";
    document.getElementById("aircraft").style.display = "none";
    document.getElementById("expansions").style.display = "none";
    document.getElementById("error").style.display = "none";
    document.getElementById("game").style.display = "block";
    document.getElementById("info").style.display = "block";
    document.getElementById("mustang_note").style.display = "none";

    //clear all fieldsets
    document.querySelector('fieldset#expansion_options').innerHTML = "";
    document.querySelector('fieldset#force_options').innerHTML = "";
    document.querySelector('fieldset#aircraft_options').innerHTML = "";

    //clear results table
    document.querySelector('table#results_table tbody').innerHTML = "";
}

// ****************************
/** Loads a random adjective and animal to name the squadron. */
async function generateRandomSquadronName() {
    const loadRandomWord = async filename => {
        try {
            const response = await fetch(`data/${filename}.json`);
            if (!response.ok) throw new Error(`Failed to load ${filename}.json: ${response.status}`);
            const words = await response.json();
            if (!Array.isArray(words) || words.length === 0) return "";
            const word = words[Math.floor(Math.random() * words.length)];
            return word.charAt(0).toUpperCase() + word.slice(1);
        } catch (error) {
            console.error(`Error loading ${filename}:`, error);
            return "";
        }
    };

    const [adjective, animal] = await Promise.all([
        loadRandomWord("adjectives"),
        loadRandomWord("animals")
    ]);
    randomSquadronName = `The ${adjective} ${animal}`;
}

// ****************************
/** Toggles all checkbox selections. */
function toggleSelect() {
    selectAll = !selectAll;
    document.querySelectorAll('input[type=checkbox]').forEach(el => el.checked = selectAll);

}
