'use strict';

const {Pool} = require("pg");

// const pool = new Pool({
//     user: "postgres",
//     host: "localhost",
//     database: "learnhub",
//     password: "ram99",
//     port: 5432,
// });

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,

    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000
});


// Handle unexpected errors

pool.on("error", (err) => {
    console.error("Unexpected DB error", err);
    process.exit(1);
});



module.exports = pool;