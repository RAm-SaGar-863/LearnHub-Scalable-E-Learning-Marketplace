'use strict';

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const db = require("../config/db");
const lessonServices = require("./lessonServices");
const draftLessonServices = require("./draftLessonServices");

const STORAGE_ROOT = path.resolve(
    process.env.PRIVATE_STORAGE_ROOT ||
    path.resolve(__dirname, "../../private_storage")
);

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_RETRIES = 10;
const WORKER_LEASE_MINUTES = 10;
const HEARTBEAT_INTERVAL_MS = Math.floor(
    (WORKER_LEASE_MINUTES * 60 * 1000) / 3
);

// --------------------------------------------------
// 1. PATH HELPERS
// --------------------------------------------------

const getAbsolutePath = (storageKey) => {
    if (typeof storageKey !== "string" || !storageKey.trim()) {
        throw new Error("A valid storage key is required");
    }

    if (path.isAbsolute(storageKey) || storageKey.includes("\0")) {
        throw new Error("Invalid storage key");
    }

    const absolutePath = path.resolve(
        STORAGE_ROOT,
        ...storageKey.split(/[\\/]+/)
    );

    const relativePath = path.relative(STORAGE_ROOT, absolutePath);

    if (
        !relativePath ||
        relativePath === ".." ||
        relativePath.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relativePath)
    ) {
        throw new Error("Invalid storage key");
    }

    return absolutePath;
};

const getStorageKey = (absolutePath) => {
    const resolvedPath = path.resolve(absolutePath);
    const relativePath = path.relative(STORAGE_ROOT, resolvedPath);

    if (
        !relativePath ||
        relativePath === ".." ||
        relativePath.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relativePath)
    ) {
        throw new Error("Temporary upload must be inside PRIVATE_STORAGE_ROOT");
    }

    return relativePath.split(path.sep).join("/");
};

const generateStorageKey = (sha256) => {
    if (typeof sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(sha256)){
        throw new Error("Invalid SHA-256 hash");
    }

    return path.posix.join("objects", sha256.slice(0, 2), `${sha256}.pdf`);

}

// --------------------------------------------------
// 2. VALIDATION AND HASHING
// --------------------------------------------------

exports.validatePDF = async (filePath) => {
    const handle = await fs.promises.open(filePath, "r");

    try {
        const buffer = Buffer.alloc(5);
        const { bytesRead } = await handle.read(buffer, 0, 5, 0);

        if (bytesRead !== 5 || buffer.toString("ascii") !== "%PDF-") {
            throw new Error("Invalid PDF file");
        }
    } finally {
        await handle.close();
    }
};

const validateFile = async (fileData) => {
    if (!fileData?.tempPath) {
        throw new Error("Temporary file path is required");
    }

    await fs.promises.access(fileData.tempPath);
    const stats = await fs.promises.stat(fileData.tempPath);

    if (!stats.isFile()) {
        throw new Error("Uploaded file is invalid");
    }

    if (stats.size === 0 || stats.size > MAX_FILE_SIZE) {
        throw new Error("File size must be between 1 byte and 10 MB");
    }


    await exports.validatePDF(fileData.tempPath);
    return stats;
};

const generateSHA256 = async (filePath) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);

    for await (const chunk of stream) {
        hash.update(chunk);
    }

    return hash.digest("hex");
};

const fileExists = async (filePath) => {
    try {
        await fs.promises.access(filePath);
        return true;
    } catch (err) {
        if (err.code === "ENOENT") return false;
        throw err;
    }
};

const verifyFile = async (filePath, expectedHash) => {
    if (!(await fileExists(filePath))) return false;

    const actualHash = await generateSHA256(filePath);

    if (actualHash !== expectedHash) {
        throw new Error(`SHA-256 verification failed for ${filePath}`);
    }

    return true;
};

// --------------------------------------------------
// 3. LEASE HELPERS
// --------------------------------------------------

const assertLease = (result, message = "Worker lease was lost") => {
    if (result.rowCount !== 1) {
        const err = new Error(message);
        err.code = "LEASE_LOST";
        throw err;
    }
};

