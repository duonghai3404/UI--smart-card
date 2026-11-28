import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { requestIdFor } from './request-id';

const PUBLIC_ERRORS: Record<number, { code: string; message: string }> = {
  [HttpStatus.BAD_REQUEST]: { code: 'INVALID_REQUEST', message: 'Invalid request' },
  [HttpStatus.UNAUTHORIZED]: { code: 'UNAUTHORIZED', message: 'Authentication required' },
  [HttpStatus.FORBIDDEN]: { code: 'FORBIDDEN', message: 'Permission denied' },
  [HttpStatus.NOT_FOUND]: { code: 'RESOURCE_NOT_FOUND', message: 'Resource not found' },
  [HttpStatus.CONFLICT]: { code: 'RESOURCE_CONFLICT', message: 'Resource conflict' },
  [HttpStatus.TOO_MANY_REQUESTS]: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded' },
  [HttpStatus.SERVICE_UNAVAILABLE]: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' },
};

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse();
    const request = http.getRequest();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const publicError = PUBLIC_ERRORS[status] ?? { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' };
    response.status(status).json({
      success: false,
      error: { ...publicError, details: null },
      meta: { requestId: requestIdFor(request) },
    });
  }
}
