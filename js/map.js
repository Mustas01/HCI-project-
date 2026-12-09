/* =====================================================
   CAMPUSWAY - INTERACTIVE LIMKOKWING CAMPUS MAP
   Map source: Official Limkokwing University site plan
===================================================== */

document.addEventListener("DOMContentLoaded", function () {

    const MAP_IMAGE = "assets/image/campus-layout.jpg";

    const IMAGE_WIDTH = 1152;
    const IMAGE_HEIGHT = 864;

    const mapElement = document.getElementById("campus-map");
    const destinationList = document.getElementById("destination-list");
    const searchInput = document.getElementById("map-search");
    const locationCount = document.getElementById("location-count");
    const resetButton = document.getElementById("reset-map");

    if (!mapElement || !destinationList) {
        console.error("CampusWay: Map elements could not be found.");
        return;
    }

    if (typeof L === "undefined") {
        mapElement.innerHTML =
            "<p class='map-error'>The map library could not load. Check your internet connection.</p>";
        return;
    }

    /* -------------------------------------------------
       MAP STYLES
    ------------------------------------------------- */

    const mapStyles = document.createElement("style");

    mapStyles.textContent = `
        #campus-map {
            width: 100%;
            height: 650px;
            min-height: 450px;
            background: #eef2ed;
            overflow: hidden;
        }

        #campus-map .leaflet-container {
            background: #eef2ed;
            font-family: Inter, sans-serif;
        }

        .campus-marker {
            display: flex;
            justify-content: center;
            align-items: center;
            width: 32px;
            height: 32px;
            border: 3px solid white;
            border-radius: 50%;
            background: #167c55;
            color: white;
            font-size: 12px;
            font-weight: 800;
            box-shadow: 0 2px 8px rgba(0,0,0,.3);
        }

        .campus-marker.entrance {
            width: 42px;
            height: 42px;
            background: #c0392b;
            font-size: 16px;
        }

        .campus-marker.selected {
            background: #1769e0;
            transform: scale(1.2);
        }

        .campus-marker.facility {
            background: #7652a8;
        }

        .campus-popup h3 {
            margin: 0 0 5px;
            color: #163b2d;
            font-size: 15px;
        }

        .campus-popup p {
            margin: 0;
            font-size: 12px;
        }

        .destination-item {
            width: 100%;
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 12px;
            margin-bottom: 7px;
            border: 1px solid #e4e9e5;
            border-radius: 9px;
            background: white;
            text-align: left;
            cursor: pointer;
            transition: .2s ease;
            color: #24352d;
        }

        .destination-item:hover,
        .destination-item.active {
            border-color: #16845b;
            background: #edf8f2;
        }

        .destination-item i {
            color: #16845b;
            width: 20px;
            text-align: center;
        }

        .destination-item span {
            font-size: 13px;
            font-weight: 600;
        }

        .destination-item small {
            display: block;
            margin-top: 3px;
            color: #68766e;
            font-size: 11px;
            font-weight: 400;
        }

        .map-error {
            padding: 25px;
            color: #a32222;
        }

        @media (max-width: 768px) {
            #campus-map {
                height: 500px;
                min-height: 400px;
            }
        }
    `;

    document.head.appendChild(mapStyles);


    /* -------------------------------------------------
       CAMPUS LOCATIONS

       Coordinates are image pixels:
       x = horizontal position
       y = vertical position

       These are initial marker positions and must be
       checked against the campus plan before final use.
    ------------------------------------------------- */

    const locations = [

        {
            id: "main-entrance",
            name: "Main Entrance",
            category: "Entrance",
            description: "Middle entrance along Regent Road.",
            x: 650,
            y: 580,
            type: "entrance",
            aliases: ["entrance", "main gate", "gate"]
        },

        {
            id: "block-a",
            name: "Block A",
            category: "Academic Block",
            description: "Block A on the official campus layout.",
            x: 915,
            y: 405,
            type: "building",
            aliases: ["classroom", "classrooms", "lecture rooms"]
        },

        {
            id: "block-b",
            name: "Block B",
            category: "Academic Block",
            description: "Block B on the official campus layout.",
            x: 825,
            y: 415,
            type: "building",
            aliases: ["classroom", "classrooms", "lecture rooms"]
        },

        {
            id: "block-c-central",
            name: "Block C - Central",
            category: "Academic Block",
            description: "Central Block C shown on the campus plan.",
            x: 710,
            y: 420,
            type: "building",
            aliases: ["block c", "academic"]
        },

        {
            id: "block-c-upper",
            name: "Block C - Upper",
            category: "University Building",
            description: "Upper Block C shown on the campus plan.",
            x: 755,
            y: 205,
            type: "building",
            aliases: ["block c", "upper block c"]
        },

        {
            id: "block-d",
            name: "Block D",
            category: "University Building",
            description: "Block D on the official campus layout.",
            x: 520,
            y: 515,
            type: "building",
            aliases: ["block d"]
        },

        {
            id: "block-e",
            name: "Block E",
            category: "University Building",
            description: "Block E on the official campus layout.",
            x: 480,
            y: 430,
            type: "building",
            aliases: ["block e"]
        },

        {
            id: "library",
            name: "Library",
            category: "Library",
            description: "Library listed under the Academic Block facilities.",
            x: 255,
            y: 275,
            type: "facility",
            aliases: ["library block", "e-library", "section library", "sub-library"]
        },

        {
            id: "faculty-admin",
            name: "Faculty and Administration",
            category: "Administration",
            description: "Reception, Registry, Bursary and Finance facilities.",
            x: 95,
            y: 190,
            type: "facility",
            aliases: ["administration", "reception", "registry", "finance", "bursary"]
        },

        {
            id: "student-services",
            name: "Student Services",
            category: "Student Services",
            description: "Student Services facility.",
            x: 95,
            y: 320,
            type: "facility",
            aliases: ["student service"]
        },

        {
            id: "multimedia-labs",
            name: "Multimedia Labs",
            category: "Laboratories",
            description: "Multimedia laboratories listed on the campus plan.",
            x: 95,
            y: 440,
            type: "facility",
            aliases: [
                "multimedia lab",
                "lab 1",
                "lab 2",
                "lab 3",
                "lab 4",
                "lab 5",
                "lab 6",
                "laboratory"
            ]
        },

        {
            id: "site-facilities",
            name: "Site Facilities",
            category: "Campus Facilities",
            description: "Printing shop, toilets, studios and other site facilities.",
            x: 255,
            y: 385,
            type: "facility",
            aliases: [
                "printing shop",
                "printing cafe",
                "toilet",
                "students toilet",
                "staff toilet",
                "generator house",
                "volleyball court"
            ]
        },

        {
            id: "amphitheatre-1",
            name: "Amphitheatre 1",
            category: "Student Services",
            description: "Amphitheatre 1 listed on the campus plan.",
            x: 255,
            y: 320,
            type: "facility",
            aliases: ["amphitheatre"]
        },

        {
            id: "amphitheatre-2",
            name: "Amphitheatre 2",
            category: "Multimedia Facilities",
            description: "Amphitheatre 2 listed on the campus plan.",
            x: 255,
            y: 455,
            type: "facility",
            aliases: []
        },

        {
            id: "parking",
            name: "Parking Area",
            category: "Parking",
            description: "Vehicle parking area.",
            x: 165,
            y: 610,
            type: "facility",
            aliases: ["car park", "parking"]
        },

        {
            id: "guard-house",
            name: "Guard House",
            category: "Security",
            description: "Guard house listed under site facilities.",
            x: 90,
            y: 570,
            type: "facility",
            aliases: ["security"]
        },

        {
            id: "volleyball-court",
            name: "Volleyball Court",
            category: "Sports",
            description: "Volleyball court shown on the campus plan.",
            x: 575,
            y: 300,
            type: "facility",
            aliases: ["sports court"]
        },

        {
            id: "pairing-area",
            name: "Pairing Area",
            category: "Campus Facilities",
            description: "Pairing area listed under site facilities.",
            x: 840,
            y: 275,
            type: "facility",
            aliases: []
        }

    ];


    /* -------------------------------------------------
       CREATE THE MAP
    ------------------------------------------------- */

    const bounds = [
        [0, 0],
        [IMAGE_HEIGHT, IMAGE_WIDTH]
    ];

    const campusMap = L.map("campus-map", {
        crs: L.CRS.Simple,
        minZoom: -1.5,
        maxZoom: 2,
        zoomSnap: 0.25,
        zoomDelta: 0.25,
        zoomControl: true,
        attributionControl: false
    });

    L.imageOverlay(MAP_IMAGE, bounds).addTo(campusMap);

    campusMap.fitBounds(bounds);

    campusMap.setMaxBounds([
        [-50, -50],
        [IMAGE_HEIGHT + 50, IMAGE_WIDTH + 50]
    ]);


    /* -------------------------------------------------
       IMAGE PIXEL TO LEAFLET POSITION
    ------------------------------------------------- */

    function imagePosition(x, y) {
        return [
            IMAGE_HEIGHT - y,
            x
        ];
    }


    /* -------------------------------------------------
       CUSTOM MARKERS
    ------------------------------------------------- */

    function createMarkerIcon(location, selected = false) {

        let markerClass = "campus-marker";

        if (location.type === "entrance") {
            markerClass += " entrance";
        } else if (location.type === "facility") {
            markerClass += " facility";
        }

        if (selected) {
            markerClass += " selected";
        }

        const symbol = location.type === "entrance"
            ? '<i class="fa-solid fa-person-walking"></i>'
            : '<i class="fa-solid fa-location-dot"></i>';

        return L.divIcon({
            className: "",
            html: `<div class="${markerClass}">${symbol}</div>`,
            iconSize: location.type === "entrance" ? [42, 42] : [32, 32],
            iconAnchor: location.type === "entrance" ? [21, 21] : [16, 16]
        });
    }


    /* -------------------------------------------------
       ADD BUILDING MARKERS
    ------------------------------------------------- */

    const markerObjects = {};

    locations.forEach(function (location) {

        const marker = L.marker(
            imagePosition(location.x, location.y),
            {
                icon: createMarkerIcon(location),
                title: location.name,
                keyboard: true
            }
        ).addTo(campusMap);

        marker.bindPopup(`
            <div class="campus-popup">
                <h3>${location.name}</h3>
                <p>${location.description}</p>
            </div>
        `);

        marker.on("click", function () {
            selectDestination(location.id);
        });

        markerObjects[location.id] = marker;

    });


    /* -------------------------------------------------
       STARTING POINT
    ------------------------------------------------- */

    let startingPoint = locations.find(
        location => location.id === "main-entrance"
    );

    let selectedDestination = null;

    let routeLine = null;


    /* -------------------------------------------------
       INITIAL ROUTE WAYPOINTS

       These are provisional paths based on the visible
       campus plan. They must be checked against the
       actual walkways before being treated as verified.
    ------------------------------------------------- */

    const routeWaypoints = {

        "block-a": [
            [650, 560],
            [680, 540],
            [730, 515],
            [780, 485],
            [830, 455],
            [875, 430],
            [915, 405]
        ],

        "block-b": [
            [650, 560],
            [680, 540],
            [720, 510],
            [755, 475],
            [790, 445],
            [825, 415]
        ],

        "block-c-central": [
            [650, 560],
            [650, 535],
            [665, 505],
            [680, 475],
            [700, 445],
            [710, 420]
        ],

        "block-c-upper": [
            [650, 560],
            [650, 530],
            [670, 495],
            [700, 460],
            [735, 425],
            [755, 380],
            [755, 330],
            [755, 270],
            [755, 205]
        ],

        "block-d": [
            [650, 560],
            [620, 550],
            [590, 540],
            [560, 530],
            [520, 515]
        ],

        "block-e": [
            [650, 560],
            [620, 545],
            [590, 520],
            [555, 485],
            [515, 455],
            [480, 430]
        ],

        "library": [
            [650, 560],
            [620, 545],
            [580, 510],
            [530, 475],
            [475, 440],
            [420, 390],
            [350, 330],
            [255, 275]
        ],

        "faculty-admin": [
            [650, 560],
            [620, 545],
            [580, 510],
            [530, 475],
            [475, 440],
            [400, 390],
            [320, 320],
            [240, 260],
            [160, 220],
            [95, 190]
        ],

        "student-services": [
            [650, 560],
            [620, 545],
            [580, 510],
            [530, 475],
            [460, 430],
            [390, 390],
            [320, 350],
            [255, 320]
        ],

        "multimedia-labs": [
            [650, 560],
            [620, 545],
            [580, 510],
            [530, 475],
            [460, 450],
            [380, 445],
            [300, 445],
            [200, 445],
            [95, 440]
        ],

        "site-facilities": [
            [650, 560],
            [620, 545],
            [580, 510],
            [530, 475],
            [450, 435],
            [380, 410],
            [320, 395],
            [255, 385]
        ],

        "amphitheatre-1": [
            [650, 560],
            [620, 545],
            [580, 510],
            [530, 475],
            [450, 435],
            [380, 390],
            [320, 350],
            [255, 320]
        ],

        "amphitheatre-2": [
            [650, 560],
            [620, 545],
            [580, 510],
            [530, 475],
            [450, 460],
            [380, 455],
            [300, 455],
            [255, 455]
        ],

        "parking": [
            [650, 560],
            [620, 575],
            [560, 590],
            [480, 600],
            [400, 610],
            [300, 615],
            [220, 615],
            [165, 610]
        ],

        "guard-house": [
            [650, 560],
            [600, 575],
            [520, 590],
            [430, 590],
            [340, 580],
            [250, 575],
            [160, 570],
            [90, 570]
        ],

        "volleyball-court": [
            [650, 560],
            [650, 530],
            [630, 490],
            [610, 445],
            [595, 400],
            [585, 350],
            [575, 300]
        ],

        "pairing-area": [
            [650, 560],
            [680, 535],
            [720, 490],
            [760, 440],
            [800, 390],
            [820, 340],
            [840, 275]
        ]

    };


    /* -------------------------------------------------
       DRAW ROUTE
    ------------------------------------------------- */

    function drawRoute(destination) {

        if (routeLine) {
            campusMap.removeLayer(routeLine);
            routeLine = null;
        }

        const waypoints = routeWaypoints[destination.id];

        if (!waypoints) {
            return;
        }

        const routeCoordinates = [
            ...waypoints.map(point => imagePosition(point[0], point[1]))
        ];

        routeLine = L.polyline(routeCoordinates, {
            color: "#1769e0",
            weight: 6,
            opacity: 0.9,
            lineCap: "round",
            lineJoin: "round",
            dashArray: "1, 10"
        }).addTo(campusMap);

        const routeBounds = L.latLngBounds(routeCoordinates);

        campusMap.fitBounds(routeBounds, {
            padding: [55, 55],
            maxZoom: 0.5
        });

    }


    /* -------------------------------------------------
       SELECT DESTINATION
    ------------------------------------------------- */

    function selectDestination(locationId) {

        const destination = locations.find(
            location => location.id === locationId
        );

        if (!destination) {
            return;
        }

        selectedDestination = destination;

        // Reset marker appearance.
        locations.forEach(function (location) {

            const marker = markerObjects[location.id];

            marker.setIcon(
                createMarkerIcon(location, false)
            );

        });

        // Highlight selected destination.
        markerObjects[destination.id].setIcon(
            createMarkerIcon(destination, true)
        );

        // Draw route.
        drawRoute(destination);

        // Open destination popup.
        markerObjects[destination.id].openPopup();

        // Highlight selected destination in sidebar.
        document.querySelectorAll(".destination-item").forEach(
            function (item) {
                item.classList.toggle(
                    "active",
                    item.dataset.locationId === destination.id
                );
            }
        );

        // Update navigation information.
        updateNavigationInformation(destination);

    }


    /* -------------------------------------------------
       DESTINATION LIST
    ------------------------------------------------- */

    function displayDestinations(items) {

        destinationList.innerHTML = "";

        if (items.length === 0) {

            destinationList.innerHTML = `
                <p class="destination-loading">
                    No matching campus locations found.
                </p>
            `;

            locationCount.textContent = "0 Locations";
            return;
        }

        items.forEach(function (location) {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "destination-item";
            button.dataset.locationId = location.id;

            const icon = location.type === "entrance"
                ? "fa-door-open"
                : location.type === "facility"
                    ? "fa-building"
                    : "fa-location-dot";

            button.innerHTML = `
                <i class="fa-solid ${icon}"></i>
                <div>
                    <span>${location.name}</span>
                    <small>${location.category}</small>
                </div>
            `;

            button.addEventListener("click", function () {
                selectDestination(location.id);
            });

            destinationList.appendChild(button);

        });

        locationCount.textContent =
            `${items.length} Locations`;

    }


    /* -------------------------------------------------
       SEARCH LOCATIONS
    ------------------------------------------------- */

    function searchLocations() {

        const query = searchInput.value
            .trim()
            .toLowerCase();

        if (!query) {
            displayDestinations(locations);
            return;
        }

        const filteredLocations = locations.filter(
            function (location) {

                const searchableText = [
                    location.name,
                    location.category,
                    location.description,
                    ...location.aliases
                ].join(" ").toLowerCase();

                return searchableText.includes(query);
            }
        );

        displayDestinations(filteredLocations);

    }


    /* -------------------------------------------------
       NAVIGATION INFORMATION
    ------------------------------------------------- */

    function updateNavigationInformation(destination) {

        const informationSection =
            document.querySelector(".navigation-information");

        if (!informationSection) {
            return;
        }

        const infoCard = informationSection.querySelector(
            ".navigation-info-card"
        );

        if (!infoCard) {
            return;
        }

        infoCard.querySelector("h2").textContent =
            `Directions to ${destination.name}`;

        infoCard.querySelector("p").textContent =
            `Starting point: ${startingPoint.name}. ` +
            `Destination: ${destination.name}. ` +
            `The highlighted route is a preliminary route based on the site plan. ` +
            `It must be checked against the actual walking paths before use.`;

    }


    /* -------------------------------------------------
       RESET MAP
    ------------------------------------------------- */

    function resetMap() {

        if (routeLine) {
            campusMap.removeLayer(routeLine);
            routeLine = null;
        }

        selectedDestination = null;

        locations.forEach(function (location) {

            markerObjects[location.id].setIcon(
                createMarkerIcon(location, false)
            );

        });

        document.querySelectorAll(".destination-item").forEach(
            function (item) {
                item.classList.remove("active");
            }
        );

        campusMap.fitBounds(bounds);

        const informationSection =
            document.querySelector(".navigation-information");

        if (informationSection) {

            const heading = informationSection.querySelector("h2");
            const paragraph = informationSection.querySelector("p");

            if (heading) {
                heading.textContent = "Campus Directions";
            }

            if (paragraph) {
                paragraph.textContent =
                    "Your starting point is the Main Entrance. " +
                    "Search for a destination to view its location and route.";
            }

        }

    }


    /* -------------------------------------------------
       LOAD DESTINATION FROM LOCATIONS PAGE
    ------------------------------------------------- */

    function loadRequestedDestination() {

        const parameters = new URLSearchParams(
            window.location.search
        );

        const requestedName =
            parameters.get("destination") ||
            parameters.get("place");

        if (!requestedName) {
            return;
        }

        const query = requestedName.toLowerCase().trim();

        const destination = locations.find(function (location) {

            return location.name.toLowerCase() === query ||
                location.aliases.some(
                    alias => alias.toLowerCase() === query
                );

        });

        if (destination) {
            selectDestination(destination.id);
        } else if (searchInput) {
            searchInput.value = requestedName;
            searchLocations();
        }

    }


    /* -------------------------------------------------
       EVENT LISTENERS
    ------------------------------------------------- */

    if (searchInput) {
        searchInput.addEventListener("input", searchLocations);
    }

    if (resetButton) {
        resetButton.addEventListener("click", resetMap);
    }


    /* -------------------------------------------------
       IMAGE LOADING CHECK
    ------------------------------------------------- */

    const imageTest = new Image();

    imageTest.onload = function () {

        campusMap.invalidateSize();

        displayDestinations(locations);

        loadRequestedDestination();

        console.log("CampusWay map loaded successfully.");

    };

    imageTest.onerror = function () {

        mapElement.innerHTML = `
            <div class="map-placeholder">
                <h2>Campus Map Image Not Found</h2>
                <p>
                    Please check that the campus image is saved at:
                    assets/images/campus-layout.jpg
                </p>
            </div>
        `;

        console.error("CampusWay: Campus layout image could not load.");

    };

    imageTest.src = MAP_IMAGE;


    /* -------------------------------------------------
       COPYRIGHT YEAR
    ------------------------------------------------- */

    const yearElement = document.getElementById("map-current-year");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }

});