/* =========================================
   CAMPUSWAY - LOCATION DIRECTORY
========================================= */

// 1. CAMPUS FACILITY INFORMATION

const directoryLocations = [

    {
        name: "Limkokwing Building",
        category: "Academic",
        icon: "fa-building",
        description: "Main university building.",
        mapDestination: "Limkokwing Building"
    },

    {
        name: "Library Block",
        category: "Academic",
        icon: "fa-book-open",
        description: "Contains the E-library and section library.",
        mapDestination: "Library Block"
    },

    {
        name: "Classroom Block 1",
        category: "Academic",
        icon: "fa-chalkboard",
        description: "One of the two classroom blocks, containing six rooms.",
        mapDestination: "Classroom Block 1"
    },

    {
        name: "Classroom Block 2",
        category: "Academic",
        icon: "fa-chalkboard",
        description: "The second classroom block, containing six rooms.",
        mapDestination: "Classroom Block 2"
    },

    {
        name: "IT Support Block",
        category: "Administration",
        icon: "fa-computer",
        description: "Campus IT support facility.",
        mapDestination: "IT Support Block"
    },

    {
        name: "Q&A Block",
        category: "Academic",
        icon: "fa-building",
        description: "University facility identified in the campus directory.",
        mapDestination: "Q&A Block"
    },

    {
        name: "Lab 1",
        category: "Academic",
        icon: "fa-flask",
        description: "Laboratory 1, located in the shared Labs 1 & 2 building.",
        mapDestination: "Lab 1 & 2"
    },

    {
        name: "Lab 2",
        category: "Academic",
        icon: "fa-flask",
        description: "Laboratory 2, located in the shared Labs 1 & 2 building.",
        mapDestination: "Lab 1 & 2"
    },

    {
        name: "Lab 3",
        category: "Academic",
        icon: "fa-flask",
        description: "Laboratory 3, located in the shared Labs 3 & 4 building.",
        mapDestination: "Lab 3 & 4"
    },

    {
        name: "Lab 4",
        category: "Academic",
        icon: "fa-flask",
        description: "Laboratory 4, located in the shared Labs 3 & 4 building.",
        mapDestination: "Lab 3 & 4"
    },

    {
        name: "Amphitheater 1",
        category: "Academic",
        icon: "fa-users",
        description: "University amphitheater.",
        mapDestination: "Amphitheater 1"
    },

    {
        name: "Amphitheater 2",
        category: "Academic",
        icon: "fa-users",
        description: "Second university amphitheater.",
        mapDestination: "Amphitheater 2"
    },

    {
        name: "Banking Hall",
        category: "Student Services",
        icon: "fa-building-columns",
        description: "Campus banking facility.",
        mapDestination: "Banking Hall"
    },

    {
        name: "Studio 1",
        category: "Academic",
        icon: "fa-video",
        description: "University studio facility.",
        mapDestination: "Studio 1"
    },

    {
        name: "Studio 2",
        category: "Academic",
        icon: "fa-video",
        description: "Studio 2, located in the shared Studio 2 & 4 facility.",
        mapDestination: "Studio 2 & 4"
    },

    {
        name: "Studio 4",
        category: "Academic",
        icon: "fa-video",
        description: "Studio 4, located in the shared Studio 2 & 4 facility.",
        mapDestination: "Studio 2 & 4"
    },

    {
        name: "Innovation Hub Block",
        category: "Academic",
        icon: "fa-lightbulb",
        description: "Innovation and creative development facility.",
        mapDestination: "Innovation Hub Block"
    },

    {
        name: "Gallery Block",
        category: "Other Facilities",
        icon: "fa-images",
        description: "University gallery facility.",
        mapDestination: "Gallery Block"
    },

    {
        name: "Finance Room",
        category: "Administration",
        icon: "fa-calculator",
        description: "University finance office.",
        mapDestination: "Finance Room"
    },

    {
        name: "Canteen Block",
        category: "Student Services",
        icon: "fa-utensils",
        description: "Campus food and refreshment facility.",
        mapDestination: "Canteen Block"
    },

    {
        name: "Printing Cafe",
        category: "Student Services",
        icon: "fa-print",
        description: "Campus printing facility.",
        mapDestination: "Printing Cafe"
    },

    {
        name: "E-library",
        category: "Academic",
        icon: "fa-laptop",
        description: "Electronic library section within the Library Block.",
        mapDestination: "Library Block"
    },

    {
        name: "Section Library",
        category: "Academic",
        icon: "fa-book",
        description: "Library section within the Library Block.",
        mapDestination: "Library Block"
    }

];


