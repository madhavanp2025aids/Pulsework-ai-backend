import { jest } from '@jest/globals';
import request from 'supertest';
import { setupTestEnv, authCookie, mockQuery } from './testHelpers.js';

setupTestEnv();

const mockUserModel = {
  findOne: jest.fn(),
  findById: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
};

jest.unstable_mockModule('../src/models/User.js', () => ({
  default: mockUserModel,
}));

jest.unstable_mockModule('../src/utils/logger.js', () => ({
  default: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
  logActivity: jest.fn(),
}));

const { default: app } = await import('../src/app.js');

describe('Auth API (/api/auth)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('POST /api/auth/register returns 400 on invalid input', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toBeDefined();
  });

  it('POST /api/auth/register creates the first user as Admin and sets token cookie', async () => {
    mockUserModel.findOne.mockResolvedValue(null);
    mockUserModel.countDocuments.mockResolvedValue(0);
    mockUserModel.create.mockResolvedValue({
      _id: 'user-1',
      name: 'Admin User',
      email: 'admin@pulseworks.ai',
      role: 'Admin',
      department: 'Engineering',
      isActive: true,
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@pulseworks.ai',
      password: 'Password123!',
      department: 'Engineering',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('Admin');
    expect(res.body.user.email).toBe('admin@pulseworks.ai');
    expect(res.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringMatching(/^token=/)])
    );
  });

  it('POST /api/auth/register returns 400 if email is already registered', async () => {
    mockUserModel.findOne.mockResolvedValue({ _id: 'existing-user' });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'admin@pulseworks.ai',
      password: 'Password123!',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already registered/i);
  });

  it('POST /api/auth/login returns 401 for invalid credentials', async () => {
    mockUserModel.findOne.mockReturnValue(mockQuery(null));

    const res = await request(app).post('/api/auth/login').send({
      email: 'unknown@pulseworks.ai',
      password: 'Password123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/invalid email or password/i);
  });

  it('POST /api/auth/login succeeds and sets token cookie for valid user', async () => {
    const fakeUser = {
      _id: 'user-1',
      name: 'Admin User',
      email: 'admin@pulseworks.ai',
      role: 'Admin',
      department: 'Engineering',
      isActive: true,
      comparePassword: jest.fn().mockResolvedValue(true),
    };
    mockUserModel.findOne.mockReturnValue(mockQuery(fakeUser));

    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@pulseworks.ai',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('admin@pulseworks.ai');
    expect(res.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringMatching(/^token=/)])
    );
  });

  it('GET /api/auth/me returns 401 without cookie and 200 with valid cookie', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    const activeUser = {
      _id: 'user-1',
      name: 'Admin User',
      email: 'admin@pulseworks.ai',
      role: 'Admin',
      isActive: true,
    };
    mockUserModel.findById.mockReturnValue(mockQuery(activeUser));

    const authRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', authCookie('user-1'));

    expect(authRes.status).toBe(200);
    expect(authRes.body.user._id).toBe('user-1');
  });

  it('POST /api/auth/logout clears the token cookie', async () => {
    const res = await request(app).post('/api/auth/logout');

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/logged out/i);
    expect(res.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringMatching(/^token=;/)])
    );
  });
});
