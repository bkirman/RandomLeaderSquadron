
/* Main JavaScript for Random Leader Squadron Generator 

Quite hacky but its a simple low risk project. Enough that it works.
*/


document.addEventListener("DOMContentLoaded",init);

var selectedGame = "";
var gameData = {};
var selectedExpansions = [];
var selectedYear = 0;
var selectedLength = "s";
var selectedForces = [];
var selectedAircraft = [];
var aircraftPool = [];
var genericPilotPool = [];
var pilotPool = [];
var acesPool = [];
var acesCount = 0;
var acesPilotPool = [];
var acesPilotsPool = [];
var ranks = {};
var rulesSOs = 0
var squadronSize = 0;
var randomName = "Random Squadron";
var selectAll = true;

var acesByLength = {'s':1,'m':2,'l':3};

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
    const checkboxes = document.querySelectorAll('fieldset#expansion_options input[type="checkbox"]');
    selectedExpansions = [];
    checkboxes.forEach(box => {
        if (box.checked) {
            selectedExpansions.push(box.name);
        }
    });
    

    console.log("Selected expansions:", selectedExpansions);
    //for each selected expansion, put the aircraft data into the aircraft pool.
    genericPilotPool = [];
    selectedExpansions.forEach(expansion => {
        console.log("Adding aircraft from expansion:", expansion);
        const set = gameData.sets.find(s => s.name === expansion);
        if (set) {
            if (Array.isArray(set.generic_pilots)) {
                genericPilotPool.push(...set.generic_pilots);
            }
            set.aircraft.forEach(aircraft => {
                //If aircraft with this name is already in the pool, append pilots to the list
                const existingAircraft = aircraftPool.find(a => a.name === aircraft.name && a.force === aircraft.force && a.year_start === aircraft.year_start); //note year_start is because some aircraft have different year variants (e.g. P40 in CL)
                if (existingAircraft) {
                    existingAircraft.pilots = existingAircraft.pilots.concat(aircraft.pilots);
                    return;
                }
                else{
                aircraftPool.push(aircraft);
                }
            });
            if (Object.hasOwn(set,"aces")){ //if this set has ace pilots, add them to the ace pool
                set.aces.forEach(aircraft => {
                    //If aircraft with this name is already in the pool, append pilots to the list
                    const existingAircraft = acesPool.find(a => a.name === aircraft.name && a.force === aircraft.force && a.year_start === aircraft.year_start);
                    if (existingAircraft) {
                        existingAircraft.pilots = existingAircraft.pilots.concat(aircraft.pilots);
                        return;
                    }
                    else{
                    acesPool.push(aircraft);
                    }
                });
            }
            if (Object.hasOwn(set,"aces_pilots")) { //Handle special ace pilots, i.e. from Mustang Leader
                acesPilotsPool.push(...set.aces_pilots);
            }
        }});

    squadronSize = Object.values(gameData.squadron_ranks['s']).reduce((a, b) => a + b, 0);
    var currentPoolSize = aircraftPool.reduce((acc, aircraft) => acc + aircraft.pilots.length, 0);
    document.getElementById("year_pool").textContent = currentPoolSize;
    if (currentPoolSize < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("expansions").style.display = "none";
        return;
    }
    generateRandomSquadronName();
    document.getElementById("expansions").style.display = "none";
    document.getElementById("year").style.display = "block";
    var earliest = Math.min(...aircraftPool.map(aircraft => aircraft.year_start));
    var latest = Math.max(...aircraftPool.map(aircraft => aircraft.year_end));
    document.getElementById("year_input").value = earliest;
    //console.log(Math.max(...aircraftPool.map(aircraft => aircraft.year_end)).toString());
    document.getElementById("year_min").textContent = earliest;
    document.getElementById("year_max").textContent = latest;

}

// ****************************
/** Filters aircraft by campaign year and opens length selection. */
function yearSelected() {
    const yearSelect = document.getElementById("year_input");
    selectedYear = parseInt(yearSelect.value);
    //console.log("Selected year:", selectedYear);
    //filter aircraft pool to only include aircraft available in that year
    for (let i = aircraftPool.length - 1; i >= 0; i--) {
        const aircraft = aircraftPool[i];
        if (aircraft.year_start > selectedYear || aircraft.year_end < selectedYear) {
            console.log("Removing aircraft not available in year", selectedYear + ":", aircraft.name);
            aircraftPool.splice(i, 1);
        }
    }
    for (let i = acesPool.length - 1; i >= 0; i--) {
        const aircraft = acesPool[i];
        if (aircraft.year_start > selectedYear || aircraft.year_end < selectedYear) {
            console.log("Removing Ace aircraft not available in year", selectedYear + ":", aircraft.name);
            acesPool.splice(i, 1);
        }
    }
    //console.log("Filtered aircraft pool:", aircraftPool);
    var currentPoolSize = aircraftPool.reduce((acc, aircraft) => acc + aircraft.pilots.length, 0);
    if (currentPoolSize < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("year").style.display = "none";
        return;
    }

    document.getElementById("length_pool").textContent = aircraftPool.reduce((acc, aircraft) => acc + aircraft.pilots.length, 0);
    document.getElementById("year").style.display = "none";
    document.getElementById("length").style.display = "block";
}

