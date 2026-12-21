`use strict`;

const fileServices = require("../services/fileServices");

let recoveryRunning = false;
let gcRunning = false;

const runRecovery = async () => {
    if (recoveryRunning) return;

    recoveryRunning = true;

    try {
        const result = await fileServices.runFileRecoveryBatch(20);

        if (result.processed > 0){
            console.log("Recovery: ", result);
        }
    } catch (err) {
        console.error("Recovery worker error: ", err);
    } finally {
        recoveryRunning = false
    }

}

const runGC = async () => {
    if (gcRunning) return;

    gcRunning = true

    try {
        const result = await fileServices.runGarbageCollectionBatch(20);

        if (result.processed > 0){
            console.log("Garbage Collection:", result);
        } 
    } catch (err) {
        console.error("GC worker error: ", err);
    } finally {
        gcRunning = false;
    }
};

// Recovery unfinished operations frequently

runRecovery();
setInterval(runRecovery, 30*1000);

// process eligible GC jobs periodically
runGC();
setInterval(runGC, 60*1000);

console.log("Storage workers started");