const renewOperationLease = async (operation) => {
    const result = await db.query(
        `
        UPDATE storage.file_operations
        SET locked_at = NOW()
        WHERE id = $1
          AND locked_by = $2
          AND lease_token = $3
          AND status IN ('PENDING', 'FILE_COMPLETED')
        `,
        [operation.id, operation.locked_by, operation.lease_token]
    );

    assertLease(result);
};

const renewGCLease = async (job) => {
    const result = await db.query(
        `
        UPDATE storage.file_gc_queue
        SET locked_at = NOW()
        WHERE id = $1
          AND locked_by = $2
          AND lease_token = $3
          AND status = 'PROCESSING'
        `,
        [job.id, job.locked_by, job.lease_token]
    );

    assertLease(result, "GC job lease was lost");
};

const withHeartbeat = async (renew, work) => {
    let heartbeatError = null;
    let heartbeatRunning = false;

    const timer = setInterval(async () => {
        if (heartbeatRunning || heartbeatError) return;

        heartbeatRunning = true;
        try {
            await renew();
        } catch (err) {
            heartbeatError = err;
        } finally {
            heartbeatRunning = false;
        }
    }, HEARTBEAT_INTERVAL_MS);

    timer.unref?.();

    try {
        const result = await work();

        if (heartbeatError) throw heartbeatError;
        return result;
    } finally {
        clearInterval(timer);
    }
};

// --------------------------------------------------
// 4. PHYSICAL FILE STORAGE
// --------------------------------------------------

const storePhysicalFile = async ({
    sourceKey,
    destinationKey,
    expectedHash,
    operationId
}) => {
    const source = getAbsolutePath(sourceKey);
    const destination = getAbsolutePath(destinationKey);

    await fs.promises.mkdir(path.dirname(destination), { recursive: true });

    // Supports recovery after a crash that happened after copying.
    if (await fileExists(destination)) {
        await verifyFile(destination, expectedHash);

        if (await fileExists(source)) {
            await fs.promises.unlink(source);
        }
        return;
    }

    if (!(await fileExists(source))) {
        throw new Error("Both staging source and destination files are missing");
    }

    await verifyFile(source, expectedHash);

    // Unique temporary name avoids collisions with previous attempts.
    const tempDestination =
        `${destination}.${operationId}.${crypto.randomUUID()}.tmp`;

    try {
        await fs.promises.copyFile(
            source,
            tempDestination,
            fs.constants.COPYFILE_EXCL
        );

        await verifyFile(tempDestination, expectedHash);

        try {
            // Atomic hard-link creation; never overwrites an object.
            await fs.promises.link(tempDestination, destination);
        } catch (err) {
            if (err.code !== "EEXIST") throw err;
            await verifyFile(destination, expectedHash);
        }
    } finally {
        await fs.promises.unlink(tempDestination).catch((err) => {
            if (err.code !== "ENOENT") throw err;
        });
    }

    await verifyFile(destination, expectedHash);

    await fs.promises.unlink(source).catch((err) => {
        if (err.code !== "ENOENT") throw err;
    });
};

// --------------------------------------------------
// 5. REGISTER STORE OPERATION
// --------------------------------------------------

