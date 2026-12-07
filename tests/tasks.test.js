import { jest } from '@jest/globals';
import request from 'supertest';
import { setupTestEnv, authCookie, mockQuery } from './testHelpers.js';

setupTestEnv();

const mockUserModel = {
  findById: jest.fn(),
};

const mockTaskModel = {
  find: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  findByIdAndDelete: jest.fn(),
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

jest.unstable_mockModule('../src/utils/activityHelper.js', () => ({
  recordFeedActivity: jest.fn().mockResolvedValue(null),
  sendNotification: jest.fn().mockResolvedValue(null),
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

describe('Tasks API (/api/tasks)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('GET /api/tasks returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.status).toBe(401);
  });

  it('GET /api/tasks returns tasks and stats for authenticated user', async () => {
    mockUserModel.findById.mockReturnValue(mockQuery(memberUser));
    const sampleTasks = [
      { _id: 'task-1', title: 'Setup CI', status: 'Pending', priority: 'High' },
      { _id: 'task-2', title: 'Write docs', status: 'Completed', priority: 'Low' },
    ];
    mockTaskModel.find
      .mockReturnValueOnce(mockQuery(sampleTasks))
      .mockReturnValueOnce(mockQuery(sampleTasks));

    const res = await request(app)
      .get('/api/tasks')
      .set('Cookie', authCookie(memberUser._id));

    expect(res.status).toBe(200);
    expect(res.body.tasks).toHaveLength(2);
    expect(res.body.stats).toEqual({
      total: 2,
      pending: 1,
      inProgress: 0,
      completed: 1,
    });
  });

  it('POST /api/tasks returns 400 when title is too short', async () => {
    mockUserModel.findById.mockReturnValue(mockQuery(memberUser));

    const res = await request(app)
      .post('/api/tasks')
      .set('Cookie', authCookie(memberUser._id))
      .send({ title: 'Hi' });

    expect(res.status).toBe(400);
  });

  it('POST /api/tasks creates a task for an authenticated user', async () => {
    mockUserModel.findById.mockReturnValue(mockQuery(memberUser));
    const createdTask = {
      _id: 'task-new',
      title: 'Implement Jest tests',
      description: 'Add API integration tests',
      priority: 'High',
      status: 'Pending',
      assignedTo: memberUser._id,
      createdBy: memberUser._id,
    };
    mockTaskModel.create.mockResolvedValue(createdTask);
    mockTaskModel.findById.mockReturnValue(mockQuery(createdTask));

    const res = await request(app)
      .post('/api/tasks')
      .set('Cookie', authCookie(memberUser._id))
      .send({
        title: 'Implement Jest tests',
        description: 'Add API integration tests',
        priority: 'High',
      });

    expect(res.status).toBe(201);
    expect(res.body.task.title).toBe('Implement Jest tests');
  });

  it('GET /api/tasks/:id blocks Member from viewing another user task (403)', async () => {
    mockUserModel.findById.mockReturnValue(mockQuery(memberUser));
    mockTaskModel.findById.mockReturnValue(
      mockQuery({
        _id: 'task-other',
        title: 'Private Admin Task',
        assignedTo: { _id: 'admin-1' },
        createdBy: { _id: 'admin-1' },
      })
    );

    const res = await request(app)
      .get('/api/tasks/task-other')
      .set('Cookie', authCookie(memberUser._id));

    expect(res.status).toBe(403);
  });

  it('DELETE /api/tasks/:id forbids Member (403) and allows Admin (200)', async () => {
    mockUserModel.findById.mockReturnValueOnce(mockQuery(memberUser));
    const memberRes = await request(app)
      .delete('/api/tasks/task-1')
      .set('Cookie', authCookie(memberUser._id));
    expect(memberRes.status).toBe(403);

    mockUserModel.findById.mockReturnValueOnce(mockQuery(adminUser));
    mockTaskModel.findByIdAndDelete.mockResolvedValue({
      _id: 'task-1',
      title: 'Old Task',
    });
    const adminRes = await request(app)
      .delete('/api/tasks/task-1')
      .set('Cookie', authCookie(adminUser._id));
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.message).toMatch(/deleted/i);
  });
});