// 2. HTML ELEMENTS

const directoryGrid = document.getElementById("directory-grid");
const directorySearch = document.getElementById("directory-search");
const directoryCount = document.getElementById("directory-count");
const noResults = document.getElementById("no-results");
const filterButtons = document.querySelectorAll(".filter-btn");


// 3. FILTER STATE

let selectedCategory = "All";


// 4. DISPLAY LOCATION CARDS

function displayDirectory(locations) {

    if (!directoryGrid) {
        console.error("CampusWay: Directory grid not found.");
        return;
    }

    directoryGrid.innerHTML = "";

    if (locations.length === 0) {

        if (noResults) {
            noResults.hidden = false;
        }

        if (directoryCount) {
            directoryCount.textContent = "0 Locations";
        }

        return;
    }

    if (noResults) {
        noResults.hidden = true;
    }

    locations.forEach(function (location) {

        const card = document.createElement("article");
        card.className = "directory-card";


        // LOCATION ICON

        const iconBox = document.createElement("div");
        iconBox.className = "directory-icon";

        const icon = document.createElement("i");
        icon.className = "fa-solid " + location.icon;

        iconBox.appendChild(icon);


        // LOCATION CATEGORY

        const category = document.createElement("span");
        category.className = "directory-category";
        category.textContent = location.category;


        // LOCATION NAME

        const title = document.createElement("h3");
        title.textContent = location.name;


        // LOCATION DESCRIPTION

        const description = document.createElement("p");
        description.textContent = location.description;


        // GET DIRECTIONS LINK

        const link = document.createElement("a");

        const mapUrl = new URL("map.html", window.location.href);

        mapUrl.searchParams.set(
            "destination",
            location.mapDestination
        );

        mapUrl.searchParams.set(
            "place",
            location.name
        );

        link.href = mapUrl.pathname + mapUrl.search;
        link.className = "directory-link";
        link.textContent = "Get Directions ";


        const linkIcon = document.createElement("i");
        linkIcon.className = "fa-solid fa-arrow-right";

        link.appendChild(linkIcon);


        // BUILD LOCATION CARD

        card.appendChild(iconBox);
        card.appendChild(category);
        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(link);

        directoryGrid.appendChild(card);

    });


    if (directoryCount) {
        directoryCount.textContent =
            locations.length + " Locations";
    }

}


// 5. FILTER LOCATIONS

function filterDirectory() {

    const searchValue = directorySearch
        ? directorySearch.value.trim().toLowerCase()
        : "";

    const filteredLocations = directoryLocations.filter(
        function (location) {

            const matchesSearch =
                location.name.toLowerCase().includes(searchValue) ||
                location.description.toLowerCase().includes(searchValue) ||
                location.mapDestination.toLowerCase().includes(searchValue);

            const matchesCategory =
                selectedCategory === "All" ||
                location.category === selectedCategory;

            return matchesSearch && matchesCategory;

        }
    );

    displayDirectory(filteredLocations);

}


// 6. SEARCH EVENT

if (directorySearch) {

    directorySearch.addEventListener(
        "input",
        filterDirectory
    );

}


// 7. CATEGORY FILTER EVENTS

filterButtons.forEach(function (button) {

    button.addEventListener("click", function () {

        filterButtons.forEach(function (item) {
            item.classList.remove("active");
        });

        button.classList.add("active");

        selectedCategory = button.dataset.category;

        filterDirectory();

    });

});


// 8. COPYRIGHT YEAR

const directoryYear = document.getElementById("directory-year");

if (directoryYear) {
    directoryYear.textContent = new Date().getFullYear();
}


// 9. INITIAL DISPLAY

displayDirectory(directoryLocations);

console.log(
    "CampusWay directory loaded:",
    directoryLocations.length,
    "locations"
);