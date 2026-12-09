/* =========================================
   CAMPUSWAY - CAMPUS MAP FUNCTIONALITY
   Updated Campus Building Structure
========================================= */


/* 1. CAMPUS DESTINATIONS */

const mapLocations = [

    // LIBRARY BLOCK
    {
        name: "Library Block",
        category: "Library",
        building: "Library Block",
        description: "Main library facility."
    },
    {
        name: "E-library",
        category: "Library",
        building: "Library Block",
        description: "Electronic learning and research resources."
    },
    {
        name: "Section Library",
        category: "Library",
        building: "Library Block",
        description: "Library study and reading section."
    },

    // BLOCK A AND B - CLASSROOMS
    {
        name: "Classroom Block 1",
        category: "Classrooms",
        building: "Block A and B",
        description: "Classroom facility."
    },
    {
        name: "Classroom Block 2",
        category: "Classrooms",
        building: "Block A and B",
        description: "Classroom facility."
    },

    ...Array.from({ length: 12 }, function (_, index) {
        return {
            name: "Classroom " + (index + 1),
            category: "Classrooms",
            building: "Block A and B",
            description: "Teaching and learning room."
        };
    }),

    // IT SUPPORT AND A&Q
    {
        name: "IT Support Block",
        category: "IT Services",
        building: "IT Support and A&Q Block",
        description: "IT support services."
    },
    {
        name: "Q&A Block",
        category: "University Department",
        building: "IT Support and A&Q Block",
        description: "A&Q department."
    },
    {
        name: "A&Q",
        category: "University Department",
        building: "IT Support and A&Q Block",
        description: "A&Q department."
    },

    // INNOVATION BLOCK
    {
        name: "Innovation Hub Block",
        category: "Innovation",
        building: "Innovation Block",
        description: "Innovation and creative learning facility."
    },
    {
        name: "Innovation Block",
        category: "Innovation",
        building: "Innovation Block",
        description: "Innovation and creative learning facility."
    },
    {
        name: "Studio 1",
        category: "Studio",
        building: "Studio 1",
        description: "Studio facility."
    },
    {
        name: "Studio 2",
        category: "Studio",
        building: "Innovation Block",
        level: "Upstairs",
        description: "Studio 2 is upstairs in Innovation Block."
    },
    {
        name: "Studio 4",
        category: "Studio",
        building: "Innovation Block",
        level: "Upstairs",
        description: "Studio 4 is upstairs in Innovation Block."
    },
    {
        name: "Studio 2 & 4",
        category: "Studio",
        building: "Innovation Block",
        level: "Upstairs",
        description: "Studio 2 and Studio 4 are upstairs."
    },

    // AMPHITHEATRE 2
    {
        name: "Amphitheater 2",
        category: "Lecture Facility",
        building: "Amphitheatre 2 Block",
        description: "Amphitheatre and student facilities."
    },
    {
        name: "Amphitheatre 2 Block",
        category: "Lecture Facility",
        building: "Amphitheatre 2 Block",
        description: "Lecture and student-support facility."
    },
    {
        name: "Staff Room 1",
        category: "Staff Facility",
        building: "Amphitheatre 2 Block",
        description: "Staff Room 1."
    },
    {
        name: "Hardware Room",
        category: "IT Facility",
        building: "Amphitheatre 2 Block",
        description: "Hardware room."
    },
    {
        name: "Lab 3",
        category: "Laboratory",
        building: "Amphitheatre 2 Block",
        level: "Upstairs",
        description: "Laboratory 3 is upstairs."
    },
    {
        name: "Lab 4",
        category: "Laboratory",
        building: "Amphitheatre 2 Block",
        level: "Upstairs",
        description: "Laboratory 4 is upstairs."
    },
    {
        name: "Lab 3 & 4",
        category: "Laboratory",
        building: "Amphitheatre 2 Block",
        level: "Upstairs",
        description: "Labs 3 and 4 are upstairs."
    },

    // AMPHITHEATRE 1
    {
        name: "Amphitheater 1",
        category: "Lecture Facility",
        building: "Amphitheatre 1 Block",
        description: "Lecture and laboratory facility."
    },
    {
        name: "Amphitheatre 1 Block",
        category: "Lecture Facility",
        building: "Amphitheatre 1 Block",
        description: "Lecture and laboratory facility."
    },
    {
        name: "Lab 1",
        category: "Laboratory",
        building: "Amphitheatre 1 Block",
        description: "Laboratory 1."
    },
    {
        name: "Lab 2",
        category: "Laboratory",
        building: "Amphitheatre 1 Block",
        description: "Laboratory 2."
    },
    {
        name: "Lab 1 & 2",
        category: "Laboratory",
        building: "Amphitheatre 1 Block",
        description: "Labs 1 and 2."
    },
    {
        name: "Lab 5",
        category: "Laboratory",
        building: "Amphitheatre 1 Block",
        level: "Upstairs",
        description: "Laboratory 5 is upstairs."
    },

    // OTHER CAMPUS FACILITIES
    {
        name: "Gallery Block",
        category: "Gallery",
        building: "Gallery Block",
        description: "University gallery facility."
    },
    {
        name: "Gallery",
        category: "Gallery",
        building: "Gallery Block",
        description: "University gallery facility."
    },
    {
        name: "Banking Hall",
        category: "Financial Services",
        building: "Banking Hall",
        description: "Banking services. Located closer to Amphitheatre 2."
    },
    {
        name: "Finance Room",
        category: "Administration",
        building: "Finance Room",
        description: "Finance facility."
    },
    {
        name: "Canteen Block",
        category: "Food Facility",
        building: "Café and Canteen Block",
        description: "Food and refreshments."
    },
    {
        name: "Café and Canteen Block",
        category: "Food Facility",
        building: "Café and Canteen Block",
        description: "Food, drinks and student relaxation."
    },
    {
        name: "Printing Cafe",
        category: "Printing Services",
        building: "Printing Cafe",
        description: "Printing services."
    },
    {
        name: "Toilet Block",
        category: "Student Facilities",
        building: "Toilet Block",
        description: "Campus sanitation facilities."
    },

    // OTHER EXISTING UNIVERSITY BUILDING
    {
        name: "Limkokwing Building",
        category: "University Building",
        building: "Limkokwing Building",
        description: "University building."
    }

];


