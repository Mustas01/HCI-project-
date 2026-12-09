/* =========================================
   CAMPUSWAY - MAIN JAVASCRIPT
========================================= */

// 1. MOBILE NAVIGATION

const menuToggle = document.getElementById("menu-toggle");
const navbar = document.getElementById("navbar");

if (menuToggle && navbar) {
    menuToggle.addEventListener("click", function () {

        const isOpen = navbar.classList.toggle("show");

        menuToggle.setAttribute("aria-expanded", isOpen);

        menuToggle.innerHTML = isOpen
            ? '<i class="fa-solid fa-xmark"></i>'
            : '<i class="fa-solid fa-bars"></i>';
    });

    // Close menu after selecting a navigation link
    const navLinks = navbar.querySelectorAll(".nav-link");

    navLinks.forEach(function (link) {
        link.addEventListener("click", function () {
            navbar.classList.remove("show");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
        });
    });
}


// 2. CAMPUS LOCATION DATA

const campusLocations = [
    "Limkokwing Building",
    "Library Block",
    "E-library",
    "Section Library",
    "Classroom Block 1",
    "Classroom Block 2",
    "IT Support Block",
    "Q&A Block",
    "Lab 1 & 2",
    "Lab 3 & 4",
    "Amphitheater 1",
    "Amphitheater 2",
    "Banking Hall",
    "Studio 1",
    "Studio 2 & 4",
    "Innovation Hub Block",
    "Gallery Block",
    "Finance Room",
    "Canteen Block",
    "Printing Cafe"
];


// 3. CAMPUS SEARCH

const searchForm = document.getElementById("campus-search-form");
const searchInput = document.getElementById("campus-search");
const searchMessage = document.getElementById("search-message");

if (searchForm && searchInput && searchMessage) {

    searchForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const searchValue = searchInput.value.trim().toLowerCase();

        if (searchValue === "") {
            searchMessage.textContent =
                "Please enter a campus location to search.";

            searchInput.focus();
            return;
        }

        const matchingLocations = campusLocations.filter(function (location) {
            return location.toLowerCase().includes(searchValue);
        });

        if (matchingLocations.length > 0) {

            searchMessage.textContent =
                "Found: " + matchingLocations.join(", ");

        } else {

            searchMessage.textContent =
                "No matching campus location found. Please try another name.";

        }

    });

}


// 4. AUTOMATIC COPYRIGHT YEAR

const currentYear = document.getElementById("current-year");

if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
}


// 5. CONSOLE MESSAGE

console.log("CampusWay application loaded successfully.");
console.log("Campus locations:", campusLocations.length);