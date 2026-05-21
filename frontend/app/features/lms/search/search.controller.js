import { lmsService }
    from "../lms.service.js";

let searchGrid;

export async function initSearchPage() {

    searchGrid =
        document.querySelector(".search-grid");

    loadCourses();
    setupFilters();
    setupSearch();
    setupCourseClick();
}

async function loadCourses() {

    try {

        
        searchGrid.innerHTML =
        `<p>Loading...</p>`;

        
        const params =
        new URLSearchParams(window.location.search);

        const stopWords = ["with", "for", "the", "a", "an", "of", "to"];
        
        const q = params.get("q") || "";
        const searchInput = document.querySelector(".search-input");

        if(searchInput){
            searchInput.value = q;
        }

        const sort =
            document.querySelector("#sortSelect")?.value || "";

        const minPrice =
            document.querySelector("#minPrice")?.value || "";

        const maxPrice =
            document.querySelector("#maxPrice")?.value || "";

        const categoryId =
            document.querySelector("#categorySelect")?.value || "";

        const rating =
            document.querySelector("#ratingSelect")?.value || "";

        const res =
            await lmsService.searchForCourse({
                q,
                minPrice,
                maxPrice,
                categoryId,
                rating,
                sort
            });

        document.querySelector("#resultsCount")
        .innerHTML =
        `${res.totalCourses || 0} results`;
        console.log(res);

        renderCourses(res.courses || []);

    } catch (err) {

        console.error(err);

        searchGrid.innerHTML =
            `<p>Failed to load courses</p>`;
    }
}

function renderCourses(courses) {

    if (!courses.length) {

        searchGrid.innerHTML = `
            <div class="empty-state">
                No courses found
            </div>
        `;

        return;
    }

    searchGrid.innerHTML =
        courses.map(course => `
            <div class="course-card">

                <h3>${course.title}</h3>

                <p>${course.description}</p>

                <p>₹${course.price}</p>

                <button
                    class="view-btn"
                    data-id="${course.id}"
                >
                    View Course
                </button>

            </div>
        `).join("");
}


function setupFilters() {

    document
        .querySelector("#applyFiltersBtn")
        .addEventListener("click", () => {

            loadCourses();
        });

    document
        .querySelector("#sortSelect")
        .addEventListener("change", () => {

            loadCourses();
        });
}


function setupSearch() {

    const searchInput =
        document.querySelector(".search-input");

    const searchBtn =
        document.querySelector(".search-btn");

    searchBtn.addEventListener("click", () => {

        const query =
            searchInput.value.trim();

        if (!query) return;

        window.location.href =
            `./search.html?q=${encodeURIComponent(query)}`;
    });

    searchInput.addEventListener("keydown", (e) => {

        if (e.key === "Enter") {

            const query =
                searchInput.value.trim();

            if (!query) return;

            window.location.href =
                `./search.html?q=${encodeURIComponent(query)}`;
        }
    });
}


function setupCourseClick() {

    searchGrid.addEventListener("click", (e) => {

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