/* 2. GET HTML ELEMENTS */

const destinationList = document.getElementById("destination-list");
const mapSearch = document.getElementById("map-search");
const locationCount = document.getElementById("location-count");
const resetMapButton = document.getElementById("reset-map");


/* 3. SELECTED DESTINATION */

let selectedDestination = null;


/* 4. DISPLAY DESTINATIONS */

function displayDestinations(locations) {

    if (!destinationList) return;

    destinationList.innerHTML = "";

    if (locations.length === 0) {

        const emptyMessage = document.createElement("p");

        emptyMessage.className = "destination-loading";
        emptyMessage.textContent = "No matching locations found.";

        destinationList.appendChild(emptyMessage);

        if (locationCount) {
            locationCount.textContent = "0 Locations";
        }

        return;
    }

    locations.forEach(function (location) {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "destination-item";

        button.setAttribute(
            "aria-pressed",
            selectedDestination === location.name ? "true" : "false"
        );

        if (selectedDestination === location.name) {
            button.classList.add("selected");
        }

        const icon = document.createElement("i");

        icon.className = "fa-solid fa-location-dot";
        icon.setAttribute("aria-hidden", "true");

        const name = document.createElement("span");

        name.textContent = location.name;

        button.appendChild(icon);
        button.appendChild(name);

        button.addEventListener("click", function () {
            selectDestination(location);
        });

        destinationList.appendChild(button);

    });

    if (locationCount) {
        locationCount.textContent = locations.length + " Locations";
    }

}


/* 5. SELECT DESTINATION */

function selectDestination(location) {

    selectedDestination = location.name;

    displayDestinations(getFilteredLocations());

    const buildingName = location.building || location.name;

    let message =
        "Starting point: Main Entrance. " +
        "Selected destination: " + location.name + ". " +
        "Building: " + buildingName + ". ";

    if (location.level) {
        message += "Level: " + location.level + ". ";
    }

    message +=
        "The exact building position and walking route must be verified " +
        "before turn-by-turn directions can be displayed.";

    showDestinationMessage(message);

    updateNavigationInformation(location);

}


/* 6. DISPLAY DESTINATION MESSAGE */

