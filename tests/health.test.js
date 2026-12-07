import request from 'supertest';
import app from '../src/app.js';

describe('Health & Fallback Routes', () => {
  it('GET /api/health returns 200 and service status', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      service: 'PulseWorks AI API',
    });
  });

  it('GET /api/non-existent-route returns 404', async () => {
    const res = await request(app).get('/api/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/Not Found/i);
  });
});
