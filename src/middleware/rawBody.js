import express from 'express';

export const rawJson = express.raw({ type: 'application/json', limit: '2mb' });