const registerStoreOperation = async ({
    sha256,
    storageKey,
    sourceKey,
    sizeBytes,
    mimeType,
    workerId
}) => {
    const client = await db.connect();
    const leaseToken = crypto.randomUUID();

    try {
        await client.query("BEGIN");

        const inserted = await client.query(
            `
            INSERT INTO storage.file_contents (
                sha256,
                storage_key,
                mime_type,
                size_bytes,
                storage_state
            )
            VALUES ($1, $2, $3, $4, 'STORING')
            ON CONFLICT (sha256) DO NOTHING
            RETURNING id, storage_key, storage_state
            `,
            [sha256, storageKey, mimeType, sizeBytes]
        );

        if (inserted.rowCount === 1) {
            const content = inserted.rows[0];

            const operation = await client.query(
                `
                INSERT INTO storage.file_operations (
                    content_id,
                    operation_type,
                    source_key,
                    destination_key,
                    expected_sha256,
                    status,
                    locked_at,
                    locked_by,
                    lease_token
                )
                VALUES ($1, 'STORE', $2, $3, $4, 'PENDING', NOW(), $5, $6)
                RETURNING id
                `,
                [
                    content.id,
                    sourceKey,
                    storageKey,
                    sha256,
                    workerId,
                    leaseToken
                ]
            );

            await client.query("COMMIT");

            return {
                isNew: true,
                contentId: content.id,
                storageKey: content.storage_key,
                operationId: operation.rows[0].id,
                workerId,
                leaseToken
            };
        }

        // Another transaction may have inserted this SHA.
        // Lock the canonical content row before deciding whether to reuse it.
        const existing = await client.query(
            `
            SELECT id, storage_key, storage_state, ever_published
            FROM storage.file_contents
            WHERE sha256 = $1
            FOR UPDATE
            `,
            [sha256]
        );

        if (!existing.rowCount) {
            throw new Error("Unable to retrieve existing file metadata");
        }

        const content = existing.rows[0];

        if (content.storage_state !== "ACTIVE") {
            const err = new Error(
                `File is ${content.storage_state}; retry after processing completes`
            );
            err.code = "FILE_NOT_ACTIVE";
            throw err;
        }

        // Cancel delayed GC while holding the content-row lock.
        await client.query(
            `DELETE FROM storage.file_gc_queue WHERE content_id = $1`,
            [content.id]
        );

        await client.query("COMMIT");

        return {
            isNew: false,
            contentId: content.id,
            storageKey: content.storage_key
        };
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 6. UPDATE AND FINALIZE STORE OPERATION
// --------------------------------------------------

const updateOperationStatus = async (
    operation,
    status,
    errorMessage = null
) => {
    const result = await db.query(
        `
        UPDATE storage.file_operations
        SET status = $1,
            last_error = $2,
            retry_count = CASE
                WHEN $1 = 'FAILED' THEN retry_count + 1
                ELSE retry_count
            END,
            locked_at = CASE
                WHEN $1 IN ('FAILED', 'COMPLETED') THEN NULL
                ELSE locked_at
            END,
            locked_by = CASE
                WHEN $1 IN ('FAILED', 'COMPLETED') THEN NULL
                ELSE locked_by
            END,
            lease_token = CASE
                WHEN $1 IN ('FAILED', 'COMPLETED') THEN NULL
                ELSE lease_token
            END
        WHERE id = $3
          AND locked_by = $4
          AND lease_token = $5
        `,
        [
            status,
            errorMessage,
            operation.id,
            operation.locked_by,
            operation.lease_token
        ]
    );

    assertLease(result);
};

const finalizeStoreOperation = async (operation) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        const op = await client.query(
            `
            SELECT id, content_id
            FROM storage.file_operations
            WHERE id = $1
              AND operation_type = 'STORE'
              AND locked_by = $2
              AND lease_token = $3
              AND status = 'FILE_COMPLETED'
            FOR UPDATE
            `,
            [
                operation.id,
                operation.locked_by,
                operation.lease_token
            ]
        );

        assertLease(op, "STORE operation lease was lost");

        const content = await client.query(
            `
            SELECT id, storage_state
            FROM storage.file_contents
            WHERE id = $1
            FOR UPDATE
            `,
            [op.rows[0].content_id]
        );

        if (
            !content.rowCount ||
            content.rows[0].storage_state !== "STORING"
        ) {
            throw new Error("File is not in STORING state");
        }

        await client.query(
            `
            UPDATE storage.file_contents
            SET storage_state = 'ACTIVE',
                updated_at = NOW()
            WHERE id = $1
            `,
            [content.rows[0].id]
        );

        await client.query(
            `
            UPDATE storage.file_operations
            SET status = 'COMPLETED',
                locked_at = NULL,
                locked_by = NULL,
                lease_token = NULL,
                last_error = NULL,
                updated_at = NOW()
            WHERE id = $1
            `,
            [operation.id]
        );

        await client.query("COMMIT");
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 7. PROCESS UPLOADED FILE
// --------------------------------------------------

exports.processAndStoreFile = async (fileData, workerId = "upload-worker") => {
    let registration = null;

    try {
        const stats = await validateFile(fileData);

        const sha256 = await generateSHA256(fileData.tempPath);
        const storageKey = generateStorageKey(sha256);
        const sourceKey = getStorageKey(fileData.tempPath);

        registration = await registerStoreOperation({
            sha256,
            storageKey,
            sourceKey,
            sizeBytes: stats.size,
            mimeType: fileData.mimetype || "application/pdf",
            workerId
        });

        // Existing ACTIVE file: verify the canonical physical object.
        if (!registration.isNew) {
            const destination = getAbsolutePath(registration.storageKey);

            await verifyFile(destination, sha256);

            await fs.promises.unlink(fileData.tempPath).catch(() => {});

            return {
                fileId: registration.contentId,
                storageKey: registration.storageKey,
                sha256,
                isDuplicate: true
            };
        }

        const operation = {
            id: registration.operationId,
            locked_by: registration.workerId,
            lease_token: registration.leaseToken
        };

        await withHeartbeat(
            () => renewOperationLease(operation),
            async () => {
                await storePhysicalFile({
                    sourceKey,
                    destinationKey: registration.storageKey,
                    expectedHash: sha256,
                    operationId: registration.operationId
                });

                await updateOperationStatus(operation, "FILE_COMPLETED");
                await finalizeStoreOperation(operation);
            }
        );

        return {
            fileId: registration.contentId,
            storageKey: registration.storageKey,
            sha256,
            isDuplicate: false
        };
    } catch (err) {
        // If registration failed, remove the temporary upload.
        if (!registration && fileData?.tempPath) {
            await fs.promises.unlink(fileData.tempPath).catch(() => {});
        }

        throw err;
    }
};

// --------------------------------------------------
// 8. CLAIM FILE OPERATIONS
// --------------------------------------------------

const claimFileOperation = async (workerId, batchSize = 10) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `
            WITH candidates AS (
                SELECT id
                FROM storage.file_operations
                WHERE status IN ('PENDING', 'FILE_COMPLETED', 'FAILED')
                  AND (
                    locked_at IS NULL
                    OR locked_at < NOW() - INTERVAL '10 minutes'
                  )
                  AND retry_count < $2
                ORDER BY created_at
                FOR UPDATE SKIP LOCKED
                LIMIT $1
            )
            UPDATE storage.file_operations AS op
            SET locked_at = NOW(),
                locked_by = $3,
                lease_token = gen_random_uuid(),
                status = CASE
                    WHEN op.status = 'FAILED' THEN 'PENDING'
                    ELSE op.status
                END,
                updated_at = NOW()
            FROM candidates
            WHERE op.id = candidates.id
            RETURNING op.*
            `,
            [batchSize, MAX_RETRIES, workerId]
        );

        await client.query("COMMIT");

        return result.rows;
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 9. PROCESS A CLAIMED STORE OPERATION
// --------------------------------------------------

const processStoreOperation = async (operation) => {
    const sourceKey = operation.source_key;
    const destinationKey = operation.destination_key;

    await withHeartbeat(
        () => renewOperationLease(operation),
        async () => {
            if (operation.status === "FILE_COMPLETED") {
                // Physical file was already copied.
                await verifyFile(
                    getAbsolutePath(destinationKey),
                    operation.expected_sha256
                );
            } else {
                await storePhysicalFile({
                    sourceKey,
                    destinationKey,
                    expectedHash: operation.expected_sha256,
                    operationId: operation.id
                });

                await updateOperationStatus(
                    operation,
                    "FILE_COMPLETED"
                );
            }

            await finalizeStoreOperation(operation);
        }
    );
};

// --------------------------------------------------
// 10. PROCESS FILE OPERATION BATCH
// --------------------------------------------------

exports.runFileOperationBatch = async (
    workerId = `file-worker-${process.pid}`,
    batchSize = 10
) => {
    const operations = await claimFileOperation(workerId, batchSize);

    const results = [];

    for (const operation of operations) {
        try {
            if (operation.operation_type === "STORE") {
                await processStoreOperation(operation);
            } else if (operation.operation_type === "DELETE") {
                await processDeleteOperation(operation);
            }

            results.push({
                operationId: operation.id,
                success: true
            });
        } catch (err) {
            await updateOperationStatus(
                operation,
                "FAILED",
                err.message
            ).catch(() => {});

            results.push({
                operationId: operation.id,
                success: false,
                error: err.message
            });
        }
    }

    return results;
};


// --------------------------------------------------
// 11. REGISTER DELETE OPERATION
// --------------------------------------------------

const registerDeleteOperation = async (client, content) => {
    const result = await client.query(
        `
        INSERT INTO storage.file_operations (
            content_id,
            operation_type,
            destination_key,
            expected_sha256,
            status
        )
        VALUES ($1, 'DELETE', $2, $3, 'PENDING')
        RETURNING *
        `,
        [
            content.id,
            content.storage_key,
            content.sha256
        ]
    );

    return result.rows[0];
};

// --------------------------------------------------
// 12. FINALIZE DELETE OPERATION
// --------------------------------------------------

const finalizeDeleteOperation = async (operation) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        const op = await client.query(
            `
            SELECT *
            FROM storage.file_operations
            WHERE id = $1
              AND operation_type = 'DELETE'
              AND locked_by = $2
              AND lease_token = $3
              AND status = 'FILE_COMPLETED'
            FOR UPDATE
            `,
            [
                operation.id,
                operation.locked_by,
                operation.lease_token
            ]
        );

        assertLease(op, "DELETE operation lease was lost");

        const content = await client.query(
            `
            SELECT *
            FROM storage.file_contents
            WHERE id = $1
            FOR UPDATE
            `,
            [op.rows[0].content_id]
        );

        if (!content.rowCount) {
            throw new Error("File metadata not found");
        }

        const file = content.rows[0];

        if (file.ever_published) {
            throw new Error("Published files cannot be deleted");
        }

        const references = await client.query(
            `
            SELECT
                EXISTS (
                    SELECT 1
                    FROM lms.lessons
                    WHERE file_id = $1
                )
                OR EXISTS (
                    SELECT 1
                    FROM lms.lesson_drafts
                    WHERE file_id = $1
                )
                OR EXISTS (
                    SELECT 1
                    FROM lms.course_version_files
                    WHERE file_id = $1
                ) AS has_references
            `,
            [file.id]
        );

        if (references.rows[0].has_references) {
            throw new Error("File still has references");
        }

        await client.query(
            `DELETE FROM storage.file_operations WHERE content_id = $1`,
            [file.id]
        );

        await client.query(
            `DELETE FROM storage.file_contents WHERE id = $1`,
            [file.id]
        );

        await client.query("COMMIT");
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 13. PROCESS DELETE OPERATION
// --------------------------------------------------

const processDeleteOperation = async (operation) => {
    await withHeartbeat(
        () => renewOperationLease(operation),
        async () => {
            const absolutePath = getAbsolutePath(
                operation.destination_key
            );

            // A missing file means a previous attempt already deleted it.
            if (await fileExists(absolutePath)) {
                await verifyFile(
                    absolutePath,
                    operation.expected_sha256
                );

                await fs.promises.unlink(absolutePath);
            }

            await updateOperationStatus(
                operation,
                "FILE_COMPLETED"
            );

            await finalizeDeleteOperation({
                ...operation,
                status: "FILE_COMPLETED"
            });
        }
    );
};

// --------------------------------------------------
// 14. RECOVER INCOMPLETE OPERATIONS
// --------------------------------------------------

exports.runFileRecoveryBatch = async (
    workerId = `recovery-worker-${process.pid}`,
    batchSize = 10
) => {
    return exports.runFileOperationBatch(workerId, batchSize);
};

// --------------------------------------------------
// 15. SCHEDULE FILE GARBAGE COLLECTION
// --------------------------------------------------

exports.scheduleFileGC = async (client, fileId) => {
    const content = await client.query(
        `
        SELECT id, ever_published, storage_state
        FROM storage.file_contents
        WHERE id = $1
        FOR UPDATE
        `,
        [fileId]
    );

    if (!content.rowCount) return false;

    const file = content.rows[0];

    if (file.ever_published || file.storage_state !== "ACTIVE") {
        return false;
    }

    const references = await client.query(
        `
        SELECT
            EXISTS (
                SELECT 1 FROM lms.lessons WHERE file_id = $1
            )
            OR EXISTS (
                SELECT 1 FROM lms.lesson_drafts WHERE file_id = $1
            )
            OR EXISTS (
                SELECT 1 FROM lms.course_version_files WHERE file_id = $1
            ) AS has_references
        `,
        [fileId]
    );

    if (references.rows[0].has_references) return false;

    await client.query(
        `
        INSERT INTO storage.file_gc_queue (content_id)
        VALUES ($1)
        ON CONFLICT (content_id)
        DO UPDATE SET
            status = 'PENDING',
            scheduled_at = NOW() + INTERVAL '24 hours'
        `,
        [fileId]
    );

    return true;
};

// --------------------------------------------------
// 16. CLAIM GARBAGE COLLECTION JOBS
// --------------------------------------------------

const claimGCJobs = async (
    workerId,
    batchSize = 10
) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `
            WITH candidates AS (
                SELECT id
                FROM storage.file_gc_queue
                WHERE status IN ('PENDING', 'FAILED', 'PROCESSING')
                  AND scheduled_at <= NOW()
                  AND (
                    locked_at IS NULL
                    OR locked_at < NOW() - INTERVAL '10 minutes'
                  )
                  AND retry_count < $2
                ORDER BY scheduled_at
                FOR UPDATE SKIP LOCKED
                LIMIT $1
            )
            UPDATE storage.file_gc_queue AS gc
            SET status = 'PROCESSING',
                locked_at = NOW(),
                locked_by = $3,
                lease_token = gen_random_uuid(),
                updated_at = NOW()
            FROM candidates
            WHERE gc.id = candidates.id
            RETURNING gc.*
            `,
            [batchSize, MAX_RETRIES, workerId]
        );

        await client.query("COMMIT");

        return result.rows;
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 17. MARK GC JOB FAILED
// --------------------------------------------------

