// import { getCourseById } from "../../../../../backend/services/courseServices.js";
import { apiRequest } from "../../../core/api/api.client.js";


export const courseBuilderService = {

    /* =========================
       COURSE APIs
    ========================= */

    createCourse: (data) =>
        apiRequest("/courses", {
            method: "POST",
            body: JSON.stringify(data)
        }),

    updateCourse: (courseId, data) =>
        apiRequest(`/courses/${courseId}`, {
            method: "PUT",
            body: JSON.stringify(data)
        }),

    getCourseCategories: () => 
        apiRequest("/courses/categories"),

    deleteCourse: (courseId) =>
        apiRequest(`/courses/${courseId}`, {
            method: "DELETE"
        }),
    
    getFullCourse: (courseId) => 
        apiRequest(`/courses/${courseId}/full`),


    /* =========================
       MODULE APIs
    ========================= */

    createModule: (data) =>
        apiRequest("/modules", {
            method: "POST",
            body: JSON.stringify(data)
        }),

    updateModule: (moduleId, data) =>
        apiRequest(`/modules/${moduleId}`, {
            method: "PATCH",
            body: JSON.stringify(data)
        }),

    deleteModule: (moduleId) =>
        apiRequest(`/modules/${moduleId}`, {
            method: "DELETE"
        }),

    getModulesByCourseId: (courseId) =>
        apiRequest(`/modules/course/${courseId}`),


    /* =========================
       LESSON APIs
    ========================= */

    createLesson: (data) =>{

        const formData = new FormData();

        formData.append(
            "metadata",
            JSON.stringify({
                module_id: data.module_id,
                title: data.title,
                is_preview: data.is_preview
            })
        );

        formData.append("file", data.file);
    
        return apiRequest("/lessons/upload", {
            method: "POST",
            body: formData,
            isFormData: true
        })
    },


    updateLessonMetadata: (lessonId, data) =>
        apiRequest(`/lessons/${lessonId}/data`, {
            method: "PATCH",
            body: JSON.stringify(data)
        }),

    deleteLesson: (lessonId) =>
        apiRequest(`/lessons/${lessonId}`, {
            method: "DELETE"
        }),

    getLessonsByModuleId: (moduleId) =>
        apiRequest(`/lessons/module/${moduleId}`),


    /* =========================
       FILE UPdate (VIDEO / ASSETS)
    ========================= */

    updateLessonFile: (lessonId, file) => {

        const formData = new FormData();
        formData.append("file", file);

        return apiRequest(`/lessons/${lessonId}/file`, {
            method: "PATCH",
            body: formData,
            isFormData: true
        });
    },


    /* =========================
            SUBMIT
    ========================= */

    // saveDraft: (data) =>
    //     apiRequest("/courses/draft", {
    //         method: "POST",
    //         body: data
    //     }),

    submitCourse: (courseId) =>
        apiRequest(`/courses/${courseId}/submit`, {
            method: "POST"
        })
};