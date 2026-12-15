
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
        label.appendChild(document.createTextNode(" "+force + " ("+aircraftPool.filter(a => a.force === force).reduce((acc, aircraft) => acc + aircraft.pilots.length, 0)+" pilots)"));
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
        label.appendChild(document.createTextNode(" "+aircraft.name+" ("+aircraft.force+", "+aircraft.pilots.length+" pilot"+ (aircraft.pilots.length>1?"s":"") +")"));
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

    //If there are ace pilots, adjust ranks
    if (acesByLength[selectedLength.charAt(0)]<=acesPilotPool.length) {
        ranks['Average'] = ranks['Average'] - acesByLength[selectedLength.charAt(0)];
    }

    //add a table row in results_table for each entry in data.squadron_ranks
    const resultsTableBody = document.querySelector('table#results_table tbody');
    resultsTableBody.innerHTML = ""; //clear existing rows
    for(let rankKey in ranks) {
        for(var i=0; i<ranks[rankKey]; i++) {
            //select a random pilot from the pilot pool
            const randomIndex = Math.floor(Math.random() * pilotPool.length);
            const pilotEntry = pilotPool[randomIndex];
            const row = createResultRow(rankKey, pilotEntry, "pilots", [
                {label: "🎲", pool: pilotPool, reroll: regenerateRow}
            ]);
            pilotPool.splice(randomIndex, 1);

            resultsTableBody.appendChild(row);
    }}
    //add aces
    if(acesPilotPool.length>0){
    for(let i = 0; i<acesByLength[selectedLength.charAt(0)];i++){
        //select a random pilot from the pilot pool
            const randomIndex = Math.floor(Math.random() * acesPilotPool.length);
            const pilotEntry = acesPilotPool[randomIndex];
            const row = createResultRow("Ace", pilotEntry, "aces", [
                {label: "♠️", pool: acesPilotPool, reroll: regenerateAceRow},
                {label: "🧢", pool: pilotPool, reroll: regenerateAverageRow}
            ]);
            acesPilotPool.splice(randomIndex, 1);

            resultsTableBody.appendChild(row);
    }}


    generateTotalSO();

    document.getElementById("squadron_name").innerHTML = randomSquadronName;
    document.getElementById("aircraft").style.display = "none";
    document.getElementById("results").style.display = "block";
    
}

// ****************************
/** Builds a results row with its pilot, aircraft, and reroll controls. */
function createResultRow(rank, pilotEntry, poolName, rerollActions) {
    const displayEntry = getPilotDisplay(pilotEntry);
    const row = document.createElement('tr');
    row.pilotEntry = pilotEntry;
    row.pilotPool = poolName;
    row.genericPilot = displayEntry.genericPilot;

    const cells = [
        {text: rank, className: rank.toLowerCase() + "_cell"},
        {text: displayEntry.pilot, className: "pilot_name_cell"},
        {text: displayEntry.aircraft, className: "aircraft_cell"},
        {text: pilotEntry.force, className: "force_cell"},
        {text: pilotEntry.so, className: "so_cell"}
    ];
    cells.forEach(cell => {
        const tableCell = document.createElement('td');
        tableCell.textContent = cell.text;
        tableCell.className = cell.className;
        row.appendChild(tableCell);
    });

    const actionCell = document.createElement('td');
    actionCell.className = "action_cell";
    rerollActions.forEach(action => {
        const button = document.createElement('span');
        button.textContent = action.label;
        button.classList.add("reroll_button");
        button.addEventListener('click', () => {
            if (action.pool.length === 0) {
                alert("No more pilots available to select from!");
                return;
            }
            action.reroll(row);
        });
        actionCell.appendChild(button);
    });
    row.appendChild(actionCell);

    return row;
}