// ****************************
/** Applies campaign length and prepares force selection. */
function lengthSelected() {
    const lengthSelect = document.getElementById("length_select");
    selectedLength = lengthSelect.value;
    selectAll = true;
    //console.log("Selected length:", selectedLength);
    //add ranks for selected length
    //Some titles (Zero Leader) have variable setup based on year.
    if(Object.hasOwn(gameData,"squadron_ranks_years")) {
        if(Object.hasOwn(gameData.squadron_ranks_years,selectedYear.toString()))
        {
            ranks = gameData.squadron_ranks_years[selectedYear.toString()][selectedLength.charAt(0)];
        }
        else {//default
            ranks = gameData.squadron_ranks[selectedLength.charAt(0)];
        }
    }
    else {
        ranks = gameData.squadron_ranks[selectedLength.charAt(0)];
    }
    squadronSize = Object.values(ranks).reduce((a, b) => a + b, 0);

    //get a list of forces from the aircraft pool
    const forcesSet = new Set();
    aircraftPool.forEach(aircraft => {
        forcesSet.add(aircraft.force);
    });
    const forcesList = Array.from(forcesSet);
    //console.log("Available forces in aircraft pool:", forcesList);

    
    //console.log("Ranks for selected length:", ranks);

    rulesSOs = gameData.random_squadron_so[selectedLength.charAt(0)];
    //populate force options
    const fieldset = document.querySelector('fieldset#force_options');
    fieldset.innerHTML = ""; //clear existing options
    forcesList.forEach(force => {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.name = force;
        box.checked = selectAll;
        const label = document.createElement('label');
        label.htmlFor = force;
        
        label.appendChild(box);
        label.appendChild(document.createTextNode(" "+force + " ("+aircraftPool.filter(a => a.force === force).reduce((acc, aircraft) => acc + aircraft.pilots.length, 0)+" aircraft)"));
        fieldset.appendChild(label);
    });
    var currentPoolSize = aircraftPool.reduce((acc, aircraft) => acc + aircraft.pilots.length, 0);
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
    const forceCheckboxes = document.querySelectorAll('fieldset#force_options input[type="checkbox"]');
    selectedForces = [];
    forceCheckboxes.forEach(box => {
        if (box.checked) {
            selectedForces.push(box.name);
        }
    });
    //console.log("Selected forces:", selectedForces);

    //filter aircraft pool to only include aircraft from selected forces
    for (let i = aircraftPool.length - 1; i >= 0; i--) {
        const aircraft = aircraftPool[i];
        if (!selectedForces.includes(aircraft.force)) {
            //console.log("Removing aircraft not in selected forces:", aircraft.name);
            aircraftPool.splice(i, 1);
        }
    }
    for (let i = acesPool.length - 1; i >= 0; i--) {
        const aircraft = acesPool[i];
        if (!selectedForces.includes(aircraft.force)) {
            //console.log("Removing aircraft not in selected forces:", aircraft.name);
            acesPool.splice(i, 1);
        }
    }
    

    console.log("Filtered aircraft pool after forces selection:", aircraftPool);
    console.log("Filtered aces pool after forces selection:", acesPool);
    //populate aircraft options
    const fieldset = document.querySelector('fieldset#aircraft_options');
    fieldset.innerHTML = ""; //clear existing options
    aircraftPool.forEach(aircraft => {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.name = aircraft.name + "$"+aircraft.force;
        box.checked = selectAll; 
        const label = document.createElement('label');
        label.htmlFor = aircraft.name + "$"+aircraft.force;
        
        label.appendChild(box);
        label.appendChild(document.createTextNode(" "+aircraft.name+" ("+aircraft.force+", "+aircraft.pilots.length+" aircraft)"));
        fieldset.appendChild(label);
    });

    var currentPoolSize = aircraftPool.reduce((acc, aircraft) => acc + aircraft.pilots.length, 0);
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
    const aircraftCheckboxes = document.querySelectorAll('fieldset#aircraft_options input[type="checkbox"]');
    selectedAircraft = [];
    aircraftCheckboxes.forEach(box => {
        if (box.checked) {
            selectedAircraft.push(box.name);
        }
    });
    console.log("Selected aircraft:", selectedAircraft);

    pilotPool = [];
    acesPilotPool = [];
    selectedAircraft.forEach(boxName => {

        var aircraft = aircraftPool.find(a => a.name === boxName.split('$')[0] && a.force === boxName.split('$')[1]);
        if (aircraft) {
            aircraft.pilots.forEach(pilot => {
                var pilotEntry = {pilot:pilot, aircraft:aircraft.name, force:aircraft.force, so:aircraft.so[selectedLength.charAt(0)], generic:aircraft.generic === true};
                if(typeof pilotEntry.pilot == 'object') {//Aces, Elite pilots have different SO values than base aircraft.
                    pilotEntry.so = pilotEntry.pilot.so[selectedLength.charAt(0)];
                    pilotEntry.pilot = pilotEntry.pilot.name
                }
                pilotPool.push(pilotEntry);
            });
        }
        aircraft = acesPool.find(a => a.name === boxName.split('$')[0] && a.force === boxName.split('$')[1]);
        if (aircraft) {
            aircraft.pilots.forEach(pilot => {
                var pilotEntry = {pilot:pilot, aircraft:aircraft.name, force:aircraft.force, so:aircraft.so[selectedLength.charAt(0)], generic:aircraft.generic === true};
                if(typeof pilotEntry.pilot == 'object') {//Aces, Elite pilots have different SO values than base aircraft.
                    pilotEntry.so = pilotEntry.pilot.so[selectedLength.charAt(0)];
                    pilotEntry.pilot = pilotEntry.pilot.name
                }
                acesPilotPool.push(pilotEntry);
            });
        }

    });
    console.log("Compiled pilot pool:", pilotPool);
    console.log("Compiled ace pilot pool:", acesPilotPool);

    if (pilotPool.length < squadronSize) {
        document.getElementById("error").style.display = "block";
        document.getElementById("aircraft").style.display = "none";
        return;
    }

    // Reserve ace slots before drawing regular pilots from the shared pool.
    const aceCount = acesByLength[selectedLength.charAt(0)];
    const selectedAces = [];
    if (acesPilotPool.length >= aceCount) {
        for (let i = 0; i < aceCount; i++) {
            const randomIndex = Math.floor(Math.random() * acesPilotPool.length);
            selectedAces.push(createAceResult(acesPilotPool.splice(randomIndex, 1)[0]));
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
    for(let rankKey in resultRanks) {
        for(var i=0; i<resultRanks[rankKey]; i++) {
            //select a random pilot from the pilot pool
            const randomIndex = Math.floor(Math.random() * pilotPool.length);
            const pilotEntry = pilotPool[randomIndex];
            const rerollActions = [{label: "🎲", tooltip: "Reroll", pool: pilotPool, reroll: regenerateRow}];
            const row = createResultRow(rankKey, createPilotResult(pilotEntry), rerollActions);
            pilotPool.splice(randomIndex, 1);

            resultsTableBody.appendChild(row);
    }}
    //add aces
    selectedAces.forEach(result => {
        const row = createResultRow("Ace", result, getAceRerollActions(result.type));
        resultsTableBody.appendChild(row);
    });


    generateTotalSO();

    document.getElementById("squadron_name").innerHTML = randomSquadronName;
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
    //select a random pilot from the pilot pool
    const randomIndex = Math.floor(Math.random() * pilotPool.length);
    const pilotEntry = pilotPool[randomIndex];
    pilotPool.splice(randomIndex, 1);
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
        so: combination.ace.so[selectedLength.charAt(0)],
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
    //Handle Mustang Leader generic pilots. If the pilot is generic (i.e. just the aircraft ID), select a random generic pilot from the pool and remove it from the pool.
    const randomIndex = Math.floor(Math.random() * genericPilotPool.length);
    const genericPilot = genericPilotPool.splice(randomIndex, 1)[0];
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
    let totalSO = 0;
    const resultsTableBody = document.querySelector('table#results_table tbody');
    for (let i = 0; i < resultsTableBody.rows.length; i++) {
        const soValue = parseInt(resultsTableBody.rows[i].cells[4].textContent);
        totalSO += soValue;
    }
    //console.log("Total SO of squadron:", totalSO);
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
    //reset all variables and UI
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
