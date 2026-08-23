/* =========================
COURSE FORM
========================= */

export function getCourseFormData() {
    
    return {
        
        title: document.getElementById("courseTitle").value.trim(),
        
        description: document
            .getElementById("courseDescription")
            .value
            .trim(),

        category_id: document
            .getElementById("courseCategory")
            .value,

            price: Number(
                document.getElementById("coursePrice").value || 0
        )
        
    };
    
}

export function renderCategories(categories) {
    
    const select =
    document.getElementById("courseCategory");
    
    select.innerHTML = "";
    console.log(categories);
    
    categories.forEach(category => {
        
        const option =
        document.createElement("option");
        
        option.value = category.id;
        option.textContent = category.name;
        
        select.appendChild(option);
        
    });
    
}

export function populateCourseForm(course){
    console.log("course populated Form called");
    document.getElementById("courseTitle").value = course.title || "";
    document.getElementById("courseDescription").value = course.description || "";
    document.getElementById("courseCategory").value = course.category_id || "";
    document.getElementById("coursePrice").value = course.price || 0;
}


/* =========================
       MODULES
   ========================= */

export function getModuleTitle(moduleId){
    const module = document.querySelector(`[data-module-id="${moduleId}"]`);

    return module.querySelector(".module-title").textContent;
}


export function appendModule(module) {
    
    const container =
        document.getElementById("modulesContainer");

    const div = document.createElement("div");

    div.className = "module-card";

    div.dataset.moduleId = module.id;
    
    div.innerHTML = `

        <div class="module-header">
        
            <h3 class="module-title">
            ${module.title}
            </h3>

            <div>      
                <button
                    data-action="edit-module"
                    data-module-id="${module.id}">
                        Edit
                </button>
                
                <button
                    data-action="delete-module"
                    data-module-id="${module.id}">
                        Delete
                </button>
                
                <button
                    data-action="add-lesson"
                    data-module-id="${module.id}">
                        Add Lesson
                </button>
    
            </div>
        </div>


        <div
            class="lesson-list"
            id="lesson-list-${module.id}">
        </div>
            
            `;
            
    container.appendChild(div);
            
}
        

export function removeModule(moduleId) {

    const module = document.querySelector(
        `[data-module-id="${moduleId}"]`
    );
    
    module?.remove();
    
}


export function updateModule(module) {
    const title = document.querySelector(
        `[data-module-id="${module.id}"] .module-title`
    );
    
    if (title)
        title.textContent = module.title;
    
}


export function showModuleModal(currentTitle = ""){
    const dialog = document.getElementById("moduleModal");
    const form = document.getElementById("moduleForm");
    const input = document.getElementById("moduleTitleInput");
    const cancelBtn = document.getElementById("cancelModuleBtn");
    
    input.value = currentTitle;
    
    dialog.showModal();
    
    return new Promise(resolve => {
        function cleanup(){
            form.removeEventListener("submit", onSubmit);
            cancelBtn.removeEventListener("click", onCancel);
        }
        
        function onSubmit(e){
            e.preventDefault();
            
            cleanup();
            dialog.close();
            
            resolve(input.value.trim());
        }

        function onCancel(){
            cleanup();
            dialog.close();

            resolve(null);
        }

        form.addEventListener("submit", onSubmit);
        cancelBtn.addEventListener("click", onCancel);
        

    });
}

export function renderModules(modules){
    const container = document.getElementById("modulesContainer");
    
    // container.innerHTML = "";
    
    modules.forEach((module) => {
        appendModule(module);
        
        module.lessons.forEach(lesson => {
            appendLesson(module.id, lesson);
        });

        
    });
}

/* =========================
   LESSONS
========================= */

export function appendLesson(moduleId, lesson) {
    
    const list =
    document.getElementById(`lesson-list-${moduleId}`);
    
    if (!list) return;
    
    const div = document.createElement("div");
    
    div.className = "lesson-item";
    
    div.dataset.lessonId = lesson.id;
    
    
    
    div.innerHTML = `
            <span class="lesson-title">
                ${lesson.title}
            </span>
            
            <div class="lesson-actions">
                <button 
                    data-action="edit-lesson"
                    data-lesson-id="${lesson.id}">
                    Edit
                </button>

                <button
                    data-action="delete-lesson"
                    data-lesson-id="${lesson.id}">
                    Delete
                </button>
            </div>
    `;

    list.appendChild(div);

}