// ****************************
/** Replaces a regular pilot using the available pilot pool. */
function regenerateRow(row, rankKey) {
    //select a random pilot from the pilot pool
    const randomIndex = Math.floor(Math.random() * pilotPool.length);
    const pilotEntry = pilotPool[randomIndex];
    pilotPool.splice(randomIndex, 1);
    returnRowEntry(row);
    const displayEntry = getPilotDisplay(pilotEntry);

    //update the row cells
    row.cells[1].textContent = displayEntry.pilot;
    row.cells[2].textContent = displayEntry.aircraft;
    row.cells[3].textContent = pilotEntry.force;
    row.cells[4].textContent = pilotEntry.so;
    row.pilotEntry = pilotEntry;
    row.pilotPool = "pilots";
    row.genericPilot = displayEntry.genericPilot;

    generateTotalSO();
}
// ****************************
/** Replaces an ace using the available ace pool. */
function regenerateAceRow(row) {
    //select a random pilot from the pilot pool
    const randomIndex = Math.floor(Math.random() * acesPilotPool.length);
    const pilotEntry = acesPilotPool[randomIndex];
    acesPilotPool.splice(randomIndex, 1);
    returnRowEntry(row);
    const displayEntry = getPilotDisplay(pilotEntry);

    //update the row cells
    row.cells[0].textContent = "Ace";
    row.cells[0].className = "ace_cell";
    
    row.cells[1].textContent = displayEntry.pilot;
    row.cells[2].textContent = displayEntry.aircraft;
    row.cells[3].textContent = pilotEntry.force;
    row.cells[4].textContent = pilotEntry.so;
    row.pilotEntry = pilotEntry;
    row.pilotPool = "aces";
    row.genericPilot = displayEntry.genericPilot;

    generateTotalSO();
}

// ****************************
/** Replaces an ace with a regular pilot. */
function regenerateAverageRow(row) {
    //horrible hacky function to remove an ace and replace with average pilot
    row.cells[0].textContent = "Average";
    row.cells[0].className = "average_cell";
    
    //row.cells[5].appendChild(removeButton);
    regenerateRow(row);
}

// ****************************
/** Formats pilot and aircraft labels, assigning generic names when needed. */
function getPilotDisplay(pilotEntry) {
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
function returnRowEntry(row) {
    if (row.pilotEntry) {
        const pool = row.pilotPool === "aces" ? acesPilotPool : pilotPool;
        pool.push(row.pilotEntry);
    }
    if (row.genericPilot) {
        genericPilotPool.push(row.genericPilot);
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
/** Loads and returns a random squadron adjective. */
function randomAdjective() {
        return fetch('data/adjectives.json')
            .then(response => {
                if (!response.ok) throw new Error('Failed to load adjectives.json');
                return response.json();
            })
            .then(list => {
                if (!Array.isArray(list) || list.length === 0) return '';
                var out = list[Math.floor(Math.random() * list.length)]
                out = out.charAt(0).toUpperCase() + out.slice(1);
                return out;
            })
            .catch(err => {
                console.error('Error loading adjectives:', err);
                return '';
            });
}

// ****************************
/** Loads and returns a random squadron animal. */
function randomAnimal() {
    return fetch('data/animals.json')
        .then(response => {
            if (!response.ok) throw new Error('Failed to load animals.json');
            return response.json();
        })
        .then(data => {
            if (Array.isArray(data) && data.length > 0) {
                var out = data[Math.floor(Math.random() * data.length)]
                out = out.charAt(0).toUpperCase() + out.slice(1);
                return out;
            }
            return '';
        })
        .catch(err => {
            console.error('Error loading animals:', err);
            return '';
        });
}

// ****************************
/** Combines random words into a squadron name. */
async function generateRandomSquadronName() {
    randomSquadronName = "The "+ await randomAdjective() + " " + await randomAnimal();
}

// ****************************
/** Toggles all checkbox selections. */
function toggleSelect() {
    selectAll = !selectAll;
    document.querySelectorAll('input[type=checkbox]').forEach(el => el.checked = selectAll);

}
