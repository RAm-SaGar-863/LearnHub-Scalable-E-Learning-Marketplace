import * as service from "./courseCreateEditSubmit.service.js";
import * as view from "./courseCreateEditSubmit.view.js";

/* =========================
   STATE (minimal only)
========================= */

let courseId = null;

/* =========================
   INIT
========================= */

document.addEventListener("DOMContentLoaded", init);

async function init() {
    // optional: load draft or edit mode course
    // const course = await service.getCourse(courseId);
    // view.renderAll(course);

    try {

        bindEvents();

        const params = new URLSearchParams(window.location.search);
        courseId = params.get("id");

        const categories =
            await service.courseBuilderService.getCourseCategories();

        view.renderCategories(categories.data);

        if (courseId) {

            const course =
                await service.courseBuilderService.getFullCourse(courseId);

            view.populateCourseForm(course.data);
            view.renderModules(course.data.modules);
            view.updateReview(course.data);
        }

    } catch (err) {
        console.error(err);
    }

}

/* =========================
   EVENT BINDING
========================= */

function bindEvents() {

    document
        .getElementById("saveCourseBtn")
        .addEventListener("click", handleSaveCourse);

    document
        .getElementById("addModuleBtn")
        .addEventListener("click", handleAddModule);

    document
        .getElementById("modulesContainer")
        .addEventListener("click", handleModuleLessonActions);

    document.getElementById("backBtn").addEventListener("click", handleBackBtn);

    // document
    //     .getElementById("saveDraftBtn")
    //     .addEventListener("click", handleSaveDraft);

    document
        .getElementById("submitReviewBtn")
        .addEventListener("click", handleSubmit);
}

/* =========================
   COURSE
========================= */

async function handleSaveCourse() {

    const data = view.getCourseFormData();

    if (!data.title || !data.description || !data.category_id) {
        alert("Please fill required fields");
        return;
    }

    try {

        if (!courseId) {

            const res = await service.courseBuilderService.createCourse(data);
            courseId = res.id;

            alert("Course Created");

        } else {

            await service.courseBuilderService.updateCourse(courseId, data);

            alert("Course Updated");
        }

        view.updateReview(data);

    } catch (err) {
        console.error("Course save error:", err);
    }
}

/* =========================
   MODULE OPERATIONS
========================= */

async function handleAddModule() {

    if (!courseId) {
        alert("Please save course first");
        return;
    }

    try {

        const module = await service.courseBuilderService.createModule({
            courseId,
            title: "New Module"
        });

        view.appendModule(module);
        view.updateReviewCounts();

    } catch (err) {
        console.error("Add module error:", err);
    }
}



async function handleDeleteModule(moduleId) {

    await service.courseBuilderService.deleteModule(moduleId);
    
    view.removeModule(moduleId);
    view.updateReviewCounts();
}

async function handleEditModule(moduleId) {
    const currentTitle = view.getModuleTitle(moduleId);
    const newTitle = await view.showModuleModal(currentTitle);
    console.log("currenctTitle: ", currentTitle);
    console.log("newTitle: ", newTitle);
    
    if (!newTitle) return;

    const updated = await service.courseBuilderService.updateModule(moduleId, {
        title: newTitle
    });

    view.updateModule(updated.data);
}

/* =========================
   LESSON OPERATIONS
   ========================= */


async function handleAddLesson(moduleId) {

    const lessonData = await view.showLessonModal({mode: "add"});
    if (!lessonData) return;

    const lesson = await service.courseBuilderService.createLesson({
        module_id: moduleId,
        title: lessonData.title,
        is_preview: false,
        file: lessonData.file
    });

    console.log("lesson: ", lesson);
    
    
    view.appendLesson(moduleId, lesson.data || lesson);
    view.updateReviewCounts();
}



async function handleEditLesson(lessonId){
    const lesson = view.getLessonData(lessonId);
    
    if (!lesson) return;

    const lessonData = await view.showLessonModal({
        mode: "edit",
        title: lesson.title,
    });

    if (!lessonData) return;

    try{
        // update title
        const updated = await service.courseBuilderService.updateLessonMetadata(lessonId, {title: lessonData.title});
        console.log(lessonData);
        // replace pdf
        if (lessonData.file) {
            await service.courseBuilderService.updateLessonFile(lessonId, lessonData.file);
            alert("New File uploaded sucessfully!");
            console.log("New File uploaded sucessfully!");

        }

        
        // update UI
        
        view.updateLesson(
            lessonId,
            updated.data?.title || lessonData.title,
        );
    } catch (err){
        console.error("Edit lesson error:", err);
        alert("Failed to update lesson");
    }
}

async function handleDeleteLesson(lessonId){
    const confirmed = confirm("Are you sure want to delete this lesson?");
    
    if (!confirmed) return;
    
    try{
        await service.courseBuilderService.deleteLesson(lessonId);

        view.removeLesson(lessonId);
        view.updateReviewCounts();
    } catch (err){
        console.error("Delete lesson error: ", err);
        alert("Failed to delete lesson.");
    }
}


/* =========================
   MODULE & LESSON ACTIONS (event delegation)
========================= */

async function handleModuleLessonActions(e) {

    const btn = e.target.closest("[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    const moduleId = btn.dataset.moduleId;
    const lessonId = btn.dataset.lessonId;

    try {

        switch (action) {
            /* =========================
               MODULE ACTIONS
            ========================= */
            case "delete-module":
                await handleDeleteModule(moduleId);
                break;

            case "edit-module":
                await handleEditModule(moduleId);
                break;

            case "add-lesson":
                await handleAddLesson(moduleId);
                break;

            /* =========================
               LESSON ACTIONS
            ========================= */

            case "edit-lesson":
                await handleEditLesson(lessonId);
                break;
            
            case "delete-lesson":
                await handleDeleteLesson(lessonId);
                break;
        }

    } catch (err) {
        console.error("Module/lesson action error:", err);
    }
}

/* =========================
SUBMIT
========================= */

async function handleSubmit() {

    try {
        
        const snapshot = view.getFullSnapshot();
        
        await service.courseBuilderService.submitCourse(snapshot);
        
        alert("Submitted for review");
        
    } catch (err) {
        console.error(err);
        alert("Submission failed");
    }
}


/* =========================
Back btn
========================= */

function handleBackBtn(){
    window.location.href =
                    "/app/features/lms/instructor-Dashboard/instructorDashboard.html";
}
