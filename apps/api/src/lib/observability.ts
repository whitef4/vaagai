import { prisma } from './prisma.js';

type RequestMetricSample = {
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  at: string;
};

const serverStartedAt = Date.now();
let requestsTotal = 0;
let errorsTotal = 0;
let activeRequests = 0;
const recentRequests: RequestMetricSample[] = [];
const recentErrors: Array<{ source: string; message: string; at: string }> = [];
const MAX_RECENT_ITEMS = 200;

export const markRequestStarted = () => {
  activeRequests += 1;
  return Date.now();
};

export const markRequestFinished = (params: {
  method: string;
  path: string;
  statusCode: number;
  startedAtMs: number;
}) => {
  const durationMs = Math.max(0, Date.now() - params.startedAtMs);
  requestsTotal += 1;
  activeRequests = Math.max(0, activeRequests - 1);
  if (params.statusCode >= 500) {
    errorsTotal += 1;
  }

  recentRequests.push({
    method: params.method,
    path: params.path,
    statusCode: params.statusCode,
    durationMs,
    at: new Date().toISOString(),
  });

  if (recentRequests.length > MAX_RECENT_ITEMS) {
    recentRequests.splice(0, recentRequests.length - MAX_RECENT_ITEMS);
  }
};

export const getMetricsSnapshot = () => {
  const durations = recentRequests.map((item) => item.durationMs).sort((a, b) => a - b);
  const p95Index = durations.length > 0 ? Math.min(durations.length - 1, Math.floor(durations.length * 0.95)) : 0;
  const p95Ms = durations.length > 0 ? durations[p95Index] : 0;
  const avgMs =
    durations.length > 0
      ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length)
      : 0;

  return {
    uptimeSeconds: Math.floor((Date.now() - serverStartedAt) / 1000),
    requestsTotal,
    errorsTotal,
    activeRequests,
    recentWindowSize: recentRequests.length,
    latency: {
      avgMs,
      p95Ms,
    },
    recentErrors,
  };
};

export const recordOperationalAlert = async (params: {
  source: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  message: string;
  payload?: unknown;
}) => {
  recentErrors.push({
    source: params.source,
    message: params.message,
    at: new Date().toISOString(),
  });
  if (recentErrors.length > MAX_RECENT_ITEMS) {
    recentErrors.splice(0, recentErrors.length - MAX_RECENT_ITEMS);
  }

  await prisma.operationalAlert.create({
    data: {
      source: params.source,
      level: params.level,
      message: params.message,
      payload: params.payload ? JSON.parse(JSON.stringify(params.payload)) : undefined,
    },
  });
};

