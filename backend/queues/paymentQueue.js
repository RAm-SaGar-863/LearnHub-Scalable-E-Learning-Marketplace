'use strict';

const { Queue, QueueScheduler } = require('bullmq');
const IORedis = require('ioredis');

const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379');

const paymentQueue = new Queue('paymentQueue', { connection });
new QueueScheduler('paymentQueue', { connection });

module.exports = { paymentQueue, connection };