const markGCJobFailed = async (job, error) => {
    const result = await db.query(
        `
        UPDATE storage.file_gc_queue
        SET status = 'FAILED',
            retry_count = retry_count + 1,
            last_error = $1,
            locked_at = NULL,
            locked_by = NULL,
            lease_token = NULL,
            updated_at = NOW()
        WHERE id = $2
          AND locked_by = $3
          AND lease_token = $4
        `,
        [
            error.message,
            job.id,
            job.locked_by,
            job.lease_token
        ]
    );

    assertLease(result, "GC job lease was lost");
};

// --------------------------------------------------
// 18. PROCESS ONE GC JOB
// --------------------------------------------------

const processGCJob = async (job) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        const lockedJob = await client.query(
            `
            SELECT *
            FROM storage.file_gc_queue
            WHERE id = $1
              AND status = 'PROCESSING'
              AND locked_by = $2
              AND lease_token = $3
            FOR UPDATE
            `,
            [job.id, job.locked_by, job.lease_token]
        );

        assertLease(lockedJob, "GC job lease was lost");

        const contentResult = await client.query(
            `
            SELECT *
            FROM storage.file_contents
            WHERE id = $1
            FOR UPDATE
            `,
            [job.content_id]
        );

        if (!contentResult.rowCount) {
            await client.query(
                `DELETE FROM storage.file_gc_queue WHERE id = $1`,
                [job.id]
            );

            await client.query("COMMIT");
            return { skipped: true, reason: "File metadata not found" };
        }

        const file = contentResult.rows[0];

        if (
            file.ever_published ||
            file.storage_state !== "ACTIVE"
        ) {
            await client.query(
                `DELETE FROM storage.file_gc_queue WHERE id = $1`,
                [job.id]
            );

            await client.query("COMMIT");
            return { skipped: true, reason: "File is not eligible for GC" };
        }

        const references = await client.query(
            `
            SELECT
                EXISTS (
                    SELECT 1 FROM lms.lessons WHERE file_id = $1
                )
                OR EXISTS (
                    SELECT 1 FROM lms.lesson_drafts WHERE file_id = $1
                )
                OR EXISTS (
                    SELECT 1 FROM lms.course_version_files WHERE file_id = $1
                ) AS has_references
            `,
            [file.id]
        );

        if (references.rows[0].has_references) {
            await client.query(
                `DELETE FROM storage.file_gc_queue WHERE id = $1`,
                [job.id]
            );

            await client.query("COMMIT");
            return { skipped: true, reason: "File still has references" };
        }

        // Mark as DELETING before the physical deletion.
        await client.query(
            `
            UPDATE storage.file_contents
            SET storage_state = 'DELETING',
                updated_at = NOW()
            WHERE id = $1
            `,
            [file.id]
        );

        const operation = await registerDeleteOperation(client, file);

        await client.query(
            `DELETE FROM storage.file_gc_queue WHERE id = $1`,
            [job.id]
        );

        await client.query("COMMIT");

        return {
            skipped: false,
            operationId: operation.id
        };
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 19. PROCESS GARBAGE COLLECTION BATCH
// --------------------------------------------------

