'use strict';

const fs = require("fs");
const path = require("path");


const lessonServices = require("./lessonServices");
const moduleServices = require("./moduleServices");


//Async PDF validation (no delete here)
exports.validatePDF = async (filePath) => {

    let fd;
    try {
        fd = await fs.promises.open(filePath, "r");
        const buffer = Buffer.alloc(4);
    
        await fd.read(buffer, 0, 4, 0);
    
        const header = buffer.toString("utf8");
    
        if (!header.includes("%PDF")) {
            // await fs.promises.unlink(filePath);
            throw new Error("Invalid PDF file");
        }
    } finally {
        if (fd) {
            await fd.close();
        }
    }
};

exports.processingAndStoreingFile = async (fileData, module_id) => {
    const result = await processAndStoreFile(fileData, module_id);
    return result;
} 

const processAndStoreFile = async (fileData, module_id) => {
    try {
        // Validate temp file exists
        try {
            await fs.promises.access(fileData.tempPath);
        } catch {
            throw new Error("Temp file missing");
        }

        // Validate PDF
        await exports.validatePDF(fileData.tempPath);

        // validate file size
        const stats = await fs.promises.stat(fileData.tempPath);
        if (stats.size > 10 * 1024 * 1024){
            throw new Error("File too large (max 10MB)");
        }

        // Validate Module
        const module = await moduleServices.getModuleById(module_id);
        if (!module) {
            throw new Error(`Module ${module_id} not found`);
        }

        // safe filename
        const safeFilename = path.basename(fileData.filename);
        const uniqueName = `${Date.now()}-${safeFilename}`;

        // build paths
        const baseDir = path.resolve(__dirname, "../../private_storage");

        const finalDir = path.join(
            baseDir,
            "courses",
            `course_${module.course_id}`,
            `module_${module_id}`
        );

        await fs.promises.mkdir(finalDir, { recursive: true });

        const relativePath = path.join(
            "courses",
            `course_${module.course_id}`,
            `module_${module_id}`,
            uniqueName
        );

        const absolutePath = path.join(baseDir, relativePath);
        const normalizedPath = relativePath.split(path.sep).join("/");

        // move file safely
        await fs.promises.copyFile(fileData.tempPath, absolutePath);
        await fs.promises.unlink(fileData.tempPath);

        return {normalizedPath, absolutePath};

    } catch (err) {
        // cleanup temp file
        try {
            await fs.promises.unlink(fileData.tempPath);
        } catch {}

        throw err;
    }
};

exports.createLessonWithFile = async ({
    title,
    module_id,
    order_index,
    is_preview,
    fileData
}) => {
        let fileResult;
        try {

            fileResult = await processAndStoreFile(fileData, module_id);

            // DB insert
            const lesson = await lessonServices.createLesson({
                module_id,
                title,
                content_url: fileResult.normalizedPath,
                order_index,
                is_preview
            });

            return lesson;

        } catch (err) {
            if (fileResult?.absolutePath) {
                try {
                    await fs.promises.unlink(fileResult.absolutePath);
                } catch {}
            }
            console.log("Create lesson error: ", err);
            throw err;
        }
};




exports.deleteFile =  async (oldIndex, id, content_url) => {

    if (!oldIndex || !id || !content_url){
        throw err;
    }

    //3. Delete file
    const baseDir = path.resolve(__dirname, "../../private_storage");
    const filePath = path.resolve(baseDir, content_url);

    if (filePath.startsWith(baseDir) && fs.existsSync(filePath)){
        await fs.promises.unlink(filePath);
    }
};