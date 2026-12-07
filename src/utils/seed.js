import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Task from '../models/Task.js';
import ActivityFeed from '../models/ActivityFeed.js';

/**
 * Optional seed script for quick local testing: `npm run seed`
 */
const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB for seeding...');

    await User.deleteMany({});
    await Task.deleteMany({});
    await ActivityFeed.deleteMany({});

    const admin = await User.create({
      name: 'Sarah Admin',
      email: 'admin@pulseworks.ai',
      password: 'Password123!',
      role: 'Admin',
      department: 'Engineering',
    });

    const alex = await User.create({
      name: 'Alex Rivera',
      email: 'alex@pulseworks.ai',
      password: 'Password123!',
      role: 'Member',
      department: 'Product',
    });

    const priya = await User.create({
      name: 'Priya Nair',
      email: 'priya@pulseworks.ai',
      password: 'Password123!',
      role: 'Member',
      department: 'Design',
    });

    const tasks = await Task.insertMany([
      {
        title: 'Prepare Q4 report',
        description:
          'Compile Q4 sprint metrics, customer feedback highlights, and key deliverables for the leadership review meeting.',
        priority: 'High',
        status: 'In Progress',
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        assignedTo: alex._id,
        createdBy: admin._id,
      },
      {
        title: 'Design onboarding checklist',
        description:
          'Create a clear step-by-step onboarding guide for new team members joining the workspace.',
        priority: 'Medium',
        status: 'Pending',
        dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        assignedTo: priya._id,
        createdBy: admin._id,
      },
      {
        title: 'Audit API security headers',
        description:
          'Verify Helmet, CORS origins, rate limits, and HttpOnly cookie flags across all backend endpoints.',
        priority: 'High',
        status: 'Completed',
        dueDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        assignedTo: admin._id,
        createdBy: admin._id,
      },
    ]);

    await ActivityFeed.create({
      actor: admin._id,
      action: 'TASK_CREATE',
      details: `${admin.name} created initial workspace tasks`,
      taskId: tasks[0]._id,
    });

    console.log('Seed completed! Demo accounts:');
    console.log('  Admin:  admin@pulseworks.ai / Password123!');
    console.log('  Member: alex@pulseworks.ai  / Password123!');
    console.log('  Member: priya@pulseworks.ai / Password123!');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedDatabase();