exports.runGarbageCollectionBatch = async (
    workerId = `gc-worker-${process.pid}`,
    batchSize = 10
) => {
    const jobs = await claimGCJobs(workerId, batchSize);
    const results = [];

    for (const job of jobs) {
        try {
            const result = await withHeartbeat(
                () => renewGCLease(job),
                () => processGCJob(job)
            );

            results.push({
                jobId: job.id,
                success: true,
                ...result
            });
        } catch (err) {
            await markGCJobFailed(job, err).catch(() => {});

            results.push({
                jobId: job.id,
                success: false,
                error: err.message
            });
        }
    }

    return results;
};


// --------------------------------------------------
// 20. CREATE LIVE LESSON WITH FILE
// --------------------------------------------------

exports.createLiveLessonWithFile = async ({
    module_id,
    title,
    order_index,
    is_preview = false,
    fileData
}) => {
    const file = await exports.processAndStoreFile(fileData);

    const client = await db.connect();

    try {
        await client.query("BEGIN");

        const lesson = await lessonServices.createLesson(
            {
                module_id,
                title,
                order_index,
                is_preview,
                file_id: file.fileId
            },
            client
        );

        await client.query("COMMIT");

        return lesson;

    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});

        const gcClient = await db.connect();

        try {
            await gcClient.query("BEGIN");
            await exports.scheduleFileGC(gcClient, file.fileId);
            await gcClient.query("COMMIT");
        } catch (_) {
            await gcClient.query("ROLLBACK").catch(() => {});
        } finally {
            gcClient.release();
        }

        throw err;

    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 21. CREATE DRAFT LESSON WITH FILE
