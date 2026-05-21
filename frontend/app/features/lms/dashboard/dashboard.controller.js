// features/lms/dashboard/dashboard.controller.js

import { lmsService } from "../lms.service.js";

let courseGrid;
let searchInput;
let allCourses = [];
let isLoading = false;

export async function initDashboard() {
    courseGrid = document.querySelector(".course-grid");
    searchInput = document.querySelector(".lms-search");
    

    if (!courseGrid) {
        console.error("course-grid not found");
        return;
    }

    await loadCourses();
    setupSearch();
    setupCourseClick();
}

// 📦 Fetch courses from API
async function loadCourses() {
    if (isLoading) return;
    isLoading = true;

    try {
        courseGrid.innerHTML = `
            <div class="loading">
                <p>Loading courses...</p>
            </div>
        `;

        const res = await lmsService.getCourses();

        allCourses = res.data || [];
        renderCourses(allCourses);

    } catch (err) {
        console.error("Failed to load courses:", err);
        courseGrid.innerHTML = `
            <p>Failed to load courses</p>
            <button id="retryBtn">Retry</button>
        `;
    } finally {
        isLoading = false;
    }
}

let isEmptyState = false;
// 🎨 Render UI
function renderCourses(courses) {

    if (!courses.length) {

        if (isEmptyState) return

        isEmptyState = true;

        const isSearching = searchInput?.value;

        courseGrid.innerHTML = `
            <div class="empty-state">
                <p>${isSearching ? "No matching courses found" : "No courses available"}</p>
                ${isSearching ? "<small>Try a different keyword</small>" : ""}
            </div>
        `;

        return;
    }

    // ✅ reset when we have data again
    isEmptyState = false;

    courseGrid.innerHTML = courses.map(course => `
        <div class="course-card">
            <h3>${course.title}</h3>
            <p>${course.description}</p>
            <button data-id="${course.id}" class="view-btn">View Course</button>
        </div>
    `).join("");
}

// 🔍 Search functionality
let debounceTimer;

let lastSearch = "";

function setupSearch() {
    if (!searchInput) return;

    const searchBtn = document.querySelector(".search-btn");

        // 🔍 Enter key
    searchInput.addEventListener("keydown", (e) => {

        if (e.key === "Enter") {
            redirectToSearch();
        }

    });

    // 🔍 Search button click
    searchBtn?.addEventListener("click", () => {
        redirectToSearch();
    });
}




function setupCourseClick() {

    courseGrid.addEventListener("click", (e) => {

        const button =
            e.target.closest(".view-btn");

        if (button) {

            const id =
                button.dataset.id;

            window.location.href =
                `../course-details/course-details.html?id=${id}`;
        }
    });
}

function redirectToSearch() {

    const query = searchInput.value.trim();

    // optional
    if (!query) return;

    // encode for URL safety
    const encodedQuery = encodeURIComponent(query);

    window.location.href =
        `../search/search.html?q=${encodedQuery}`;
}