export function showLessonModal({
    mode = "add",
    title = "",
} = {}){
    
    return new Promise((resolve) => {
        const dialog = document.getElementById("lessonModal");
        const form = document.getElementById("lessonForm");
        const modalTitle = document.getElementById("lessonModalTitle");
        const titleInput = document.getElementById("lessonTitleInput");
        const fileInput = document.getElementById("lessonFileInput");
        const cancelBtn = document.getElementById("cancelLessonBtn");
        const fileLabel = document.getElementById("lessonFileLabel");
        const fileHelp = document.getElementById("lessonFileHelp");
        
        // Reset previous values
        form.reset();
        
        /*
        =========================
        ADD MODE
        =========================
        */

        if (mode === "add"){
            modalTitle.textContent = "Add Lesson";
            titleInput.value = "";
            fileInput.required = true;
            fileLabel.textContent = "PDF File";
            fileHelp.hidden = true;
        }
        
        /*
        =========================
        EDIT MODE
        =========================
        */

        if (mode === "edit"){
            modalTitle.textContent = "Edit Lesson";
            titleInput.value = title;
            fileInput.required = false;
            fileLabel.textContent = "Replace PDF (optional)";
            fileHelp.hidden = false;
        }
        
        
        
        dialog.showModal();
        
        function cleanup(){
            form.removeEventListener("submit", onSubmit);
            cancelBtn.removeEventListener("click", onCancel);
        }

        function onSubmit(e){
            e.preventDefault();

            const lessonTitle = titleInput.value.trim();
            const file = fileInput.files[0] || null;

            if (!lessonTitle){
                alert("Please enter a lesson title");
                return;
            }

            if (mode === "add" && !file){
                alert("please choose a PDF");
                return;
            }
            
            cleanup();
            dialog.close();
            
            resolve({title: lessonTitle, file: file});
        }
        
        
        function onCancel(){
            cleanup();
            dialog.close();
            resolve(null);
        }
        
        form.addEventListener("submit", onSubmit);
        cancelBtn.addEventListener("click", onCancel);
    });
}




export function getLessonData(lessonId){
    const lesson = document.querySelector(`[data-lesson-id="${lessonId}"]`);
    if (!lesson) return null;
    
    return {
        title: lesson.querySelector(".lesson-title")?.textContent.trim(),
    };
}

export function updateLesson(
    lessonId,
    title,
) {

    const lesson =
    document.querySelector(
        `[data-lesson-id="${lessonId}"]`
    );


    if (!lesson) return;
    
    
    const titleElement =
    lesson.querySelector(
        ".lesson-title"
    );
        
        
    if (titleElement) {
        
        titleElement.textContent =
        title;
        
    }
    
    
}


export function removeLesson(lessonId){
    const lesson = document.querySelector(`[data-lesson-id="${lessonId}"]`);
    
    lesson?.remove();
}

/* =========================
   SNAPSHOT
========================= */

export function getFullSnapshot() {

    const course = getCourseFormData();
    
    const modules = [];
    
    document
    .querySelectorAll(".module-card")
    .forEach(module => {
        
        const moduleId = module.dataset.moduleId;
        
        const title = module.querySelector(".module-title").textContent;
        
        const lessons = [];
        
        module
        .querySelectorAll(".lesson-item")
        .forEach(lesson => {

            lessons.push({

                id: lesson.dataset.lessonId,

                        title: lesson.querySelector(".lesson-title").textContent
                        
                    });
                    
                });
                
                modules.push({

                id: moduleId,

                title,

                lessons

            });

        });

    return {

        ...course,

        modules
        
    };
    
}

/* =========================
   REVIEW
========================= */

export function updateReview(course) {

    document.getElementById("reviewTitle").textContent =
        course.title || "-";

    const category =
        document.getElementById("courseCategory");

    document.getElementById("reviewCategory").textContent =
        category.options[category.selectedIndex]?.text || "-";

    document.getElementById("reviewPrice").textContent =
        course.price || 0;

    updateReviewCounts();

}


export function updateReviewCounts() {

    const modules =
        document.querySelectorAll(".module-card").length;

    const lessons =
        document.querySelectorAll(".lesson-item").length;

    document.getElementById("reviewModules").textContent =
        modules;

    document.getElementById("reviewLessons").textContent =
        lessons;

}