// --------------------------------------------------

exports.createDraftLessonWithFile = async ({
        draftModuleId,
        oldLessonId = null,
        title,
        position,
        isPreview = false,
        fileData
}) => {
    const file = await exports.processAndStoreFile(fileData);
    const client = await db.connect();
    try {
        await client.query("BEGIN");

        const lesson = await draftLessonServices.insertDraftLesson(
            {
                draftModuleId,
                oldLessonId,
                title,
                position,
                fileId: file.fileId,
                isPreview
            },
            client
        );
        await client.query("COMMIT");
        return lesson;
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        // Schedule GC if draft lesson creation failed.
        const gcClient = await db.connect();
        try {
            await gcClient.query("BEGIN");
            await exports.scheduleFileGC(gcClient, file.fileId);
            await gcClient.query("COMMIT");
        } catch (_) {
            await gcClient.query("ROLLBACK").catch(() => {});
        } finally {
            gcClient.release();
        }
        throw err;
    } finally {
        client.release();
    }
};

// --------------------------------------------------
// 22. COMPATIBILITY WRAPPER
// --------------------------------------------------

exports.createLessonWithFile = async (data) => {
    return exports.createLiveLessonWithFile({
        module_id: data.module_id,
        title: data.title,
        order_index: data.order_index,
        is_preview: data.is_preview ?? false,
        fileData: data.fileData
    });
};

// --------------------------------------------------
// 23. EXPORT HELPERS
// --------------------------------------------------

exports.getAbsolutePath = getAbsolutePath;
exports.generateSHA256 = generateSHA256;
exports.verifyFile = verifyFile;
exports.claimFileOperation = claimFileOperation;
exports.processStoreOperation = processStoreOperation;
exports.processDeleteOperation = processDeleteOperation;
exports.finalizeStoreOperation = finalizeStoreOperation;
exports.finalizeDeleteOperation = finalizeDeleteOperation;