function showDestinationMessage(message) {

    let messageBox = document.getElementById("destination-message");

    if (!messageBox) {

        messageBox = document.createElement("div");

        messageBox.id = "destination-message";
        messageBox.className = "destination-message";

        const mapArea = document.querySelector(".map-main-area");

        if (mapArea) {
            mapArea.appendChild(messageBox);
        }

    }

    if (messageBox) {

        messageBox.textContent = message;

        messageBox.setAttribute("role", "status");
        messageBox.setAttribute("aria-live", "polite");

    }

}


/* 7. UPDATE NAVIGATION INFORMATION */

function updateNavigationInformation(location) {

    const navigationArea = document.querySelector(
        ".navigation-information"
    );

    if (!navigationArea) return;

    let heading = navigationArea.querySelector(
        ".navigation-destination-heading"
    );

    let details = navigationArea.querySelector(
        ".navigation-destination-details"
    );

    if (!heading) {

        heading = document.createElement("h3");
        heading.className = "navigation-destination-heading";

        navigationArea.appendChild(heading);

    }

    if (!details) {

        details = document.createElement("p");
        details.className = "navigation-destination-details";

        navigationArea.appendChild(details);

    }

    heading.textContent = "Selected Destination: " + location.name;

    let information =
        "Starting point: Main Entrance. " +
        "Building: " + (location.building || location.name) + ". ";

    if (location.level) {
        information += "Level: " + location.level + ". ";
    }

    if (location.description) {
        information += location.description + " ";
    }

    information +=
        "Walking directions will be available after the building " +
        "position and route are verified.";

    details.textContent = information;

}


/* 8. FILTER DESTINATIONS */

function getFilteredLocations() {

    if (!mapSearch) {
        return mapLocations;
    }

    const searchValue = mapSearch.value.trim().toLowerCase();

    return mapLocations.filter(function (location) {

        return (
            location.name.toLowerCase().includes(searchValue) ||
            location.category.toLowerCase().includes(searchValue) ||
            (location.building || "").toLowerCase().includes(searchValue) ||
            (location.description || "").toLowerCase().includes(searchValue)
        );

    });

}


/* 9. SEARCH EVENT */

if (mapSearch) {

    mapSearch.addEventListener("input", function () {

        displayDestinations(getFilteredLocations());

    });

}


/* 10. RESET MAP INTERFACE */

if (resetMapButton) {

    resetMapButton.addEventListener("click", function () {

        selectedDestination = null;

        if (mapSearch) {
            mapSearch.value = "";
        }

        displayDestinations(mapLocations);

        const messageBox = document.getElementById("destination-message");

        if (messageBox) {
            messageBox.textContent =
                "Selection cleared. Starting point: Main Entrance.";
        }

        const heading = document.querySelector(
            ".navigation-destination-heading"
        );

        const details = document.querySelector(
            ".navigation-destination-details"
        );

        if (heading) {
            heading.textContent = "No Destination Selected";
        }

        if (details) {
            details.textContent =
                "Choose a campus destination to view its information.";
        }

    });

}


/* 11. READ DESTINATION FROM LOCATIONS PAGE */

function loadRequestedDestination() {

    const urlParameters = new URLSearchParams(
        window.location.search
    );

    const requestedPlace = urlParameters.get("place");
    const requestedBuilding = urlParameters.get("destination");

    if (!requestedPlace && !requestedBuilding) return;

    const location = mapLocations.find(function (item) {

        return item.name.toLowerCase() ===
            (requestedPlace || "").toLowerCase();

    }) || mapLocations.find(function (item) {

        return item.name.toLowerCase() ===
            (requestedBuilding || "").toLowerCase();

    });

    if (location) {

        if (mapSearch) {
            mapSearch.value = "";
        }

        selectDestination(location);

    } else {

        showDestinationMessage(
            "The requested destination could not be found. " +
            "Please select a location from the campus directory."
        );

    }

}


/* 12. COPYRIGHT YEAR */

const mapYear = document.getElementById("map-current-year");

if (mapYear) {
    mapYear.textContent = new Date().getFullYear();
}


/* 13. INITIALISE MAP INTERFACE */

displayDestinations(mapLocations);

loadRequestedDestination();


/* 14. DEVELOPMENT MESSAGE */

console.log("CampusWay map interface loaded.");

console.log(
    "Registered destinations:",
    mapLocations.length
);

console.log("Starting point: Main Entrance.");