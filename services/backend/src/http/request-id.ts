import { randomUUID } from 'node:crypto';

interface RequestWithId {
  headers: Record<string, string | string[] | undefined>;
  requestId?: string;
}

export function requestIdFor(request: RequestWithId): string {
  if (request.requestId) return request.requestId;
  const supplied = request.headers['x-request-id'];
  request.requestId = typeof supplied === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(supplied)
    ? supplied
    : `req_${randomUUID()}`;
  return request.requestId;
}
