import { jest } from '@jest/globals';
import request from 'supertest';
import { setupTestEnv, authCookie, mockQuery } from './testHelpers.js';

setupTestEnv();

const mockUserModel = {
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
};

const mockTaskModel = {
  find: jest.fn(),
};

jest.unstable_mockModule('../src/models/User.js', () => ({
  default: mockUserModel,
}));

jest.unstable_mockModule('../src/models/Task.js', () => ({
  default: mockTaskModel,
}));

jest.unstable_mockModule('../src/utils/logger.js', () => ({
  default: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
  logActivity: jest.fn(),
}));

const { default: app } = await import('../src/app.js');

const adminUser = {
  _id: 'admin-1',
  name: 'Admin',
  email: 'admin@pulseworks.ai',
  role: 'Admin',
  isActive: true,
};

const memberUser = {
  _id: 'member-1',
  name: 'Alex',
  email: 'alex@pulseworks.ai',
  role: 'Member',
  isActive: true,
};

describe('Users API (/api/users)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('GET /api/users/team returns active teammates for any authenticated user', async () => {
    mockUserModel.findById.mockReturnValue(mockQuery(memberUser));
    mockUserModel.find.mockReturnValue(
      mockQuery([
        { _id: 'admin-1', name: 'Admin', email: 'admin@pulseworks.ai', role: 'Admin' },
        { _id: 'member-1', name: 'Alex', email: 'alex@pulseworks.ai', role: 'Member' },
      ])
    );

    const res = await request(app)
      .get('/api/users/team')
      .set('Cookie', authCookie(memberUser._id));

    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(2);
  });

  it('GET /api/users forbids Member (403) and allows Admin (200)', async () => {
    mockUserModel.findById.mockReturnValueOnce(mockQuery(memberUser));
    const memberRes = await request(app)
      .get('/api/users')
      .set('Cookie', authCookie(memberUser._id));
    expect(memberRes.status).toBe(403);

    mockUserModel.findById.mockReturnValueOnce(mockQuery(adminUser));
    mockUserModel.find.mockReturnValueOnce(mockQuery([adminUser, memberUser]));
    const adminRes = await request(app)
      .get('/api/users')
      .set('Cookie', authCookie(adminUser._id));
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.users).toHaveLength(2);
  });

  it('PATCH /api/users/:id allows Admin to update user role', async () => {
    mockUserModel.findById.mockReturnValue(mockQuery(adminUser));
    mockUserModel.findByIdAndUpdate.mockReturnValue(
      mockQuery({ ...memberUser, role: 'Admin' })
    );

    const res = await request(app)
      .patch('/api/users/member-1')
      .set('Cookie', authCookie(adminUser._id))
      .send({ role: 'Admin' });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('Admin');
  });
});
